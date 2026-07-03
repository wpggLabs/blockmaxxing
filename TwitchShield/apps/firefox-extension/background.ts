import { TwitchShieldStorage } from "../../packages/core/src/storage.js";

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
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
});
