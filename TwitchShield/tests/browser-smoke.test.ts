import { chromium, expect, test } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

test("Chromium loads the extension and records only opt-in controlled player events", async () => {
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

    const initial = await options.evaluate(async () => await chrome.storage.local.get(["settings", "diagnostics"]) as {
      settings?: { diagnosticMode?: boolean };
      diagnostics?: Array<{ eventType: string }>;
    });
    expect(initial.settings?.diagnosticMode ?? false).toBe(false);
    expect(initial.diagnostics ?? []).toEqual([]);

    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Enabled");

    await context.route("https://www.twitch.tv/**", async (route) => {
      await route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Controlled Player Fixture</title><main id='player'></main>"
      });
    });
    const fixture = await context.newPage();
    await fixture.goto("https://www.twitch.tv/controlled_channel");
    await fixture.locator("#player").evaluate((player) => {
      const video = document.createElement("video");
      player.appendChild(video);
    });

    await expect.poll(async () => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("diagnostics") as {
        diagnostics?: Array<{ eventType: string }>;
      });
      return result.diagnostics?.map((event: { eventType: string }) => event.eventType) ?? [];
    }).toContain("player_found");
    await fixture.locator("video").evaluate((video) => video.dispatchEvent(new Event("playing")));
    await expect.poll(async () => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("diagnostics") as {
        diagnostics?: Array<{ eventType: string }>;
      });
      return result.diagnostics?.map((event: { eventType: string }) => event.eventType) ?? [];
    }).toContain("video_playing");
    const enabledLogs = await options.evaluate(async () => await chrome.storage.local.get("diagnostics") as {
      diagnostics: Array<{ eventType: string }>;
    });
    expect(enabledLogs.diagnostics.some((event: { eventType: string }) => event.eventType === "video_playing")).toBe(true);

    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Disabled");
    // Let the disabled setting propagate to the content script and any pending
    // UI-change timers flush, then take the baseline count fresh from storage.
    await fixture.waitForTimeout(800);
    const getDiagnosticsCount = async (): Promise<number> => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("diagnostics") as {
        diagnostics?: Array<{ eventType: string }>;
      });
      return result.diagnostics?.length ?? 0;
    };
    const countBefore = await getDiagnosticsCount();
    await fixture.locator("video").evaluate((video) => video.dispatchEvent(new Event("pause")));
    await fixture.waitForTimeout(400);
    expect(await getDiagnosticsCount()).toBe(countBefore);
  } finally {
    await context.close();
    await rm(profile, { force: true, recursive: true });
  }
});
