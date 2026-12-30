import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { isObservationDisabled } from "../../packages/core/src/observation.js";
import { isAllowedProxyUrl } from "../../packages/core/src/proxy.js";
import {
  BrowserTarget,
  DiagnosticEventInput,
  DiagnosticEventType,
  ExtensionSettings,
  PageCategory
} from "../../packages/core/src/types.js";

declare const __BROWSER_TARGET__: BrowserTarget;

let settings: ExtensionSettings;
let pageCategory: PageCategory = "unknown";
let channel: string | undefined;
let observedVideo: HTMLVideoElement | null = null;
let stalledAt: number | null = null;
let playerFound = false;
let mutationTimer: number | undefined;
let engineInjected = false;

function injectAdBlockEngine(): void {
  if (engineInjected) return;
  engineInjected = true;
  try {
    const useProxy = settings.proxyEnabled && isAllowedProxyUrl(settings.proxyUrl);
    const src = useProxy
      ? `${chrome.runtime.getURL("proxy-engine.js")}?proxy=${encodeURIComponent(settings.proxyUrl)}`
      : chrome.runtime.getURL("vendor/twitch-adblock-engine.js");
    const script = document.createElement("script");
    script.src = src;
    script.type = "text/javascript";
    script.dataset.twitchshield = "engine";
    (document.head || document.documentElement).appendChild(script);
    script.addEventListener("load", () => script.remove());
  } catch {
    // Injection is best-effort; the page still works without it.
  }
}

function derivePageContext(): void {
  const parts = location.pathname.split("/").filter(Boolean);
  pageCategory = location.hostname === "clips.twitch.tv"
    ? "clip"
    : parts[0] === "videos" || parts[1] === "videos"
      ? "VOD"
      : parts.length === 1
        ? "live"
        : "unknown";
  channel = pageCategory === "live" && /^[a-z0-9_]{1,25}$/i.test(parts[0] || "")
    ? parts[0].toLowerCase()
    : pageCategory === "VOD" && parts[1] === "videos" && /^[a-z0-9_]{1,25}$/i.test(parts[0])
      ? parts[0].toLowerCase()
      : undefined;
}

function record(eventType: DiagnosticEventType, status: string, duration?: number): void {
  if (!settings.diagnosticMode) return;
  const event: DiagnosticEventInput = {
    eventType,
    browserTarget: __BROWSER_TARGET__,
    pageCategory,
    channel,
    status,
    duration
  };
  chrome.runtime.sendMessage({ action: "recordDiagnostic", event }).catch(() => undefined);
}

function blockingDisabled(): boolean {
  return isObservationDisabled(settings, channel);
}

function bindVideo(video: HTMLVideoElement): void {
  if (video === observedVideo) return;
  observedVideo = video;
  playerFound = true;
  record("player_found", "HTML video player found.");
  video.addEventListener("playing", () => {
    stalledAt = null;
    record("video_playing", "Video entered playing state.");
  });
  video.addEventListener("pause", () => record("video_paused", "Video entered paused state."));
  video.addEventListener("stalled", () => {
    stalledAt = performance.now();
    record("video_stalled", "Video reported a stalled state.");
  });
  video.addEventListener("error", () => record("playback_error", "Video element reported a playback error."));
  video.addEventListener("canplay", () => {
    if (stalledAt !== null) {
      record("video_playing", "Video became playable after a stall.", performance.now() - stalledAt);
      stalledAt = null;
    }
  });
}

function inspectPage(): void {
  if (blockingDisabled()) return;
  const video = document.querySelector("video");
  if (video instanceof HTMLVideoElement) bindVideo(video);

  if (playerFound) {
    window.clearTimeout(mutationTimer);
    mutationTimer = window.setTimeout(() => record("player_ui_changed", "Player UI structure changed."), 500);
  }
}

let muteRestoreTimer: number | undefined;

function muteThroughAd(): void {
  if (!settings.muteDuringAds || !observedVideo) return;
  const previouslyMuted = observedVideo.muted;
  observedVideo.muted = true;
  window.clearTimeout(muteRestoreTimer);
  muteRestoreTimer = window.setTimeout(() => {
    if (observedVideo && !previouslyMuted) observedVideo.muted = false;
  }, 4000);
}

let overlayEl: HTMLDivElement | null = null;
let overlayTimer: number | undefined;

function showSkipOverlay(): void {
  if (!overlayEl) {
    overlayEl = document.createElement("div");
    overlayEl.textContent = "🛡️ blockmaxxing — skipping ad…";
    Object.assign(overlayEl.style, {
      position: "fixed", left: "50%", bottom: "84px", transform: "translateX(-50%)",
      zIndex: "2147483647", background: "rgba(15,16,21,0.92)", color: "#fff",
      font: "600 13px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif",
      padding: "8px 14px", borderRadius: "8px", border: "1px solid #9146ff",
      pointerEvents: "none", opacity: "0", transition: "opacity 0.2s"
    } as Partial<CSSStyleDeclaration>);
    (document.body || document.documentElement).appendChild(overlayEl);
  }
  overlayEl.style.opacity = "1";
  window.clearTimeout(overlayTimer);
  overlayTimer = window.setTimeout(() => {
    if (overlayEl) overlayEl.style.opacity = "0";
  }, 2500);
}

/**
 * Fired by the page-world engine via `twitchshield:blocked`: the built-in engine reports player
 * reloads, while proxy mode reports successful proxied playlist fetches. These are indicative
 * engine signals, not per-ad counts, and any script on the page can dispatch the event.
 */
function onAdBlocked(): void {
  // Twitch is a single-page app: re-read the route so a channel opened without a reload is judged
  // by its own whitelist entry, and honor "paused" / "whitelisted" at event time, not only at page load.
  derivePageContext();
  if (blockingDisabled()) return;
  muteThroughAd();
  showSkipOverlay();
  chrome.runtime.sendMessage({ action: "adBlocked", browserTarget: __BROWSER_TARGET__, channel, pageCategory }).catch(() => undefined);
}

async function start(): Promise<void> {
  settings = await TwitchShieldStorage.getSettings();
  derivePageContext();

  window.addEventListener("twitchshield:blocked", onAdBlocked);

  if (blockingDisabled()) {
    if (channel) record("extension_disabled_on_channel", "Ad blocking disabled for this channel.");
    return;
  }

  // Inject the stream-level ad-block engine. document.readyState is typically
  // "loading" here (document_start), so this runs before the player initializes.
  injectAdBlockEngine();
  record("page_loaded", "TwitchShield active on this page.");
  inspectPage();
  // Debounce the observer: Twitch mutates the DOM constantly, but we only need to
  // re-check for the player element occasionally, not on every mutation.
  let inspectScheduled: number | undefined;
  new MutationObserver(() => {
    window.clearTimeout(inspectScheduled);
    inspectScheduled = window.setTimeout(inspectPage, 400);
  }).observe(document.documentElement, { childList: true, subtree: true });
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "syncSettings") {
    settings = request.settings;
    derivePageContext();
    if (!blockingDisabled()) {
      injectAdBlockEngine();
      inspectPage();
    }
  }
});

void start();
