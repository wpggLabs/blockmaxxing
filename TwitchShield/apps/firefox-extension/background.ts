import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { isTrustedAdBlockedSignal } from "../../packages/core/src/ad-blocked-signal.js";

// Per-tab best-effort engine-signal counts drive the toolbar badge (not an exact ad count).
const tabAdCounts = new Map<number, number>();

function paintBadge(tabId: number, count: number): void {
  const text = count <= 0 ? "" : count > 999 ? "999+" : String(count);
  try {
    void chrome.action.setBadgeText({ tabId, text });
  } catch {
    // Tab may have closed; ignore.
  }
}

function initBadgeStyle(): void {
  void chrome.action.setBadgeBackgroundColor({ color: "#9146ff" });
  void chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
}
initBadgeStyle();

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  // Reset the per-tab count when the tab starts navigating or reloading.
  if (changeInfo.status === "loading") {
    tabAdCounts.delete(tabId);
    paintBadge(tabId, 0);
  }
});
chrome.tabs.onRemoved.addListener((tabId) => tabAdCounts.delete(tabId));

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "updateSettings") {
    void TwitchShieldStorage.saveSettings(request.settings).then(async () => {
      const tabs = await chrome.tabs.query({ url: "*://*.twitch.tv/*" });
      await Promise.all(tabs.filter((tab) => tab.id).map((tab) => chrome.tabs.sendMessage(tab.id!, {
        action: "syncSettings",
        settings: request.settings
      }).catch(() => undefined)));
      sendResponse({ success: true });
    });
    return true;
  }

  if (request.action === "recordDiagnostic") {
    void TwitchShieldStorage.appendDiagnostic(request.event).then((event) => sendResponse({ success: true, event }));
    return true;
  }

  if (request.action === "adBlocked") {
    if (!isTrustedAdBlockedSignal(sender, chrome.runtime.id)) {
      sendResponse({ success: false });
      return false;
    }
    const tabId = sender.tab?.id;
    if (typeof tabId === "number") {
      const tabTotal = (tabAdCounts.get(tabId) ?? 0) + 1;
      tabAdCounts.set(tabId, tabTotal);
      paintBadge(tabId, tabTotal);
    }
    void (async () => {
      const total = await TwitchShieldStorage.incrementAdsBlocked();
      await TwitchShieldStorage.appendDiagnostic({
        eventType: "ad_ui_signal_detected",
        browserTarget: request.browserTarget ?? "unknown",
        pageCategory: request.pageCategory ?? "unknown",
        channel: request.channel,
        status: `Ad-block engine reported an event. Total signals: ${total}.`
      });
      sendResponse({ success: true, total });
    })();
    return true;
  }
});

chrome.runtime.onInstalled.addListener(() => {
  // Ensure default settings exist so ad blocking is active immediately after install.
  void TwitchShieldStorage.getSettings().then((settings) => TwitchShieldStorage.saveSettings(settings));
});
