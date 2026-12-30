# blockmaxxing — Project Status

**Updated:** 2026-12-30  
**Branch:** `fix/v1.0.4-release-readiness` (awaiting review; **not** merged to `main`)  
**Candidate Version:** `1.0.4` | **Published Store Versions:** `1.0.3` (Chrome Web Store & Firefox AMO)  
**Release Readiness:** **NOT READY FOR FINAL PUBLICATION** — pending owner confirmation **plus** real observed Twitch ad-break verification (`0/30` ad opportunities observed in automated logged-out headless runs; control proved Twitch served zero ads to the test session).

## Current Identities (MUST preserve)
- Chrome Web Store ID: `ibkcleanjahcmbnmhogeampmhoakejfd` (`236` users, `3.0/5`, 2 reviews incl. 1★ Dec 12, 2026)
- Firefox AMO ID: `blockmaxxing@local.extension` (`slug: blockmaxxing-ad-blocker`, `773` avg daily users, `4.5/5`, 4 reviews)
- Combined verified adoption: **~1,009 users** (no Edge Add-ons standalone listing)

## Engine Provenance & Strategy
- **Selected Engine:** `video-swap-new` v1.116 from MIT-licensed maintained fork [`ryanbr/TwitchAdSolutions`](https://github.com/ryanbr/TwitchAdSolutions) (commit `93d5c2ba1f1a1ae07373693746cb8da65987aba0`, pushed 2026-12-18).
- **Previous Upstream:** `pixeltris/TwitchAdSolutions` archived on 2026-03-05.
- **Provenance & Checksums:** `TwitchShield/docs/engine-provenance.json` (adapted by `scripts/engine-adapter.mjs`).
- **Evaluation Note:** Head-to-head logged-out probe also tested `ryanbr/vaft` v68.5.144 (`engineVersion: 230`). Both hooked Twitch's player worker and played 4/4 channels at 1280×720 without error, but zero ads were served even to the NO-EXTENSION control. `video-swap-new` v1.116 was selected as the cleaner, smaller default (135 KB vs. 491 KB with `__tasCapture` debug globals) until a real ad-break A/B test differentiates them.

## Infrastructure & Security Posture (2026-12-30)
- **GitHub Pages:** **LIVE (`HTTP 200`)** on `https://wpgglabs.github.io/blockmaxxing/` and `/privacy.html` (`main` / `/docs`, HTTPS enforced). Updated Dec 30 docs deploy automatically once PR merges to `main`.
- **GitHub Security:** Dependabot vulnerability alerts **enabled** (all alerts dev-scoped; 0 runtime dependencies). Secret scanning + push protection **enabled** (`0` alerts).
- **CI/CD:** All GitHub Actions pinned to 40-char commit SHAs. `release.yml` now triggers only on explicit `vX.Y.Z` tags (or `workflow_dispatch`) and produces `SHA256SUMS.txt`. `update-engine.yml` is now read-only (`contents: read`, `issues: write`) checking `ryanbr/TwitchAdSolutions` on the 1st & 15th and opening a tracking issue (never auto-merging unreviewed JS).
- **Recovery if scheduled workflows disable again:** Open Actions → *Check upstream ad-block engine* → Enable workflow, or run `node scripts/update-engine.mjs --check --strategy video-swap-new` locally.

## Completed vs. Pending
- **Implemented & Verified on Branch:** `BM-01` (engine v1.116 + contract adapter), `BM-04` (Firefox `data_collection_permissions` + `strict_min_version: 140.0`), `BM-05` (`MuteController` overlapping mute fix), `BM-06`/`BM-14`/`BM-23` (zero `web_accessible_resources`, `scripting.executeScript` MAIN world, `credentials: "omit"`, `referrerPolicy: "no-referrer"`, module-worker skip, blob revoke), `BM-07` (`storage.session` badge persistence, counter mutex, sender origin + schema validation), `BM-08`/`BM-10` (tag-only releases + SHA-pinned Actions), `BM-11`/`BM-12`/`BM-13`/`BM-15`/`BM-18`/`BM-19`/`BM-24` (observer lazy attach, 10s UI-change throttle, live proxy input read + `min-height`, reserved routes, a11y + WCAG AA contrast, deterministic ZIP timestamps, local `docs/promo-tile.png`), Chrome 149 / Edge 159 / Firefox 162 runtime checks.
- **Deferred (Separate PR):** `BM-09` (dev-toolchain upgrade: `web-ext` 8→10, `archiver` 7→8, `typescript-eslint`), `BM-16`/`BM-17`/`BM-20` (dead `types.ts` fields, dedupe 9 identical files across targets, extend ESLint to JS).
- **Pending Owner Action / Release Gates:**
  1. Manual real-world Twitch ad-break test (logged-out & logged-in across Chrome, Edge, Firefox) observing real pre-roll/mid-roll breaks.
  2. Review & merge PR into `main`, then push annotated tag `v1.0.4` to run `release.yml`.
  3. Upload `blockmaxxing-chromium.zip` (and update CWS description/privacy URL) in Chrome Web Store Dev Console.
  4. Upload `blockmaxxing-firefox.zip` + source ZIP (and update AMO description/privacy URL/homepage) in AMO Developer Hub.
