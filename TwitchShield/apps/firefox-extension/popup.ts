import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { parseTwitchChannelFromUrl } from "../../packages/core/src/routes.js";
import { DEFAULT_SETTINGS, ExtensionSettings } from "../../packages/core/src/types.js";

/**
 * Popup controller.
 *
 * Reflects the real extension state: whether ad blocking is enabled, the number of
 * indicative engine signals (not individual ads), and the current channel's whitelist status.
 */

let settings: ExtensionSettings = { ...DEFAULT_SETTINGS };

const powerBtn = document.getElementById("power-button") as HTMLButtonElement;
const statusLabel = document.getElementById("status-label") as HTMLDivElement;
const statusDesc = document.getElementById("status-desc") as HTMLDivElement;
const blockedCount = document.getElementById("blocked-count") as HTMLDivElement;
const channelName = document.getElementById("channel-name") as HTMLSpanElement;
const btnWhitelist = document.getElementById("btn-whitelist") as HTMLButtonElement;
const btnOptions = document.getElementById("btn-options") as HTMLButtonElement;
const statusToast = document.getElementById("status-toast") as HTMLDivElement;
const logStream = document.getElementById("log-stream") as HTMLDivElement;
const logCountLabel = document.getElementById("log-count") as HTMLSpanElement;

let currentChannel: string | null = null;

async function initPopup(): Promise<void> {
  settings = await TwitchShieldStorage.getSettings();
  await resolveCurrentChannel();
  updateUIState();
  await loadStats();

  powerBtn.addEventListener("click", () => void togglePower());
  btnWhitelist.addEventListener("click", () => void toggleWhitelist());
  btnOptions.addEventListener("click", openOptions);
}

function updateUIState(): void {
  const on = settings.enabled;
  powerBtn.classList.toggle("active", on);
  powerBtn.setAttribute("aria-pressed", String(on));
  powerBtn.setAttribute("aria-label", on ? "Pause blocking" : "Enable blocking");
  statusLabel.textContent = on ? "Blocking Enabled" : "Blocking Paused";
  statusLabel.style.color = on ? "var(--accent-green)" : "var(--text-muted)";
  statusDesc.textContent = on
    ? "Enabled in settings; no ad block is confirmed. Reload tabs after changes."
    : "Paused in settings. Reload tabs after changes.";

  if (currentChannel) {
    channelName.textContent = currentChannel;
    const excluded = settings.whitelist.includes(currentChannel);
    btnWhitelist.textContent = excluded ? "Re-enable on this channel" : "Whitelist this channel";
    btnWhitelist.setAttribute("aria-pressed", String(excluded));
    btnWhitelist.disabled = false;
  } else {
    channelName.textContent = "—";
    btnWhitelist.textContent = "Open a channel to whitelist";
    btnWhitelist.setAttribute("aria-pressed", "false");
    btnWhitelist.disabled = true;
  }
}

async function togglePower(): Promise<void> {
  settings.enabled = !settings.enabled;
  updateUIState();
  await saveAndNotify();
  showToast(settings.enabled ? "Blocking enabled — reload open tabs to activate" : "Blocking paused — reload open tabs to stop engine");
}

async function toggleWhitelist(): Promise<void> {
  if (!currentChannel) return;
  if (settings.whitelist.includes(currentChannel)) {
    settings.whitelist = settings.whitelist.filter((item) => item !== currentChannel);
    showToast(`Removed ${currentChannel} from whitelist — reload this tab to apply`);
  } else {
    settings.whitelist.push(currentChannel);
    showToast(`${currentChannel} whitelisted — reload this tab to allow ads`);
  }
  updateUIState();
  await saveAndNotify();
}

function openOptions(): void {
  if (chrome.runtime.openOptionsPage) {
    void chrome.runtime.openOptionsPage();
  } else {
    window.open(chrome.runtime.getURL("options.html"));
  }
}

async function saveAndNotify(): Promise<void> {
  await TwitchShieldStorage.saveSettings(settings);
  void chrome.runtime.sendMessage({ action: "updateSettings", settings }, () => {
    void chrome.runtime.lastError;
  });
}

function resolveCurrentChannel(): Promise<void> {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url;
      currentChannel = url ? parseTwitchChannelFromUrl(url) : null;
      resolve();
    });
  });
}

async function loadStats(): Promise<void> {
  const [diagnostics, engineSignals] = await Promise.all([
    TwitchShieldStorage.getDiagnostics(),
    TwitchShieldStorage.getAdsBlocked()
  ]);
  blockedCount.textContent = String(engineSignals);

  logCountLabel.textContent = settings.diagnosticMode
    ? `${diagnostics.length} events`
    : diagnostics.length > 0
      ? `Diagnostics off (${diagnostics.length} saved)`
      : "Diagnostics off";
  logStream.replaceChildren();
  if (diagnostics.length === 0) {
    const empty = document.createElement("div");
    empty.className = "log-empty";
    empty.textContent = settings.diagnosticMode
      ? "No diagnostic events yet."
      : "Diagnostics are off. Enable them in Dashboard to record local activity.";
    logStream.appendChild(empty);
    return;
  }

  for (const event of diagnostics.slice(0, 30)) {
    const item = document.createElement("div");
    item.className = "log-item";
    const time = document.createElement("span");
    time.className = "log-time";
    time.textContent = new Date(event.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    const detail = document.createElement("span");
    detail.className = "log-detail";
    detail.textContent = event.status;
    const badge = document.createElement("span");
    badge.className = `log-badge ${event.eventType === "ad_ui_signal_detected" ? "badge-ad" : "badge-info"}`;
    badge.textContent = event.eventType.replace(/_/g, " ");
    item.append(time, detail, badge);
    logStream.appendChild(item);
  }
}

let toastTimer: number | undefined;
function showToast(message: string): void {
  statusToast.textContent = message;
  statusToast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => statusToast.classList.remove("visible"), 3000);
}

window.addEventListener("DOMContentLoaded", () => void initPopup());
