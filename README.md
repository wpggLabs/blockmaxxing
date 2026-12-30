<div align="center">

<img src="TwitchShield/assets/icons/icon128.png" alt="blockmaxxing shield icon" width="96" height="96" />

# blockmaxxing

#### Local stream-level (SSAI) ad blocking for Twitch in Chrome, Edge &amp; Firefox.

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20%2F%20Edge-Add%20from%20Store-4285F4?logo=googlechrome&logoColor=white&style=flat-square)](https://chromewebstore.google.com/detail/ibkcleanjahcmbnmhogeampmhoakejfd)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox-Add%20to%20Firefox-FF7139?logo=firefoxbrowser&logoColor=white&style=flat-square)](https://addons.mozilla.org/en-US/firefox/addon/blockmaxxing-ad-blocker/)
[![Latest Release](https://img.shields.io/github/v/release/wpggLabs/blockmaxxing?style=flat-square&color=9146ff)](https://github.com/wpggLabs/blockmaxxing/releases/latest)

[![CI](https://github.com/wpggLabs/blockmaxxing/actions/workflows/ci.yml/badge.svg)](https://github.com/wpggLabs/blockmaxxing/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-9146ff?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-1a73e8?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Website](https://img.shields.io/badge/Website-Live-22A06B?style=flat-square)](https://wpgglabs.github.io/blockmaxxing/)

<img src="TwitchShield/assets/store/promo-tile.svg" alt="blockmaxxing — local-first stream-level Twitch ad blocking" width="520" />

<br /><br />

<sub>
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#limitations">Limitations</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="STATUS.md">Status</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="docs/SUBMISSION.md">Store submission</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a>
</sub>

</div>

---

## Overview

Twitch stitches video ads directly into live playlists (**server-side ad insertion, SSAI**), so classic URL-blocking filters miss them. blockmaxxing injects an open-source HLS worker engine inside Twitch's player to detect stitched ad segments, switch to a clean backup stream when one is available, and fall back to Twitch's public live recording when every backup carries ads.

The built-in engine runs in your browser and talks to Twitch services to load and process streams. There is **no developer-operated backend, analytics, telemetry, account system, or remote executable code**. Settings and your channel whitelist stay in browser-local storage; optional diagnostics are off by default and remain on-device.

> **Honest expectations.** Twitch changes ad delivery regularly. blockmaxxing targets **server-side (SSAI)** stream ads; **client-side (CSAI)** video ads (for example, `gcdn.2mdn.net`) can still appear. No blocker guarantees 100% removal or uninterrupted playback. See [Limitations](#limitations).

## Features

- **Stream-level (SSAI) ad mitigation** via HLS playlist inspection and clean backup stream switching.
- **Public live-recording fallback** — when all backup player types carry stitched ads on a channel with public broadcasts enabled, playback continues from Twitch's live recording (slightly behind live) and reloads back to live when the break ends.
- **Per-channel whitelist** — let ads play for streamers you want to support (reload open tabs after changing the list).
- **Mute-through-ad** option that briefly silences the player during a swap while preserving your original mute state across repeated events.
- **Indicative engine-signal badge** (not an exact count of ads) and an optional, off-by-default on-device diagnostic log.
- **Chrome, Edge & Firefox** on Manifest V3 from one TypeScript codebase.

## Install

| Browser | Supported Versions | Store Link | Current Store Status (30 Dec 2026) |
| --- | --- | --- | --- |
| **Firefox** | `140+` (Android `142+`) | [Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/blockmaxxing-ad-blocker/) | **`v1.0.5` live** |
| **Chrome / Edge** | Chromium MV3 | [Add to Chrome](https://chromewebstore.google.com/detail/ibkcleanjahcmbnmhogeampmhoakejfd) | `v1.0.3` live · `v1.0.5` draft pending dashboard check |

GitHub releases (verified archives + `SHA256SUMS.txt`): [wpggLabs/blockmaxxing releases](https://github.com/wpggLabs/blockmaxxing/releases/latest) (latest: **`v1.0.5`**).

### Build from source

```bash
npm ci
npm run extension:build
```

- **Chrome / Edge** — open `chrome://extensions` or `edge://extensions`, turn on *Developer mode*, click **Load unpacked**, and select `build/chromium`.
- **Firefox** — open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `build/firefox/manifest.json`.

Packaged ZIPs: `npm run pack:chromium` (`artifacts/blockmaxxing-chromium.zip`) and `npm run pack:firefox` (`artifacts/blockmaxxing-firefox.zip`).

## How it works

| Layer | Responsibility |
| --- | --- |
| `vendor/twitch-adblock-engine.js` | Hooks Twitch's HLS worker, detects stitched ad segments, swaps to a clean backup stream, and falls back to Twitch's live recording when available. Vendored from the MIT-licensed maintained fork [`Helli24/TwitchAdSolutions`](https://github.com/Helli24/TwitchAdSolutions) (`vaft v68.24.2`, internal `142`, remote update check stripped; forked from archived [`pixeltris/TwitchAdSolutions`](https://github.com/pixeltris/TwitchAdSolutions)). Exact commit SHA and LF SHA-256 live in [`TwitchShield/docs/engine-provenance.json`](TwitchShield/docs/engine-provenance.json). |
| `content.ts` | Requests main-world injection at `document_start` (no `web_accessible_resources` exposed to Twitch pages), gates page-world engine signals, throttles UI diagnostics, and runs `MuteController`. |
| `background.ts` | Independently validates settings, whitelist, sender origin, and (on Firefox 140+) optional `websiteActivity` consent before injecting via `scripting.executeScript({ world: "MAIN" })`. Persists settings and indicative signal counts. |
| `packages/core` | Shared, framework-free core (settings, storage, HTTPS proxy validation, route parsing, recovery health, privacy rules). |

## Proxy mode (experimental, opt-in)

The dashboard includes an **experimental, off-by-default** proxy setting for self-hosted [luminous-ttv](https://github.com/AlyoshaVasilieva/luminous-ttv)-compatible HTTPS proxies.

- HTTPS is enforced; insecure HTTP URLs are rejected at runtime.
- Requests explicitly omit cookies/credentials (`credentials: "omit"`) and referrer headers (`referrerPolicy: "no-referrer"`).
- The proxy operator still sees matching channel-playlist requests (`GET <proxyUrl>/live/<channel>`), the channel name, timestamp, ordinary request headers, and your IP address. We do not operate or control any proxy you configure.
- Proxy mode replaces the built-in engine; if it fails or Twitch blocks it, the player retries Twitch's original request and the built-in engine does not take over until you turn proxy mode off and reload Twitch.
- On Firefox 140+ (Android 142+), enabling proxy mode requests optional `websiteActivity` data-collection consent.

## Limitations

- **Server-side (SSAI) vs. client-side (CSAI):** `v1.0.5` targets Twitch's server-side HLS stream ads. Client-side inserted ads (such as `gcdn.2mdn.net` video tags) were observed despite `v1.0.5` and remain a known limitation.
- **Temporary playback delay:** When all backup player types carry ads on a public-VOD channel, switching to the live recording keeps video playing slightly behind live (~5–25s) until the break ends.
- **Restricted DVR / subscriber-only VODs (`HTTP 403`):** If every backup carries ads and no public live recording is accessible, the engine strips ad segments and waits, causing an extended blank/loading screen until the break ends.
- **Unverified environments:** Logged-in Firefox playback has not yet been verified live; see [`STATUS.md`](STATUS.md) and [`TwitchShield/docs/test-report.md`](TwitchShield/docs/test-report.md) for exact tested matrices and sample sizes.
- **Indicative counter:** The toolbar badge tracks engine reload signals (not individual ads). One ad break can emit multiple signals, and Twitch page scripts can forge the DOM event.
- **Reload required:** Engine, blocking, proxy, and whitelist changes take effect on reload for already-open Twitch tabs.

## Privacy

- **Built-in engine:** Processes streams in your browser and talks to Twitch (`gql.twitch.tv`, `usher.ttvnw.net`, etc.) as part of normal playback. Remote upstream update checks inside the vendored engine are disabled.
- **Local storage:** Stores settings, whitelist, indicative signal counts (global in local storage; per-tab badge in session storage), and optional off-by-default diagnostics (capped at 200 entries; no cookies, tokens, account data, chat, full URLs, or payloads). Channel names may appear in your whitelist and enabled diagnostics.
- **Debug report:** **Copy debug report** copies a local JSON summary (browser user agent, extension version, limited boolean flags including `proxyEnabled` — never `proxyUrl`, whitelist count, signal total, and up to 20 recent diagnostic entries). It is not uploaded automatically; review before sharing.
- **Permissions:** `storage`, `activeTab`, `scripting`, and `*://*.twitch.tv/*` only.

Full policy: **<https://wpgglabs.github.io/blockmaxxing/privacy.html>** (source: [`docs/privacy.html`](docs/privacy.html)).

## Support & reporting bugs

Open an issue at [github.com/wpggLabs/blockmaxxing/issues](https://github.com/wpggLabs/blockmaxxing/issues) using the bug-report template. Include your browser version, extension version, whether you are logged in, and whether the ad looked like a pre-roll/mid-roll stream ad or separate video player ad — **never paste cookies, tokens, or private proxy URLs**.

## Development & maintenance

```bash
npm run lint                  # TypeScript strict type-check + ESLint
npm test                      # unit (15) + build-integrity/adapter/proxy (4) tests
npm run extension:build       # build Chromium + Firefox into build/
npm run test:smoke:chromium   # Playwright Chromium smoke test
npm run test:firefox:lint     # validate Firefox build with web-ext
```

- **Daily upstream engine watcher:** [`.github/workflows/update-engine.yml`](.github/workflows/update-engine.yml) runs read-only daily at 06:00 UTC against `Helli24/TwitchAdSolutions` and opens a tracking issue on contract-passing updates (never auto-merges unreviewed JS). Check locally with `node scripts/update-engine.mjs --check --strategy helli24-vaft`.
- **Releases &amp; store publishing:** Tag-triggered [`.github/workflows/release.yml`](.github/workflows/release.yml) builds deterministic ZIPs + `SHA256SUMS.txt`. Manual [`.github/workflows/publish-stores.yml`](.github/workflows/publish-stores.yml) publishes verified tags via keyless Chrome Web Store API v2 (WIF) and Mozilla AMO API v5 (HS256 JWT + reproducible source archive).
- **Windows commands:** [`TwitchShield/docs/windows-commands.md`](TwitchShield/docs/windows-commands.md) · **Store metadata:** [`docs/store-listing.md`](docs/store-listing.md) · **Diagnostic policy:** [`docs/diagnostic-data-policy.md`](docs/diagnostic-data-policy.md).

## License

[MIT](LICENSE) · © wpggLabs. Vendored engine MIT attribution in `TwitchShield/apps/*/vendor/NOTICE`. Not affiliated with or endorsed by Twitch Interactive, Inc.
