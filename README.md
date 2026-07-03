<div align="center">

<img src="TwitchShield/assets/icons/icon128.png" alt="TwitchShield" width="96" height="96" />

# TwitchShield

#### Block Twitch ads — locally, privately, in Chrome & Firefox.

[![CI](https://github.com/wpggLabs/TwitchShield/actions/workflows/ci.yml/badge.svg)](https://github.com/wpggLabs/TwitchShield/actions/workflows/ci.yml)
[![Website](https://img.shields.io/badge/site-live-3ecf8e?style=flat-square)](https://wpgglabs.github.io/TwitchShield/)
[![License: MIT](https://img.shields.io/badge/License-MIT-9146ff?style=flat-square)](TwitchShield/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1a73e8?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Local-first](https://img.shields.io/badge/Local--first-✓-22A06B?style=flat-square)](#privacy)

<img src="TwitchShield/assets/store/promo-tile.svg" alt="TwitchShield — block Twitch ads, privately" width="520" />

<br /><br />

<sub>
  <a href="#overview">Overview</a> ·
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/SUBMISSION.md">Store submission</a> ·
  <a href="#keeping-it-working">Maintaining</a>
</sub>

</div>

---

## Overview

Twitch inserts ads directly into the video stream (server-side ad insertion, "SSAI"),
so the classic "block the ad request" approach does not work. TwitchShield runs inside
the Twitch player's media worker, inspects each HLS playlist, and transparently swaps
ad-stitched segments for an ad-free stream requested with a player type that Twitch does
not serve mid-rolls to.

Everything happens on your device. The extension makes no network calls except to
Twitch's own APIs, stores no personal data, and ships no analytics or remote code.

> **Honest expectations.** No Twitch ad blocker is perfect. Twitch changes its ad
> delivery frequently, so any blocker will occasionally let an ad through until it is
> updated. TwitchShield blocks the large majority of ads and is built to be easy to
> patch. See [Limitations](#limitations).

## Features

- **Stream-level ad removal** via HLS playlist interception — the technique that works against SSAI.
- **Per-channel whitelist** — support your favorite streamers by letting their ads play.
- **Blocked-ad counter** and an optional, opt-in on-device diagnostic log.
- **Mute-through-ad** option that silences the player while the clean stream loads.
- **Chrome + Firefox**, both on Manifest V3, from a single codebase.
- **100% local** — no backend, no telemetry, no account access.

## Install

### From source

```bash
npm install
npm run extension:build
```

Then load the unpacked build:

- **Chrome / Edge** — open `chrome://extensions`, enable *Developer mode*, click **Load unpacked**, select `build/chromium`.
- **Firefox** — open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, select `build/firefox/manifest.json`.

### Packaged archives

```bash
npm run pack:chromium   # -> artifacts/twitchshield-chromium.zip
npm run pack:firefox    # -> artifacts/twitchshield-firefox.zip
```

## How it works

| Layer | Responsibility |
| --- | --- |
| `adblock.ts` (MAIN world) | Wraps `window.Worker` so the ad-block payload is injected into the Twitch player's HLS worker before it starts. |
| `adblock-worker.ts` | Runs inside the worker: detects stitched ad markers in each `.m3u8` playlist and substitutes an ad-free playlist. |
| `adblock-config.ts` | The single patchable ruleset — client id, ad markers, player types, token hash. |
| `content.ts` | Injects the engine at `document_start`, applies the whitelist/on-off state, records blocked ads as diagnostics. |
| `packages/core` | Shared, framework-free logic (settings, storage, privacy rules) used by both browser targets. |

## Development

```bash
npm run lint              # TypeScript strict type-check + ESLint
npm test                  # unit (privacy) + build-integrity tests
npm run extension:build   # build Chromium + Firefox into build/
npm run test:smoke:chromium   # load the extension and open popup/options
npm run test:firefox:lint     # validate the Firefox build with web-ext
```

CI runs the full suite on every push and pull request.

## Keeping it working

When Twitch changes its ad delivery, the fix is almost always a one-file edit to
[`TwitchShield/packages/core/src/adblock-config.ts`](TwitchShield/packages/core/src/adblock-config.ts) —
the client id, ad markers, player types, and access-token hash all live there behind a
`signatureVersion`. No logic changes, no remote config fetch. Bump the version, rebuild,
and ship a release. To verify against a live channel:

```bash
RUN_LIVE=1 TWITCH_CHANNEL=<channel> npm run test:live:adblock
```

## Limitations

- Effectiveness depends on Twitch's current ad delivery; expect occasional breakage until updated.
- Brief buffering can occur at ad boundaries while the clean stream is fetched.
- Live-ad effectiveness is not asserted in CI (non-deterministic); spot-check before releasing.

## Privacy

- No cookies, tokens, headers, full URLs, account data, chat, or page snapshots are ever stored.
- Diagnostics are **off by default**, capped locally, and never leave your device.
- Host permissions are limited to `*://*.twitch.tv/*`.

## License

[MIT](TwitchShield/LICENSE) · © wpggLabs. Not affiliated with or endorsed by Twitch Interactive, Inc.
