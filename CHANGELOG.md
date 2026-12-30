# Changelog

All notable changes to blockmaxxing are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.5] - 2026-12-30

### Changed

- Upgraded default blocking engine from `ryanbr/TwitchAdSolutions` `video-swap-new` v1.116 to `Helli24/TwitchAdSolutions` `vaft` **v68.24.2** (MIT, pinned commit `14537d11ef6c47e1527e1ac54057a5586ab8e30b`) with `LiveRecordingBackup = true` enabled via `scripts/engine-adapter.mjs` (remote GitHub update check completely stripped — zero non-Twitch requests).
- On channels that save public broadcasts (`vod=RECORDING`), the engine now falls back to Twitch's ad-free live DVR recording whenever all backup player types carry stitched ads, cutting observed blank/loading duration from **`~62.8s` to `6s–10s`** on pre-rolls (`rtainjapan`, `stylishnoob4`) and **`0s`** on a 150s mid-roll (`caedrel`), then returns to live when the break ends. Channels with subscriber-only or disabled VODs (`HTTP 403`, e.g., `chess`) degrade gracefully to strip-and-wait and recover cleanly when the break ends.
- Retained `video-swap-new` and `vaft` adapter contracts for one-command rollback if needed.
- Changed `update-engine.yml` schedule from biweekly (`0 6 1,15 * *`) to **daily** (`0 6 * * *`), read-only against `Helli24/TwitchAdSolutions` (`helli24-vaft`).

## [1.0.4] - 2026-12-30

### Security

- Eliminated `web_accessible_resources` exposure and query-string `proxy-engine.js` loading (`BM-06`): both the built-in engine and optional proxy injector (`installProxyEngine`) are now injected solely via `scripting.executeScript({ world: "MAIN" })` from the background worker after independently validating storage settings, whitelist, sender origin, and (on Firefox 140+) optional `websiteActivity` data consent. No Twitch page script can enable proxy mode.
- Added explicit `credentials: "omit"` and `referrerPolicy: "no-referrer"` to optional proxy fetches (`BM-23`), skipped ES module workers, and revoked temporary wrapper blob URLs (`BM-14`).
- Added sender origin and schema validation (`sanitizeSettings`) to `updateSettings` and `recordDiagnostic` handlers in `background.ts` (`BM-07c`).
- Pinned all GitHub Actions workflows to verified Node 24-native 40-character commit SHAs (`actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0`, `actions/upload-artifact@v7.0.2`, `softprops/action-gh-release@v3.1.1`) and restricted `update-engine.yml` to read-only upstream checks (`contents: read`, `issues: write`) against explicitly pinned commit SHAs + LF SHA-256 (`BM-10`).
- Proxy URLs require HTTPS; insecure HTTP URLs are preserved in legacy storage but rejected at runtime.

### Changed

- Updated vendored blocking engine from archived `pixeltris/TwitchAdSolutions` `video-swap-new` v1.55 to maintained fork `ryanbr/TwitchAdSolutions` `video-swap-new` v1.116 (pinned commit `93d5c2ba1f1a1ae07373693746cb8da65987aba0`, MIT) via contract-driven `scripts/engine-adapter.mjs` (`BM-01`). Adds hidden-iframe filtering, clip-editor freeze guard, 30s reload cooldown, worker crash recovery, JSON-escaped blob URLs, bounded fetch timeouts, and replay ad blocking.
- Added Firefox `browser_specific_settings.gecko.data_collection_permissions` (`required: ["none"]`, `optional: ["websiteActivity"]`), `gecko.strict_min_version: "140.0"`, and `gecko_android.strict_min_version: "142.0"` to comply with Mozilla's post-November-2025 built-in consent requirement while preserving `blockmaxxing@local.extension` (`BM-04`, 0 warnings under `web-ext@10.10.0`).
- Changed `release.yml` to trigger only on explicit `vX.Y.Z` tags or manual `workflow_dispatch` (prevents accidental premature releases on `main` pushes, `BM-08`) with `SHA256SUMS.txt` and deterministic ZIP timestamps (`BM-19`).
- Diagnostics default to off; a one-time upgrade migration disables the ambiguous legacy value while preserving other settings and saved logs.
- Toolbar badge counts persist in `chrome.storage.session` (resilient across MV3 service-worker restarts, `BM-07a`), global counter increments are mutex-serialized (`BM-07b`), and UI copy accurately describes indicative engine reload signals rather than exact ads blocked.
- Improved popup/dashboard accessibility (`lang="en"`, `<label>`s, `aria-pressed`/`aria-label`, `role="status"`, WCAG AA contrast, responsive `@media` grid) and throttled `player_ui_changed` diagnostics to ≥10s (`BM-12`).
- Replaced external raw SVG `og:image`/hero asset in `docs/index.html` with local `docs/promo-tile.png` (`BM-24`).

### Fixed

- Fixed `muteThroughAd()` permanent-mute bug (`BM-05`): `MuteController` now preserves the user's original mute preference across overlapping signals, respects manual user mute/unmute changes mid-window, and restores on channel navigation/teardown.
- Fixed `bindVideo()` listener leak by aborting previous video-element listeners on `<video>` swap and `pagehide`.
- Upgraded dev toolchain (`web-ext@10.10.0`, `archiver@8.0.0`, `typescript-eslint@8.79.0`, `eslint@9.39.5`), reducing `npm audit` from 35 advisories (4 critical) to 15 dev-only advisories (0 critical).
- Fixed Firefox `data_collection` permission check throwing on Chromium 149+ (`globalThis.browser.permissions.request`) by gating on `__BROWSER_TARGET__ === "firefox"`.
- Fixed proxy Enable button failing before input blur (`BM-13`), expanded Twitch single-segment reserved route detection (`BM-15`), fixed `options.ts` debug report (`proxyEnabled` boolean without `proxyUrl`, no textarea overwrite), renamed diagnostic export to `blockmaxxing-diagnostics-*.json`, and fixed CSS font typo (`Monro` → `Monaco`).
- Ignore page-world signals while blocking is paused or the current channel is whitelisted, including after SPA navigation, and validate senders without breaking embedded frames or drifted SPA URLs.
- Added `RecoveryHealthMonitor` sliding-window burst throttling (`max 6 signals / 60s`, 30s cooldown) to protect against UI/mute churn.

## [1.0.3] - 2026-07-03

### Fixed

- Removed the Firefox `data_collection_permissions` manifest key, which triggered an AMO
  validation warning because it requires Firefox 140+ while the extension supports 113+.
  "No data collected" is declared in the AMO submission form instead.

## [1.0.2] - 2026-07-03

### Changed

- **Renamed the extension to blockmaxxing** to avoid using the Twitch trademark in the
  product name (shown in stores as "blockmaxxing — Ad Blocker for Twitch").
- New app icon (purple shield + check) and redesigned promo tile.
- Debounced the content-script DOM observer for lower overhead on Twitch's busy pages.

### Added

- **Toolbar badge counter** showing indicative engine-signal events on the current tab
  (not an exact per-ad count), reset on navigation.
- **Automated engine updates**: a weekly GitHub Action refreshes the vendored engine from
  upstream, bumps the version, and opens a PR when it changes.
- **Auto-release on merge**: merging a version-bumping change to `main` builds, validates,
  and publishes a GitHub release with both packaged extensions attached.
- **"Skipping ad…" overlay** shown briefly when an ad is blocked.
- **"Report a problem"** button in the dashboard that copies a local, no-upload debug
  report and links to a new GitHub issue.
- **Experimental opt-in HTTPS proxy mode** (off by default): route matching playlist requests
  through a proxy you configure. It replaces the built-in engine; failures retry Twitch's
  original request rather than activating the built-in engine.

## [1.0.1] - 2026-07-03

### Changed

- **Replaced the ad-block engine** with the maintained, MIT-licensed
  [TwitchAdSolutions](https://github.com/pixeltris/TwitchAdSolutions) (video-swap-new)
  engine, vendored with attribution. The previous in-house engine detected ads but did
  not reliably remove them; the vendored engine does proper segment-level stream swapping.
- Ad blocking and the on-device activity log are now **enabled by default**, so the
  extension works immediately after install.

### Fixed

- The blocked-ad counter now increments only on **real** stream-level blocks (via a
  `twitchshield:blocked` event from the engine) instead of transient DOM ad markers, so
  it no longer over-counts while an ad is on screen.

## [1.0.0] - 2026-07-03

First public release: blockmaxxing becomes a working, privacy-first Twitch ad blocker
for Chrome and Firefox.

### Added

- **Client-side ad-blocking engine** that hooks the Twitch player's HLS worker, detects
  server-side-inserted (SSAI) ad markers in the media playlist, and substitutes an
  ad-free playlist requested with a non-mid-roll player type. No backend; only Twitch's
  own APIs are contacted.
- **Centralized signature config** (`adblock-config.ts`) holding every Twitch-dependent
  value behind a `signatureVersion`, so updates are a one-file change.
- **Mute-through-ad** option that briefly silences the player while the clean stream
  loads, with a toggle in the dashboard.
- **Per-channel whitelist** to let favorite streamers' ads play.
- **Blocked-ad counter** and an optional, opt-in on-device diagnostic log.
- **GitHub Pages landing site**, Chrome Web Store / Firefox AMO submission guide, and a
  store-assets checklist with a promo graphic.
- **CI/CD** (GitHub Actions): type-check, ESLint, unit + build-integrity tests, both
  builds, Firefox validation, and a Chromium smoke test on every push and pull request.
- **ESLint** with typed `no-floating-promises`, plus an opt-in live ad-block test
  (`RUN_LIVE=1 npm run test:live:adblock`).

### Changed

- Popup now reflects real settings state, replacing the previous placeholder controls
  and hard-coded UI, with inline status messages instead of `alert()`.
- Manifests, README, and dashboard copy now describe ad blocking rather than passive
  observation.

### Fixed

- Two floating-promise bugs in the background worker and popup, surfaced by the new
  `no-floating-promises` rule.

[Unreleased]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.5...HEAD
[1.0.5]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/wpggLabs/blockmaxxing/releases/tag/v1.0.0
