import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import {
  isTrustedAdBlockedSignal,
  isTrustedExtensionPageSender,
  sanitizeSettings
} from "../../packages/core/src/ad-blocked-signal.js";
import { isObservationDisabled } from "../../packages/core/src/observation.js";
import { installProxyEngine } from "../../packages/core/src/proxy-engine.js";
import { normalizeProxyUrl } from "../../packages/core/src/proxy.js";
import { parseTwitchRouteFromUrl } from "../../packages/core/src/routes.js";
import { resolveStrategy } from "../../packages/core/src/strategies.js";

import { BrowserTarget } from "../../packages/core/src/types.js";

declare const __BROWSER_TARGET__: BrowserTarget;

const fallbackTabCounts = new Map<number, number>();
let badgeQueue: Promise<void> = Promise.resolve();

interface OptionalDataCollectionPermissions {
  permissions?: {
    contains?: (query: { data_collection?: string[] }) => Promise<boolean>;
  };
}

function getSessionStorage(): chrome.storage.StorageArea | null {
  return typeof chrome !== "undefined" && chrome.storage?.session ? chrome.storage.session : null;
}

async function readTabCounts(): Promise<Record<string, number>> {
  const session = getSessionStorage();
  if (session) {
    try {
      const result = await session.get("tabAdCounts");
      const raw = result.tabAdCounts;
      if (raw && typeof raw === "object") {
        return { ...(raw as Record<string, number>) };
      }
      return {};
    } catch {
      // Fall back to in-memory map if session storage is unavailable.
    }
  }
  const copy: Record<string, number> = {};
  for (const [k, v] of fallbackTabCounts.entries()) copy[String(k)] = v;
  return copy;
}

async function writeTabCounts(counts: Record<string, number>): Promise<void> {
  const session = getSessionStorage();
  if (session) {
    try {
      await session.set({ tabAdCounts: counts });
      return;
    } catch {
      // Fall back to in-memory map.
    }
  }
  fallbackTabCounts.clear();
  for (const [k, v] of Object.entries(counts)) {
    const id = Number(k);
    if (Number.isInteger(id)) fallbackTabCounts.set(id, v);
  }
}

function paintBadge(tabId: number, count: number): void {
  const text = count <= 0 ? "" : count > 999 ? "999+" : String(count);
  try {
    void chrome.action.setBadgeText({ tabId, text });
  } catch {
    // Tab may have closed; ignore.
  }
}

function enqueueBadgeMutation(fn: () => Promise<void>): Promise<void> {
  const task = badgeQueue.then(fn);
  badgeQueue = task.catch(() => undefined);
  return task;
}

async function hasProxyDataConsentIfRequired(): Promise<boolean> {
  // Chrome 149+ exposes `globalThis.browser`, which rejects Firefox's `data_collection` key.
  if (__BROWSER_TARGET__ !== "firefox") {
    return true;
  }
  const browserApi = (globalThis as unknown as { browser?: OptionalDataCollectionPermissions }).browser;
  if (typeof browserApi?.permissions?.contains !== "function") {
    return true;
  }
  try {
    return await browserApi.permissions.contains({ data_collection: ["websiteActivity"] });
  } catch {
    return false;
  }
}

async function injectEngineForSender(sender: chrome.runtime.MessageSender): Promise<{ injected: boolean; reason: string }> {
  const tabId = sender.tab?.id;
  if (typeof tabId !== "number" || !sender.url) {
    return { injected: false, reason: "invalid_sender" };
  }
  const route = parseTwitchRouteFromUrl(sender.url);
  if (!route) {
    return { injected: false, reason: "unsupported_url" };
  }
  if (route.isClipEditor) {
    return { injected: false, reason: "clip_editor" };
  }

  const settings = await TwitchShieldStorage.getSettings();
  if (isObservationDisabled(settings, route.channel)) {
    return { injected: false, reason: "disabled" };
  }

  const frameIds = typeof sender.frameId === "number" ? [sender.frameId] : [0];
  const target: chrome.scripting.InjectionTarget = { tabId, frameIds };

  if (settings.proxyEnabled) {
    const normalizedProxy = normalizeProxyUrl(settings.proxyUrl);
    if (!normalizedProxy) {
      return { injected: false, reason: "invalid_proxy_url" };
    }
    const consentGranted = await hasProxyDataConsentIfRequired();
    if (!consentGranted) {
      return { injected: false, reason: "proxy_consent_required" };
    }
    await chrome.scripting.executeScript({
      target,
      world: "MAIN",
      injectImmediately: true,
      func: installProxyEngine,
      args: [normalizedProxy]
    });
    return { injected: true, reason: "proxy" };
  }

  const strategy = resolveStrategy(settings.engineStrategy);
  await chrome.scripting.executeScript({
    target,
    world: "MAIN",
    injectImmediately: true,
    files: [strategy.vendorFile]
  });
  return { injected: true, reason: strategy.id };
}

function initBadgeStyle(): void {
  void chrome.action.setBadgeBackgroundColor({ color: "#9146ff" });
  void chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
}
initBadgeStyle();

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  // Reset the per-tab count when the tab starts navigating or reloading.
  if (changeInfo.status === "loading") {
    void enqueueBadgeMutation(async () => {
      const counts = await readTabCounts();
      if (String(tabId) in counts) {
        delete counts[String(tabId)];
        await writeTabCounts(counts);
      }
      paintBadge(tabId, 0);
    });
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void enqueueBadgeMutation(async () => {
    const counts = await readTabCounts();
    if (String(tabId) in counts) {
      delete counts[String(tabId)];
      await writeTabCounts(counts);
    }
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (!request || typeof request !== "object") {
    return false;
  }

  if (request.action === "updateSettings") {
    const extensionBaseUrl = chrome.runtime.getURL("");
    if (!isTrustedExtensionPageSender(sender, chrome.runtime.id, extensionBaseUrl)) {
      sendResponse({ success: false, error: "unauthorized_sender" });
      return false;
    }
    void (async () => {
      const current = await TwitchShieldStorage.getSettings();
      const sanitized = sanitizeSettings(request.settings, current);
      await TwitchShieldStorage.saveSettings(sanitized);
      const tabs = await chrome.tabs.query({ url: "*://*.twitch.tv/*" });
      await Promise.all(
        tabs
          .filter((tab) => typeof tab.id === "number")
          .map((tab) =>
            chrome.tabs.sendMessage(tab.id!, {
              action: "syncSettings",
              settings: sanitized
            }).catch(() => undefined)
          )
      );
      sendResponse({ success: true });
    })();
    return true;
  }

  if (request.action === "recordDiagnostic") {
    const extensionBaseUrl = chrome.runtime.getURL("");
    if (
      !isTrustedAdBlockedSignal(sender, chrome.runtime.id) &&
      !isTrustedExtensionPageSender(sender, chrome.runtime.id, extensionBaseUrl)
    ) {
      sendResponse({ success: false, error: "unauthorized_sender" });
      return false;
    }
    void TwitchShieldStorage.appendDiagnostic(request.event).then((event) =>
      sendResponse({ success: true, event })
    );
    return true;
  }

  if (request.action === "requestEngineInjection") {
    if (!isTrustedAdBlockedSignal(sender, chrome.runtime.id)) {
      sendResponse({ injected: false, reason: "unauthorized_sender" });
      return false;
    }
    void injectEngineForSender(sender)
      .then((result) => sendResponse(result))
      .catch(() => sendResponse({ injected: false, reason: "injection_error" }));
    return true;
  }

  if (request.action === "adBlocked") {
    if (!isTrustedAdBlockedSignal(sender, chrome.runtime.id)) {
      sendResponse({ success: false });
      return false;
    }
    const tabId = sender.tab?.id;
    void (async () => {
      if (typeof tabId === "number") {
        await enqueueBadgeMutation(async () => {
          const counts = await readTabCounts();
          const key = String(tabId);
          const nextTabTotal = (typeof counts[key] === "number" ? counts[key] : 0) + 1;
          counts[key] = nextTabTotal;
          await writeTabCounts(counts);
          paintBadge(tabId, nextTabTotal);
        });
      }
      const total = await TwitchShieldStorage.incrementAdsBlocked();
      await TwitchShieldStorage.appendDiagnostic({
        eventType: "ad_ui_signal_detected",
        browserTarget: request.browserTarget ?? "unknown",
        pageCategory: request.pageCategory ?? "unknown",
        channel: request.channel,
        status: `Ad-block engine reported a reload signal. Total signals: ${total}.`
      });
      sendResponse({ success: true, total });
    })();
    return true;
  }

  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  void TwitchShieldStorage.getSettings().then((settings) => TwitchShieldStorage.saveSettings(settings));
});
