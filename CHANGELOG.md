# Changelog

All notable changes to blockmaxxing are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

- **Toolbar badge counter** showing the number of ads blocked on the current tab
  (uBlock-style), reset on navigation.
- **Automated engine updates**: a weekly GitHub Action refreshes the vendored engine from
  upstream, bumps the version, and opens a PR when it changes.
- **Auto-release on merge**: merging a version-bumping change to `main` builds, validates,
  and publishes a GitHub release with both packaged extensions attached.
- **"Skipping ad…" overlay** shown briefly when an ad is blocked.
- **"Report a problem"** button in the dashboard that copies a local, no-upload debug
  report and links to a new GitHub issue.
- **Experimental opt-in proxy fallback** (off by default): route the playlist through your
  own luminous-ttv-compatible proxy when the built-in engine is temporarily broken.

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

[Unreleased]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.3...HEAD
[1.0.3]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/wpggLabs/blockmaxxing/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/wpggLabs/blockmaxxing/releases/tag/v1.0.0
