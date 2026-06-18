/** Unit simulations only. These tests do not launch a browser or contact Twitch. */
import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_SETTINGS, ProtectionMode } from "../packages/core/src/types.ts";
import { MockTwitchStream } from "../packages/test-fixtures/test-runner.ts";

test("simulation: default settings", () => {
  assert.equal(DEFAULT_SETTINGS.enabled, true);
  assert.equal(DEFAULT_SETTINGS.mode, ProtectionMode.BALANCED);
  assert.equal(DEFAULT_SETTINGS.muteDuringAds, true);
});

test("simulation: ad state mutes and restores playback", async () => {
  const stream = new MockTwitchStream({ ...DEFAULT_SETTINGS, muteDuringAds: true });
  const ad = stream.enableAd(10);
  assert.equal(stream.state.isMuted, true);
  await ad;
  assert.equal(stream.state.isMuted, false);
});

test("simulation: ad state lowers and restores quality", async () => {
  const stream = new MockTwitchStream({ ...DEFAULT_SETTINGS, lowQualityDuringAds: true });
  const ad = stream.enableAd(10);
  assert.equal(stream.state.quality, "360p");
  await ad;
  assert.equal(stream.state.quality, "1080p");
});

test("simulation: configured recovery clears a stall", () => {
  const stream = new MockTwitchStream(DEFAULT_SETTINGS);
  stream.state.isAdPlaying = true;
  stream.triggerStall();
  assert.equal(stream.state.playbackStalled, false);
});
