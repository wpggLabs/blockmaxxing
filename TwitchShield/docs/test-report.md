# blockmaxxing Test Status

This report records checks run on branch `fix/v1.0.4-release-readiness` (v1.0.4 candidate) on 30 December 2026.

## Automated & Runtime Checks

| Check | Command / Harness | Result |
| --- | --- | --- |
| TypeScript + ESLint | `npm run lint` | **PASS (exit 0)** |
| Unit tests | `npm run test:unit` | **PASS: 15/15** (consent migration, sender origin + `open_in_tab` + schema validation, `MuteController` overlapping mute & user override, concurrent counter mutex, reserved routes, `RecoveryHealthMonitor`, HTTPS proxy validation, privacy export) |
| Build-integrity + contract + proxy serialization | `npm run test:integrity` | **PASS: 4/4** (zero `web_accessible_resources`, `scripting` permission, Firefox `140.0` + `data_collection_permissions`, provenance SHA-256 match, `engine-adapter` contract checks, `esbuild`-bundled `installProxyEngine` self-contained check) |
| Chromium smoke (Playwright Chromium 149) | `npm run test:smoke:chromium` | **PASS: 1/1** (zero `web_accessible_resources`, MAIN-world injection, direct proxy click without blur, legacy migration, overlapping mute unmute restore, SPA nav, embedded frame, pause/whitelist gating, clip-editor skip) |
| Microsoft Edge 159 runtime smoke | Isolated throwaway profile (`msedge.exe 159.0.4402.55`) | **PASS** (`loaded: true`, `popupOk: true`, `optionsOk: true`, `engineInjectedVersion: 84`, `signalCounted: true`, `error: null`) |
| Firefox validation (`web-ext@10.10.0`) | `npm run test:firefox:lint` | **PASS: 0 errors, 0 warnings, 0 notices** (`gecko.strict_min_version: 140.0`, `gecko_android.strict_min_version: 142.0`, `data_collection_permissions`) |
| Real Firefox 162.0.2 runtime load | Isolated throwaway profile via RDP `installTemporaryAddon` | **PASS** (`id: blockmaxxing@local.extension`, `backgroundScriptStatus: RUNNING`, `warnings: []`) |
| Deterministic packaging (`archiver@8.0.0`) | `npm run pack:chromium` / `npm run pack:firefox` (run twice) | **PASS** (byte-identical SHA-256 across repeated builds) |
| Engine upstream freshness check | `node scripts/update-engine.mjs --check --strategy video-swap-new` | **PASS** (`ryanbr/TwitchAdSolutions@93d5c2ba`, `archived: false`, `v1.116`, `contractOk: true`, `updateAvailable: false`) |
| Opt-in live ad-break test | `npm run test:live:adblock` (no env) | **SKIPPED as designed** (inconclusive, not a pass) |

## Live Headed Twitch Pre-Roll Ad Matrix (Logged-Out, Fresh Profile Per Channel, 2026-12-30)

Note: Earlier headless runs received zero ads even on the control. Headed browsers with a fresh isolated profile per channel bypassed Twitch's per-session pre-roll cooldown and triggered **real 60-second SSAI pre-roll pods** (`CLASS="twitch-stitched-ad"`). `DropChannelCampaignsProgress: failed integrity check` appeared identically on control and extension runs (expected for logged-out drop queries, unrelated to ad delivery).

| Browser & Engine | Channel | Dwell | Stitched-Ad Playlists | Ad UI Samples | Blocked Signals / Storage | Recovery & End State |
| --- | --- | --- | --- | --- | --- | --- |
| Edge `159` — **NO EXT control** | `rtainjapan` | 50s | `34 / 35` | **`10 / 10`** (ad played) | n/a | `1920×1080`, `paused: false` |
| Edge `159` — `vsn` v1.116 (45s) | `rtainjapan` | 45s | `144 / 150` | **`0`** | `1` / (key check fixed later) | `0×0`, `paused: true` (inside 60s pod) |
| Edge `159` — `vsn` v1.116 (45s) | `stylishnoob4` | 45s | `134 / 140` | **`0`** | `1` / (key check fixed later) | `0×0`, `paused: true` (inside 60s pod) |
| Edge `159` — `vaft` v68.5.144 (45s) | `rtainjapan` | 45s | `349 / 379` | **`0`** | `0` / (8/8 backups ad-laden) | `0×0`, `paused: true` (inside 60s pod) |
| Edge `159` — `vaft` v68.5.144 (45s) | `stylishnoob4` | 45s | `360 / 390` | **`0`** | `0` / (8/8 backups ad-laden) | `0×0`, `paused: true` (inside 60s pod) |
| Edge `159` — `vsn` v1.116 (**95s**) | `rtainjapan` | 95s | `235 / 251` | **`0`** | `2` / **`2`** (`MuteController` muted `2.5s`, restored `12.6s`) | **RECOVERED** `62.8s`: `1280×720`, `paused: false`, `muted: false`, `err: null` (`35` ad segments stripped) |
| Edge `159` — `vsn` v1.116 (**95s**) | `stylishnoob4` | 95s | `229 / 241` | **`0`** | `2` / **`2`** (`overlay` faded cleanly) | **RECOVERED** `62.7s`: `1280×720`, `paused: false`, `muted: false`, `err: null` (`35` ad segments stripped) |
| Chromium `149` — `vsn` v1.116 (**95s**) | `rtainjapan` | 95s | `240 / 255` | **`0`** | `2` / **`2`** | **RECOVERED**: `1280×720`, `paused: false`, `muted: false`, `err: null` |
| Chromium `149` — `vsn` v1.116 (**95s**) | `stylishnoob4` | 95s | `226 / 241` | **`0`** | `2` / **`2`** | **RECOVERED**: `640×360` ABR start, `paused: false`, `muted: false`, `err: null` |

Clean non-ad live checks (Edge `159` control + `vsn` + `vaft`): `xqc`, `kato_junichi0817`, `stableronaldo`, `stylishnoob4` (control), `fps_shaka` all played cleanly at `1280×720`, `0` errors, `0` stalls (`adM3u8: 0`).

**Key engineering finding:** On this logged-out IP on 2026-12-30, **every single one of Twitch's 8 backup player types** (`site`, `site-IOS`, `channel_home_live`, `dashboard`, `popout`, `mobile_web`, `embed`, `autoplay`) carried stitched ads during pre-rolls (`Integrity: no`). Both `vsn` v1.116 and `vaft` v68.5.144 suppressed 100% of ad video/UI (`0` ad UI samples vs. `10/10` on control), stripped ad segments (causing a blank/loading screen during the ~60s pod), and `vsn` v1.116 recovered cleanly to live playback in **4/4** 95-second runs with zero permanent stalls or mute leaks.

## Remaining Verification Gaps

- **Sample size:** `9` confirmed real pre-roll ad-break observations (`1` control + `8` extension across 2 channels & 2 Chromium-family browsers) vs. the `30` aspirational target.
- **Not yet tested live with ads:** Mid-roll ad breaks, logged-in Twitch accounts (where `Client-Integrity` may unlock clean backups), interactive Firefox ad-break playback, long-duration sessions, browser restarts, and cross-extension conflicts (uBlock Origin, PurpleAdblock, TTV LOL PRO).
