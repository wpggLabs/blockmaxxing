import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { isObservationDisabled } from "../packages/core/src/observation.ts";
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

test("diagnostics record by default and stay on-device", async () => {
  assert.equal(DEFAULT_SETTINGS.diagnosticMode, true);
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS });
  const event = await TwitchShieldStorage.appendDiagnostic(safeEvent);
  assert.notEqual(event, null);
  assert.equal((await TwitchShieldStorage.getDiagnostics()).length, 1);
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

test("exported diagnostics contain no private fields", async () => {
  await TwitchShieldStorage.saveSettings({ ...DEFAULT_SETTINGS, diagnosticMode: true });
  await TwitchShieldStorage.appendDiagnostic(safeEvent);
  const exported = JSON.stringify(await TwitchShieldStorage.getDiagnostics());
  for (const forbidden of ["cookie", "token", "authorization", "fullUrl", "chat", "html", "payload"]) {
    assert.equal(exported.toLowerCase().includes(forbidden.toLowerCase()), false);
  }
});
