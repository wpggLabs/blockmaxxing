<div align="center">

# 🛡️ TwitchShield

**A privacy-first ad blocker for Twitch — Chrome &amp; Firefox.**

Removes stream-level (server-side) Twitch ads locally in your browser.
No backend. No telemetry. No account access. Open source.

[![CI](https://github.com/wpggLabs/TwitchShield/actions/workflows/ci.yml/badge.svg)](https://github.com/wpggLabs/TwitchShield/actions/workflows/ci.yml)

[Website](https://wpgglabs.github.io/TwitchShield/) · [Install](#install) · [How it works](#how-it-works) · [Submitting to stores](docs/SUBMISSION.md)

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

- **Stream-level ad removal** via HLS playlist interception (the technique that works against SSAI).
- **Per-channel whitelist** — support your favorite streamers by letting their ads play.
- **Blocked-ad counter** and an optional, opt-in on-device diagnostic log.
- **Chrome + Firefox**, both on Manifest V3, from a single codebase.
- **100% local** — no backend, no telemetry, no account access.

## Requirements

- Node.js 20 or newer
- npm

## Install

### From source (recommended today)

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
| `content.ts` | Injects the engine at `document_start`, applies the whitelist/on-off state, and records blocked ads as diagnostics. |
| `packages/core` | Shared, framework-free logic (settings, storage, privacy rules) used by both browser targets. |

## Scripts

```bash
npm run lint             # TypeScript strict type-check
npm test                 # unit (privacy) + build-integrity tests
npm run extension:build  # build Chromium + Firefox into build/
npm run test:firefox:lint # validate the Firefox build with web-ext
```

## Limitations

- Effectiveness depends on Twitch's current ad delivery; expect occasional breakage until updated.
- Brief buffering can occur at ad boundaries while the clean stream is fetched.
- The access-token query hash and player-type values may need periodic updates.

## Keeping it working

When Twitch changes its ad delivery, the fix is almost always a one-file edit to
[`TwitchShield/packages/core/src/adblock-config.ts`](TwitchShield/packages/core/src/adblock-config.ts) —
the client id, ad markers, player types, and access-token hash all live there behind a
`signatureVersion`. No logic changes, no remote config fetch. Bump the version, rebuild,
and ship a release.

## Privacy

- No cookies, tokens, headers, full URLs, account data, chat, or page snapshots are ever stored.
- Diagnostics are **off by default**, capped locally, and never leave your device.
- Host permissions are limited to `*://*.twitch.tv/*`.

## Submitting to the stores

See **[docs/SUBMISSION.md](docs/SUBMISSION.md)** for step-by-step Chrome Web Store and
Firefox Add-ons (AMO) submission instructions.

## License

[MIT](TwitchShield/LICENSE). Not affiliated with or endorsed by Twitch Interactive, Inc.
