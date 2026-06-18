import { chromium, expect, test } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

test("Chromium loads the unpacked extension and opens popup/options", async () => {
  const build = spawnSync(process.execPath, ["scripts/build-extensions.mjs", "chromium"], {
    cwd: resolve("."),
    encoding: "utf8"
  });
  expect(build.status, build.stderr).toBe(0);

  const extensionPath = resolve("build/chromium");
  const profile = await mkdtemp(resolve(tmpdir(), "twitchshield-playwright-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });

  try {
    let worker = context.serviceWorkers()[0];
    if (!worker) worker = await context.waitForEvent("serviceworker");
    const extensionId = new URL(worker.url()).host;

    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(popup).toHaveTitle(/TwitchShield/i);
    await expect(popup.locator("body")).toContainText("TwitchShield");

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(options).toHaveTitle(/TwitchShield/i);
    await expect(options.locator("body")).toContainText("TwitchShield");
  } finally {
    await context.close();
    await rm(profile, { force: true, recursive: true });
  }
});
