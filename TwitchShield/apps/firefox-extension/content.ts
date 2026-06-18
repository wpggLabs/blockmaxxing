import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { ExtensionSettings, DEFAULT_SETTINGS } from "../../packages/core/src/types.js";

/**
 * TwitchShield - Firefox Content Script
 */

let settings: ExtensionSettings = DEFAULT_SETTINGS;
let activeChannel = "unknown";
let isAdActive = false;
let originalVolume = 0.5;

async function initContentScript() {
  settings = await TwitchShieldStorage.getSettings();
  resolveChannelName();
  setupObserver();
  setupRecoveryLoop();
  injectMainWorldIntercept();
  sendLog("method_attempted", "TwitchShield monitors launched in Firefox context.");
}

function resolveChannelName() {
  const path = window.location.pathname;
  const parts = path.split("/").filter((p) => p.length > 0);
  if (parts.length > 0 && !["directory", "videos", "u", "search", "moderator", "popout"].includes(parts[0])) {
    activeChannel = parts[0].toLowerCase();
  }
}

function sendLog(eventType: string, details: string, duration?: number) {
  if (!settings.enabled || !settings.diagnosticMode) return;
  
  chrome.runtime.sendMessage({
    action: "logEvent",
    channel: activeChannel,
    eventType,
    details,
    duration
  }, () => {
    if (chrome.runtime.lastError) {
      // Background worker inactive
    }
  });
}

function setupObserver() {
  const observer = new MutationObserver(() => {
    if (!settings.enabled) return;
    if (settings.whitelist.map(c => c.toLowerCase()).includes(activeChannel)) return;

    const videoElement = document.querySelector("video");
    if (!videoElement) return;

    const adIndicator = document.querySelector('[data-a-target="video-ad-label"], [data-a-target="player-overlay-advertisement"]');
    
    if (adIndicator && !isAdActive) {
      isAdActive = true;
      originalVolume = videoElement.volume;
      sendLog("ad_detected", "Commercial block detected on Firefox stream tab.");

      if (settings.muteDuringAds) {
        videoElement.muted = true;
        sendLog("method_attempted", "Auto-muted audio stream to prevent commercial noise.");
      }
    } else if (!adIndicator && isAdActive) {
      isAdActive = false;
      if (settings.muteDuringAds && videoElement.muted) {
        videoElement.muted = false;
        videoElement.volume = originalVolume;
        sendLog("success", "Commercial block completed. Restored volume levels.");
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
}

function setupRecoveryLoop() {
  setInterval(() => {
    if (!settings.enabled || !settings.autoRecoveryEnabled) return;

    const videoElement = document.querySelector("video");
    if (!videoElement) return;

    if (videoElement.readyState < 2 && !videoElement.paused && isAdActive) {
      sendLog("playback_stalled", "Twitch stream player stalled during ad; requesting restoration feed.");
      const prevSrc = videoElement.src;
      videoElement.src = "";
      videoElement.load();
      setTimeout(() => {
        videoElement.src = prevSrc;
        videoElement.play().then(() => {
          sendLog("recovery_action", "Firefox playback stream reloaded successfully.");
        }).catch(() => {
          sendLog("failure", "Failed to force restart Firefox play engine.");
        });
      }, 500);
    }
  }, 4000);
}

function injectMainWorldIntercept() {
  try {
    const script = document.createElement("script");
    script.textContent = `
      (function() {
        const originFetch = window.fetch;
        window.fetch = async function(...args) {
          const url = typeof args[0] === 'string' ? args[0] : args[0].url;
          if (url && url.includes('usher.ttvnw.net/api/channel/hls/')) {
            const cleanUrl = url.replace(/&ad_support=true/, '&ad_support=false&player_banner=false');
            if (args[0].url) args[0].url = cleanUrl;
            else args[0] = cleanUrl;
          }
          return originFetch.apply(this, args);
        };
      })();
    `;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
  } catch (e) {
    console.error("TwitchShield Firefox intercept inject error:", e);
  }
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "syncSettings") {
    settings = request.settings;
    resolveChannelName();
  }
});

initContentScript();
window.addEventListener("navigation", () => {
  resolveChannelName();
});
