/**
 * TwitchShield Core Types
 */

export enum ProtectionMode {
  BALANCED = "balanced",
  AGGRESSIVE = "aggressive",
  COMPATIBILITY = "compatibility"
}

export interface ExtensionSettings {
  enabled: boolean;
  mode: ProtectionMode;
  whitelist: string[]; // List of whitelisted channel usernames in lowercase
  autoRecoveryEnabled: boolean;
  muteDuringAds: boolean;
  lowQualityDuringAds: boolean;
  diagnosticMode: boolean;
}

export interface DiagnosticEvent {
  id: string;
  timestamp: number;
  channel: string;
  eventType: "ad_detected" | "method_attempted" | "playback_stalled" | "recovery_action" | "success" | "failure";
  details: string;
  duration?: number; // duration of block/interruption in ms
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  mode: ProtectionMode.BALANCED,
  whitelist: [],
  autoRecoveryEnabled: true,
  muteDuringAds: true,
  lowQualityDuringAds: false,
  diagnosticMode: true
};
