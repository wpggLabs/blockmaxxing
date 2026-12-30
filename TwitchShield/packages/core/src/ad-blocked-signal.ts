import { DEFAULT_SETTINGS, EngineStrategyId, ExtensionSettings, ProtectionMode } from "./types.js";

export interface RuntimeMessageSender {
  id?: string;
  frameId?: number;
  url?: string;
  tab?: { id?: number };
}

const VALID_CHANNEL = /^[a-z0-9_]{1,25}$/;
const VALID_MODES = new Set<string>(Object.values(ProtectionMode));
const VALID_STRATEGIES = new Set<string>(["helli24-vaft", "video-swap-new", "vaft"]);

/**
 * Accept a runtime signal/request only from this extension's own content script running
 * on an HTTPS Twitch frame.
 *
 * This is deliberately structural. It does NOT match page route against sender.url:
 * Twitch is an SPA whose URL drifts after load, and all_frames includes embedded players.
 * It also cannot authenticate page-world DOM events dispatched before content.ts forwards them.
 */
export function isTrustedAdBlockedSignal(sender: RuntimeMessageSender, extensionId: string | undefined): boolean {
  if (!extensionId || sender.id !== extensionId || typeof sender.tab?.id !== "number" || !sender.url) {
    return false;
  }

  try {
    const url = new URL(sender.url);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && (hostname === "twitch.tv" || hostname.endsWith(".twitch.tv"));
  } catch {
    return false;
  }
}

function originKey(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.protocol || !parsed.host) return null;
    return `${parsed.protocol}//${parsed.host}`.toLowerCase();
  } catch {
    return null;
  }
}

export function isTrustedExtensionPageSender(
  sender: RuntimeMessageSender,
  extensionId: string | undefined,
  extensionOrigin?: string
): boolean {
  if (!extensionId || sender.id !== extensionId) {
    return false;
  }
  // Note: options pages with `open_in_tab: true` DO have `sender.tab.id` set!
  // Compare protocol+host (not WHATWG .origin, which returns "null" for chrome-extension:/moz-extension:).
  if (sender.url) {
    const senderKey = originKey(sender.url);
    if (!senderKey) return false;
    if (extensionOrigin) {
      const expectedKey = originKey(extensionOrigin);
      return Boolean(expectedKey && senderKey === expectedKey);
    }
    return senderKey === `chrome-extension://${extensionId}`.toLowerCase() || senderKey.startsWith("moz-extension://");
  }
  return typeof sender.tab?.id !== "number";
}

export function sanitizeSettings(raw: unknown, fallback: ExtensionSettings = DEFAULT_SETTINGS): ExtensionSettings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const whitelistRaw = Array.isArray(input.whitelist) ? input.whitelist : fallback.whitelist;
  const whitelist = Array.from(
    new Set(
      whitelistRaw
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => VALID_CHANNEL.test(item))
    )
  ).slice(0, 500);

  const mode = typeof input.mode === "string" && VALID_MODES.has(input.mode)
    ? (input.mode as ProtectionMode)
    : fallback.mode;

  const engineStrategy = typeof input.engineStrategy === "string" && VALID_STRATEGIES.has(input.engineStrategy)
    ? (input.engineStrategy as EngineStrategyId)
    : fallback.engineStrategy ?? "helli24-vaft";

  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : fallback.enabled,
    mode,
    whitelist,
    autoRecoveryEnabled: typeof input.autoRecoveryEnabled === "boolean" ? input.autoRecoveryEnabled : fallback.autoRecoveryEnabled,
    muteDuringAds: typeof input.muteDuringAds === "boolean" ? input.muteDuringAds : fallback.muteDuringAds,
    lowQualityDuringAds: typeof input.lowQualityDuringAds === "boolean" ? input.lowQualityDuringAds : fallback.lowQualityDuringAds,
    diagnosticMode: typeof input.diagnosticMode === "boolean" ? input.diagnosticMode : fallback.diagnosticMode,
    proxyEnabled: typeof input.proxyEnabled === "boolean" ? input.proxyEnabled : fallback.proxyEnabled,
    proxyUrl: typeof input.proxyUrl === "string" ? input.proxyUrl.trim().slice(0, 512) : fallback.proxyUrl,
    engineStrategy
  };
}
