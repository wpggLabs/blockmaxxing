# blockmaxxing — Project Status

**Updated:** 2026-12-30
**Branch:** `main` (v1.0.5 released on GitHub; store-publishing workflow added via PR)
**Current Release:** `v1.0.5` on GitHub (`v1.0.4` preserved) | **Published Store Versions:** `1.0.3` (Chrome Web Store & Firefox AMO)

## Current Identities (MUST preserve)
- Chrome Web Store ID: `ibkcleanjahcmbnmhogeampmhoakejfd` (`236` users, `3.0/5`, 2 reviews incl. 1★ Dec 12, 2026)
- Firefox AMO ID: `blockmaxxing@local.extension` (`slug: blockmaxxing-ad-blocker`, `773` avg daily users, `4.5/5`, 4 reviews)
- Combined verified adoption: **~1,009 users** (no standalone Edge Add-ons listing)

## Engine Provenance & Live Playback Evidence (v1.0.5)
- **Selected Engine:** `helli24-vaft` (`vaft` **v68.24.2**, internal `142`, `LiveRecordingBackup = true`) from MIT-licensed [`Helli24/TwitchAdSolutions`](https://github.com/Helli24/TwitchAdSolutions) (commit `14537d11ef6c47e1527e1ac54057a5586ab8e30b`, pushed 2026-12-23).
- **Privacy Guarantee:** `scripts/engine-adapter.mjs` completely disables upstream's remote `UpdateCheckUrl` / `checkForUpdate()` — verified `nonTwitchRequests: 0` across every live browser run.
- **Prior Engines (retained in adapter for rollback):** `ryanbr/TwitchAdSolutions` `video-swap-new` v1.116 & `vaft` v68.5.144; `pixeltris/TwitchAdSolutions` archived 2026-03-05.
- **Before vs. After (headed Edge `159` & Chromium `149`, fresh profile per channel, 2026-12-30):**
  - `rtainjapan` pre-roll (Edge): blank **`~62.8s → 6s`**, playable **`86s/95s`**, `0s` ad UI, `.m3u8` `2.64 → 0.96 req/s`, recovered live `1280×720`.
  - `stylishnoob4` pre-roll (Edge): blank **`~62.7s → 10s`**, playable **`72s/95s`**, `0s` ad UI, `.m3u8` `2.54 → 1.06 req/s`, recovered live `1280×720`.
  - `rtainjapan` pre-roll (Chromium): blank **`~63.0s → 6s`**, playable **`86s/95s`**, `0s` ad UI, recovered live `1280×720`.
  - `stylishnoob4` pre-roll (Chromium): blank **`~62.8s → 14s`**, playable **`80s/110s`**, `0s` ad UI, recovered live `1280×720`.
  - `caedrel` **150s mid-roll** (Edge): blank **`0s`**, playable **`88s/95s`**, `0s` ad UI, `.m3u8` `0.62 req/s`.
  - `chess` pre-roll w/ **`HTTP 403` restricted VOD** (Edge): graceful strip-and-wait fallback (`46s` blank, `2s` transient ad UI, `1,139` `.m3u8` polls / `11.99 req/s` during upstream empty stripped-playlist wait), **recovered cleanly** at `50.2s` to `1280×720`, `advancing: true`, `muted: false` — upstream fallback behavior, not a release blocker.
  - `rtainjapan` live playback (**headed Firefox `162.0.2`**, 2026-12-30): `eng_seen: [142]`, `84s` playable, `3s` blank, `0s` ad UI, reloaded cleanly around `66–81s` (`t=61.18 → 1.87`), ended `1280×720`, `advancing: true`, `muted: false`, `err: null` *(note: RDP script did not capture `.m3u8` tags, so reload matches end-of-break signature rather than confirmed ad-playlist count)*.
  - **Logged-in `wpggLabs` Edge `Profile 1` ad-eligibility check (`rtainjapan`, 2026-12-30):** confirmed `loggedIn: true`, `subState: "subscribe-button"`, `hasTurboHint: false`, `engVersion: null` (extension not active in `Profile 1`), `adUi: true` — account is eligible for and receives real ads. Sideloading into `Profile 1` or exporting cookies was intentionally skipped to preserve user extensions and credentials; logged-in `v1.0.5` playback remains untested until installed.
- Full table: `TwitchShield/docs/test-report.md`.

## Infrastructure, Security & Maintenance Posture
- **GitHub Pages:** **LIVE (`HTTP 200`)** on `https://wpgglabs.github.io/blockmaxxing/`, `/privacy.html`, and `/promo-tile.png`.
- **GitHub Security:** `main` branch protection enabled (required CI checks), Dependabot alerts & security updates enabled, secret scanning + push protection enabled (`0` alerts).
- **Dependencies (`npm audit`):** `0` runtime deps; `15` dev-only advisories (`0` critical) — all remaining are unreachable ReDoS/DoS pins inside `web-ext@10.10.0` and `archiver@8.0.0`.
- **CI/CD & Daily Watcher:** All Actions pinned to Node 24-native 40-char commit SHAs. `release.yml` is tag-only (`vX.Y.Z` + `SHA256SUMS.txt`). `update-engine.yml` runs **daily** (`0 6 * * *`), read-only (`contents: read`, `issues: write`) against `Helli24/TwitchAdSolutions`, opening tracking issues without auto-merging unreviewed code.
- **Store Publishing Automation:** `.github/workflows/publish-stores.yml` (`workflow_dispatch`, `environment: store-release`, `dry_run` defaults `true`) + `scripts/publish-stores.mjs` (Node built-ins only, zero extra deps) support keyless Chrome Web Store API v2 (GCP Workload Identity Federation) and Mozilla AMO API v5 (HS256 JWT + multipart source upload + separate JSON `PATCH` for `release_notes`).
- **Recovery if scheduled workflows disable again:** Open Actions → *Check upstream ad-block engine* → Enable workflow, or run `node scripts/update-engine.mjs --check --strategy helli24-vaft`.
