# blockmaxxing Test Status

This report records checks run on `feat/v1.0.5-playback-continuity` (`v1.0.5` candidate) on 30 December 2026.

## Automated & Runtime Checks

| Check | Command / Harness | Result |
| --- | --- | --- |
| TypeScript + ESLint | `npm run lint` | **PASS (exit 0)** |
| Unit tests | `npm run test:unit` | **PASS: 15/15** |
| Build-integrity + adapter + proxy serialization | `npm run test:integrity` | **PASS: 4/4** (verifies `helli24-vaft` enables `LiveRecordingBackup = true`, strips `raw.githubusercontent.com`, `gecko: 140.0`, `gecko_android: 142.0`, zero `web_accessible_resources`, provenance SHA-256 match) |
| Chromium smoke (Playwright Chromium 149) | `npm run test:smoke:chromium` | **PASS: 1/1 (23.4s)** |
| Firefox validation (`web-ext@10.10.0`) | `npm run test:firefox:lint` | **PASS: 0 errors, 0 warnings, 0 notices** |
| Real Firefox `162.0.2` runtime load | RDP `installTemporaryAddon` (isolated profile) | **PASS** (`id: blockmaxxing@local.extension`, `backgroundScriptStatus: RUNNING`, `warnings: []`) |
| Engine upstream freshness check | `node scripts/update-engine.mjs --check --strategy helli24-vaft` | **PASS** (`Helli24/TwitchAdSolutions@14537d11`, `v68.24.2`, `contractOk: true`, `updateAvailable: false`) |

## Live Headed Twitch Playback Continuity Matrix (2026-12-30, Logged-Out, Fresh Profile Per Channel)

All runs measured continuous `<video>` media progression (`currentTime` advancing, `readyState >= 2`, `videoWidth > 0`) every 2s. `nonTwitchRequests: 0` across every `v1.0.5` run.

### Before (`v1.0.4` — `ryanbr/video-swap-new v1.116`) vs. After (`v1.0.5` — `Helli24/vaft v68.24.2` + `LiveRecordingBackup`)

| Browser & Build | Channel | Ad Type | Ad-Stitched `.m3u8` | Ad UI (s) | Playable (s) | Blank (s) | 1st Frame (s) | `.m3u8` req/s | End State |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Edge `159` — NO EXT control | `rtainjapan` | Pre-roll (60s) | `34 / 35` | **`20s+` (`10/10` samples)** | n/a | n/a | n/a | `0.70` | `1920×1080`, ad played |
| Edge `159` — `v1.0.4` (`vsn` v1.116) | `rtainjapan` | Pre-roll (60s) | `235 / 251` | **`0s`** | `~32s` / 95s | **`~62.8s`** | `62.8s` | `2.64` | `1280×720`, `paused: false` |
| Edge `159` — `v1.0.4` (`vsn` v1.116) | `stylishnoob4` | Pre-roll (60s) | `229 / 241` | **`0s`** | `~32s` / 95s | **`~62.7s`** | `62.7s` | `2.54` | `1280×720`, `paused: false` |
| Edge `159` — **`v1.0.5`** (`helli24-vaft`) | `rtainjapan` | Pre-roll (90s pod) | `58 / 91` | **`0s`** | **`86s`** / 95s | **`6s`** | **`8s`** | **`0.96`** | `1280×720`, `t=24.72s`, `advancing: true` |
| Edge `159` — **`v1.0.5`** (`helli24-vaft`) | `stylishnoob4` | Pre-roll (60s pod) | `62 / 101` | **`0s`** | **`72s`** / 95s | **`10s`** | **`10s`** | **`1.06`** | `1280×720`, `t=3.07s`, `muted: false` |
| Chromium `149` — **`v1.0.5`** (`helli24-vaft`) | `rtainjapan` | Pre-roll (60s pod) | `67 / 102` | **`0s`** | **`86s`** / 95s | **`6s`** | **`8.1s`** | **`1.07`** | `1280×720`, `t=21.94s`, `advancing: true` |
| Chromium `149` — **`v1.0.5`** (`helli24-vaft`) | `stylishnoob4` | Pre-roll (60s pod) | `64 / 110` | **`0s`** | **`80s`** / 110s | **`14s`** | **`10.1s`** | **`1.16`** | `1280×720`, `t=28.16s`, `advancing: true` |
| Edge `159` — **`v1.0.5`** (`helli24-vaft`) | `caedrel` | **Mid-roll (150s pod)** | `31 / 59` | **`0s`** | **`88s`** / 95s | **`0s`** | **`4.3s`** | **`0.62`** | Live DVR played seamlessly (`640×360`→`1280×720`) |
| Edge `159` — **`v1.0.5`** (`helli24-vaft`) | `chess` | Pre-roll (`HTTP 403` VOD) | `1106 / 1139` | `2s` (transient) | `44s` / 95s | `46s` | `50.2s` | `11.99` | **RECOVERED** `50.2s`: `1280×720`, `t=42.62s`, `advancing: true` |

Comparison note: `Purple-adblock 2.11.1` (Apache-2.0) was also benchmarked on headed Edge `159` (`rtainjapan`, `stylishnoob4`: `92s/95s` playable, `0–2s` blank, `0.71–0.72 req/s`, `adM3u8: 0` at network observer — inconclusive from external observer alone, though its docs confirm the same live-archive technique `F-62`). `helli24-vaft v68.24.2` was selected for MIT license parity, drop-in adapter compatibility, zero new permissions, and zero remote requests.

## Logged-In Edge `Profile 1` & Firefox `162.0.2` Normal-Autoplay Follow-Up (2026-12-30)

### Logged-in Edge `159` (`Profile 1`, `v1.0.5`, `eng: 142`, other ad blockers disabled)

Account confirmed ad-eligible (`loggedIn: true`, `subState: "subscribe-button"`, `hasTurboHint: false`, prior control `adUi: true`). `nonTwitchRequests: 0`, `muted: false`, chat/sub/SPA nav intact across all runs.

| Channel & DVR | Ad Opportunity | Engine Action | Result |
| --- | --- | --- | --- |
| `rtainjapan` (initial, public DVR) | 3-ad ~90s pre-roll | Signed-out `site-PS4` (`639ms`) | **`1920×1080`**, `1.0s` start / `0.25s` end freeze, `0s` ad UI, `3.4s` drift caught at `1.1x` |
| `caedrel` (public DVR) | 4-ad ~120s mid-roll | `SwitchBackupLogin` signed-in `site-PS4` (`1621ms`) → `autoplay` (`298ms`) | Continuous `640×360` break, `0s` ad UI, `~3s` reload to **`1920×1080`** |
| `rtainjapan` (SPA nav from `/zackrawrr`, public DVR) | 3-ad ~90s pre-roll | `SwitchBackupLogin` signed-in `site-PS4` (`3903ms`) | **`1920×1080`**, `0s` ad UI, `eng: 142` preserved across SPA nav |
| `otplol_` (**restricted DVR `HTTP 403`**) | 3-ad ~90s pre-roll | Signed-out `site-PS4` (`328ms`), `HTTP 403` live recording skipped | **`1920×1080`**, `0s` ad UI, `0` blank reload ticks |

Inconclusive (no ad delivered, not counted as blocked): `otplol_` (1st visit), `hasanabi` (transient host `net::ERR_NETWORK_CHANGED`, recovered to `1080p`), `zackrawrr`, `stableronaldo`.

### Headed Firefox `162.0.2` (logged-out, `media.autoplay.blocking_policy=0`, `allow-muted=true`)

| Channel | Mode | Ad Type | Playable / Blank / Ad UI | End State |
| --- | --- | --- | --- | --- |
| `rtainjapan` | `ext=False` control | Pre-roll | `33s` / `3s` / **`33s` ad UI** | `1920×1080`, ad played |
| `rtainjapan` | **`v1.0.5`** (`eng: 142`) | Pre-roll (`LiveRecordingBackup`) | **`87s` / `3s` / `0s` ad UI** | `recording-end` reload → `1280×720`, `muted: false` |
| `caedrel` | **`v1.0.5`** (`eng: 142`) | SSAI 4-ad ~120s mid-roll | **`84s` / `0s` / `0s` ad UI** | `1280×720` |
| `caedrel` (follow-up A/B) | `ext=False` & `v1.0.5` | **CSAI (`gcdn.2mdn.net`)** | `0s` / `40–90s` / `30s` ad UI | Both hit separate `533×300` CSAI `<video>` |
| `fps_shaka` | **`v1.0.5`** (`eng: 142`) | No ad delivered (inconclusive) | `90s` / `0s` / `0s` | `1280×720`, `0` errors |

## Known Technical Limitations & Gaps

- **Client-side inserted ads (CSAI):** `vaft v68.24.2` targets SSAI HLS playlists. Separate CSAI video tags (e.g., `gcdn.2mdn.net`) were observed despite `v1.0.5` and remain a known limitation / future improvement candidate.
- **Channels without publicly accessible live DVR recordings** (disabled or sub-only `HTTP 403`, e.g., `chess`): when every backup player type also carries stitched ads, the engine falls back to ad-segment stripping (blank/loading screen and elevated playlist polling until Twitch ends the break).
- **Live-recording lag:** During breaks on public-VOD channels, playback runs behind live (typically ~5–25s) and returns to live when the break ends.
- **Not yet tested live:** Logged-in Firefox sessions, long-duration (>30 min) sessions, browser restarts, and cross-extension conflicts. `DropChannelCampaignsProgress: failed integrity check` appeared both with `v1.0.5` and without any extension (`ext=False`) in Firefox control.
