import { chromium, expect, test } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

/**
 * Live ad-block verification.
 *
 * This test loads a real Twitch channel and confirms that (a) the ad-block engine
 * is injected into the page and (b) media playlists observed by the player do not
 * carry stitched-ad markers. It depends on the network and on a live channel being
 * online, so it is opt-in: run it with RUN_LIVE=1 and optionally TWITCH_CHANNEL=<name>.
 *
 *   RUN_LIVE=1 TWITCH_CHANNEL=somechannel npm run test:live:adblock
 *
 * It is intentionally excluded from CI, which cannot guarantee a deterministic ad.
 */

const RUN_LIVE = process.env.RUN_LIVE === "1";
const CHANNEL = process.env.TWITCH_CHANNEL ?? "twitch";

test.describe("live ad blocking", () => {
  test.skip(!RUN_LIVE, "Set RUN_LIVE=1 to run live Twitch verification.");

  test(`injects the engine and serves ad-free playlists on ${CHANNEL}`, async () => {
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

    const adMarkerHits: string[] = [];
    context.on("response", (response) => {
      const url = response.url();
      if (!url.includes(".m3u8")) return;
      void response
        .text()
        .then((body) => {
          if (/stitched-ad|twitch-stitched-ad|#EXT-X-DATERANGE.*twitch-stitched/i.test(body)) {
            adMarkerHits.push(url);
          }
        })
        .catch(() => undefined);
    });

    try {
      const page = await context.newPage();
      await page.goto(`https://www.twitch.tv/${CHANNEL}`, { waitUntil: "domcontentloaded" });

      // The MAIN-world engine flags itself on the page global once installed.
      await expect
        .poll(async () => page.evaluate(() => "__twitchShieldActive__" in self), { timeout: 20_000 })
        .toBe(true);

      // Give the player time to fetch several playlist windows.
      await page.waitForTimeout(30_000);

      expect(adMarkerHits, `Ad markers appeared in ${adMarkerHits.length} playlist(s)`).toEqual([]);
    } finally {
      await context.close();
      await rm(profile, { force: true, recursive: true });
    }
  });
});
