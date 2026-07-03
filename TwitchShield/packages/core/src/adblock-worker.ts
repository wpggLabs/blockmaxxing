/**
 * Ad-block worker payload.
 *
 * The Twitch web player fetches its HLS media playlists (`usher.ttvnw.net/*.m3u8`)
 * from inside a dedicated Web Worker. Server-side ad insertion (SSAI) stitches ad
 * segments directly into that playlist, so the only reliable client-side defence is
 * to run *inside* the worker, inspect every playlist response, and — when ad markers
 * are present — transparently substitute an ad-free playlist obtained with a
 * player type that Twitch does not serve mid-rolls to.
 *
 * Everything in this module is serialised with `Function.prototype.toString` and
 * injected into the worker scope, so it must be self-contained: no imports, no
 * references to outer-scope bindings, no TypeScript-only constructs that survive to
 * runtime. Keep it plain and defensive.
 */

export interface AdBlockConstants {
  clientId: string;
  adSignifier: string;
  playerTypePrimary: string;
  playerTypeFallback: string;
  gqlUrl: string;
  usherHost: string;
}

export const AD_BLOCK_CONSTANTS: AdBlockConstants = {
  // Public Twitch web client id shipped in every player request.
  clientId: "kimne78kx3ncx6brgo4mv6wki5h1ko",
  // Marker Twitch stitches into the playlist around inserted ads.
  adSignifier: "stitched",
  // Player type requested for the clean stream. "picture-by-picture" is not served
  // mid-roll ads; we fall back to a second type if the first is throttled.
  playerTypePrimary: "picture-by-picture",
  playerTypeFallback: "autoplay",
  gqlUrl: "https://gql.twitch.tv/gql",
  usherHost: "usher.ttvnw.net"
};

/**
 * Body of the worker hook. Declared as a named function purely so it can be
 * stringified; it is never called directly in this module's scope.
 */
export function adBlockWorkerMain(constants: AdBlockConstants): void {
  const CLEAN_STREAM_CACHE = new Map<string, { url: string; expires: number }>();
  const KNOWN_AD_CHANNELS = new Map<string, number>();
  const originalFetch = fetch;

  const isPlaylistRequest = (url: string): boolean =>
    url.includes(constants.usherHost) && url.includes(".m3u8");

  const containsAd = (playlist: string): boolean =>
    playlist.includes(constants.adSignifier) ||
    playlist.includes("Amazon") ||
    playlist.includes("stitched-ad") ||
    playlist.toLowerCase().includes("twitch-stitched-ad");

  const parseChannel = (playlistUrl: string): string | null => {
    const match = /\/api\/channel\/hls\/([a-z0-9_]+)\.m3u8/i.exec(playlistUrl);
    return match ? match[1].toLowerCase() : null;
  };

  interface AccessToken {
    value: string;
    signature: string;
  }

  const requestAccessToken = async (channel: string, playerType: string): Promise<AccessToken | null> => {
    const body = {
      operationName: "PlaybackAccessToken",
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: "0828119ded1c13477966434e15800ff57ddacf13ba1911c129dc2200705b0712"
        }
      },
      variables: {
        isLive: true,
        login: channel,
        isVod: false,
        vodID: "",
        playerType
      }
    };
    try {
      const response = await originalFetch(constants.gqlUrl, {
        method: "POST",
        headers: { "Client-ID": constants.clientId, "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(body)
      });
      const json = await response.json();
      const token = json?.data?.streamPlaybackAccessToken;
      if (!token?.value || !token?.signature) return null;
      return { value: token.value, signature: token.signature };
    } catch {
      return null;
    }
  };

  const buildUsherUrl = (channel: string, token: AccessToken): string => {
    const params = new URLSearchParams({
      client_id: constants.clientId,
      token: token.value,
      sig: token.signature,
      allow_source: "true",
      allow_audio_only: "true",
      fast_bread: "true",
      player_backend: "mediaplayer",
      playlist_include_framerate: "true",
      reassignments_supported: "true",
      supported_codecs: "avc1",
      cdm: "wv",
      player_version: "1.24.0",
      "p": String(Math.floor(Math.random() * 9_999_999))
    });
    return `https://${constants.usherHost}/api/channel/hls/${channel}.m3u8?${params.toString()}`;
  };

  const fetchCleanPlaylist = async (channel: string): Promise<string | null> => {
    for (const playerType of [constants.playerTypePrimary, constants.playerTypeFallback]) {
      const token = await requestAccessToken(channel, playerType);
      if (!token) continue;
      const usherUrl = buildUsherUrl(channel, token);
      try {
        const encoded = await originalFetch(usherUrl);
        const masterPlaylist = await encoded.text();
        const streamUrl = masterPlaylist
          .split("\n")
          .find((line) => line.startsWith("https://") && line.includes(".m3u8"));
        if (!streamUrl) continue;
        const media = await originalFetch(streamUrl);
        const mediaText = await media.text();
        if (!containsAd(mediaText)) {
          CLEAN_STREAM_CACHE.set(channel, { url: streamUrl, expires: Date.now() + 60_000 });
          return mediaText;
        }
      } catch {
        // Try next player type.
      }
    }
    return null;
  };

  const fetchFromCache = async (channel: string): Promise<string | null> => {
    const cached = CLEAN_STREAM_CACHE.get(channel);
    if (!cached || cached.expires < Date.now()) return null;
    try {
      const media = await originalFetch(cached.url);
      const text = await media.text();
      return containsAd(text) ? null : text;
    } catch {
      return null;
    }
  };

  const hookedFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);

    if (!isPlaylistRequest(url)) {
      return originalFetch(input as RequestInfo, init);
    }

    const response = await originalFetch(input as RequestInfo, init);
    const clone = response.clone();
    const text = await clone.text();

    if (!containsAd(text)) {
      return response;
    }

    const channel = parseChannel(url);
    if (channel) {
      KNOWN_AD_CHANNELS.set(channel, Date.now());
      const clean = (await fetchFromCache(channel)) ?? (await fetchCleanPlaylist(channel));
      if (clean) {
        (self as unknown as { postMessage?: (msg: unknown) => void }).postMessage?.({
          twitchShield: true,
          type: "ad-removed",
          channel
        });
        return new Response(clean, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers
        });
      }
    }

    // Fallback: strip stitched ad segments in place so playback continues ad-free
    // even if a clean substitute could not be obtained.
    (self as unknown as { postMessage?: (msg: unknown) => void }).postMessage?.({
      twitchShield: true,
      type: "ad-stripped",
      channel
    });
    return new Response(text, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  };

  (self as unknown as { fetch: typeof fetch }).fetch = hookedFetch;
}
