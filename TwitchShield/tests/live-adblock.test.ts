import { chromium, expect, test } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

/**
 * Live ad-block check (opt-in, manual).
 *
 *   RUN_LIVE=1 TWITCH_CHANNEL=channel_that_is_live_now npm run test:live:adblock
 *
 * PASS means: the engine injected, playback started, the engine signaled at least one stream
 * switch (so it handled a real ad break), and the video was playing again afterwards with no
 * terminal media error.
 *
 * It does NOT prove that a viewer saw no ad. The engine attempts to remove ads inside the Twitch player
 * worker after the network response arrives, so the network (and this test) still carries
 * Twitch's raw ad playlists, and every stream switch reloads the player on purpose, so
 * pause/waiting events are expected. Watch the window while it runs to judge what a viewer sees.
 *
 * A run in which no ad break occurs is INCONCLUSIVE and is skipped, never passed.
 * Excluded from CI: it needs a live channel and an ad break, and neither is deterministic.
 */

const RUN_LIVE = process.env.RUN_LIVE === "1";
const CHANNEL = process.env.TWITCH_CHANNEL?.trim();
const OBSERVATION_MS = 60_000;
const LIVE_TEST_TIMEOUT_MS = 240_000;

interface LiveTestWindow extends Window {
  twitchAdSolutionsVersion?: number;
  __blockmaxxingStreamSwitches?: number;
  __blockmaxxingInterruptions?: number;
  __blockmaxxingTrackPlayback?: boolean;
}

test.describe("live ad blocking", () => {
  test.skip(!RUN_LIVE, "Set RUN_LIVE=1 to run live Twitch verification.");

  test(`handles an observed live ad break on ${CHANNEL ?? "(channel required)"}`, async () => {
    test.setTimeout(LIVE_TEST_TIMEOUT_MS);
    test.skip(!RUN_LIVE, "Set RUN_LIVE=1 to run live Twitch verification.");
    test.skip(!CHANNEL || !/^[a-z0-9_]{1,25}$/i.test(CHANNEL), "Set TWITCH_CHANNEL to a valid channel that is live right now; offline or default channels are not evidence.");

    const build = spawnSync(process.execPath, ["scripts/build-extensions.mjs", "chromium"], {
      cwd: resolve("."),
      encoding: "utf8"
    });
    expect(build.status, build.stderr).toBe(0);

    const extensionPath = resolve("build/chromium");
    const profile = await mkdtemp(resolve(tmpdir(), "twitchshield-live-"));
    const context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      headless: false,
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
    });

    try {
      const page = await context.newPage();
      await context.addInitScript(() => {
        const testWindow = window as LiveTestWindow;
        testWindow.__blockmaxxingStreamSwitches = 0;
        testWindow.__blockmaxxingInterruptions = 0;
        // The engine dispatches this each time it reloads the player to switch streams around an ad break.
        window.addEventListener("twitchshield:blocked", () => {
          testWindow.__blockmaxxingStreamSwitches = (testWindow.__blockmaxxingStreamSwitches ?? 0) + 1;
        });
        for (const eventName of ["pause", "waiting", "stalled", "error", "ended"]) {
          document.addEventListener(eventName, (event) => {
            if (testWindow.__blockmaxxingTrackPlayback && event.target instanceof HTMLVideoElement) {
              testWindow.__blockmaxxingInterruptions = (testWindow.__blockmaxxingInterruptions ?? 0) + 1;
            }
          }, true);
        }
      });
      try {
        await page.goto(`https://www.twitch.tv/${CHANNEL}`, { waitUntil: "domcontentloaded" });
      } catch {
        test.skip(true, "Twitch page navigation failed; network availability is inconclusive.");
      }

      // This is an injection check only; it is not by itself an ad-block pass.
      await expect
        .poll(async () => page.evaluate(() => Number((window as LiveTestWindow).twitchAdSolutionsVersion) > 0), { timeout: 20_000 })
        .toBeTruthy();

      try {
        await expect.poll(async () => page.locator("video").first().evaluate((element) => {
          const video = element as HTMLVideoElement;
          return !video.paused && video.readyState >= 2;
        }), { timeout: 60_000 }).toBe(true);
      } catch {
        test.skip(true, "No active video playback was established; channel/network result is inconclusive.");
      }

      await page.evaluate(() => {
        const testWindow = window as LiveTestWindow;
        testWindow.__blockmaxxingInterruptions = 0;
        testWindow.__blockmaxxingTrackPlayback = true;
      });
      await page.waitForTimeout(OBSERVATION_MS);

      // Stream switches are counted since navigation, so an ad break at stream start (a pre-roll) counts too.
      const streamSwitches = await page.evaluate(() => (window as LiveTestWindow).__blockmaxxingStreamSwitches ?? 0);
      test.skip(streamSwitches === 0, "No ad break was handled during the observation window; result is inconclusive.");

      const interruptions = await page.evaluate(() => (window as LiveTestWindow).__blockmaxxingInterruptions ?? 0);
      test.info().annotations.push(
        { type: "stream-switch-events", description: String(streamSwitches) },
        { type: "playback-interruptions", description: `${interruptions} pause/waiting/stalled/error/ended events during observation (informational: each stream switch reloads the player)` }
      );

      const readPlayback = (): Promise<{ playing: boolean; errorCode: number | null }> =>
        page.locator("video").first().evaluate((element) => {
          const video = element as HTMLVideoElement;
          return { playing: !video.paused && video.readyState >= 2, errorCode: video.error ? video.error.code : null };
        });
      await expect
        .poll(async () => (await readPlayback()).playing, { message: "Video was not playing again after the ad break (the stream may have gone offline)", timeout: 30_000 })
        .toBe(true);
      expect((await readPlayback()).errorCode, "Video reported a terminal media error").toBeNull();
    } finally {
      await context.close();
      await rm(profile, { force: true, recursive: true });
    }
  });
});
