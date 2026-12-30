# blockmaxxing — Project Status

**Updated:** 2026-12-30
**Branch:** `fix/v1.0.4-release-readiness`
**Candidate Version:** `1.0.4` | **Published Store Versions (prior to v1.0.4 rollout):** `1.0.3` (Chrome Web Store & Firefox AMO)

## Current Identities (MUST preserve)
- Chrome Web Store ID: `ibkcleanjahcmbnmhogeampmhoakejfd` (`236` users, `3.0/5`, 2 reviews incl. 1★ Dec 12, 2026)
- Firefox AMO ID: `blockmaxxing@local.extension` (`slug: blockmaxxing-ad-blocker`, `773` avg daily users, `4.5/5`, 4 reviews)
- Combined verified adoption: **~1,009 users** (no standalone Edge Add-ons listing)

## Engine Provenance & Live Selection Evidence
- **Selected Engine:** `video-swap-new` v1.116 from MIT-licensed maintained fork [`ryanbr/TwitchAdSolutions`](https://github.com/ryanbr/TwitchAdSolutions) (commit `93d5c2ba1f1a1ae07373693746cb8da65987aba0`, pushed 2026-12-18).
- **Previous Upstream:** `pixeltris/TwitchAdSolutions` archived on 2026-03-05.
- **Provenance & Checksums:** `TwitchShield/docs/engine-provenance.json` (adapted by `scripts/engine-adapter.mjs`).
- **Live A/B Proof (2026-12-30, headed Edge `159` & Chromium `149`, fresh profile per channel):**
  - Hit **9 real 60s Twitch SSAI pre-roll breaks** (`1` control showing `10/10` ad UI samples + `8` extension runs suppressing **`0`** ad UI samples across `rtainjapan` and `stylishnoob4`).
  - `vaft` v68.5.144 logged that all **8/8** Twitch backup player types carried stitched ads on the logged-out session (`Integrity: no`) and polled `.m3u8` ~8.4×/s (vs. ~2.6–3.3×/s for `vsn`).
  - `video-swap-new` v1.116 stripped `35` ad segments per break (blank/loading screen during the ~60s pod), restored mute automatically (`MuteController`), updated `adsBlocked` storage (`2`), and **recovered cleanly to live playback in 4/4 95-second runs** (`0` permanent stalls, `0` errors).
  - Full table: `TwitchShield/docs/test-report.md`. Sample size is `9` pre-roll breaks (logged-out); mid-rolls, logged-in sessions, and interactive Firefox ad breaks remain untested.

## Infrastructure & Security Posture (2026-12-30)
- **GitHub Pages:** **LIVE (`HTTP 200`)** on `https://wpgglabs.github.io/blockmaxxing/` and `/privacy.html` (`main` / `/docs`, HTTPS enforced).
- **GitHub Security:** Dependabot vulnerability alerts **enabled**. Secret scanning + push protection **enabled** (`0` alerts).
- **Dependencies (`npm audit`):** Upgraded `web-ext@10.10.0`, `archiver@8.0.0`, `typescript-eslint@8.79.0`, `eslint@9.39.5` + `npm audit fix`, reducing advisories from `35` (`4` critical) to **`15` dev-only (`0` critical)** — all remaining are unreachable upstream ReDoS/DoS pins inside `web-ext` (`cheerio`/`domutils`/`parse5`/`css-what`/`minimatch`) and `archiver` (`readdir-glob`). Zero runtime dependencies.
- **CI/CD:** All GitHub Actions pinned to Node 24-native 40-char commit SHAs (`actions/checkout@v7.0.1`, `actions/setup-node@v7.2.0`, `actions/upload-artifact@v7.0.2`, `softprops/action-gh-release@v3.1.1`). `release.yml` triggers only on explicit `vX.Y.Z` tags (or `workflow_dispatch`) and produces `SHA256SUMS.txt`. `update-engine.yml` is read-only (`contents: read`, `issues: write`) checking `ryanbr/TwitchAdSolutions` on the 1st & 15th and opening a tracking issue (never auto-merging unreviewed JS).
- **Recovery if scheduled workflows disable again:** Open Actions → *Check upstream ad-block engine* → Enable workflow, or run `node scripts/update-engine.mjs --check --strategy video-swap-new` locally.

## Audit Findings Summary
- **Resolved in v1.0.4:** `BM-01` (engine v1.116 + adapter), `BM-02` (Pages HTTP 200), `BM-04` (`data_collection_permissions`, `gecko: 140.0`, `gecko_android: 142.0`, 0 warnings under `web-ext@10.10.0`), `BM-05` (`MuteController`), `BM-06`/`BM-14`/`BM-23` (zero `web_accessible_resources`, `scripting.executeScript` MAIN world, `credentials: "omit"`, `referrerPolicy: "no-referrer"`, module-worker skip, blob revoke), `BM-07` (`storage.session`, counter mutex, sender/schema checks), `BM-08`/`BM-10` (tag-only releases + Node 24 SHA-pinned Actions), `BM-09` (critical advisories eliminated: 35/4 crit → 15/0 crit dev-only), `BM-11`/`BM-12`/`BM-13`/`BM-15`/`BM-18`/`BM-19`/`BM-24`, plus `AbortController` video-listener leak fix.
- **Accepted / Architectural Limits:** `BM-21` (page-world `twitchshield:blocked` event can be dispatched by page JS but is burst-throttled `6/60s` and cannot escalate privilege or activate proxy), `BM-22` (vendored engine verifies exact `https://gql.twitch.tv/gql` origin/path with no userinfo and replays headers only to hardcoded `https://gql.twitch.tv/gql`).
- **Deferred (Low Priority):** `BM-16`/`BM-17`/`BM-20` (dead `types.ts` fields, dedupe 9 identical files across browser targets, extend ESLint to `.mjs`/JS).
