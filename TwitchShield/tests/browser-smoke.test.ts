import { chromium, expect, test } from "@playwright/test";
import type { Frame, Page } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

test("Chromium loads the extension and records only opt-in controlled player events", async () => {
  // Many deliberate waits (negative assertions need them); the 30s default leaves too little headroom.
  test.setTimeout(60_000);
  const build = spawnSync(process.execPath, ["scripts/build-extensions.mjs", "chromium"], {
    cwd: resolve("."),
    encoding: "utf8"
  });
  expect(build.status, build.stderr).toBe(0);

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
    await expect(popup).toHaveTitle(/Blockmaxxing/i);
    await expect(popup.locator("body")).toContainText("blockmaxxing");
    await expect(popup.locator("#status-label")).toHaveText("Blocking Enabled");
    await expect(popup.locator("#status-desc")).toContainText("no ad block is confirmed");
    await expect(popup.locator("#log-count")).toHaveText("Diagnostics off");
    await expect(popup.locator("#log-stream")).toContainText("Diagnostics are off");

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(options).toHaveTitle(/Blockmaxxing/i);
    await expect(options.locator("body")).toContainText("blockmaxxing");
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Disabled");

    const proxyInput = options.locator("#input-proxy-url");
    await proxyInput.fill("http://proxy.example");
    await proxyInput.press("Tab");
    await expect(options.locator("#proxy-status")).toContainText("HTTPS");
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Disabled");
    await proxyInput.fill("https://proxy.example");
    await proxyInput.press("Tab");
    await expect(options.locator("#proxy-status")).toBeEmpty();
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Enabled");
    await options.locator("#btn-proxy-toggle").click();
    await expect(options.locator("#btn-proxy-toggle")).toHaveText("Disabled");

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

    // The page-world engine must really be injected on a normal channel page (and, further down, not on a whitelisted one).
    const getEngineVersion = (target: Page): Promise<number | undefined> =>
      target.evaluate(() => (window as Window & { twitchAdSolutionsVersion?: number }).twitchAdSolutionsVersion);
    await expect.poll(() => getEngineVersion(fixture), { message: "engine injected on a non-whitelisted channel page" }).toBeGreaterThan(0);

    await options.locator("#btn-diagnostics-toggle").click();
    await expect(options.locator("#btn-diagnostics-toggle")).toHaveText("Enabled");
    await expect.poll(async () => {
      await fixture.locator("video").evaluate((video) => video.dispatchEvent(new Event("playing")));
      return (await getEvents()).includes("video_playing");
    }).toBe(true);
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

    // --- Ad-block signal path (counter + overlay), exercised end to end in a real browser ---
    const getAdsBlocked = async (): Promise<number> => {
      const result = await options.evaluate(async () => await chrome.storage.local.get("adsBlocked") as { adsBlocked?: number });
      return result.adsBlocked ?? 0;
    };
    const dispatchBlocked = (target: Page | Frame): Promise<boolean> =>
      target.evaluate(() => window.dispatchEvent(new CustomEvent("twitchshield:blocked")));
    // The content script registers its listener asynchronously, so re-dispatch until the count moves.
    const expectCounted = async (target: Page | Frame, label: string): Promise<number> => {
      const before = await getAdsBlocked();
      await expect.poll(async () => {
        await dispatchBlocked(target);
        return (await getAdsBlocked()) > before;
      }, { message: label, timeout: 10_000 }).toBe(true);
      await fixture.waitForTimeout(500); // let any duplicate in-flight reports land
      return getAdsBlocked();
    };

    await expectCounted(fixture, "ad-block signal on a live channel page");
    await expect(fixture.getByText("skipping ad")).toHaveCount(1); // positive control for the overlay check below

    // Twitch is a single-page app: the URL changes without a reload, and the counter must keep working.
    await fixture.evaluate(() => history.pushState({}, "", "/another_channel"));
    await expectCounted(fixture, "ad-block signal after single-page-app navigation");

    // The manifest uses all_frames, so a Twitch player embedded in another frame must count too.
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

    // The guard is judged per event, not per page load. Twitch navigates in-app without reloading, so a
    // whitelisted channel reached that way must be ignored too, and counting must resume once we leave it.
    await fixture.evaluate(() => history.pushState({}, "", "/kept_channel"));
    const countedBeforeSpaWhitelist = await getAdsBlocked();
    await dispatchBlocked(fixture);
    await fixture.waitForTimeout(600);
    expect(await getAdsBlocked()).toBe(countedBeforeSpaWhitelist);
    expect(await getEngineVersion(fixture), "an already-injected engine remains until the tab is reloaded").toBeGreaterThan(0);
    await fixture.evaluate(() => history.pushState({}, "", "/controlled_channel"));
    await expectCounted(fixture, "ad-block signal counts again after leaving the whitelisted channel");

    // Pause gates the content-script signal/UI path immediately. It cannot remove the page-world
    // engine already injected into this tab; actual blocking changes only after a reload.
    await options.locator("#btn-status-toggle").click();
    await expect(options.locator("#btn-status-toggle")).toHaveText("BLOCKING PAUSED");
    await expect.poll(async () => {
      const stored = await options.evaluate(async () => await chrome.storage.local.get("settings") as { settings: { enabled: boolean } });
      return stored.settings.enabled;
    }).toBe(false);
    await fixture.waitForTimeout(1000);
    expect(await getEngineVersion(fixture), "pausing does not remove an already-injected engine").toBeGreaterThan(0);
    const countedBeforePaused = await getAdsBlocked();
    await dispatchBlocked(fixture);
    await fixture.waitForTimeout(600);
    expect(await getAdsBlocked()).toBe(countedBeforePaused);
    await options.locator("#btn-status-toggle").click();
    await expect(options.locator("#btn-status-toggle")).toHaveText("BLOCKING ENABLED");
    await expectCounted(fixture, "ad-block signal counts again after resuming blocking");

    // A whitelisted channel (seeded as kept_channel) must not be counted or announced. Diagnostics go back on
    // only to prove the content script has started on that page, so a silent miss cannot pass vacuously.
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
    await expect(whitelisted.getByText("skipping ad")).toHaveCount(0);
  } finally {
    await context.close();
    await rm(profile, { force: true, recursive: true });
  }
});
