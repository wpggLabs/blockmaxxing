import { chromium } from "@playwright/test";
import { mkdtemp, rm, mkdir, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

/**
 * Generate 1280x800 store screenshots from the real, built extension.
 *
 *   npm run screenshots
 *
 * Loads the unpacked Chromium build, seeds a realistic (local, synthetic) diagnostic
 * history so the UI looks populated, screenshots the popup and dashboard, and composes
 * the narrow popup onto a branded 1280x800 canvas suitable for the Chrome Web Store.
 */

const OUT = resolve("TwitchShield/assets/store/screenshots");
const W = 1280;
const H = 800;

const now = Date.now();
const SEED_DIAGNOSTICS = [
  { eventType: "ad_ui_signal_detected", status: "Ad blocked at stream level (ad-removed). Total this session: 27.", channel: "shroud" },
  { eventType: "video_playing", status: "Video entered playing state." },
  { eventType: "ad_ui_signal_detected", status: "Ad blocked at stream level (ad-removed). Total this session: 26.", channel: "shroud" },
  { eventType: "player_found", status: "HTML video player found." },
  { eventType: "page_loaded", status: "Twitch page observation started." }
].map((event, index) => ({
  timestamp: now - index * 45_000,
  browserTarget: "chromium",
  pageCategory: "live",
  ...event
}));

// 27 ad_ui_signal_detected events drive the "Ads Blocked" counter.
const ADS = Array.from({ length: 27 }, (_, index) => ({
  timestamp: now - (index + 5) * 60_000,
  eventType: "ad_ui_signal_detected",
  browserTarget: "chromium",
  pageCategory: "live",
  channel: "shroud",
  status: `Ad blocked at stream level (ad-removed). Total this session: ${index + 1}.`
}));

const SEED_SETTINGS = {
  enabled: true,
  mode: "balanced",
  whitelist: ["yourfavstreamer"],
  autoRecoveryEnabled: false,
  muteDuringAds: true,
  lowQualityDuringAds: false,
  diagnosticMode: true
};

function composePopupPage(popupPngDataUrl) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{margin:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
    body{width:${W}px;height:${H}px;overflow:hidden;
      background:radial-gradient(1000px 500px at 78% -120px,rgba(145,70,255,.28),transparent 60%),
      linear-gradient(135deg,#0b0e14,#1a1033);color:#f3f4f6;display:flex;align-items:center}
    .left{flex:1;padding:0 72px}
    .kicker{color:#3ecf8e;font-weight:700;font-size:18px;letter-spacing:.04em;text-transform:uppercase}
    h1{font-size:56px;line-height:1.05;letter-spacing:-.02em;margin:16px 0 20px;font-weight:800}
    h1 .g{background:linear-gradient(90deg,#c9b3ff,#9146ff);-webkit-background-clip:text;background-clip:text;color:transparent}
    p{font-size:21px;color:#aab2c2;max-width:460px;line-height:1.5}
    ul{margin:26px 0 0;padding:0;list-style:none;font-size:18px;color:#cbd3df}
    li{margin:12px 0;display:flex;align-items:center;gap:12px}
    li::before{content:"";width:9px;height:9px;border-radius:50%;background:#3ecf8e;flex:0 0 auto}
    .right{width:520px;display:flex;justify-content:center;align-items:center}
    .frame{padding:14px;border-radius:22px;background:#0f1115;border:1px solid #2a3346;
      box-shadow:0 40px 100px rgba(0,0,0,.55)}
    .frame img{display:block;width:340px;border-radius:12px}
  </style></head><body>
    <div class="left">
      <div class="kicker">blockmaxxing</div>
      <h1>Block Twitch ads <span class="g">with one click</span></h1>
      <p>Stream-level ad removal that runs entirely on your device.</p>
      <ul><li>No backend, no telemetry</li><li>Whitelist your favorite streamers</li><li>Chrome &amp; Firefox · open source</li></ul>
    </div>
    <div class="right"><div class="frame"><img src="${popupPngDataUrl}"></div></div>
  </body></html>`;
}

async function main() {
  const build = spawnSync(process.execPath, ["scripts/build-extensions.mjs", "chromium"], { encoding: "utf8" });
  if (build.status !== 0) throw new Error(build.stderr || "build failed");

  await mkdir(OUT, { recursive: true });
  const extensionPath = resolve("build/chromium");
  const profile = await mkdtemp(resolve(tmpdir(), "blockmaxxing-shots-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });

  try {
    let worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    const extensionId = new URL(worker.url()).host;

    // Seed synthetic local state so the UI is populated.
    const seeder = await context.newPage();
    await seeder.goto(`chrome-extension://${extensionId}/options.html`);
    await seeder.evaluate(
      async ([settings, diagnostics, adsBlocked]) => {
        await chrome.storage.local.set({ settings, diagnostics, adsBlocked });
      },
      [SEED_SETTINGS, [...SEED_DIAGNOSTICS, ...ADS], ADS.length]
    );

    // Dashboard screenshot (native 1280x800 fit).
    const dashboard = await context.newPage();
    await dashboard.setViewportSize({ width: W, height: H });
    await dashboard.goto(`chrome-extension://${extensionId}/options.html`);
    await dashboard.waitForTimeout(400);
    await dashboard.screenshot({ path: resolve(OUT, "2-dashboard.png") });

    // Popup: capture at its natural width, then compose onto a branded canvas.
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 340, height: 640 });
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await popup.waitForTimeout(400);
    const popupPng = await popup.screenshot();
    const popupDataUrl = `data:image/png;base64,${popupPng.toString("base64")}`;

    const wrapperPath = resolve(profile, "wrapper.html");
    await writeFile(wrapperPath, composePopupPage(popupDataUrl), "utf8");
    const composer = await context.newPage();
    await composer.setViewportSize({ width: W, height: H });
    await composer.goto(pathToFileURL(wrapperPath).href);
    await composer.waitForTimeout(300);
    await composer.screenshot({ path: resolve(OUT, "1-popup.png") });

    // Sanity: files exist and are non-trivial.
    for (const name of ["1-popup.png", "2-dashboard.png"]) {
      const stat = await readFile(resolve(OUT, name));
      console.log(`wrote ${name} (${stat.length} bytes)`);
    }
  } finally {
    await context.close();
    await rm(profile, { force: true, recursive: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
