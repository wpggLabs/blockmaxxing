import { TwitchShieldStorage } from "../../packages/core/src/storage.js";
import { isObservationDisabled } from "../../packages/core/src/observation.js";
import { MuteController } from "../../packages/core/src/mute-controller.js";
import { RecoveryHealthMonitor } from "../../packages/core/src/recovery-health.js";
import { parseTwitchRoute } from "../../packages/core/src/routes.js";
import {
  BrowserTarget,
  DEFAULT_SETTINGS,
  DiagnosticEventInput,
  DiagnosticEventType,
  ExtensionSettings,
  PageCategory
} from "../../packages/core/src/types.js";

declare const __BROWSER_TARGET__: BrowserTarget;

const UI_CHANGED_THROTTLE_MS = 10_000;

let settings: ExtensionSettings = { ...DEFAULT_SETTINGS };
let settingsLoaded = false;
let pageCategory: PageCategory = "unknown";
let channel: string | undefined;
let isClipEditor = false;
let observedVideo: HTMLVideoElement | null = null;
let videoAbort: AbortController | null = null;
let stalledAt: number | null = null;
let playerFound = false;
let mutationTimer: number | undefined;
let lastUiChangedAt = 0;
let observerAttached = false;
let engineRequested = false;
let overlayEl: HTMLDivElement | null = null;
let overlayTimer: number | undefined;

const muteController = new MuteController(4000);
const healthMonitor = new RecoveryHealthMonitor({
  maxEventsPerWindow: 6,
  windowMs: 60_000,
  cooldownMs: 30_000
});

function derivePageContext(): void {
  const prevChannel = channel;
  const route = parseTwitchRoute(location.hostname, location.pathname);
  pageCategory = route.pageCategory;
  channel = route.channel;
  isClipEditor = route.isClipEditor;
  if (prevChannel !== channel) {
    // Release any active temporary mute and reset loop budgets when navigating channels.
    muteController.restoreAndClear();
    healthMonitor.reset();
  }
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

function blockingDisabled(): boolean {
  return !settingsLoaded || isObservationDisabled(settings, channel);
}

function requestEngineInjection(): void {
  if (engineRequested || isClipEditor) return;
  engineRequested = true;
  chrome.runtime.sendMessage({ action: "requestEngineInjection" }).catch(() => {
    engineRequested = false;
  });
}

function onVolumeChange(): void {
  muteController.onUserVolumeChange();
}

function detachVideo(): void {
  if (videoAbort) {
    videoAbort.abort();
    videoAbort = null;
  }
  observedVideo = null;
}

function bindVideo(video: HTMLVideoElement): void {
  if (video === observedVideo) return;
  detachVideo();
  observedVideo = video;
  const controller = new AbortController();
  videoAbort = controller;
  const { signal } = controller;
  muteController.bind(video);
  video.addEventListener("volumechange", onVolumeChange, { signal });
  playerFound = true;
  record("player_found", "HTML video player found.");
  video.addEventListener("playing", () => {
    stalledAt = null;
    record("video_playing", "Video entered playing state.");
  }, { signal });
  video.addEventListener("pause", () => record("video_paused", "Video entered paused state."), { signal });
  video.addEventListener("stalled", () => {
    stalledAt = performance.now();
    record("video_stalled", "Video reported a stalled state.");
  }, { signal });
  video.addEventListener("error", () => record("playback_error", "Video element reported a playback error."), { signal });
  video.addEventListener("canplay", () => {
    if (stalledAt !== null) {
      record("video_playing", "Video became playable after a stall.", performance.now() - stalledAt);
      stalledAt = null;
    }
  }, { signal });
}

function inspectPage(): void {
  if (blockingDisabled() || isClipEditor) return;
  const video = document.querySelector("video");
  if (video instanceof HTMLVideoElement) bindVideo(video);

  if (playerFound) {
    window.clearTimeout(mutationTimer);
    mutationTimer = window.setTimeout(() => {
      const now = Date.now();
      if (now - lastUiChangedAt >= UI_CHANGED_THROTTLE_MS) {
        lastUiChangedAt = now;
        record("player_ui_changed", "Player UI structure changed.");
      }
    }, 500);
  }
}

function ensureObserver(): void {
  if (observerAttached || isClipEditor) return;
  observerAttached = true;
  let inspectScheduled: number | undefined;
  new MutationObserver(() => {
    window.clearTimeout(inspectScheduled);
    inspectScheduled = window.setTimeout(inspectPage, 400);
  }).observe(document.documentElement, { childList: true, subtree: true });
}

function showSkipOverlay(): void {
  if (!overlayEl) {
    overlayEl = document.createElement("div");
    overlayEl.textContent = "🛡️ blockmaxxing — switching stream…";
    Object.assign(overlayEl.style, {
      position: "fixed", left: "50%", bottom: "84px", transform: "translateX(-50%)",
      zIndex: "2147483647", background: "rgba(15,16,21,0.92)", color: "#fff",
      font: "600 13px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif",
      padding: "8px 14px", borderRadius: "8px", border: "1px solid #9146ff",
      pointerEvents: "none", opacity: "0", transition: "opacity 0.2s"
    } as Partial<CSSStyleDeclaration>);
    (document.body || document.documentElement).appendChild(overlayEl);
  }
  overlayEl.style.opacity = "1";
  window.clearTimeout(overlayTimer);
  overlayTimer = window.setTimeout(() => {
    if (overlayEl) overlayEl.style.opacity = "0";
  }, 2500);
}

/**
 * Fired by the page-world engine via `twitchshield:blocked`: the built-in engine reports player
 * reloads, while proxy mode reports successful proxied playlist fetches. These are indicative
 * engine signals, not exact ad counts, and any script on the page can dispatch the event.
 */
function onAdBlocked(): void {
  derivePageContext();
  if (blockingDisabled() || isClipEditor) return;

  const decision = healthMonitor.recordEngineSignal();
  if (!decision.allowSideEffects) {
    record(
      "recovery_candidate_detected",
      `Engine signal burst throttled (${decision.recentEvents} events in 60s); skipping overlay/mute.`
    );
    return;
  }

  muteController.trigger(settings.muteDuringAds);
  showSkipOverlay();
  chrome.runtime.sendMessage({
    action: "adBlocked",
    browserTarget: __BROWSER_TARGET__,
    channel,
    pageCategory
  }).catch(() => undefined);
}

async function start(): Promise<void> {
  derivePageContext();
  window.addEventListener("twitchshield:blocked", onAdBlocked);
  window.addEventListener("pagehide", () => {
    muteController.restoreAndClear();
    detachVideo();
  });

  // Ask background to authorize and inject into MAIN world as early as possible (BM-06).
  // Background independently reads storage, checks whitelist/enabled/proxy rules, and skips clip editors.
  if (!isClipEditor) {
    requestEngineInjection();
  }

  settings = await TwitchShieldStorage.getSettings();
  settingsLoaded = true;
  derivePageContext();

  if (blockingDisabled()) {
    if (channel) record("extension_disabled_on_channel", "Ad blocking disabled for this channel.");
    return;
  }

  record("page_loaded", "blockmaxxing active on this page.");
  inspectPage();
  ensureObserver();
}

chrome.runtime.onMessage.addListener((request) => {
  if (request?.action === "syncSettings" && request.settings) {
    settings = request.settings as ExtensionSettings;
    settingsLoaded = true;
    derivePageContext();
    if (blockingDisabled()) {
      muteController.restoreAndClear();
      return;
    }
    if (!isClipEditor) {
      requestEngineInjection();
      inspectPage();
      ensureObserver();
    }
  }
});

void start();
