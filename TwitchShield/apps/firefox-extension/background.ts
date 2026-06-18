import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { DEFAULT_SETTINGS, ProtectionMode } from "../../packages/core/src/types.js";
import { getDeclarativeRules } from "../../packages/rules/src/dynamic-rules.js";

/**
 * TwitchShield - Firefox Background Script (MV3 compatible)
 */

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("TwitchShield Firefox onInstalled:", details.reason);
  const settings = await TwitchShieldStorage.getSettings();
  if (!settings) {
    await TwitchShieldStorage.saveSettings(DEFAULT_SETTINGS);
  }
  await updateFirefoxRules();
  await TwitchShieldStorage.appendDiagnostic(
    "FirefoxSystem",
    "recovery_action",
    `TwitchShield initialized on Firefox context.`
  );
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "updateSettings") {
    TwitchShieldStorage.saveSettings(request.settings)
      .then(() => updateFirefoxRules())
      .then(() => {
        sendResponse({ success: true });
        chrome.tabs.query({ url: "*://*.twitch.tv/*" }, (tabs) => {
          tabs.forEach((tab) => {
            if (tab.id) {
              chrome.tabs.sendMessage(tab.id, { action: "syncSettings", settings: request.settings });
            }
          });
        });
      });
    return true; 
  }

  if (request.action === "logEvent") {
    const { channel, eventType, details, duration } = request;
    TwitchShieldStorage.appendDiagnostic(channel, eventType, details, duration)
      .then((log) => {
        sendResponse({ success: true, log });
      });
    return true;
  }
});

async function updateFirefoxRules() {
  const settings = await TwitchShieldStorage.getSettings();
  const rules = getDeclarativeRules();
  const ruleIdsToRemove = rules.map((r) => r.id);

  if (settings.enabled && settings.mode !== ProtectionMode.COMPATIBILITY) {
    const activeRules: chrome.declarativeNetRequest.Rule[] = rules.map((r) => ({
      id: r.id,
      priority: r.priority,
      action: { type: "block" as chrome.declarativeNetRequest.RuleActionType },
      condition: {
        urlFilter: r.urlFilter,
        resourceTypes: r.resourceTypes as any
      }
    }));

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove,
      addRules: activeRules
    });
  } else {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove
    });
  }
}
