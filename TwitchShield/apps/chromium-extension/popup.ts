import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { DEFAULT_SETTINGS, ExtensionSettings } from "../../packages/core/src/types.js";

/**
 * Popup controller.
 *
 * Reflects the real extension state: whether ad blocking is enabled, the number of
 * indicative engine signals (not individual ads), and the current channel's whitelist status.
 * Every control reads and writes actual settings — nothing is hard-coded.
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
  statusLabel.textContent = on ? "Blocking Enabled" : "Blocking Paused";
  statusLabel.style.color = on ? "var(--accent-green)" : "var(--text-muted)";
  statusDesc.textContent = on
    ? "Enabled in settings; no ad block is confirmed. Reload tabs after changes."
    : "Paused in settings. Reload tabs after changes.";

  if (currentChannel) {
    channelName.textContent = currentChannel;
    const excluded = settings.whitelist.includes(currentChannel);
    btnWhitelist.textContent = excluded ? "Re-enable on this channel" : "Whitelist this channel";
    btnWhitelist.disabled = false;
  } else {
    channelName.textContent = "—";
    btnWhitelist.textContent = "Open a channel to whitelist";
    btnWhitelist.disabled = true;
  }
}

async function togglePower(): Promise<void> {
  settings.enabled = !settings.enabled;
  updateUIState();
  await saveAndNotify();
  showToast(settings.enabled ? "Blocking enabled" : "Blocking paused");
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
    void chrome.runtime.lastError; // Background worker may be asleep; safe to ignore.
  });
}

function resolveCurrentChannel(): Promise<void> {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url;
      if (!url) return resolve();
      try {
        const parsed = new URL(url);
        if (!parsed.hostname.endsWith("twitch.tv")) return resolve();
        const parts = parsed.pathname.split("/").filter(Boolean);
        const reserved = ["directory", "videos", "u", "search", "moderator", "settings", "subscriptions"];
        if (parts.length === 1 && !reserved.includes(parts[0]) && /^[a-z0-9_]{1,25}$/i.test(parts[0])) {
          currentChannel = parts[0].toLowerCase();
        }
      } catch {
        // Not a parseable URL; leave channel unresolved.
      }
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

  logCountLabel.textContent = settings.diagnosticMode ? `${diagnostics.length} events` : "Diagnostics off";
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
  toastTimer = window.setTimeout(() => statusToast.classList.remove("visible"), 2600);
}

window.addEventListener("DOMContentLoaded", () => void initPopup());
