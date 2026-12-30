export enum ProtectionMode {
  BALANCED = "balanced",
  AGGRESSIVE = "aggressive",
  COMPATIBILITY = "compatibility"
}

export type EngineStrategyId = "helli24-vaft" | "video-swap-new" | "vaft";

export interface ExtensionSettings {
  enabled: boolean;
  mode: ProtectionMode;
  whitelist: string[];
  autoRecoveryEnabled: boolean;
  muteDuringAds: boolean;
  lowQualityDuringAds: boolean;
  diagnosticMode: boolean;
  proxyEnabled: boolean;
  proxyUrl: string;
  engineStrategy?: EngineStrategyId;
}

export const DIAGNOSTIC_EVENT_TYPES = [
  "page_loaded",
  "player_found",
  "video_playing",
  "video_paused",
  "video_stalled",
  "playback_error",
  "ad_ui_signal_detected",
  "player_ui_changed",
  "recovery_candidate_detected",
  "extension_disabled_on_channel",
  "diagnostic_export_requested"
] as const;

export type DiagnosticEventType = typeof DIAGNOSTIC_EVENT_TYPES[number];
export type BrowserTarget = "chromium" | "firefox" | "unknown";
export type PageCategory = "live" | "VOD" | "clip" | "unknown";

export interface DiagnosticEvent {
  timestamp: number;
  eventType: DiagnosticEventType;
  browserTarget: BrowserTarget;
  pageCategory: PageCategory;
  channel?: string;
  status: string;
  duration?: number;
}

export type DiagnosticEventInput = Omit<DiagnosticEvent, "timestamp">;

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  mode: ProtectionMode.BALANCED,
  whitelist: [],
  autoRecoveryEnabled: false,
  muteDuringAds: false,
  lowQualityDuringAds: false,
  diagnosticMode: false,
  proxyEnabled: false,
  proxyUrl: "",
  engineStrategy: "helli24-vaft"
};
