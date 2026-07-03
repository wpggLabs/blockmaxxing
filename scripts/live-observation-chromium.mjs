import { chromium } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { buildExtension } from "./build-extensions.mjs";

await buildExtension("chromium");
const extensionPath = resolve("build/chromium");
const profile = await mkdtemp(resolve(tmpdir(), "twitchshield-live-"));
const context = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
});

const evidence = {
  browserVersion: await context.browser()?.version(),
  extensionLoaded: false,
  diagnosticsDefaultOff: false,
  popupOpened: false,
  optionsOpened: false,
  pages: [],
  channelSwitchCompleted: false,
  diagnosticsDisabledStopsWrites: false
};

async function diagnosticEvents(options) {
  return await options.evaluate(async () => {
    const result = await chrome.storage.local.get("diagnostics");
    return Array.isArray(result.diagnostics) ? result.diagnostics : [];
  });
}

async function observePage(page, pageCategory, destination) {
  const before = await diagnosticEvents(options);
  let result = "loaded";
  try {
    await page.goto(destination, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForTimeout(10_000);
  } catch {
    result = "navigation_timeout";
  }
  const state = await page.evaluate(() => ({
    titlePresent: Boolean(document.title),
    videoPresent: Boolean(document.querySelector("video")),
    adUiSignalPresent: Boolean(document.querySelector(
      '[data-a-target="video-ad-label"], [data-a-target="video-ad-countdown"], [data-a-target="player-overlay-advertisement"]'
    ))
  })).catch(() => ({ titlePresent: false, videoPresent: false, adUiSignalPresent: false }));
  const after = await diagnosticEvents(options);
  evidence.pages.push({
    pageCategory,
    result,
    ...state,
    eventsRecorded: after.length - before.length,
    eventTypes: [...new Set(after.slice(0, Math.max(0, after.length - before.length)).map((event) => event.eventType))]
  });
}

try {
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 20_000 });
  const extensionId = new URL(worker.url()).host;
  evidence.extensionLoaded = true;

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  evidence.popupOpened = (await popup.title()).includes("TwitchShield");

  var options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  evidence.optionsOpened = (await options.title()).includes("TwitchShield");
  const initial = await options.evaluate(async () => await chrome.storage.local.get("settings"));
  evidence.diagnosticsDefaultOff = !(initial.settings?.diagnosticMode ?? false);
  await options.locator("#btn-diagnostics-toggle").click();

  const live = await context.newPage();
  await observePage(live, "live", "https://www.twitch.tv/monstercat");
  await observePage(live, "live-channel-switch", "https://www.twitch.tv/twitch");
  evidence.channelSwitchCompleted = true;

  const vodIndex = await context.newPage();
  await vodIndex.goto("https://www.twitch.tv/monstercat/videos?filter=archives", { waitUntil: "domcontentloaded", timeout: 45_000 }).catch(() => undefined);
  await vodIndex.waitForTimeout(8_000);
  const vodPath = await vodIndex.locator('a[href*="/videos/"]').evaluateAll((links) => {
    const href = links.map((link) => link.getAttribute("href")).find((value) => /^\/videos\/\d+$/.test(value || ""));
    return href || null;
  });
  await observePage(vodIndex, "VOD", vodPath ? `https://www.twitch.tv${vodPath}` : "https://www.twitch.tv/videos/2759276204");

  const clips = await context.newPage();
  await clips.goto("https://www.twitch.tv/monstercat/clips?filter=clips&range=7d", { waitUntil: "domcontentloaded", timeout: 45_000 }).catch(() => undefined);
  await clips.waitForTimeout(8_000);
  const clipDestination = await clips.locator('a[href*="clips.twitch.tv"]').evaluateAll((links) => {
    return links.map((link) => link.getAttribute("href")).find((value) => value?.startsWith("https://clips.twitch.tv/")) || null;
  });
  await observePage(clips, "clip", clipDestination || "https://clips.twitch.tv/GiftedRespectfulParrotGOWSkull-17xBRPKKdDvr_3Wf");

  const beforeDisable = (await diagnosticEvents(options)).length;
  await options.locator("#btn-diagnostics-toggle").click();
  await live.reload({ waitUntil: "domcontentloaded" });
  await live.waitForTimeout(2_000);
  evidence.diagnosticsDisabledStopsWrites = (await diagnosticEvents(options)).length === beforeDisable;
} finally {
  await context.close();
  await rm(profile, { force: true, recursive: true });
}

console.log(JSON.stringify(evidence, null, 2));
