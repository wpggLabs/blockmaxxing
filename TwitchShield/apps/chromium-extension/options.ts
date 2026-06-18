import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { DEFAULT_SETTINGS, ExtensionSettings } from "../../packages/core/src/types.js";

/**
 * TwitchShield - Options & Diagnostics Dashboard TS
 */

let settings: ExtensionSettings = DEFAULT_SETTINGS;

const btnStatusToggle = document.getElementById("btn-status-toggle") as HTMLButtonElement;
const btnMuteToggle = document.getElementById("btn-mute-toggle") as HTMLButtonElement;
const btnRecoverToggle = document.getElementById("btn-recover-toggle") as HTMLButtonElement;
const btnQualityToggle = document.getElementById("btn-quality-toggle") as HTMLButtonElement;

const inputWhitelist = document.getElementById("input-whitelist") as HTMLInputElement;
const btnAddWhitelist = document.getElementById("btn-add-whitelist") as HTMLButtonElement;
const whitelistBox = document.getElementById("whitelist-box") as HTMLDivElement;

const diagExportArea = document.getElementById("diag-export-area") as HTMLTextAreaElement;
const btnRefreshLogs = document.getElementById("btn-refresh-logs") as HTMLButtonElement;
const btnDownloadLogs = document.getElementById("btn-download-logs") as HTMLButtonElement;
const btnClearLogs = document.getElementById("btn-clear-logs") as HTMLButtonElement;

async function initOptions() {
  settings = await TwitchShieldStorage.getSettings();
  renderSettings();
  renderWhitelist();
  await refreshDiagnosticArea();

  // Button Action Bindings
  btnStatusToggle.addEventListener("click", () => {
    settings.enabled = !settings.enabled;
    saveAndPublish();
  });

  btnMuteToggle.addEventListener("click", () => {
    settings.muteDuringAds = !settings.muteDuringAds;
    saveAndPublish();
  });

  btnRecoverToggle.addEventListener("click", () => {
    settings.autoRecoveryEnabled = !settings.autoRecoveryEnabled;
    saveAndPublish();
  });

  btnQualityToggle.addEventListener("click", () => {
    settings.lowQualityDuringAds = !settings.lowQualityDuringAds;
    saveAndPublish();
  });

  btnAddWhitelist.addEventListener("click", addWhitelistChannel);
  inputWhitelist.addEventListener("keypress", (e) => {
    if (e.key === "Enter") addWhitelistChannel();
  });

  btnRefreshLogs.addEventListener("click", refreshDiagnosticArea);
  btnDownloadLogs.addEventListener("click", downloadDiagnosticReport);
  btnClearLogs.addEventListener("click", clearLocalCache);
}

function renderSettings() {
  // Global shield toggle styling
  if (settings.enabled) {
    btnStatusToggle.textContent = "SHIELD ACTIVE";
    btnStatusToggle.style.backgroundColor = "var(--accent-green)";
    btnStatusToggle.style.color = "black";
  } else {
    btnStatusToggle.textContent = "SHIELD SUSPENDED";
    btnStatusToggle.style.backgroundColor = "var(--bg-surface)";
    btnStatusToggle.style.color = "var(--accent-red)";
  }

  // Sub options buttons
  updateToggleStyle(btnMuteToggle, settings.muteDuringAds);
  updateToggleStyle(btnRecoverToggle, settings.autoRecoveryEnabled);
  updateToggleStyle(btnQualityToggle, settings.lowQualityDuringAds);
}

function updateToggleStyle(element: HTMLButtonElement, active: boolean) {
  if (active) {
    element.textContent = "Enabled";
    element.style.color = "var(--accent-green)";
    element.style.borderColor = "var(--accent-green)";
  } else {
    element.textContent = "Disabled";
    element.style.color = "var(--text-muted)";
    element.style.borderColor = "var(--border-color)";
  }
}

async function saveAndPublish() {
  await TwitchShieldStorage.saveSettings(settings);
  renderSettings();
  chrome.runtime.sendMessage({ action: "updateSettings", settings }, () => {
    if (chrome.runtime.lastError) {
      // background script asleep
    }
  });
  await refreshDiagnosticArea();
}

function renderWhitelist() {
  whitelistBox.replaceChildren();
  if (settings.whitelist.length === 0) {
    const empty = document.createElement("div");
    empty.style.cssText = "text-align: center; color: var(--text-muted); padding: 20px;";
    empty.textContent = "No whitelisted channels defined";
    whitelistBox.appendChild(empty);
    return;
  }

  settings.whitelist.forEach((channel) => {
    const row = document.createElement("div");
    row.className = "list-item";
    const label = document.createElement("span");
    label.textContent = channel;
    const button = document.createElement("button");
    button.className = "remove-btn";
    button.dataset.channel = channel;
    button.textContent = "Remove";
    row.append(label, button);
    whitelistBox.appendChild(row);
  });

  // Bind clicks dynamically
  whitelistBox.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const targetChannel = (e.target as HTMLButtonElement).getAttribute("data-channel");
      if (targetChannel) {
        settings.whitelist = settings.whitelist.filter((c) => c !== targetChannel);
        saveAndPublish().then(() => renderWhitelist());
      }
    });
  });
}

function addWhitelistChannel() {
  const input = inputWhitelist.value.trim().toLowerCase();
  if (!input) return;

  if (settings.whitelist.includes(input)) {
    alert("Channel is already on whitelist.");
    return;
  }

  settings.whitelist.push(input);
  inputWhitelist.value = "";
  saveAndPublish().then(() => renderWhitelist());
}

async function refreshDiagnosticArea() {
  const diagnostics = await TwitchShieldStorage.getDiagnostics();
  const manifestData = {
    settings,
    totalLogCount: diagnostics.length,
    recordedLogs: diagnostics
  };
  diagExportArea.value = JSON.stringify(manifestData, null, 2);
}

function downloadDiagnosticReport() {
  const content = diagExportArea.value;
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `twitchshield-diagnostics-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function clearLocalCache() {
  if (confirm("Are you sure you want to clear all local settings, rules caches, and logged diagnostics? This is irreversible.")) {
    await TwitchShieldStorage.clearData();
    settings = { ...DEFAULT_SETTINGS };
    await saveAndPublish();
    renderWhitelist();
    await refreshDiagnosticArea();
    alert("All TwitchShield local state caches emptied.");
  }
}

window.addEventListener("DOMContentLoaded", initOptions);
