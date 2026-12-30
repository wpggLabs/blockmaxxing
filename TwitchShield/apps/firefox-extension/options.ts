import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { isAllowedProxyUrl } from "../../packages/core/src/proxy.js";
import { BrowserTarget, DEFAULT_SETTINGS, ExtensionSettings } from "../../packages/core/src/types.js";

declare const __BROWSER_TARGET__: BrowserTarget;

let settings: ExtensionSettings = { ...DEFAULT_SETTINGS };

const btnStatusToggle = document.getElementById("btn-status-toggle") as HTMLButtonElement;
const btnDiagnosticsToggle = document.getElementById("btn-diagnostics-toggle") as HTMLButtonElement;
const btnMuteToggle = document.getElementById("btn-mute-toggle") as HTMLButtonElement;
const btnProxyToggle = document.getElementById("btn-proxy-toggle") as HTMLButtonElement;
const inputProxyUrl = document.getElementById("input-proxy-url") as HTMLInputElement;
const proxyStatus = document.getElementById("proxy-status") as HTMLSpanElement;
const inputWhitelist = document.getElementById("input-whitelist") as HTMLInputElement;
const btnAddWhitelist = document.getElementById("btn-add-whitelist") as HTMLButtonElement;
const whitelistBox = document.getElementById("whitelist-box") as HTMLDivElement;
const diagExportArea = document.getElementById("diag-export-area") as HTMLTextAreaElement;
const btnRefreshLogs = document.getElementById("btn-refresh-logs") as HTMLButtonElement;
const btnDownloadLogs = document.getElementById("btn-download-logs") as HTMLButtonElement;
const btnClearLogs = document.getElementById("btn-clear-logs") as HTMLButtonElement;
const btnCopyReport = document.getElementById("btn-copy-report") as HTMLButtonElement;
const reportStatus = document.getElementById("report-status") as HTMLSpanElement;

interface OptionalDataConsentApi {
  permissions?: {
    request?: (query: { data_collection?: string[] }) => Promise<boolean>;
  };
}

async function requestFirefoxProxyDataConsent(): Promise<boolean> {
  // Chrome 149+ exposes `globalThis.browser`, which rejects Firefox's `data_collection` key.
  if (__BROWSER_TARGET__ !== "firefox") {
    return true;
  }
  const browserApi = (globalThis as unknown as { browser?: OptionalDataConsentApi }).browser;
  if (typeof browserApi?.permissions?.request !== "function") {
    return true;
  }
  try {
    return await browserApi.permissions.request({ data_collection: ["websiteActivity"] });
  } catch {
    return false;
  }
}

async function initOptions(): Promise<void> {
  settings = await TwitchShieldStorage.getSettings();
  renderSettings();
  renderWhitelist();
  await refreshDiagnosticArea();

  btnStatusToggle.addEventListener("click", () => {
    settings.enabled = !settings.enabled;
    void saveAndPublish();
  });
  btnDiagnosticsToggle.addEventListener("click", () => {
    settings.diagnosticMode = !settings.diagnosticMode;
    void saveAndPublish();
  });
  btnMuteToggle.addEventListener("click", () => {
    settings.muteDuringAds = !settings.muteDuringAds;
    void saveAndPublish();
  });
  btnProxyToggle.addEventListener("click", () => {
    void toggleProxyMode();
  });
  inputProxyUrl.addEventListener("input", () => {
    const val = inputProxyUrl.value.trim();
    if (!val || isAllowedProxyUrl(val)) {
      proxyStatus.textContent = "";
    }
  });
  inputProxyUrl.addEventListener("change", () => {
    settings.proxyUrl = inputProxyUrl.value.trim();
    if (settings.proxyEnabled && !isAllowedProxyUrl(settings.proxyUrl)) settings.proxyEnabled = false;
    void saveAndPublish().then(() => {
      proxyStatus.textContent = settings.proxyUrl && !isAllowedProxyUrl(settings.proxyUrl)
        ? "Proxy URL rejected. Use an HTTPS URL without credentials, query strings, or fragments."
        : "";
    });
  });
  btnAddWhitelist.addEventListener("click", addWhitelistChannel);
  inputWhitelist.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addWhitelistChannel();
  });
  btnRefreshLogs.addEventListener("click", () => void refreshDiagnosticArea());
  btnDownloadLogs.addEventListener("click", () => void downloadDiagnosticReport());
  btnClearLogs.addEventListener("click", () => void clearDiagnostics());
  btnCopyReport.addEventListener("click", () => void copyDebugReport());
}

async function toggleProxyMode(): Promise<void> {
  // Always read the live input value so users do not need to blur before clicking Enable (BM-13).
  settings.proxyUrl = inputProxyUrl.value.trim();

  if (settings.proxyEnabled) {
    settings.proxyEnabled = false;
    proxyStatus.textContent = "";
    await saveAndPublish();
    return;
  }

  if (!isAllowedProxyUrl(settings.proxyUrl)) {
    proxyStatus.textContent = "Use an HTTPS proxy URL without credentials, query strings, or fragments.";
    return;
  }

  const consented = await requestFirefoxProxyDataConsent();
  if (!consented) {
    proxyStatus.textContent = "Optional websiteActivity consent was not granted; proxy mode remains disabled.";
    return;
  }

  settings.proxyEnabled = true;
  proxyStatus.textContent = "";
  await saveAndPublish();
}

async function copyDebugReport(): Promise<void> {
  const [diagnostics, adsBlocked] = await Promise.all([
    TwitchShieldStorage.getDiagnostics(),
    TwitchShieldStorage.getAdsBlocked()
  ]);
  const version = typeof chrome !== "undefined" && chrome.runtime?.getManifest
    ? chrome.runtime.getManifest().version
    : "unknown";
  const report = {
    extensionVersion: version,
    browser: __BROWSER_TARGET__,
    userAgent: navigator.userAgent,
    settings: {
      enabled: settings.enabled,
      diagnosticMode: settings.diagnosticMode,
      muteDuringAds: settings.muteDuringAds,
      proxyEnabled: settings.proxyEnabled && isAllowedProxyUrl(settings.proxyUrl),
      whitelistCount: settings.whitelist.length
    },
    engineSignals: adsBlocked,
    recentDiagnostics: diagnostics.slice(0, 20)
  };
  try {
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    reportStatus.textContent = "Copied locally — review before sharing.";
  } catch {
    reportStatus.textContent = "Clipboard access denied. Download Diagnostic JSON above instead.";
  }
  window.setTimeout(() => (reportStatus.textContent = ""), 4500);
}

function renderSettings(): void {
  btnStatusToggle.textContent = settings.enabled ? "BLOCKING ENABLED" : "BLOCKING PAUSED";
  btnStatusToggle.setAttribute("aria-pressed", String(settings.enabled));
  btnStatusToggle.style.color = settings.enabled ? "#000000" : "var(--accent-red)";
  btnStatusToggle.style.backgroundColor = settings.enabled ? "var(--accent-green)" : "var(--bg-surface)";

  btnDiagnosticsToggle.textContent = settings.diagnosticMode ? "Enabled" : "Disabled";
  btnDiagnosticsToggle.setAttribute("aria-pressed", String(settings.diagnosticMode));
  btnDiagnosticsToggle.style.color = settings.diagnosticMode ? "var(--accent-green)" : "var(--text-muted)";
  btnDiagnosticsToggle.style.borderColor = settings.diagnosticMode ? "var(--accent-green)" : "var(--border-color)";

  btnMuteToggle.textContent = settings.muteDuringAds ? "Enabled" : "Disabled";
  btnMuteToggle.setAttribute("aria-pressed", String(settings.muteDuringAds));
  btnMuteToggle.style.color = settings.muteDuringAds ? "var(--accent-green)" : "var(--text-muted)";
  btnMuteToggle.style.borderColor = settings.muteDuringAds ? "var(--accent-green)" : "var(--border-color)";

  const proxyActive = settings.proxyEnabled && isAllowedProxyUrl(settings.proxyUrl);
  proxyStatus.textContent = settings.proxyUrl && !isAllowedProxyUrl(settings.proxyUrl)
    ? "Saved proxy URL is not allowed. Use an HTTPS URL without credentials, query strings, or fragments."
    : "";
  btnProxyToggle.textContent = proxyActive ? "Enabled" : "Disabled";
  btnProxyToggle.setAttribute("aria-pressed", String(proxyActive));
  btnProxyToggle.style.color = proxyActive ? "var(--accent-green)" : "var(--text-muted)";
  btnProxyToggle.style.borderColor = proxyActive ? "var(--accent-green)" : "var(--border-color)";
  if (document.activeElement !== inputProxyUrl) inputProxyUrl.value = settings.proxyUrl;
}

async function saveAndPublish(): Promise<void> {
  await TwitchShieldStorage.saveSettings(settings);
  renderSettings();
  await chrome.runtime.sendMessage({ action: "updateSettings", settings }).catch(() => undefined);
  await refreshDiagnosticArea();
}

function renderWhitelist(): void {
  whitelistBox.replaceChildren();
  if (settings.whitelist.length === 0) {
    const empty = document.createElement("div");
    empty.style.cssText = "text-align: center; color: var(--text-muted); padding: 20px;";
    empty.textContent = "No whitelisted channels";
    whitelistBox.appendChild(empty);
    return;
  }

  for (const channel of settings.whitelist) {
    const row = document.createElement("div");
    row.className = "list-item";
    const label = document.createElement("span");
    label.textContent = channel;
    const button = document.createElement("button");
    button.className = "remove-btn";
    button.type = "button";
    button.setAttribute("aria-label", `Remove ${channel} from whitelist`);
    button.textContent = "Remove";
    button.addEventListener("click", () => {
      settings.whitelist = settings.whitelist.filter((item) => item !== channel);
      void saveAndPublish().then(renderWhitelist);
    });
    row.append(label, button);
    whitelistBox.appendChild(row);
  }
}

function addWhitelistChannel(): void {
  const channel = inputWhitelist.value.trim().toLowerCase();
  if (!/^[a-z0-9_]{1,25}$/.test(channel) || settings.whitelist.includes(channel)) return;
  settings.whitelist.push(channel);
  inputWhitelist.value = "";
  void saveAndPublish().then(renderWhitelist);
}

async function refreshDiagnosticArea(): Promise<void> {
  diagExportArea.value = JSON.stringify(await TwitchShieldStorage.getDiagnostics(), null, 2);
}

async function downloadDiagnosticReport(): Promise<void> {
  await TwitchShieldStorage.appendDiagnostic({
    eventType: "diagnostic_export_requested",
    browserTarget: __BROWSER_TARGET__,
    pageCategory: "unknown",
    status: "User requested a local diagnostic export."
  });
  await refreshDiagnosticArea();
  const blob = new Blob([diagExportArea.value], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `blockmaxxing-diagnostics-${Date.now()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function clearDiagnostics(): Promise<void> {
  await TwitchShieldStorage.clearDiagnostics();
  await refreshDiagnosticArea();
}

window.addEventListener("DOMContentLoaded", () => void initOptions());
