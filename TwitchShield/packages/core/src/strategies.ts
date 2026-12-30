import { EngineStrategyId } from "./types.js";

export interface EngineStrategyMetadata {
  id: EngineStrategyId;
  label: string;
  vendorFile: string;
  upstreamRepo: string;
  upstreamCommit: string;
  upstreamVersion: string;
  license: "MIT";
  adapterContract: "ubo-reload-player" | "vaft-reload-player";
  skipClipEditor: boolean;
}

/**
 * Shipped blocking strategy metadata.
 * Only one strategy is injected per frame; incompatible engines are never stacked.
 */
export const DEFAULT_STRATEGY_ID: EngineStrategyId = "helli24-vaft";

export const ENGINE_STRATEGIES: Record<EngineStrategyId, EngineStrategyMetadata> = {
  "helli24-vaft": {
    id: "helli24-vaft",
    label: "vaft + liveRecordingBackup (Helli24/TwitchAdSolutions)",
    vendorFile: "vendor/twitch-adblock-engine.js",
    upstreamRepo: "https://github.com/Helli24/TwitchAdSolutions",
    upstreamCommit: "14537d11ef6c47e1527e1ac54057a5586ab8e30b",
    upstreamVersion: "68.24.2",
    license: "MIT",
    adapterContract: "vaft-reload-player",
    skipClipEditor: true
  },
  "video-swap-new": {
    id: "video-swap-new",
    label: "video-swap-new (ryanbr/TwitchAdSolutions)",
    vendorFile: "vendor/twitch-adblock-engine.js",
    upstreamRepo: "https://github.com/ryanbr/TwitchAdSolutions",
    upstreamCommit: "93d5c2ba1f1a1ae07373693746cb8da65987aba0",
    upstreamVersion: "1.116",
    license: "MIT",
    adapterContract: "ubo-reload-player",
    skipClipEditor: true
  },
  vaft: {
    id: "vaft",
    label: "vaft (ryanbr/TwitchAdSolutions — evaluation candidate)",
    vendorFile: "vendor/twitch-adblock-engine.js",
    upstreamRepo: "https://github.com/ryanbr/TwitchAdSolutions",
    upstreamCommit: "93d5c2ba1f1a1ae07373693746cb8da65987aba0",
    upstreamVersion: "68.5.144",
    license: "MIT",
    adapterContract: "vaft-reload-player",
    skipClipEditor: true
  }
};

export function resolveStrategy(id?: EngineStrategyId): EngineStrategyMetadata {
  // Only the vendored default strategy is shipped unless a verified alternate file is bundled.
  void id;
  return ENGINE_STRATEGIES[DEFAULT_STRATEGY_ID];
}
