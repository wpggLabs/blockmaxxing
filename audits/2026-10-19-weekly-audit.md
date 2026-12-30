# WEEKLY PROJECT AUDIT — blockmaxxing

> **Historical snapshot (2026-10-19):** Superseded by releases `v1.0.4` and `v1.0.5`. See [STATUS.md](../STATUS.md) for current project, security, and store state.

**Audit date:** 2026-10-19  
**Audit scope:** SINGLE PROJECT  
**Project stage:** PRODUCTION / release preparation  
**Project type(s):** SOFTWARE_PRODUCT, BROWSER_EXTENSION, OPEN_SOURCE, WEBSITE  
**Selected audit modules:** Core, documentation truth, technical quality, UX, security/privacy, platform policy, distribution/release operations, dependencies  
**Decision:** 🟡 CONTINUE, BUT FIX FIRST  
**Overall health:** 6/10  
**Project status:** Functional but needs improvement  
**Confidence:** MEDIUM

---

## 1. Executive Verdict

- The local v1.0.4 candidate builds and passes the current automated checks: 12 unit tests, 2 build-integrity tests, lint, typecheck, Chromium smoke (1 test), and Firefox lint (0 errors/warnings; 1 future-requirement notice).
- The public GitHub Pages site is not enabled (`has_pages: false`, Pages API 404); both the configured homepage and privacy URL return HTTP 404. The Chrome listing links to the dead privacy page; AMO currently has no privacy policy attached. This blocks a clean store update.
- Real Twitch observation confirms engine injection on live-channel, VOD, and clip routes, but no ad opportunity was observed. The opt-in live-ad test was skipped; ad-block effectiveness remains **unverified**.
- Privacy behavior is substantially clearer and more conservative: diagnostics are off by default, settings/logs remain local, and proxy use is opt-in. When enabled, the user-configured proxy receives matching Twitch playlist requests and can see channel and connection metadata, including the user’s IP.
- The Firefox manifest still omits `data_collection_permissions`; `web-ext lint` reports a notice, not a current error. Resolve Mozilla’s classification/consent requirements for the optional proxy path before its future enforcement.
- Both vendored engine copies exactly match the project updater’s transformation of current upstream `video-swap-new` v1.55. The updater workflow is disabled for inactivity and still tracks a mutable upstream branch.
- No commit, push, deployment, or store upload was performed. The checkout remains on `main` with uncommitted changes.

## 2. Current Reality

blockmaxxing is a local-first Chrome/Firefox extension that attempts Twitch stream-level ad blocking. It embeds the TwitchAdSolutions `video-swap-new` engine; it has no developer-operated backend or telemetry. The extension stores settings, whitelist, an indicative engine-signal count, and optional diagnostics in browser-local storage. Diagnostics default to off. A separate opt-in proxy mode replaces the built-in engine and routes matching channel-playlist requests to an HTTPS endpoint chosen by the user; on proxy failure, the original Twitch request is retried and blocking may not work.

The repository is at `C:\Users\wpgg\Desktop\blockmaxxing`, branch `main`, HEAD `f89824ce1db017e66206598cd3df61cf395a7f1f`. The local package/manifests/UI badge are at v1.0.4. Public Chrome Web Store and AMO listings remain at v1.0.3. The generated local test targets are:

- Chromium unpacked extension: `C:\Users\wpgg\Desktop\blockmaxxing\build\chromium`
- Firefox unpacked extension: `C:\Users\wpgg\Desktop\blockmaxxing\build\firefox` (load `manifest.json` in Firefox’s temporary-add-on screen)
- Chrome store archive: `C:\Users\wpgg\Desktop\blockmaxxing\artifacts\blockmaxxing-chromium.zip`
- Firefox AMO archive: `C:\Users\wpgg\Desktop\blockmaxxing\artifacts\blockmaxxing-firefox.zip`

The local source pages exist at `docs/index.html` and `docs/privacy.html`, but GitHub Pages is disabled. The repository homepage metadata still points to `https://wpgglabs.github.io/blockmaxxing/`; both that URL and `/privacy.html` return 404. The repository has no Pages workflow among its CI, release, and engine-update workflows. The decisive cause is the repository’s disabled Pages setting, not a typo in the intended URL.

Current external state checked 2026-10-19: AMO lists v1.0.3, 314 daily users, minimum Firefox 113.0, and no attached privacy policy. The Chrome listing is also v1.0.3 and links to the nonworking privacy page. Neither store has received the v1.0.4 candidate.

## 3. What Changed

Since the August 2026 audit and during this release-preparation pass:

- Diagnostics were changed to default off; migration turns off the ambiguous legacy value while preserving other settings and existing logs.
- Proxy validation now requires HTTPS, including when the proxy engine is directly injected; invalid saved settings are preserved but rejected for use.
- Signal handling and UI copy now describe indicative engine signals rather than ads blocked. Tests and docs explicitly record that pausing or changing a whitelist cannot remove an already-injected page-world engine; reload the tab to apply those changes to actual blocking.
- Privacy, README, store listing, submission, site, test-report, and Windows command docs were revised to match the actual local data flow and limitations.
- The screenshot generator now uses synthetic lifecycle events without fabricated ad signals and reflects default-off mute/proxy/diagnostic settings.
- Version-bump automation now synchronizes the root `package-lock.json` metadata with `package.json`; the local candidate is v1.0.4.
- The live-observation harness was corrected to use current product titles, wait for diagnostics to disable, and report engine injection separately from ad UI markers.
- After a user test showed “Ad Blocking Active” alongside zero signals, the popup/options were changed to say “Blocking Enabled” and explicitly state that the setting is not proof an ad was blocked; the popup now explains that activity recording is off by default.
- Local store ZIPs were generated and inspected; no upload or publication occurred.

## 4. Previous Audit Follow-Up

| Prior finding | Status | Current evidence |
|---|---|---|
| F01 — diagnostics enabled by default | **FIXED** | `DEFAULT_SETTINGS.diagnosticMode` is false; migration and default tests pass. |
| F02 — page-visible event can be forged | **IMPROVED, RESIDUAL RISK** | Extension message sender/context is constrained and wording is now honest, but a Twitch page script can still dispatch the page-world event and influence the indicative signal/UI path. It is not cryptographically authenticated. |
| F03 — plaintext HTTP proxy accepted | **FIXED** | Shared validation and the directly injected proxy engine reject HTTP; tests pass. |
| F04 — Firefox data-collection declaration missing | **PARTIAL / OPEN** | The Firefox manifest still omits the key; `web-ext lint` emits `MISSING_DATA_COLLECTION_PERMISSIONS`. Mozilla’s current guidance covers data transmitted outside the add-on/local browser, so the opt-in proxy path needs a deliberate classification rather than an automatic “none.” |
| F05 — updater follows mutable upstream | **PARTIAL** | The checked-in copies exactly match transformed upstream v1.55 today, but the workflow/script does not pin an immutable commit and digest; the scheduled workflow is disabled for inactivity. |

The old audit’s stop-ship claims about default-on diagnostics and HTTP proxy acceptance are no longer true. Its page-event concern remains as a documented, bounded trust limitation rather than a guarantee that the event is authentic.

## 5. Critical Findings

| Severity | Finding | Evidence | Consequence | Required Action |
|---|---|---|---|---|
| **High / P1** | Public website and privacy URL are unavailable | GitHub REST reports `has_pages: false`; Pages endpoint returns 404; homepage and privacy URL both return HTTP 404; local `docs/` sources exist. | Store link is broken and the privacy disclosure is not reachable. | After the local changes are approved/published, enable Pages from `main` `/docs` (or an equivalent deployment workflow) and verify both URLs return 200. |
| **High / P1** | Core ad-suppression effectiveness is unproven | Live observation showed engine version 23 on Twitch routes and no ad UI markers; no ad opportunity was observed; `test:live:adblock` skipped without opt-in target. | Injection and green tests do not establish that users’ ads are suppressed. | Keep claims qualified; run the opt-in test only on a confirmed ad opportunity and record the result as inconclusive if none appears. |
| **Medium / P1** | Firefox data-collection metadata is unresolved | Local Firefox manifest omits `browser_specific_settings.gecko.data_collection_permissions`; lint reports a future notice. Mozilla’s policy defines transmission broadly; optional proxy requests leave the browser for a user-chosen endpoint. | A future AMO update may require a declaration and compatible consent experience; an inaccurate `none` declaration could mislead users. | Before the requirement becomes mandatory, decide the correct category/optional-consent behavior for proxy mode and validate the manifest against current Mozilla guidance. |
| **Medium / P2** | Development dependency audit has advisories | `npm audit`: 16 dev-toolchain advisories (3 critical, 10 high, 3 moderate); `npm audit --omit=dev`: 0 production advisories. | The build/test toolchain carries risk; shipped runtime packages have no production dependency advisories in this audit. | Schedule a separate compatibility review for the dev toolchain, especially the major `web-ext` upgrade; do not churn dependencies in this release-prep pass. |
| **Medium / P2** | Engine updater is inactive and follows mutable upstream | GitHub reports updater workflow `disabled_inactivity`; last successful run 2026-10-05. Both local vendor copies currently match upstream v1.55 exactly. | The engine can become stale, and a future upstream change is not pinned by digest. | Re-enable the approved update path or retain a manual freshness check; separately add immutable provenance before automating acceptance. |

## 6. Reality vs Claims

- The local UI, docs, and generated screenshots say “Engine Signals” and distinguish “Blocking Enabled” (setting) from a verified block. The public store listings are still v1.0.3 and retain older claims; update them only with the v1.0.4 submission.
- The extension does not send settings or diagnostics to the maintainers. However, proxy mode—disabled by default—does send matching playlist requests to a server selected by the user. The proxy operator can observe channel and connection metadata, including IP. “No developer-operated backend/telemetry” is accurate; an unqualified “nothing is transmitted” is not.
- Pause and whitelist changes gate the content-script signal/UI path immediately, but cannot remove a page-world engine that has already been injected. Reload guidance is now present in the interface and docs.
- The local v1.0.4 source and build do not equal the public store state: current store listings/releases remain v1.0.3 until a release/submission occurs.
- The root README’s audit link now targets this report. A separate `claude-audit.md` is ignored local-only material and was not changed; this tracked report is the canonical project audit.

## 7. Relevant Module Findings

### What is good

- The core is deliberately local-first: no developer backend/telemetry, diagnostics disabled by default, narrow Twitch host scope, and explicit proxy disclosures.
- Shared core code plus Chromium/Firefox builds are small enough for solo maintenance; automated tests, typecheck, lint, builds, and package integrity are green.
- The extension now describes its metric as engine signals and the screenshot generator no longer fabricates ad-suppression counts.

### What is bad, missing, and needs improvement

- **Must have before store update:** restore the Pages homepage/privacy URL and update the CWS/AMO privacy links and data-use declarations.
- **Must have before effectiveness claims:** observe a confirmed ad opportunity and document the actual playback outcome; current injection checks are not enough.
- **Should have:** decide the Firefox data-collection declaration/consent path for the optional proxy, add Firefox runtime coverage, and restore a reliable engine-update process.
- **Nice to have:** a current competitor/retention study. Existing AMO usage is not enough to justify growth work or new features.

### What should be added

- Only add the Mozilla data-collection manifest declaration and any consent flow after classifying the actual data path, including the opt-in proxy. No new product feature is justified by this audit.

### Top risks

1. Dead public privacy page and disabled Pages configuration.
2. Unverified ad suppression during real ad opportunities.
3. Future Firefox data-transmission declaration/consent requirement.
4. Dev-toolchain vulnerabilities and an inactivity-disabled updater.
5. Page-world event forgery can distort the indicative signal and UI.

### Product, alternatives, and distribution

The problem is clear to Twitch viewers, but effectiveness depends on Twitch’s changing ad delivery and upstream engine maintenance. The project’s underlying open-source engine is also available through TwitchAdSolutions userscripts, and generic/community blockers are substitutes. AMO’s 314 daily users are a signal of some usage, not proof of retention or broad demand; no current competitor-by-competitor study or user-retention analysis was performed. Keep the product small and prioritize trust, store distribution, and real efficacy evidence over new features.

### Technical and UX

The shared TypeScript core, separate Chromium/Firefox targets, build-integrity tests, and reproducible packaging are appropriately small for a solo-maintained extension. The local v1.0.4 build, lint, typecheck, unit/build tests, Chromium smoke test, and Firefox lint succeeded. Firefox runtime behavior was not independently exercised. The signal counter remains indicative; page-world events are forgeable and concurrent storage read/modify/write can make it non-exact. The current UX and docs now avoid an exact ad count claim.

### Security and privacy

**Confirmed positives:** No developer backend/telemetry; diagnostics default off and remain local; the optional proxy requires HTTPS; proxy failures retry Twitch’s original request rather than silently switching to the built-in engine; extension host scope is limited to Twitch pages.

**Confirmed residual:** The page-world event can be forged by scripts running on Twitch. Sender validation limits the extension message boundary but does not authenticate the source of the DOM event. It can distort the indicative signal and related UI; do not use it as a security, billing, or efficacy metric.

**Policy boundary:** Mozilla’s [Firefox consent guide](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) says the manifest describes data transmitted outside the add-on/local browser. The extension’s normal settings/diagnostics stay local, while optional proxy mode sends Twitch playlist requests to a user-selected host. Exact manifest classification and any older-Firefox consent experience remain to be resolved. The current lint notice is not a runtime collection signal or a build failure.

### Release and operations

The release workflow and CI are present, but the latest recorded CI success is 2026-07-04 and the updater workflow is inactivity-disabled. Current local checks are green; no workflow was triggered by this audit. The GitHub repository homepage points at Pages even though Pages is disabled. Store privacy metadata must be corrected alongside Pages restoration. The local candidate and artifacts remain uncommitted/unpublished.

## 8. Current External Changes

Checked 2026-10-19:

- **GitHub Pages:** repository API returns `has_pages: false`; Pages API returns 404; configured homepage and privacy URLs return 404. Effect: site deployment is not configured. Repository setting can be inspected at [Settings → Pages](https://github.com/wpggLabs/blockmaxxing/settings/pages).
- **AMO:** public API lists v1.0.3, 314 daily users, Firefox minimum 113.0, and `has_privacy_policy: false`; no data-collection arrays are listed for the current published version. Effect: the local candidate’s store page needs a working policy link and a current disclosure review.
- **Mozilla consent docs:** the [Firefox data-consent guide](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) (published 2026-07-22) says the system is rolling out and that older add-ons’ updates will need to adopt it later; `web-ext lint` presently reports a future-requirement notice, not an error.
- **Engine source:** upstream `video-swap-new` v1.55 was fetched read-only and transformed in memory using the project updater’s exact transformation. Both Chromium and Firefox vendored files matched byte-for-byte.
- **Dependencies:** current full audit reports 16 dev-only advisories; production-only audit reports zero.

## 9. DELETE / DEFER / SIMPLIFY

### DELETE

- Removed the obsolete root `codxeaudit08102026.md` at the user’s request after creating and SHA-256-verifying a timestamped backup: `<local-backup-dir>/blockmaxxing-codexaudit-backup-20261019-181235/codxeaudit08102026.md` (SHA-256 `3523d92a29de98d293fa9c5244cf5d5fe8dc0d3962417a34ade1731b7c577096`). The new `audits/2026-10-19-weekly-audit.md` is the canonical tracked audit.
- No product code or dependency should be deleted solely for cleanup in this pass.

### DEFER

- Major dev-toolchain upgrades until separately tested against build, packaging, and Firefox lint.
- New features and any claims of successful ad suppression until a confirmed ad opportunity is observed.
- A custom Pages workflow; the simplest option is GitHub’s branch `/docs` source if appropriate.

### SIMPLIFY

- Maintain one current tracked project audit; leave the ignored local `claude-audit.md` untouched unless separately asked to remove it.
- Use one precise product metric—“engine signals”—and do not turn it into an ad count.

## 10. Fatal Constraint

**NO.** No fatal technical constraint was found in the checked code or builds. The release is nevertheless blocked by the unavailable public privacy page and unresolved store disclosures; actual ad-suppression effectiveness remains unknown.

## 11. Kill Criteria

### CONTINUE IF

- The Pages/privacy issue is corrected before a store submission, the data-flow disclosure is accepted by the stores, and a controlled test observes at least one real ad opportunity that the extension handles without terminal playback failure.

### PAUSE IF

- No confirmed ad opportunity is available, the store privacy URL remains dead, or Mozilla/CWS requires a data-consent change that has not been classified and implemented.

### STOP/PIVOT IF

- Repeated controlled tests across 10 confirmed ad opportunities show no handled case and no viable upstream fix, or a store/platform policy decision prohibits the extension’s core behavior. Do not infer this from tests with no ad opportunity.

## 12. Biggest Blind Spot

**BIGGEST BLIND SPOT:** Actual suppression and playback recovery during a confirmed Twitch ad break. Existing tests prove local behavior and engine injection, not that the user’s ad was suppressed. Ignoring this risks shipping a technically healthy extension that does not deliver its core value.

## 13. Real Blocker

**REAL BLOCKER:** GitHub Pages is disabled, leaving the homepage and privacy policy unavailable while the store presence points users to the missing site. This prevents a trustworthy store update even though local page files exist.

## 14. Project Decision

**🟡 CONTINUE, BUT FIX FIRST.** The local candidate is technically testable, but restore the public site and correct store privacy metadata before submitting it. Keep ad-block effectiveness claims explicitly unverified until an actual ad opportunity is observed and handled.

## 15. NEXT MOVE

**NEXT MOVE:**  
After the local docs are approved and pushed, enable GitHub Pages for the repository using `main` / `/docs` (or an equivalent deployment workflow).

**WHY:**  
The repository currently has no Pages site; the URLs fail because the Pages setting is disabled. Restoring this is the smallest action that makes the existing homepage and privacy policy reachable.

**DONE WHEN:**  
The Pages API reports an enabled site and both `https://wpgglabs.github.io/blockmaxxing/` and `https://wpgglabs.github.io/blockmaxxing/privacy.html` return HTTP 200 with the intended content.

Secondary tasks:

1. Update the CWS privacy-policy URL and add a working policy link to AMO; complete the data-use declarations for the actual proxy path.
2. Resolve Firefox `data_collection_permissions` classification and test the relevant install/consent flow before Mozilla’s future enforcement.
3. Run the opt-in live-ad test only when a confirmed ad opportunity is available; record “inconclusive” otherwise.

## 16. Do Not Work On

- Do not add new features, redesign the UI, or broaden permissions while Pages/store trust and real efficacy evidence remain unresolved.
- Do not upgrade the major dev toolchain in the same release-prep change.
- Do not claim “ads blocked” from the counter, engine injection, raw playlist responses, or a no-ad test run.
- Do not commit, push, deploy, or upload the v1.0.4 package without explicit authorization.
- Do not modify the portfolio-wide Hermes `ACTIVE_WORK.md` for this project.

## 17. Project Health

| Area | Score | Reason |
|---|---:|---|
| Product/problem clarity | 7/10 | Clear Twitch-viewer utility; differentiated value still depends on variable platform behavior. |
| Core functionality | 6/10 | Engine integration and smoke tests work; real ad suppression is unverified. |
| Technical health | 8/10 | Shared core, scoped permissions, builds and automated checks pass. |
| Test confidence | 7/10 | Unit/build/browser tests pass; no confirmed live ad opportunity or Firefox runtime test. |
| Security/privacy | 7/10 | No developer collection, diagnostics off, HTTPS proxy; residual forgeable page event and proxy disclosure decision. |
| Documentation accuracy | 7/10 | Local docs now qualify claims and explain proxy/reload behavior; public store/site state remains stale. |
| Distribution/release | 3/10 | Pages disabled, store privacy link missing/broken, public releases still 1.0.3. |
| Dependency health | 5/10 | Zero production advisories; 16 dev advisories await a separate toolchain review. |

**Overall health:** 6/10  
**Confidence:** Medium

## 18. Verification Ledger

### Verified

- `npm run test`: 12 unit tests and 2 build-integrity tests passed.
- `npm run lint` and `npm run typecheck`: passed.
- `npm run test:smoke:chromium`: 1 test passed; it explicitly verifies an already-injected engine remains until tab reload.
- `npm run test:firefox:lint`: 0 errors, 0 warnings, 1 `MISSING_DATA_COLLECTION_PERMISSIONS` future notice.
- `npm run extension:build`: Chromium and Firefox build directories generated for v1.0.4.
- `npm run test:live:chromium`: engine version 23 appeared on two live-channel routes, a VOD route, and a clip route; video elements were present; no ad UI markers appeared; diagnostics were default-off and stopped writing after disable. This is observation/injection evidence only.
- `npm run test:live:adblock` with no opt-in target: skipped, not passed.
- `npm audit`: 16 dev advisories (3 critical, 10 high, 3 moderate); `npm audit --omit=dev`: 0.
- Both vendor engine files exactly match transformed upstream v1.55.
- GitHub API `has_pages: false`; Pages API and both public URLs return 404. Local `docs/index.html` and `docs/privacy.html` exist.
- Public AMO API reports v1.0.3, Firefox minimum 113.0, 314 daily users, and no attached privacy policy.
- `git diff --check` passed. No commit, push, store submission, or deployment occurred.

### Not Verified

- Actual Twitch ad suppression during an ad opportunity; no qualifying ad opportunity was observed.
- Firefox runtime behavior beyond build and `web-ext lint`.
- Store acceptance of v1.0.4 and exact disclosure classification for the optional user-configured proxy.
- The public site after Pages is enabled; no remote setting was changed.
- Legal interpretation of Twitch terms or Mozilla’s eventual treatment of the proxy path; this report is not legal advice.

### External Assumptions

- Twitch may change ad delivery, player workers, CSP, and stream behavior without notice.
- The user-configured proxy is operated by someone other than the project maintainers and may have its own logging/retention policy.
- Chrome Web Store and AMO disclosure requirements can change; recheck their official requirements at submission time.

## 19. One-Sentence Conclusion

> This project should continue after restoring its public privacy/site presence because the local extension is well-tested but release trust and real ad-suppression efficacy are not yet verified.
