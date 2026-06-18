# Next-Phase Decision

## 1. What can the extension reliably observe today?

Evidence verifies page load, HTML video discovery, playing, paused, stalled and error event listeners, generic player UI mutation, supported ad UI marker presence, and a stalled-player recovery candidate. Real public Chromium checks verified page load, player discovery, play/pause, and generic UI changes across live, VOD, and clip pages.

## 2. What cannot it observe?

It does not inspect network traffic, HLS playlists, request metadata, account state, or server-side ad insertion. A real run did not establish that supported ad UI markers appear for every Twitch ad or player variant.

## 3. Did a real Twitch ad appear during testing?

NOT OBSERVED.

## 4. Did the extension detect a real ad-related signal?

NOT OBSERVED. Generic player UI changes were not counted as ad-related signals.

## 5. Is there enough evidence to begin a blocking/recovery prototype?

No. There is enough evidence for passive player-state diagnostics, but no captured real ad event or validated ad-specific signal.

## 6. What is the single highest-risk technical unknown?

Whether a stable, privacy-safe DOM signal appears consistently during real Twitch pre-rolls and mid-rolls across live, VOD, clip, logged-out, and browser variants.

## 7. What must be tested manually on the user's Windows browser?

- Load `build/chromium` in normal Google Chrome and verify diagnostics default off, popup/options, live/VOD/clip pages, channel switching, and enabled/disabled writes.
- Load `build/firefox/manifest.json` temporarily in Firefox and repeat the same checks.
- Observe long enough to encounter a real pre-roll or mid-roll, record whether an allowed ad UI marker appears, and do not infer blocking from an absent ad.
- Record any buffering, stall, or playback error without using credentials or collecting network/private data.
