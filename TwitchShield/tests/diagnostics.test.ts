import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { beforeEach } from "node:test";
import { runInNewContext } from "node:vm";

import { isTrustedAdBlockedSignal } from "../packages/core/src/ad-blocked-signal.ts";
import { isObservationDisabled } from "../packages/core/src/observation.ts";
import { isAllowedProxyUrl } from "../packages/core/src/proxy.ts";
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

test("ad-block counter signals are accepted only from this extension's Twitch content scripts", () => {
  const sender = { id: "extension-id", tab: { id: 17 }, url: "https://www.twitch.tv/some_channel" };

  assert.equal(isTrustedAdBlockedSignal(sender, "extension-id"), true);
  // Twitch is a single-page app: the frame URL can differ from the one the content script first saw.
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://www.twitch.tv/another_channel" }, "extension-id"), true);
  // The manifest uses all_frames, so embedded player frames are legitimate senders.
  assert.equal(isTrustedAdBlockedSignal({ ...sender, frameId: 9, url: "https://player.twitch.tv/?channel=x&parent=example.com" }, "extension-id"), true);

  assert.equal(isTrustedAdBlockedSignal({ ...sender, id: "other-extension" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal(sender, undefined), false);
  assert.equal(isTrustedAdBlockedSignal({ id: "extension-id", url: sender.url }, "extension-id"), false, "extension pages have no tab");
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "http://www.twitch.tv/some_channel" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://attacker.example/some_channel" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://nottwitch.tv/x" }, "extension-id"), false);
  assert.equal(isTrustedAdBlockedSignal({ ...sender, url: "https://twitch.tv.evil.example/x" }, "extension-id"), false);
});

test("proxy URLs require HTTPS and reject unsafe URL components", () => {
  for (const url of ["https://proxy.example", "https://localhost:8443"]) {
    assert.equal(isAllowedProxyUrl(url), true, `${url} should be accepted`);
  }
  for (const url of ["http://proxy.example", "http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080", "ftp://proxy.example", "not a URL", "https://user:pass@proxy.example", "https://proxy.example/path?token=secret", "https://proxy.example?", "https://proxy.example#"]) {
    assert.equal(isAllowedProxyUrl(url), false, `${url} should be rejected`);
  }
});

test("proxy engine refuses HTTP even when directly injected by a page", async () => {
  const script = await readFile(new URL("../apps/chromium-extension/proxy-engine.js", import.meta.url), "utf8");
  const workerRemainsUnchanged = (proxyUrl: string): boolean => {
    const worker = function Worker() {};
    const self = { Worker: worker };
    runInNewContext(script, {
      document: { currentScript: { src: `chrome-extension://extension/proxy-engine.js?proxy=${encodeURIComponent(proxyUrl)}` } },
      self,
      window: {},
      URL,
      Blob,
      CustomEvent
    });
    return self.Worker === worker;
  };

  assert.equal(workerRemainsUnchanged("http://proxy.example"), true);
  assert.equal(workerRemainsUnchanged("http://localhost:8080"), true);
  assert.equal(workerRemainsUnchanged("https://proxy.example"), false);
});

test("exported diagnostics contain no private fields", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: true });
  await TwitchShieldStorage.appendDiagnostic(safeEvent);
  const exported = JSON.stringify(await TwitchShieldStorage.getDiagnostics());
  for (const forbidden of ["cookie", "token", "authorization", "fullUrl", "chat", "html", "payload"]) {
    assert.equal(exported.toLowerCase().includes(forbidden.toLowerCase()), false);
  }
});
