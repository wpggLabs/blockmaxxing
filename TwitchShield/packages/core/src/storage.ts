import {
  DEFAULT_SETTINGS,
  DIAGNOSTIC_EVENT_TYPES,
  DiagnosticEvent,
  DiagnosticEventInput,
  ExtensionSettings
} from "./types.js";
import { sanitizeSettings } from "./ad-blocked-signal.js";

const MAX_DIAGNOSTICS = 200;
const VALID_CHANNEL = /^[a-z0-9_]{1,25}$/;
const DIAGNOSTIC_CONSENT_VERSION = 1;
const LOCAL_DIAGNOSTIC_CONSENT_VERSION_KEY = "ts_diagnostic_consent_version";

// Serialize concurrent read-modify-write counter increments inside the current JS context (BM-07b).
let counterQueue: Promise<number> = Promise.resolve(0);

export class TwitchShieldStorage {
  private static isExtensionStorage(): boolean {
    return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
  }

  public static async getSettings(): Promise<ExtensionSettings> {
    if (this.isExtensionStorage()) {
      const result = await chrome.storage.local.get(["settings", "diagnosticConsentVersion"]);
      const settings = sanitizeSettings(result.settings, DEFAULT_SETTINGS);
      let needsSave = false;
      const needsConsentMigration = result.diagnosticConsentVersion !== DIAGNOSTIC_CONSENT_VERSION;
      if (needsConsentMigration) {
        // Before consent was versioned, `true` could be either the shipped default
        // or an explicit user choice. Conservatively reset only diagnostics once.
        settings.diagnosticMode = false;
        needsSave = true;
      }
      if (needsSave) {
        await chrome.storage.local.set({
          settings,
          diagnosticConsentVersion: DIAGNOSTIC_CONSENT_VERSION
        });
      }
      return settings;
    }
    if (typeof localStorage !== "undefined") {
      try {
        const settings = sanitizeSettings(JSON.parse(localStorage.getItem("ts_settings") || "{}"), DEFAULT_SETTINGS);
        let needsSave = false;
        const needsConsentMigration = localStorage.getItem(LOCAL_DIAGNOSTIC_CONSENT_VERSION_KEY) !== String(DIAGNOSTIC_CONSENT_VERSION);
        if (needsConsentMigration) {
          settings.diagnosticMode = false;
          needsSave = true;
        }
        if (needsSave) localStorage.setItem("ts_settings", JSON.stringify(settings));
        if (needsConsentMigration) {
          localStorage.setItem(LOCAL_DIAGNOSTIC_CONSENT_VERSION_KEY, String(DIAGNOSTIC_CONSENT_VERSION));
        }
        return settings;
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    }
    return { ...DEFAULT_SETTINGS };
  }

  public static async saveSettings(settings: ExtensionSettings): Promise<void> {
    const clean = sanitizeSettings(settings, DEFAULT_SETTINGS);
    if (this.isExtensionStorage()) {
      await chrome.storage.local.set({
        settings: clean,
        diagnosticConsentVersion: DIAGNOSTIC_CONSENT_VERSION
      });
    } else if (typeof localStorage !== "undefined") {
      localStorage.setItem("ts_settings", JSON.stringify(clean));
      localStorage.setItem(LOCAL_DIAGNOSTIC_CONSENT_VERSION_KEY, String(DIAGNOSTIC_CONSENT_VERSION));
    }
  }

  public static async getDiagnostics(): Promise<DiagnosticEvent[]> {
    if (this.isExtensionStorage()) {
      const result = await chrome.storage.local.get("diagnostics");
      return Array.isArray(result.diagnostics) ? result.diagnostics : [];
    }
    if (typeof localStorage !== "undefined") {
      try {
        const parsed = JSON.parse(localStorage.getItem("ts_diagnostics") || "[]");
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  public static async appendDiagnostic(input: DiagnosticEventInput): Promise<DiagnosticEvent | null> {
    const settings = await this.getSettings();
    if (!settings.diagnosticMode) return null;
    if (!DIAGNOSTIC_EVENT_TYPES.includes(input.eventType)) return null;

    const event: DiagnosticEvent = {
      timestamp: Date.now(),
      eventType: input.eventType,
      browserTarget: ["chromium", "firefox"].includes(input.browserTarget) ? input.browserTarget : "unknown",
      pageCategory: ["live", "VOD", "clip"].includes(input.pageCategory) ? input.pageCategory : "unknown",
      status: String(input.status).replace(/https?:\/\/\S+/gi, "[URL omitted]").slice(0, 160)
    };
    if (input.channel && VALID_CHANNEL.test(input.channel)) event.channel = input.channel;
    if (Number.isFinite(input.duration) && input.duration! >= 0) event.duration = Math.round(input.duration!);

    const diagnostics = await this.getDiagnostics();
    diagnostics.unshift(event);
    diagnostics.splice(MAX_DIAGNOSTICS);
    if (this.isExtensionStorage()) {
      await chrome.storage.local.set({ diagnostics });
    } else if (typeof localStorage !== "undefined") {
      localStorage.setItem("ts_diagnostics", JSON.stringify(diagnostics));
    }
    return event;
  }

  public static async getAdsBlocked(): Promise<number> {
    if (this.isExtensionStorage()) {
      const result = await chrome.storage.local.get("adsBlocked");
      return typeof result.adsBlocked === "number" && Number.isFinite(result.adsBlocked) ? result.adsBlocked : 0;
    }
    if (typeof localStorage !== "undefined") {
      const value = Number(localStorage.getItem("ts_ads_blocked"));
      return Number.isFinite(value) ? value : 0;
    }
    return 0;
  }

  public static incrementAdsBlocked(): Promise<number> {
    const task = counterQueue.then(async () => {
      const next = (await this.getAdsBlocked()) + 1;
      if (this.isExtensionStorage()) {
        await chrome.storage.local.set({ adsBlocked: next });
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem("ts_ads_blocked", String(next));
      }
      return next;
    });
    counterQueue = task.catch(() => 0);
    return task;
  }

  public static async clearDiagnostics(): Promise<void> {
    if (this.isExtensionStorage()) {
      await chrome.storage.local.remove("diagnostics");
    } else if (typeof localStorage !== "undefined") {
      localStorage.removeItem("ts_diagnostics");
    }
  }

  public static async clearData(): Promise<void> {
    if (this.isExtensionStorage()) {
      await chrome.storage.local.clear();
    } else if (typeof localStorage !== "undefined") {
      localStorage.removeItem("ts_settings");
      localStorage.removeItem("ts_diagnostics");
      localStorage.removeItem(LOCAL_DIAGNOSTIC_CONSENT_VERSION_KEY);
    }
  }
}
