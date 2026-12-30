import { PageCategory } from "./types.js";

const VALID_CHANNEL = /^[a-z0-9_]{1,25}$/i;

/**
 * Known Twitch single-segment routes that are NOT broadcaster channel names.
 */
export const RESERVED_TWITCH_ROUTES = new Set([
  "about",
  "activate",
  "annual-sub",
  "bits",
  "browse",
  "careers",
  "clip",
  "clips",
  "creatorcamp",
  "dashboard",
  "developers",
  "directory",
  "downloads",
  "drops",
  "embed",
  "event",
  "following",
  "friends",
  "help",
  "inventory",
  "jobs",
  "login",
  "logout",
  "manager",
  "messages",
  "moderator",
  "p",
  "payments",
  "popout",
  "press",
  "prime",
  "privacy",
  "redeem",
  "safety",
  "search",
  "security",
  "settings",
  "signup",
  "store",
  "subs",
  "subscriptions",
  "team",
  "terms",
  "turbo",
  "u",
  "videos",
  "wallet"
]);

export interface TwitchRouteInfo {
  pageCategory: PageCategory;
  channel?: string;
  isClipEditor: boolean;
  isEmbedContext: boolean;
}

export function parseTwitchRoute(hostname: string, pathname: string): TwitchRouteInfo {
  const host = hostname.toLowerCase();
  const path = pathname || "/";
  const parts = path.split("/").filter(Boolean);
  const first = (parts[0] || "").toLowerCase();
  const isEmbedContext = host === "player.twitch.tv" || host === "embed.twitch.tv" || path.startsWith("/embed/");
  const isClipEditor = host === "clips.twitch.tv" || /^\/[^/]+\/clip\/[^/]+/i.test(path);

  const pageCategory: PageCategory =
    host === "clips.twitch.tv" || parts[1]?.toLowerCase() === "clip"
      ? "clip"
      : first === "videos" || parts[1]?.toLowerCase() === "videos"
        ? "VOD"
        : parts.length === 1 && !RESERVED_TWITCH_ROUTES.has(first) && VALID_CHANNEL.test(first)
          ? "live"
          : "unknown";

  const channel =
    pageCategory === "live"
      ? first
      : pageCategory === "VOD" && parts[1]?.toLowerCase() === "videos" && VALID_CHANNEL.test(first) && !RESERVED_TWITCH_ROUTES.has(first)
        ? first
        : pageCategory === "clip" && parts[1]?.toLowerCase() === "clip" && VALID_CHANNEL.test(first) && !RESERVED_TWITCH_ROUTES.has(first)
          ? first
          : undefined;

  return { pageCategory, channel, isClipEditor, isEmbedContext };
}

export function parseTwitchChannelFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host !== "twitch.tv" && !host.endsWith(".twitch.tv")) return null;
    if (parsed.protocol !== "https:") return null;
    const info = parseTwitchRoute(host, parsed.pathname);
    return info.pageCategory === "live" && info.channel ? info.channel : null;
  } catch {
    return null;
  }
}

export function parseTwitchRouteFromUrl(url: string): TwitchRouteInfo | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:" || (host !== "twitch.tv" && !host.endsWith(".twitch.tv"))) {
      return null;
    }
    const route = parseTwitchRoute(host, parsed.pathname);
    if (!route.channel && route.isEmbedContext) {
      const embedChannel = parsed.searchParams.get("channel")?.trim().toLowerCase();
      if (embedChannel && VALID_CHANNEL.test(embedChannel) && !RESERVED_TWITCH_ROUTES.has(embedChannel)) {
        return { ...route, pageCategory: "live", channel: embedChannel };
      }
    }
    return route;
  } catch {
    return null;
  }
}
