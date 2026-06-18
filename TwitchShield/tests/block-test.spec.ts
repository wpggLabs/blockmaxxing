/**
 * TwitchShield Unit Verification Tests
 */

import { MockTwitchStream } from "../packages/test-fixtures/test-runner.ts";
import { DEFAULT_SETTINGS, ProtectionMode } from "../packages/core/src/types.ts";

// A simple local test runner assertions helper
function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export async function runTestSuites() {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    try {
      await fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  };

  // Test Case 1: Default initialization parameters check
  await runTest("Default Settings Checklist Validation", () => {
    assert(DEFAULT_SETTINGS.enabled === true, "Should be enabled by default");
    assert(DEFAULT_SETTINGS.mode === ProtectionMode.BALANCED, "Balanced mode default");
    assert(DEFAULT_SETTINGS.muteDuringAds === true, "Mutes ads by default");
  });

  // Test Case 2: Ad muting action sequence trigger check
  await runTest("Stream ad muting response cycle simulation", async () => {
    const customSettings = { ...DEFAULT_SETTINGS, muteDuringAds: true };
    const stream = new MockTwitchStream(customSettings);
    
    assert(stream.state.isMuted === false, "Stream initially unmuted");
    
    // Simulate ad event of 100ms
    const adPromise = stream.enableAd(100);
    assert(stream.state.isMuted === true, "Stream muted when ad plays");
    
    await adPromise;
    assert(stream.state.isMuted === false, "Stream unmuted after ad plays");
  });

  // Test Case 3: Ad-segment quality reduction simulation
  await runTest("Resolution downgrade adaptation check", async () => {
    const customSettings = { ...DEFAULT_SETTINGS, lowQualityDuringAds: true };
    const stream = new MockTwitchStream(customSettings);
    
    assert(stream.state.quality === "1080p", "High-def stream matches clean state");
    const adPromise = stream.enableAd(80);
    assert(stream.state.quality === "360p", "Downgrades stream quality to preserve HLS frames");
    
    await adPromise;
    assert(stream.state.quality === "1080p", "Restores high-def state instantly");
  });

  // Test Case 4: Stalling playback triggers recovery reload
  await runTest("Error 3000 / Stall automatic recovery loop", () => {
    const stream = new MockTwitchStream(DEFAULT_SETTINGS);
    
    // Set ad active to simulate ad stalls
    stream.state.isAdPlaying = true;
    stream.triggerStall();
    
    assert(stream.state.playbackStalled === false, "Stall state successfully recovered");
  });

  return results;
}
