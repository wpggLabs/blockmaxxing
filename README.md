<div align="center">

<img src="TwitchShield/assets/icons/icon128.png" alt="blockmaxxing" width="96" height="96" />

# blockmaxxing

#### Local stream-level ad blocking for Twitch in Chrome & Firefox.

[![Chrome Web Store](https://img.shields.io/badge/Chrome-Add%20to%20Chrome-4285F4?logo=googlechrome&logoColor=white&style=flat-square)](https://chromewebstore.google.com/detail/ibkcleanjahcmbnmhogeampmhoakejfd)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox-Add%20to%20Firefox-FF7139?logo=firefoxbrowser&logoColor=white&style=flat-square)](https://addons.mozilla.org/en-US/firefox/addon/blockmaxxing-ad-blocker/)

[![CI](https://github.com/wpggLabs/blockmaxxing/actions/workflows/ci.yml/badge.svg)](https://github.com/wpggLabs/blockmaxxing/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-9146ff?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1a73e8?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Local-first](https://img.shields.io/badge/Local--first-✓-22A06B?style=flat-square)](#privacy)

<img src="TwitchShield/assets/store/promo-tile.svg" alt="blockmaxxing — local-first stream-level Twitch ad blocking" width="520" />

<br /><br />

<sub>
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/SUBMISSION.md">Store submission</a> ·
  <a href="audits/2026-10-19-weekly-audit.md">Current project audit</a>
</sub>

</div>

---

## Overview

Twitch inserts ads directly into the video stream (server-side ad insertion, "SSAI"),
so the classic "block the ad request" approach does not work. The built-in engine runs
inside the Twitch player's media worker, inspects HLS playlists, and asks the player to
switch to a clean backup stream when one is available.

The built-in engine runs in your browser and communicates with Twitch services to load and
process streams. The extension has no developer-operated backend, analytics, telemetry, or
remote code. Your settings and whitelist stay in browser storage; optional diagnostics are
off by default and remain local. If you configure the experimental proxy, matching Twitch
playlist requests go to that server; its operator can see the channel name and connection
metadata, including your IP address. We do not operate or control your proxy.

> **Honest expectations.** Twitch changes its ad delivery frequently, so effectiveness
> can change or ads may get through. Automated tests do not establish a live ad-blocking
> success rate; a manual live check is inconclusive unless an ad break is actually observed.
> See [Limitations](#limitations).

## Features

- **Stream-level ad blocking** via HLS playlist processing, designed for Twitch's SSAI delivery.
- **Per-channel whitelist** — support your favorite streamers by letting their ads play; reload already-open tabs after changing the list.
- **Indicative engine-signal counter** (not an exact count of ads) and an optional, opt-in on-device diagnostic log.
- **Mute-through-ad** option that briefly mutes the player during a stream switch.
- **Chrome + Firefox**, both on Manifest V3, from a single codebase.
- **Local-first** — no developer-operated backend, telemetry, or account access; a user-configured proxy is an explicit exception.

## Install

**From your browser's store (recommended):**

- **Chrome / Edge:** [Add to Chrome](https://chromewebstore.google.com/detail/ibkcleanjahcmbnmhogeampmhoakejfd)
- **Firefox:** [Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/blockmaxxing-ad-blocker/)

### From source

```bash
npm ci
npm run extension:build
```

Then load the unpacked build:

- **Chrome / Edge** — open `chrome://extensions`, enable *Developer mode*, click **Load unpacked**, select `build/chromium`.
- **Firefox** — open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, select `build/firefox/manifest.json`.

### Packaged archives

```bash
npm run pack:chromium   # -> artifacts/blockmaxxing-chromium.zip
npm run pack:firefox    # -> artifacts/blockmaxxing-firefox.zip
```

## How it works

| Layer | Responsibility |
| --- | --- |
| `vendor/twitch-adblock-engine.js` | The ad-block engine — hooks the Twitch player's HLS worker, detects stitched ad segments, and swaps to a clean backup stream. Vendored from the MIT-licensed maintained fork [`ryanbr/TwitchAdSolutions`](https://github.com/ryanbr/TwitchAdSolutions) (pinned commit SHA + SHA-256 in [`TwitchShield/docs/engine-provenance.json`](TwitchShield/docs/engine-provenance.json); original `pixeltris/TwitchAdSolutions` archived 2026-03-05). |
| `content.ts` | Injects the selected engine at `document_start` when enabled and not whitelisted; reports best-effort page-world engine signals. |
| `background.ts` | Persists settings + indicative engine-signal counts and fans setting changes out to open tabs. |
| `packages/core` | Shared, framework-free logic (settings, storage, privacy rules) used by both browser targets. |

blockmaxxing stands on the shoulders of the open-source Twitch-adblock community — the
engine is the well-maintained [TwitchAdSolutions](https://github.com/pixeltris/TwitchAdSolutions)
script (the same core VAFT and PurpleAdblock build on), vendored with its MIT license.

## Development

```bash
npm run lint              # TypeScript strict type-check + ESLint
npm test                  # unit (privacy) + build-integrity tests
npm run extension:build   # build Chromium + Firefox into build/
npm run test:smoke:chromium   # load the extension and open popup/options
npm run test:firefox:lint     # validate the Firefox build with web-ext
```

CI runs the full suite on every push and pull request.

## Engine updates & releases

The upstream engine watcher ([`update-engine.yml`](.github/workflows/update-engine.yml)) runs read-only
on the 1st and 15th of each month against `ryanbr/TwitchAdSolutions` (never auto-commits or
auto-merges unreviewed JS). When a new commit passes `scripts/engine-adapter.mjs` contract checks,
it opens a tracking issue with the exact commit SHA and LF SHA-256.

1. Review the upstream diff on a feature branch, apply with `node scripts/update-engine.mjs --commit <40-hex-sha> --strategy video-swap-new`, and run the full test suite plus live ad verification.
2. Push the version bump via PR and merge to `main`.
3. Push an explicit tag `vX.Y.Z` (or run `workflow_dispatch`) to trigger [Release](.github/workflows/release.yml), which validates, builds deterministic archives + `SHA256SUMS.txt`, and publishes a GitHub release (merging to `main` alone never auto-releases).
4. Upload the verified zips to Chrome Web Store and Firefox AMO (see [docs/SUBMISSION.md](docs/SUBMISSION.md)).

To check upstream freshness manually without modifying files: `node scripts/update-engine.mjs --check --strategy video-swap-new`.

For a manual release, bump the version, update the changelog, inspect the complete diff (including
new files), run the checks below, and stage all intended files. A version change pushed to `main`
triggers the GitHub release workflow; `git commit -am` alone would omit new files.

```bash
node scripts/bump-version.mjs patch   # updates package.json, package-lock, manifests, and popup badges
```

Refresh the engine locally any time with `npm run update:engine`. To check it against a stream
that is live right now, run `RUN_LIVE=1 TWITCH_CHANNEL=<channel> npm run test:live:adblock`. It
passes only if the engine reacts to a real ad break and playback is still playing afterwards; a
run that sees no ad break is skipped as inconclusive. It cannot show that a viewer saw no ad
(the engine strips ads inside the player, so the network still carries Twitch's raw playlists),
so watch the stream as well.

## Proxy mode (experimental, opt-in)

For advanced users, the dashboard has an **experimental** proxy option: point it at your own
[luminous-ttv](https://github.com/AlyoshaVasilieva/luminous-ttv)-compatible proxy and the
matching playlist requests are routed through it instead. It is **off by default**. When enabled,
the proxy operator can see the channel and connection metadata, including your IP address.
Proxy URLs must use HTTPS; insecure HTTP is not accepted. The proxy engine is used *instead of*
the built-in engine. If the proxy fails or Twitch blocks it, the player makes Twitch's original
request and the built-in engine does not take over. Ads may not be blocked until you turn the
proxy off and reload Twitch. The default
engine needs no setup.

## Limitations

- Effectiveness depends on Twitch's current ad delivery; expect occasional breakage until updated.
- Brief buffering can occur at ad boundaries while the clean stream is fetched.
- Live-ad effectiveness is not asserted in CI (non-deterministic); spot-check before releasing.
- The badge is an indicative engine-signal count, not a measurement of ads. The built-in engine can signal more than once per ad break; in proxy mode each successful proxied playlist fetch signals. Scripts running on Twitch can forge the page event used to report it (and may trigger the skip overlay or optional mute).
- Engine selection, blocking toggles, and whitelist changes are applied when the page-world engine is injected. Reload open Twitch tabs after changing blocking, proxy, or whitelist settings; an already-injected engine cannot be removed in place.

## Website status

The landing-page and privacy-policy sources are in [`docs/index.html`](docs/index.html) and
[`docs/privacy.html`](docs/privacy.html). The configured GitHub Pages URL is currently not
deployed; restore Pages before using those public URLs in a store listing.

## Privacy

- The extension does not store Twitch credentials, account identity, chat, page snapshots, full URLs, or request/response payloads. Your chosen channel names can appear in the local whitelist and, if diagnostics are enabled, local event records.
- The on-device activity log is **local-only**, capped, and clearable. Diagnostics are off by default; nothing is uploaded to the project maintainers.
- A copied debug report includes browser details, the signal total, and up to 20 recent events; channel names may be present. It is not sent automatically, so review it before sharing.
- The built-in engine communicates with Twitch. If you explicitly enable a proxy, matching Twitch channel-playlist requests go to the server you choose; it can see the channel and ordinary connection metadata, including your IP address. Proxy URLs must use HTTPS. If the proxy fails, the engine retries Twitch's original request; it does not switch back to the built-in engine.
- Host permissions are limited to `*://*.twitch.tv/*`.

## License

[MIT](LICENSE) · © wpggLabs. Not affiliated with or endorsed by Twitch Interactive, Inc.
