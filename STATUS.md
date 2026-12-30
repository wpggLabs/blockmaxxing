# blockmaxxing — Project Status

**Updated:** 2026-12-30
**Branch:** `main` (maintenance mode — `v1.0.5` live on AMO, in review on CWS)
**GitHub Release:** `v1.0.5` (`v1.0.4` preserved) | **Store Status:** **Firefox AMO `1.0.5` LIVE** (`768` avg daily users, `4.5/5`, `4` reviews; `versionId: 6956383`) | **Chrome Web Store `1.0.5` IN REVIEW** (`FAILED_PRECONDITION / NOT_UPDATEABLE: in review`; public live `1.0.3`)

## Current Identities (MUST preserve)
- Chrome Web Store ID: `ibkcleanjahcmbnmhogeampmhoakejfd` (`236` users, `3.0/5`, 2 reviews incl. 1★ Dec 12, 2026; live `1.0.3`)
- Firefox AMO ID: `blockmaxxing@local.extension` (`slug: blockmaxxing-ad-blocker`, `768` avg daily users, `4.5/5`, 4 reviews; **live `1.0.5`**)
- Combined verified adoption: **~1,004 users** (no standalone Edge Add-ons listing)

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
  - `rtainjapan` live playback (**headed Firefox `162.0.2`**, normal autoplay, 2026-12-30): `eng: [142]`, `87s/95s` playable, `3s` blank (`5.75s` start freeze), `0s` ad UI via `LiveRecordingBackup` (`640×360`, `4.0s` behind live → hard reload `recording-end` → `1280×720`, `muted: false`, `adv: true`), vs. `ext=False` control **`33s/33s` visible ad UI**.
  - `caedrel` (**headed Firefox `162.0.2`**): SSAI 4-ad ~120s mid-roll passed (`84s` playable, `0s` blank, `0s` ad UI, `1280×720`); two follow-up checks hit a **`gcdn.2mdn.net` CSAI (client-side) ad** on both `ext=False` and `ext=True` (known limitation: `vaft` targets SSAI HLS playlists, not every CSAI video tag).
  - `fps_shaka` (**headed Firefox `162.0.2`**): `90s` playable, `0s` blank, `0s` ad UI, `1280×720`, `muted: false`, `0` errors.
  - **Logged-in `wpggLabs` Edge `Profile 1` (`v1.0.5`, `eng: 142`, ad blockers disabled, 2026-12-30):** **4/4 confirmed ad opportunities blocked** (`0s` ad UI, `muted: false`, `rawGh: 0`, chat/sub/SPA nav intact): `rtainjapan` initial 3-ad pre-roll (`site-PS4` `639ms`, `1080p`, `3.4s` drift caught at `1.1x`), `caedrel` 4-ad mid-roll (`SwitchBackupLogin` signed-in `site-PS4`/`autoplay`, `640×360` break → `3s` reload to `1080p`), `rtainjapan` SPA sidebar nav 3-ad pre-roll (`SwitchBackupLogin` signed-in `site-PS4` `3903ms`, `1080p`), `otplol_` restricted-DVR `HTTP 403` 3-ad pre-roll (`site-PS4` `328ms`, `0` blank reload ticks to `1080p`). Four no-ad visits (`otplol_` 1st, `hasanabi`, `zackrawrr`, `stableronaldo`) are inconclusive. `DropChannelCampaignsProgress: failed integrity check` also occurred with `ext=False` in Firefox control. Logged-in Firefox remains untested.
- Full table: `TwitchShield/docs/test-report.md`.

## Infrastructure, Security & Maintenance Posture
- **GitHub Pages:** **LIVE (`HTTP 200`)** on `https://wpgglabs.github.io/blockmaxxing/`, `/privacy.html`, and `/promo-tile.png`.
- **GitHub Security:** `main` branch protection enabled (required CI checks), Dependabot alerts & security updates enabled (`6` open dev-only alerts: `domutils`, `css-what`, `minimatch` inside `web-ext`/`archiver`; `0` runtime, `0` critical), secret scanning + push protection enabled (`0` alerts).
- **Known Functional Limitations:** `vaft v68.24.2` targets SSAI HLS playlists; client-side inserted ads (CSAI, e.g., `gcdn.2mdn.net`) can still appear and remain a potential future improvement. Restricted DVR channels (`HTTP 403`) can stall blank during breaks when all backups also carry ads. Live-recording fallback introduces ~5–25s temporary playback delay. Logged-in Firefox playback remains untested.
- **Dependencies (`npm audit`):** `0` runtime deps; `15` dev-only advisories (`0` critical) — all remaining are unreachable ReDoS/DoS pins inside `web-ext@10.10.0` and `archiver@8.0.0`.
- **CI/CD & Daily Watcher:** All Actions pinned to Node 24-native 40-char commit SHAs. `release.yml` is tag-only (`vX.Y.Z` + `SHA256SUMS.txt`). `update-engine.yml` runs **daily** (`0 6 * * *`), read-only (`contents: read`, `issues: write`) against `Helli24/TwitchAdSolutions`, opening tracking issues without auto-merging unreviewed code.
- **Store Publishing Automation:** `.github/workflows/publish-stores.yml` (`workflow_dispatch`, `environment: store-release` restricted to **protected branches (`main`) only**, `dry_run` defaults `true`) + `scripts/publish-stores.mjs` (Node built-ins only, zero extra deps) **verified live** for both keyless Chrome Web Store API v2 (GCP WIF project `blockmaxxing-publisher`, `dry_run_ok` run `52829311773`, draft upload `SUCCEEDED` run `52829517533`, confirmed **in review** run `52834846597`) and Mozilla AMO API v5 (HS256 JWT + multipart source upload + JSON `PATCH` `release_notes`, **`v1.0.5` live** run `52831289512`, `versionId: 6956383`). Maintenance note: read `submittedItemRevisionStatus.distributionChannels?.[0]?.crxVersion` in `scripts/publish-stores.mjs` on the next script touch so CWS `:fetchStatus` displays pending review versions.
- **Recovery if scheduled workflows disable again:** Open Actions → *Check upstream ad-block engine* → Enable workflow, or run `node scripts/update-engine.mjs --check --strategy helli24-vaft`.
