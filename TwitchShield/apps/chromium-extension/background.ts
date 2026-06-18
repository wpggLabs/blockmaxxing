import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { DEFAULT_SETTINGS, ProtectionMode } from "../../packages/core/src/types.js";
import { getDeclarativeRules } from "../../packages/rules/src/dynamic-rules.js";

/**
 * TwitchShield - Background Service Worker
 */

// Initialize extension state and declarative rules
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("TwitchShield installed/updated:", details.reason);

  const settings = await TwitchShieldStorage.getSettings();
  if (!settings) {
    await TwitchShieldStorage.saveSettings(DEFAULT_SETTINGS);
  }

  await updateDeclarativeRules();
  await TwitchShieldStorage.appendDiagnostic(
    "System",
    "recovery_action",
    `TwitchShield initialized in ${settings?.mode || ProtectionMode.BALANCED} mode.`
  );
});

// Watch for messaging from Content Script & Popup UI
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "updateSettings") {
    TwitchShieldStorage.saveSettings(request.settings)
      .then(() => updateDeclarativeRules())
      .then(() => {
        sendResponse({ success: true });
        // Notify any active Twitch tabs of settings update
        chrome.tabs.query({ url: "*://*.twitch.tv/*" }, (tabs) => {
          tabs.forEach((tab) => {
            if (tab.id) {
              chrome.tabs.sendMessage(tab.id, { action: "syncSettings", settings: request.settings });
            }
          });
        });
      });
    return true; // Keep message channel open for async response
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

/**
 * Configure declarative net request rules based on current protection levels
 */
async function updateDeclarativeRules() {
  const settings = await TwitchShieldStorage.getSettings();
  const rules = getDeclarativeRules();

  const ruleIdsToRemove = rules.map((r) => r.id);

  if (settings.enabled && settings.mode !== ProtectionMode.COMPATIBILITY) {
    // Convert rules to declarative net request schema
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
    // If disabled or in compatibility mode, bypass blocking rules
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove
    });
  }
}
