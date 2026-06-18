import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { DEFAULT_SETTINGS, ProtectionMode, ExtensionSettings } from "../../packages/core/src/types.js";

/**
 * TwitchShield - Popup Scripts
 */

let settings: ExtensionSettings = DEFAULT_SETTINGS;

const powerBtn = document.getElementById("power-button") as HTMLButtonElement;
const statusLabel = document.getElementById("status-label") as HTMLDivElement;
const toggleRecovery = document.getElementById("toggle-recovery") as HTMLInputElement;
const toggleMute = document.getElementById("toggle-mute") as HTMLInputElement;
const logStream = document.getElementById("log-stream") as HTMLDivElement;
const logCountLabel = document.getElementById("log-count") as HTMLSpanElement;

// Mode Pills
const modeCompat = document.getElementById("mode-compat") as HTMLButtonElement;
const modeBalanced = document.getElementById("mode-balanced") as HTMLButtonElement;
const modeAggro = document.getElementById("mode-aggro") as HTMLButtonElement;

// Nav buttons
const btnWhitelist = document.getElementById("btn-whitelist") as HTMLButtonElement;
const btnOptions = document.getElementById("btn-options") as HTMLButtonElement;

async function initPopup() {
  settings = await TwitchShieldStorage.getSettings();
  updateUIState();
  await loadLogs();

  // Install basic listeners
  powerBtn.addEventListener("click", togglePower);
  toggleRecovery.addEventListener("change", (e) => {
    settings.autoRecoveryEnabled = (e.target as HTMLInputElement).checked;
    saveAndNotify();
  });
  toggleMute.addEventListener("change", (e) => {
    settings.muteDuringAds = (e.target as HTMLInputElement).checked;
    saveAndNotify();
  });

  modeCompat.addEventListener("click", () => selectMode(ProtectionMode.COMPATIBILITY));
  modeBalanced.addEventListener("click", () => selectMode(ProtectionMode.BALANCED));
  modeAggro.addEventListener("click", () => selectMode(ProtectionMode.AGGRESSIVE));

  btnWhitelist.addEventListener("click", executeWhitelistAction);
  btnOptions.addEventListener("click", () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL("options.html"));
    }
  });
}

function updateUIState() {
  // Power Toggle
  if (settings.enabled) {
    powerBtn.classList.add("active");
    statusLabel.textContent = "Active Shield";
    statusLabel.style.color = "var(--accent-green)";
  } else {
    powerBtn.classList.remove("active");
    statusLabel.textContent = "Shield Paused";
    statusLabel.style.color = "var(--text-muted)";
  }

  // Checkboxes
  toggleRecovery.checked = settings.autoRecoveryEnabled;
  toggleMute.checked = settings.muteDuringAds;

  // Pills
  modeCompat.classList.remove("active");
  modeBalanced.classList.remove("active");
  modeAggro.classList.remove("active");

  if (settings.mode === ProtectionMode.COMPATIBILITY) modeCompat.classList.add("active");
  else if (settings.mode === ProtectionMode.BALANCED) modeBalanced.classList.add("active");
  else if (settings.mode === ProtectionMode.AGGRESSIVE) modeAggro.classList.add("active");
}

async function selectMode(mode: ProtectionMode) {
  settings.mode = mode;
  updateUIState();
  await saveAndNotify();
}

async function togglePower() {
  settings.enabled = !settings.enabled;
  updateUIState();
  await saveAndNotify();
}

async function saveAndNotify() {
  await TwitchShieldStorage.saveSettings(settings);
  // Dispatch setting changes to background worker
  chrome.runtime.sendMessage({
    action: "updateSettings",
    settings
  }, () => {
    if (chrome.runtime.lastError) {
      // background worker transiently asleep
    }
  });
}

async function executeWhitelistAction() {
  // Query active Twitch tab
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    const activeTab = tabs[0];
    if (!activeTab || !activeTab.url) {
      alert("Please navigate to a Twitch.tv stream to whitelist it.");
      return;
    }

    const url = new URL(activeTab.url);
    if (!url.hostname.includes("twitch.tv")) {
      alert("Not a Twitch stream tab.");
      return;
    }

    const pathParts = url.pathname.split("/").filter((x) => x.length > 0);
    if (pathParts.length === 0 || ["directory", "videos", "u", "search", "moderator"].includes(pathParts[0])) {
      alert("Please navigate to a live channel stream.");
      return;
    }

    const channelName = pathParts[0].toLowerCase();
    if (settings.whitelist.includes(channelName)) {
      settings.whitelist = settings.whitelist.filter((x) => x !== channelName);
      alert(`Removed ${channelName} from Whitelist.`);
    } else {
      settings.whitelist.push(channelName);
      alert(`Whitelisted ${channelName}. TwitchShield will skip ad-blocking on this channel.`);
    }

    await saveAndNotify();
  });
}

async function loadLogs() {
  const diagnostics = await TwitchShieldStorage.getDiagnostics();
  if (diagnostics.length === 0) {
    logCountLabel.textContent = "0 events";
    return;
  }

  logCountLabel.textContent = `${diagnostics.length} recorded`;
  logStream.replaceChildren();

  diagnostics.forEach((lg) => {
    const item = document.createElement("div");
    item.className = "log-item";

    const labelBadge = lg.eventType === "ad_detected" ? "badge-ad" :
                      lg.eventType === "success" ? "badge-success" : "badge-recovery";

    const shortTime = new Date(lg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const time = document.createElement("span");
    time.className = "log-time";
    time.textContent = `[${shortTime}] [${lg.channel}]`;
    const details = document.createElement("span");
    details.textContent = lg.details;
    const badge = document.createElement("span");
    badge.className = `log-badge ${labelBadge}`;
    badge.textContent = lg.eventType.replace("_", " ");
    item.append(time, details, badge);
    logStream.appendChild(item);
  });
}

window.addEventListener("DOMContentLoaded", initPopup);
