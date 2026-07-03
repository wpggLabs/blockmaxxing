import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { isObservationDisabled } from "../../packages/core/src/observation.js";
import {
  BrowserTarget,
  DiagnosticEventInput,
  DiagnosticEventType,
  ExtensionSettings,
  PageCategory
} from "../../packages/core/src/types.js";

declare const __BROWSER_TARGET__: BrowserTarget;

let settings: ExtensionSettings;
let pageCategory: PageCategory = "unknown";
let channel: string | undefined;
let observedVideo: HTMLVideoElement | null = null;
let stalledAt: number | null = null;
let playerFound = false;
let adSignalPresent = false;
let mutationTimer: number | undefined;
let adsBlocked = 0;

function injectAdBlockEngine(): void {
  try {
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("adblock.js");
    script.type = "text/javascript";
    script.dataset.twitchshield = "engine";
    (document.head || document.documentElement).appendChild(script);
    script.addEventListener("load", () => script.remove());
  } catch {
    // Injection is best-effort; observation still functions without it.
  }
}

function applyBlockingState(): void {
  const disabled = isObservationDisabled(settings, channel);
  document.documentElement.setAttribute("data-twitchshield-block", disabled ? "off" : "on");
}

function derivePageContext(): void {
  const parts = location.pathname.split("/").filter(Boolean);
  pageCategory = location.hostname === "clips.twitch.tv"
    ? "clip"
    : parts[0] === "videos" || parts[1] === "videos"
      ? "VOD"
      : parts.length === 1
        ? "live"
        : "unknown";
  channel = pageCategory === "live" && /^[a-z0-9_]{1,25}$/i.test(parts[0] || "")
    ? parts[0].toLowerCase()
    : pageCategory === "VOD" && parts[1] === "videos" && /^[a-z0-9_]{1,25}$/i.test(parts[0])
      ? parts[0].toLowerCase()
      : undefined;
}

function record(eventType: DiagnosticEventType, status: string, duration?: number): void {
  if (!settings.diagnosticMode) return;
  const event: DiagnosticEventInput = {
    eventType,
    browserTarget: __BROWSER_TARGET__,
    pageCategory,
    channel,
    status,
    duration
  };
  chrome.runtime.sendMessage({ action: "recordDiagnostic", event }).catch(() => undefined);
}

function observationDisabled(): boolean {
  return isObservationDisabled(settings, channel);
}

function bindVideo(video: HTMLVideoElement): void {
  if (video === observedVideo) return;
  observedVideo = video;
  playerFound = true;
  record("player_found", "HTML video player found.");
  video.addEventListener("playing", () => {
    stalledAt = null;
    record("video_playing", "Video entered playing state.");
  });
  video.addEventListener("pause", () => record("video_paused", "Video entered paused state."));
  video.addEventListener("stalled", () => {
    stalledAt = performance.now();
    record("video_stalled", "Video reported a stalled state.");
    record("recovery_candidate_detected", "A stalled player may require user recovery.");
  });
  video.addEventListener("error", () => record("playback_error", "Video element reported a playback error."));
  video.addEventListener("canplay", () => {
    if (stalledAt !== null) {
      record("video_playing", "Video became playable after a stall.", performance.now() - stalledAt);
      stalledAt = null;
    }
  });
}

function inspectPage(): void {
  if (observationDisabled()) return;
  const video = document.querySelector("video");
  if (video instanceof HTMLVideoElement) bindVideo(video);

  const adSignal = Boolean(document.querySelector(
    '[data-a-target="video-ad-label"], [data-a-target="video-ad-countdown"], [data-a-target="player-overlay-advertisement"]'
  ));
  if (adSignal && !adSignalPresent) record("ad_ui_signal_detected", "Known Twitch ad UI marker became visible.");
  adSignalPresent = adSignal;

  if (playerFound) {
    window.clearTimeout(mutationTimer);
    mutationTimer = window.setTimeout(() => record("player_ui_changed", "Player UI structure changed."), 500);
  }
}

let muteRestoreTimer: number | undefined;

function muteThroughAd(): void {
  if (!settings.muteDuringAds || !observedVideo) return;
  const previouslyMuted = observedVideo.muted;
  observedVideo.muted = true;
  window.clearTimeout(muteRestoreTimer);
  muteRestoreTimer = window.setTimeout(() => {
    if (observedVideo && !previouslyMuted) observedVideo.muted = false;
  }, 4000);
}

function onAdEvent(event: Event): void {
  const detail = (event as CustomEvent).detail as { type?: string } | undefined;
  if (!detail) return;
  adsBlocked += 1;
  muteThroughAd();
  record("ad_ui_signal_detected", `Ad blocked at stream level (${detail.type ?? "unknown"}). Total this session: ${adsBlocked}.`);
}

async function startObservation(): Promise<void> {
  // Install the stream-level ad-block engine as early as possible, before the
  // Twitch player worker is created. Gating happens via the control attribute.
  injectAdBlockEngine();
  window.addEventListener("twitchshield:ad", onAdEvent);

  settings = await TwitchShieldStorage.getSettings();
  derivePageContext();
  applyBlockingState();
  if (observationDisabled()) {
    if (channel) record("extension_disabled_on_channel", "Observation disabled for this channel.");
    return;
  }
  record("page_loaded", "Twitch page observation started.");
  inspectPage();
  new MutationObserver(inspectPage).observe(document.documentElement, { childList: true, subtree: true });
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "syncSettings") {
    const wasObserving = settings.enabled && settings.diagnosticMode;
    settings = request.settings;
    derivePageContext();
    applyBlockingState();
    if (wasObserving && observationDisabled() && channel) {
      record("extension_disabled_on_channel", "Observation disabled for this channel.");
    }
    inspectPage();
  }
});

void startObservation();
