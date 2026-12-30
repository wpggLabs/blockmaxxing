import { chromium, expect, test } from "@playwright/test";
import type { Frame, Page } from "@playwright/test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

test("Chromium loads the extension, blocks unauthorized proxy exposure, preserves mute, and gates signals", async () => {
  test.setTimeout(75_000);
  const build = spawnSync(process.execPath, ["scripts/build-extensions.mjs", "chromium"], {
    cwd: resolve("."),
    encoding: "utf8"
  });
  expect(build.status, build.stderr).toBe(0);

  // BM-06: built manifest must expose zero web_accessible_resources (no page-triggerable proxy script).
  const manifest = JSON.parse(await readFile(resolve("build/chromium/manifest.json"), "utf8")) as {
    permissions: string[];
    web_accessible_resources?: unknown;
  };
  expect(manifest.permissions).toContain("scripting");
  expect(manifest.web_accessible_resources).toBeUndefined();

  const extensionPath = resolve("build/chromium");
  const profile = await mkdtemp(resolve(tmpdir(), "blockmaxxing-playwright-"));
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
    await expect(popup).toHaveTitle(/blockmaxxing/i);
    await expect(popup.locator("#status-label")).toHaveText("Blocking Enabled");
    await expect(popup.locator("#status-desc")).toContainText("no ad block is confirmed");
    await expect(popup.locator("#log-count")).toHaveText("Diagnostics off");
    await expect(popup.locator("#log-stream")).toContainText("Diagnostics are off");
    await expect(popup.locator("#power-button")).toHaveAttribute("aria-pressed", "true");

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(options).toHaveTitle(/blockmaxxing/i);
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Disabled");

    // BM-13: clicking Enable immediately after typing a valid HTTPS URL (without blur) must work.
    const proxyInput = options.locator("#input-proxy-url");
    await proxyInput.fill("http://proxy.example");
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#proxy-status")).toContainText("HTTPS");
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Disabled");
    await proxyInput.fill("https://proxy.example");
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Enabled");
    await expect(options.locator("#proxy-status")).toBeEmpty();
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Disabled");

    // Legacy consent migration check.
    await worker.evaluate(async () => {
      const { settings } = await chrome.storage.local.get("settings");
      const legacySettings = (settings ?? {}) as Record<string, unknown>;
      await chrome.storage.local.set({
        settings: { ...legacySettings, enabled: false, diagnosticMode: true, muteDuringAds: true, proxyEnabled: true, proxyUrl: "http://proxy.example", whitelist: ["kept_channel"] },
        diagnostics: [{ timestamp: 1, eventType: "page_loaded", browserTarget: "chromium", pageCategory: "live", channel: "kept_channel", status: "Preserved legacy log." }],
        adsBlocked: 41
      });
      await chrome.storage.local.remove("diagnosticConsentVersion");
    });
    await options.reload();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Disabled");
    const migrated = await options.evaluate(async () => await chrome.storage.local.get(["settings", "diagnostics", "adsBlocked", "diagnosticConsentVersion"]) as {
      settings: { diagnosticMode: boolean; enabled: boolean; muteDuringAds: boolean; proxyEnabled: boolean; proxyUrl: string; whitelist: string[] };
      diagnostics: unknown[];
      adsBlocked: number;
      diagnosticConsentVersion: number;
    });
    expect(migrated.settings.diagnosticMode).toBe(false);
    expect(migrated.settings.enabled).toBe(false);
    expect(migrated.settings.muteDuringAds).toBe(true);
    expect(migrated.settings.proxyEnabled).toBe(true);
    expect(migrated.settings.proxyUrl).toBe("http://proxy.example");
    expect(migrated.settings.whitelist).toEqual(["kept_channel"]);
    expect(migrated.diagnostics).toHaveLength(1);
    expect(migrated.adsBlocked).toBe(41);
    expect(migrated.diagnosticConsentVersion).toBe(1);
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Disabled");
    await expect(options.locator("#proxy-status")).toContainText("HTTPS");
    await options.locator("#btn-proxy-toggle").click();
    await options.locator("#btn-status-toggle").click();
    await expect(options.locator("#btn-status-toggle")).toHaveText("BLOCKING ENABLED");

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
      video.muted = false;
      player.appendChild(video);
    });

    await fixture.waitForTimeout(800);
    const getEvents = async (): Promise<string[]> => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("diagnostics") as {
        diagnostics?: Array<{ eventType: string }>;
      });
      return result.diagnostics?.map((event: { eventType: string }) => event.eventType) ?? [];
    };
    expect(await getEvents()).toEqual(["page_loaded"]);

    const getEngineVersion = (target: Page): Promise<number | undefined> =>
      target.evaluate(() => (window as Window & { twitchAdSolutionsVersion?: number }).twitchAdSolutionsVersion);
    await expect.poll(() => getEngineVersion(fixture), { message: "engine injected via MAIN world scripting API" }).toBeGreaterThan(0);

    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Enabled");
    await expect.poll(async () => {
      await fixture.locator("video").evaluate((video) => video.dispatchEvent(new Event("playing")));
      return (await getEvents()).includes("video_playing");
    }).toBe(true);

    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Disabled");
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

    const getAdsBlocked = async (): Promise<number> => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("adsBlocked") as { adsBlocked?: number });
      return result.adsBlocked ?? 0;
    };
    const dispatchBlocked = (target: Page | Frame): Promise<boolean> =>
      target.evaluate(() => window.dispatchEvent(new CustomEvent("twitchshield:blocked")));
    const expectCounted = async (target: Page | Frame, label: string): Promise<number> => {
      const before = await getAdsBlocked();
      await expect.poll(async () => {
        await dispatchBlocked(target);
        return (await getAdsBlocked()) > before;
      }, { message: label, timeout: 10_000 }).toBe(true);
      await fixture.waitForTimeout(400);
      return getAdsBlocked();
    };

    await expectCounted(fixture, "ad-block signal on a live channel page");
    await expect(fixture.getByText("switching stream")).toHaveCount(1);

    // BM-05: two overlapping events must mute temporarily then restore muted=false.
    await expect.poll(async () => fixture.locator("video").evaluate((v) => (v as HTMLVideoElement).muted)).toBe(true);
    await fixture.waitForTimeout(400);
    await dispatchBlocked(fixture);
    await expect.poll(
      async () => fixture.locator("video").evaluate((v) => (v as HTMLVideoElement).muted),
      { message: "overlapping mute events must restore user unmuted state", timeout: 8_000 }
    ).toBe(false);

    // SPA navigation keeps counting.
    await fixture.evaluate(() => history.pushState({}, "", "/another_channel"));
    await expectCounted(fixture, "ad-block signal after single-page-app navigation");

    // Embedded player iframe counts too.
    await context.route("https://player.twitch.tv/**", async (route) => {
      await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Embedded Player Fixture</title>" });
    });
    await fixture.evaluate(() => {
      const frame = document.createElement("iframe");
      frame.src = "https://player.twitch.tv/?channel=controlled_channel&parent=www.twitch.tv";
      document.body.appendChild(frame);
    });
    await expect.poll(() => fixture.frames().some((frame) => frame.url().startsWith("https://player.twitch.tv/"))).toBe(true);
    const embeddedPlayer = fixture.frames().find((frame) => frame.url().startsWith("https://player.twitch.tv/"))!;
    await expectCounted(embeddedPlayer, "ad-block signal from an embedded player frame");

    // SPA navigation to whitelisted channel ignores events, then counts again upon leaving.
    await fixture.evaluate(() => history.pushState({}, "", "/kept_channel"));
    const countedBeforeSpaWhitelist = await getAdsBlocked();
    await dispatchBlocked(fixture);
    await fixture.waitForTimeout(600);
    expect(await getAdsBlocked()).toBe(countedBeforeSpaWhitelist);
    await fixture.evaluate(() => history.pushState({}, "", "/controlled_channel"));
    await expectCounted(fixture, "ad-block signal counts again after leaving the whitelisted channel");

    // Pause gates signal/UI immediately; resume restores counting.
    await options.locator("#btn-status-toggle").click();
    await expect(options.locator("#btn-status-toggle")).toHaveText("BLOCKING PAUSED");
    await expect.poll(async () => {
      const stored = await options.evaluate(async () => await chrome.storage.local.get("settings") as { settings: { enabled: boolean } });
      return stored.settings.enabled;
    }).toBe(false);
    await fixture.waitForTimeout(600);
    const countedBeforePaused = await getAdsBlocked();
    await dispatchBlocked(fixture);
    await fixture.waitForTimeout(600);
    expect(await getAdsBlocked()).toBe(countedBeforePaused);
    await options.locator("#btn-status-toggle").click();
    await expect(options.locator("#btn-status-toggle")).toHaveText("BLOCKING ENABLED");
    await expectCounted(fixture, "ad-block signal counts again after resuming blocking");

    // Initially whitelisted channel must NOT inject engine or count events.
    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Enabled");
    const whitelisted = await context.newPage();
    await whitelisted.goto("https://www.twitch.tv/kept_channel");
    await expect.poll(getEvents).toContain("extension_disabled_on_channel");
    expect(await getEngineVersion(whitelisted), "engine must not be injected on a whitelisted channel").toBeUndefined();
    const countedBeforeWhitelisted = await getAdsBlocked();
    await dispatchBlocked(whitelisted);
    await whitelisted.waitForTimeout(600);
    expect(await getAdsBlocked()).toBe(countedBeforeWhitelisted);
    await expect(whitelisted.getByText("switching stream")).toHaveCount(0);

    // Clip editor page must NOT inject engine (upstream v1.116 guard).
    const clipPage = await context.newPage();
    await clipPage.goto("https://www.twitch.tv/controlled_channel/clip/ExampleSlug");
    await clipPage.waitForTimeout(800);
    expect(await getEngineVersion(clipPage), "engine must skip clip editor pages").toBeUndefined();
  } finally {
    await context.close();
    await rm(profile, { force: true, recursive: true });
  }
});
