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
| Firefox validation | `npm run test:firefox:lint` | **PASS: 0 errors, 0 warnings, 0 notices** (`MISSING_DATA_COLLECTION_PERMISSIONS` resolved) |
| Real Firefox 162.0.2 runtime load | Isolated throwaway profile via RDP `installTemporaryAddon` | **PASS** (`id: blockmaxxing@local.extension`, `backgroundScriptStatus: RUNNING`, `warnings: []`) |
| Deterministic packaging | `npm run pack:chromium` / `npm run pack:firefox` (run twice) | **PASS** (byte-identical SHA-256 across repeated builds) |
| Engine upstream freshness check | `node scripts/update-engine.mjs --check --strategy video-swap-new` | **PASS** (`ryanbr/TwitchAdSolutions`, `archived: false`, `v1.116`, `contractOk: true`, `updateAvailable: false`) |
| Live Twitch NO-EXT control vs. `vsn` v1.116 vs. `vaft` v68.5.144 | 4 live high-viewer channels (`rtainjapan`/`xqc`/`kato_junichi0817`/`stableronaldo`/`summit1g`/`fps_shaka`), logged-out headless Chromium 149 | **PLAYBACK & INJECTION PASS; AD-SUPPRESSION INCONCLUSIVE** — `vsn` v1.116 (`engVer: 84`) and `vaft` v68.5.144 (`engVer: 230`) hooked Twitch's worker and played 4/4 streams at 1280×720 with 0 errors. **Zero ads (`m3u8StitchedAdSeen: 0`, `adUiSeen: false`) were served even to the NO-EXTENSION control (86 playlists checked).** |
| Opt-in live ad-break test | `npm run test:live:adblock` (no env) | **SKIPPED as designed** (inconclusive, not a pass) |

## Remaining Verification Gaps

- **Observed real ad opportunities:** `0 / 30` target obtained in automated headless logged-out runs (control received zero ads; Twitch GraphQL logged `DropChannelCampaignsProgress: failed integrity check`). Manual testing on real logged-out & logged-in browser sessions that actually receive pre-roll/mid-roll ads is still required before final publication.
- **Cross-extension conflicts:** Not tested against uBlock Origin, PurpleAdblock, or TTV LOL PRO.
- **Long-duration playback / browser restart persistence:** Not tested automatically beyond MV3 unit/smoke checks.
