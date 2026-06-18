import { ExtensionSettings } from "./types.js";

export function isObservationDisabled(settings: ExtensionSettings, channel?: string): boolean {
  return !settings.enabled || Boolean(channel && settings.whitelist.includes(channel));
}
