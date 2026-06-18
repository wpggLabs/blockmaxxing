import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { ExtensionSettings, DEFAULT_SETTINGS } from "../../packages/core/src/types.js";

/**
 * TwitchShield - Content Script
 */

let settings: ExtensionSettings = DEFAULT_SETTINGS;
let activeChannel = "unknown";
let isAdActive = false;
let originalVolume = 0.5;

// Load settings locally at start
async function initContentScript() {
  settings = await TwitchShieldStorage.getSettings();
  resolveChannelName();
  setupObserver();
  setupRecoveryLoop();
  injectMainWorldIntercept();
  
  // Log local diagnostic event
  sendLog("method_attempted", "TwitchShield content monitors injected successfully on Twitch player page context.");
}

// Extract channel name from URL (e.g. www.twitch.tv/ninja -> ninja)
function resolveChannelName() {
  const path = window.location.pathname;
  const parts = path.split("/").filter((p) => p.length > 0);
  if (parts.length > 0 && !["directory", "videos", "u", "search", "moderator", "popout"].includes(parts[0])) {
    activeChannel = parts[0].toLowerCase();
  }
}

// Send event metrics to background for diagnostic storage
function sendLog(eventType: string, details: string, duration?: number) {
  if (!settings.enabled || !settings.diagnosticMode) return;
  
  chrome.runtime.sendMessage({
    action: "logEvent",
    channel: activeChannel,
    eventType,
    details,
    duration
  }, () => {
    // Ignore error if background is pending
    if (chrome.runtime.lastError) {
      // Background context asleep or non-responsive, fallback silently
    }
  });
}

// Watch for Twitch HTML tree adjustments to identify inserted ad states
function setupObserver() {
  const observer = new MutationObserver(() => {
    if (!settings.enabled) return;

    // Check if user has whitelisted this channel
    if (settings.whitelist.map(c => c.toLowerCase()).includes(activeChannel)) {
      return; // Permitted to bypass
    }

    const videoElement = document.querySelector("video");
    if (!videoElement) return;

    // Twitch marks ads with specific container attributes and overlay banners
    const adIndicator = document.querySelector('[data-a-target="video-ad-label"], [data-a-target="player-overlay-advertisement"]');
    
    if (adIndicator && !isAdActive) {
      // Ad started
      isAdActive = true;
      originalVolume = videoElement.volume;
      sendLog("ad_detected", "Commercial block detected on Twitch stream feed.");

      if (settings.muteDuringAds) {
        videoElement.muted = true;
        sendLog("method_attempted", "Auto-muted audio stream to prevent commercial noise.");
      }
    } else if (!adIndicator && isAdActive) {
      // Ad ended
      isAdActive = false;
      if (settings.muteDuringAds && videoElement.muted) {
        videoElement.muted = false;
        videoElement.volume = originalVolume;
        sendLog("success", "Commercial block completed. Restored default volume levels.");
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
}

// Monitor for stalled players (e.g. frozen video or 3000 error)
function setupRecoveryLoop() {
  setInterval(() => {
    if (!settings.enabled || !settings.autoRecoveryEnabled) return;

    const videoElement = document.querySelector("video");
    if (!videoElement) return;

    // If the stream is playing but stalled/buffered for too long, reload player
    if (videoElement.readyState < 2 && !videoElement.paused && isAdActive) {
      sendLog("playback_stalled", "Twitch stream player stalled during commercial block. Initiating auto-recovery...");
      
      // Perform local recovery: reload stream engine by triggering source reload
      const prevSrc = videoElement.src;
      videoElement.src = "";
      videoElement.load();
      setTimeout(() => {
        videoElement.src = prevSrc;
        videoElement.play().then(() => {
          sendLog("recovery_action", "Stream source reloaded and playback successfully synchronized.");
        }).catch(() => {
          sendLog("failure", "Failed to force restart stream automatically.");
        });
      }, 500);
    }
  }, 4000);
}

// Injects interception capabilities into the MAIN window execution space
function injectMainWorldIntercept() {
  try {
    const script = document.createElement("script");
    script.textContent = `
      (function() {
        // Intercept native network requests for the Amazon Twitch Player
        const originFetch = window.fetch;
        window.fetch = async function(...args) {
          const url = typeof args[0] === 'string' ? args[0] : args[0].url;
          if (url && url.includes('usher.ttvnw.net/api/channel/hls/')) {
            // Strip ad tracker queries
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
    console.error("TwitchShield intercept script injection error:", e);
  }
}

// Message listener from extension action/options popup
chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "syncSettings") {
    settings = request.settings;
    resolveChannelName();
  }
});

// Run
initContentScript();
window.addEventListener("navigation", () => {
  resolveChannelName();
});
