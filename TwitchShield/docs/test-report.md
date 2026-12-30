# blockmaxxing Test Status

This report records checks run against the local 1.0.4 candidate on 19 October 2026. It does not claim live Twitch ad-block effectiveness, Firefox runtime behavior, store approval, or a deployed website.

## Automated coverage

| Check | Command | Current result |
| --- | --- | --- |
| TypeScript + ESLint | `npm run lint` | PASS |
| Unit + build-integrity | `npm test` | PASS: 12 unit tests and 2 integrity tests |
| Chromium + Firefox builds | `npm run extension:build` | PASS |
| Chromium browser smoke | `npm run test:smoke:chromium` | PASS: 1 test; covers diagnostics migration/default, proxy validation, engine injection, signal counting/filtering, SPA navigation, embedded frames, whitelist and pause/resume signal gating. It asserts an already-injected engine persists until reload, and the popup distinguishes an enabled setting from a verified ad block and explains diagnostics-off state. |
| Firefox package validation | `npm run test:firefox:lint` | PASS: 0 errors, 0 warnings, 1 `MISSING_DATA_COLLECTION_PERMISSIONS` notice that the property will be required in the future |
| Vendored-engine parity | Read-only in-memory replay of `scripts/update-engine.mjs` against upstream | Both browser copies exactly match transformed TwitchAdSolutions `video-swap-new` v1.55 |
| Real Twitch observation | `npm run test:live:chromium` | Observation only: extension loaded; popup/options and diagnostics default were correct; engine version 23 appeared on two live-channel routes, a VOD route, and a clip route; video elements were present; no ad UI markers appeared; diagnostics stopped writing after disable. This does not prove playback or ad suppression. |
| Live ad check without opt-in variables | `env -u RUN_LIVE -u TWITCH_CHANNEL npm run test:live:adblock` | SKIPPED as designed; not a pass |
| Store packages | `npm run pack:chromium` / `npm run pack:firefox` | Both generated ZIPs verified at version 1.0.4 with root `manifest.json`; no upload performed |

## Verification status

| Area | Status |
| --- | --- |
| Chromium unpacked extension, popup, options, and event path | Covered by the synthetic Playwright smoke test |
| Firefox manifest/build lint | Verified; interactive Firefox runtime is not verified |
| Real Twitch page-world engine injection | Verified on live, second-channel, VOD, and clip routes in headless Chromium: engine version 23 appeared and video elements were present. No ad UI marker appeared; this proves injection only, not active playback or ad removal. |
| Logged-out Twitch playback | NOT VERIFIED |
| Logged-in Twitch playback | NOT VERIFIED |
| A real pre-roll or mid-roll handled and playback recovered | NOT VERIFIED; the live test has not yet been run with a confirmed-live channel and observed ad opportunity |
| Chrome Web Store / AMO submission package and approval | NOT VERIFIED in this run; no store upload was performed |
| GitHub Pages homepage/privacy page | NOT LIVE: both configured URLs returned HTTP 404 on 19 October 2026 |
| Public store versions | Chrome Web Store and AMO show 1.0.3; local 1.0.4 packages are not uploaded |
| Public privacy-policy fields | Chrome links to the 404 GitHub Pages policy; AMO's public API reports no privacy policy attached |
| GitHub automation | The engine-update workflow is `disabled_inactivity` (last success 5 October 2026); latest CI success is 4 July 2026 |

The simulation and real-page injection checks do not demonstrate Twitch ad suppression. A live run that sees no ad opportunity is inconclusive; do not present it as a pass. The network still carries Twitch's raw playlists because the built-in engine processes them inside the player worker.
