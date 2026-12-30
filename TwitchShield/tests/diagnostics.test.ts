import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  isTrustedAdBlockedSignal,
  isTrustedExtensionPageSender,
  sanitizeSettings
} from "../packages/core/src/ad-blocked-signal.ts";
import { MuteController } from "../packages/core/src/mute-controller.ts";
import { isObservationDisabled } from "../packages/core/src/observation.ts";
import { isAllowedProxyUrl, normalizeProxyUrl } from "../packages/core/src/proxy.ts";
import { RecoveryHealthMonitor } from "../packages/core/src/recovery-health.ts";
import { parseTwitchChannelFromUrl, parseTwitchRoute, parseTwitchRouteFromUrl } from "../packages/core/src/routes.ts";
import { TwitchShieldStorage } from "../packages/core/src/storage.ts";
import { DEFAULT_SETTINGS, DiagnosticEventInput } from "../packages/core/src/types.ts";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  removeItem(key: string): void { this.values.delete(key); }
  clear(): void { this.values.clear(); }
}

const local = new MemoryStorage();
Object.defineProperty(globalThis, "localStorage", { value: local });

const safeEvent: DiagnosticEventInput = {
  eventType: "page_loaded",
  browserTarget: "chromium",
  pageCategory: "live",
  channel: "test_channel",
  status: "Controlled page loaded."
};

beforeEach(() => local.clear());

test("diagnostics are disabled by default", async () => {
  assert.equal(DEFAULT_SETTINGS.diagnosticMode, false);
  const settings = await TwitchShieldStorage.getSettings();
  assert.equal(settings.diagnosticMode, false);
  const event = await TwitchShieldStorage.appendDiagnostic(safeEvent);
  assert.equal(event, null);
  assert.deepEqual(await TwitchShieldStorage.getDiagnostics(), []);
});

test("legacy settings migrate diagnostics off without losing user data", async () => {
  local.setItem("ts_settings", JSON.stringify({
    ...DEFAULT_SETTINGS,
    enabled: false,
    diagnosticMode: true,
    muteDuringAds: true,
    proxyEnabled: true,
    proxyUrl: "https://proxy.example",
    whitelist: ["favorite_channel"]
  }));
  local.setItem("ts_diagnostics", JSON.stringify([safeEvent]));
  local.setItem("ts_ads_blocked", "41");

  const settings = await TwitchShieldStorage.getSettings();

  assert.equal(settings.diagnosticMode, false);
  assert.equal(settings.enabled, false);
  assert.equal(settings.muteDuringAds, true);
  assert.equal(settings.proxyEnabled, true);
  assert.equal(settings.proxyUrl, "https://proxy.example");
  assert.deepEqual(settings.whitelist, ["favorite_channel"]);
  assert.equal((await TwitchShieldStorage.getDiagnostics()).length, 1);
  assert.equal(await TwitchShieldStorage.getAdsBlocked(), 41);
});

test("explicitly enabling diagnostics persists across settings reads", async () => {
  const settings = await TwitchShieldStorage.getSettings();
  assert.equal(settings.diagnosticMode, false);
  await TwitchShieldStorage.saveSettings({ ...settings, diagnosticMode: true });

  assert.equal((await TwitchShieldStorage.getSettings()).diagnosticMode, true);
  assert.notEqual(await TwitchShieldStorage.appendDiagnostic(safeEvent), null);
});

test("an insecure proxy setting is preserved but its URL remains disallowed", async () => {
  local.setItem("ts_settings", JSON.stringify({ ...DEFAULT_SETTINGS, diagnosticMode: true, proxyEnabled: true, proxyUrl: "http://proxy.example" }));
  local.setItem("ts_diagnostic_consent_version", "1");

  const settings = await TwitchShieldStorage.getSettings();

  assert.equal(settings.diagnosticMode, true);
  assert.equal(settings.proxyEnabled, true);
  assert.equal(settings.proxyUrl, "http://proxy.example");
  assert.equal(isAllowedProxyUrl(settings.proxyUrl), false);
  assert.equal(normalizeProxyUrl(settings.proxyUrl), null);
  assert.equal(local.getItem("ts_diagnostic_consent_version"), "1");
});

test("diagnostics can be turned off", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: false });
  assert.equal(await TwitchShieldStorage.appendDiagnostic(safeEvent), null);
  assert.deepEqual(await TwitchShieldStorage.getDiagnostics(), []);
});

test("diagnostics persist only approved fields", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: true });
  await TwitchShieldStorage.appendDiagnostic({
    ...safeEvent,
    status: "Safe status https://example.test/private?token=secret",
    cookie: "forbidden",
    fullUrl: "https://example.test/private?token=secret",
    headers: { authorization: "forbidden" }
  } as DiagnosticEventInput & Record<string, unknown>);
  const [event] = await TwitchShieldStorage.getDiagnostics();
  assert.deepEqual(Object.keys(event).sort(), ["browserTarget", "channel", "eventType", "pageCategory", "status", "timestamp"].sort());
  assert.equal(JSON.stringify(event).includes("secret"), false);
  assert.equal(JSON.stringify(event).includes("forbidden"), false);
});

test("diagnostics clear without resetting settings", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: true });
  await TwitchShieldStorage.appendDiagnostic(safeEvent);
  await TwitchShieldStorage.clearDiagnostics();
  assert.deepEqual(await TwitchShieldStorage.getDiagnostics(), []);
  assert.equal((await TwitchShieldStorage.getSettings()).diagnosticMode, true);
});

test("whitelisted channels disable observation", () => {
  const settings = { ...DEFAULT_SETTINGS, enabled: true, whitelist: ["test_channel"] };
  assert.equal(isObservationDisabled(settings, "test_channel"), true);
  assert.equal(isObservationDisabled(settings, "other_channel"), false);
});

test("ad-block counter signals and settings updates validate sender structure (BM-07c)", () => {
  const sender = { id: "extension-id", tab: { id: 17 }, url: "https://www.twitch.tv/some_channel" };
  const extPageSender = { id: "extension-id", url: "chrome-extension://extension-id/options.html" };

  assert.equal(isTrustedAdBlockedSignal(sender, "extension-id"), true);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://www.twitch.tv/another_channel" }, "extension-id"), true);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, frameId: 9, url: "https://player.twitch.tv/?channel=x&parent=example.com" }, "extension-id"), true);

  assert.equal(isTrustedAdBlockedSignal({ ...sender, id: "other-extension" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal(sender, undefined), false);
  assert.equal(isTrustedAdBlockedSignal({ id: "extension-id", url: sender.url }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "http://www.twitch.tv/some_channel" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://attacker.example/some_channel" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://nottwitch.tv/x" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://twitch.tv.evil.example/x" }, "extension-id"), false);

  assert.equal(isTrustedExtensionPageSender(extPageSender, "extension-id", "chrome-extension://extension-id"), true);
  assert.equal(
    isTrustedExtensionPageSender({ id: "extension-id", tab: { id: 4 }, url: "chrome-extension://extension-id/options.html" }, "extension-id", "chrome-extension://extension-id"),
    true,
    "options_ui open_in_tab pages include sender.tab.id"
  );
  assert.equal(
    isTrustedExtensionPageSender({ id: "extension-id", tab: { id: 4 }, url: "moz-extension://abc-123/options.html" }, "extension-id", "moz-extension://abc-123"),
    true,
    "Firefox options pages match moz-extension origin"
  );
  assert.equal(isTrustedExtensionPageSender(sender, "extension-id", "chrome-extension://extension-id"), false, "content scripts cannot overwrite settings");
  assert.equal(isTrustedExtensionPageSender({ id: "other" }, "extension-id", "chrome-extension://extension-id"), false);

  const sanitized = sanitizeSettings({
    enabled: "yes",
    whitelist: ["Good_One", "BAD-CHAR!", "good_one", 123],
    mode: "invalid-mode",
    proxyEnabled: true,
    proxyUrl: "  https://proxy.example/  "
  });
  assert.equal(sanitized.enabled, DEFAULT_SETTINGS.enabled);
  assert.deepEqual(sanitized.whitelist, ["good_one"]);
  assert.equal(sanitized.mode, DEFAULT_SETTINGS.mode);
  assert.equal(sanitized.proxyUrl, "https://proxy.example/");
});

test("proxy URLs require HTTPS and reject unsafe URL components", () => {
  for (const url of ["https://proxy.example", "https://localhost:8443", "https://proxy.example///"]) {
    assert.equal(isAllowedProxyUrl(url), true, `${url} should be accepted`);
  }
  assert.equal(normalizeProxyUrl("https://proxy.example///"), "https://proxy.example");
  for (const url of ["http://proxy.example", "http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080", "ftp://proxy.example", "not a URL", "https://user:pass@proxy.example", "https://proxy.example/path?token=secret", "https://proxy.example?", "https://proxy.example#"]) {
    assert.equal(isAllowedProxyUrl(url), false, `${url} should be rejected`);
  }
});

test("MuteController preserves original mute state across repeated events and respects user override (BM-05)", () => {
  let nextId = 1;
  const scheduled = new Map<number, () => void>();
  const timers = {
    setTimeout: (cb: () => void) => {
      const id = nextId++;
      scheduled.set(id, cb);
      return id;
    },
    clearTimeout: (id: number) => {
      scheduled.delete(id);
    }
  };
  const flush = (): void => {
    for (const [id, cb] of [...scheduled.entries()]) {
      scheduled.delete(id);
      cb();
    }
  };

  const video = { muted: false };
  const ctrl = new MuteController(4000, timers);
  ctrl.bind(video);

  // Two overlapping ad signals on an initially unmuted video must restore muted=false.
  ctrl.trigger(true);
  assert.equal(video.muted, true);
  ctrl.onUserVolumeChange(); // echo from extension's own mute
  ctrl.trigger(true);
  assert.equal(video.muted, true);
  flush();
  assert.equal(video.muted, false);

  // Initially muted video stays muted after window expires.
  video.muted = true;
  ctrl.trigger(true);
  flush();
  assert.equal(video.muted, true);

  // Manual user unmute mid-window cancels restoration so extension does not fight user.
  video.muted = false;
  ctrl.trigger(true);
  ctrl.onUserVolumeChange(); // extension mute echo
  video.muted = false;
  ctrl.onUserVolumeChange(); // real user unmute
  assert.equal(ctrl.isActive(), false);
  assert.equal(video.muted, false);

  // restoreAndClear on teardown/channel switch immediately unmutes.
  video.muted = false;
  ctrl.trigger(true);
  assert.equal(video.muted, true);
  ctrl.restoreAndClear();
  assert.equal(video.muted, false);
});

test("concurrent counter increments do not lose updates (BM-07b)", async () => {
  await Promise.all(Array.from({ length: 10 }, () => TwitchShieldStorage.incrementAdsBlocked()));
  assert.equal(await TwitchShieldStorage.getAdsBlocked(), 10);
});

test("parseTwitchRoute rejects reserved paths and detects clip editor/embeds (BM-15)", () => {
  for (const reserved of ["wallet", "inventory", "drops", "turbo", "downloads", "popout", "settings", "directory", "login"]) {
    assert.equal(parseTwitchChannelFromUrl(`https://www.twitch.tv/${reserved}`), null, `${reserved} must not be a channel`);
  }
  assert.equal(parseTwitchChannelFromUrl("https://www.twitch.tv/Shroud"), "shroud");
  assert.equal(parseTwitchRoute("clips.twitch.tv", "/Slug123").isClipEditor, true);
  assert.equal(parseTwitchRoute("www.twitch.tv", "/shroud/clip/CoolClip").isClipEditor, true);
  assert.equal(parseTwitchRouteFromUrl("https://player.twitch.tv/?channel=SomeChannel&parent=example.com")?.channel, "somechannel");
});

test("RecoveryHealthMonitor throttles excessive signal bursts and resets on navigation", () => {
  const monitor = new RecoveryHealthMonitor({ maxEventsPerWindow: 3, windowMs: 10_000, cooldownMs: 5_000 });
  assert.equal(monitor.recordEngineSignal(1000).allowSideEffects, true);
  assert.equal(monitor.recordEngineSignal(1100).allowSideEffects, true);
  assert.equal(monitor.recordEngineSignal(1200).allowSideEffects, true);
  const burst = monitor.recordEngineSignal(1300);
  assert.equal(burst.allowSideEffects, false);
  assert.equal(burst.throttled, true);
  monitor.reset();
  assert.equal(monitor.recordEngineSignal(1400).allowSideEffects, true);
});

test("exported diagnostics contain no private fields", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: true });
  await TwitchShieldStorage.appendDiagnostic(safeEvent);
  const exported = JSON.stringify(await TwitchShieldStorage.getDiagnostics());
  for (const forbidden of ["cookie", "token", "authorization", "fullUrl", "chat", "html", "payload"]) {
    assert.equal(exported.toLowerCase().includes(forbidden.toLowerCase()), false);
  }
});
