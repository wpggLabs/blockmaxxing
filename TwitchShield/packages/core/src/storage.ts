import { ExtensionSettings, DEFAULT_SETTINGS, DiagnosticEvent } from "./types.js";

/**
 * Universal safe storage wrapper for Chrome, Firefox, and Web environments
 */
export class TwitchShieldStorage {
  private static isChrome(): boolean {
    return typeof chrome !== "undefined" && typeof chrome.storage !== "undefined";
  }

  private static isBrowser(): boolean {
    return typeof window !== "undefined" && typeof (window as any).browser !== "undefined";
  }

  /**
   * Retrieves extension settings
   */
  public static async getSettings(): Promise<ExtensionSettings> {
    if (this.isChrome()) {
      return new Promise((resolve) => {
        chrome.storage.local.get("settings", (result: any) => {
          resolve({ ...DEFAULT_SETTINGS, ...(result.settings || {}) });
        });
      });
    } else if (this.isBrowser()) {
      try {
        const result = await (window as any).browser.storage.local.get("settings");
        return { ...DEFAULT_SETTINGS, ...(result.settings || {}) };
      } catch (e) {
        return DEFAULT_SETTINGS;
      }
    }

    // Fallback to client localStorage for in-dashboard simulated environments
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem("ts_settings");
      if (stored) {
        try {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch {
          return DEFAULT_SETTINGS;
        }
      }
    }
    return DEFAULT_SETTINGS;
  }

  /**
   * Saves extension settings
   */
  public static async saveSettings(settings: ExtensionSettings): Promise<void> {
    if (this.isChrome()) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ settings }, () => resolve());
      });
    } else if (this.isBrowser()) {
      await (window as any).browser.storage.local.set({ settings });
      return;
    }

    if (typeof localStorage !== "undefined") {
      localStorage.setItem("ts_settings", JSON.stringify(settings));
    }
  }

  /**
   * Retrieves diagnostic logs
   */
  public static async getDiagnostics(): Promise<DiagnosticEvent[]> {
    if (this.isChrome()) {
      return new Promise((resolve) => {
        chrome.storage.local.get("diagnostics", (result: any) => {
          resolve((result.diagnostics as DiagnosticEvent[]) || []);
        });
      });
    } else if (this.isBrowser()) {
      try {
        const result = await (window as any).browser.storage.local.get("diagnostics");
        return result.diagnostics || [];
      } catch {
        return [];
      }
    }

    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem("ts_diagnostics");
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {
          return [];
        }
      }
    }
    return [];
  }

  /**
   * Appends a log to diagnostic data locally
   */
  public static async appendDiagnostic(
    channel: string,
    eventType: DiagnosticEvent["eventType"],
    details: string,
    duration?: number
  ): Promise<DiagnosticEvent> {
    const logs = await this.getDiagnostics();
    const newLog: DiagnosticEvent = {
      id: Math.random().toString(36).substring(2, 11),
      timestamp: Date.now(),
      channel: channel || "N/A",
      eventType,
      details,
      duration
    };

    // Keep logs size bounded (circular queue, max 200 elements)
    logs.unshift(newLog);
    if (logs.length > 200) {
      logs.pop();
    }

    if (this.isChrome()) {
      await new Promise<void>((resolve) => {
        chrome.storage.local.set({ diagnostics: logs }, () => resolve());
      });
    } else if (this.isBrowser()) {
      await (window as any).browser.storage.local.set({ diagnostics: logs });
    } else if (typeof localStorage !== "undefined") {
      localStorage.setItem("ts_diagnostics", JSON.stringify(logs));
    }

    return newLog;
  }

  /**
   * Clears storage
   */
  public static async clearData(): Promise<void> {
    if (this.isChrome()) {
      await new Promise<void>((resolve) => {
        chrome.storage.local.clear(() => resolve());
      });
    } else if (this.isBrowser()) {
      await (window as any).browser.storage.local.clear();
    } else if (typeof localStorage !== "undefined") {
      localStorage.removeItem("ts_settings");
      localStorage.removeItem("ts_diagnostics");
    }
  }
}
