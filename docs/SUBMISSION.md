# Submitting blockmaxxing to the browser stores

This guide covers publishing to the **Chrome Web Store** and **Firefox Add-ons (AMO)**.
Both accept the same source; only the packaging and review flow differ.

**Current site/store status (19 October 2026):** GitHub Pages is disabled; the homepage and privacy
policy URLs return HTTP 404. The live Chrome listing links to the dead privacy URL, and the public
AMO API reports no privacy policy attached. Restore Pages, verify both URLs return HTTP 200, and
add/update the privacy-policy link in both store dashboards before submitting 1.0.4.

---

## 0. Get the packages

**Current candidate — v1.0.4 (local, not published).** Upload the locally built files:
`artifacts/blockmaxxing-chromium.zip` to Chrome Web Store and
`artifacts/blockmaxxing-firefox.zip` to Firefox AMO. The public latest release is still v1.0.3;
do not use its archives for this candidate. They are created with the packaging commands below.

After the 1.0.4 changes are pushed to `main`, the active Release workflow will create a v1.0.4
GitHub release with those same two ZIPs attached. For later versions, download the packages from
the [latest release](https://github.com/wpggLabs/blockmaxxing/releases/latest).

**Or build locally:**

```bash
npm ci
npm run extension:build      # sanity-check both targets build
npm run pack:chromium        # -> artifacts/blockmaxxing-chromium.zip
npm run pack:firefox         # -> artifacts/blockmaxxing-firefox.zip
```

Each archive contains `manifest.json` at its root, which is what both stores expect.

Before uploading, verify the Firefox build passes Mozilla's linter:

```bash
npm run test:firefox:lint
```

---

## 1. Chrome Web Store

**One-time setup**

1. Create a developer account at <https://chrome.google.com/webstore/devconsole> (one-time $5 USD fee).
2. Have ready: 128×128 icon (included), at least one 1280×800 or 640×400 screenshot, and a short + detailed description.

**Publish**

1. Open the Developer Dashboard → **Add new item**.
2. Upload `artifacts/blockmaxxing-chromium.zip`.
3. Fill in the listing:
   - **Category:** Productivity (or Tools).
   - **Description:** Explain that it attempts local stream-level ad blocking; effectiveness depends on Twitch's current delivery. Do **not** over-promise ("100% / guaranteed") — reviewers penalize unverifiable claims.
   - **Privacy practices:** The extension developer does not collect user data. Diagnostics are off by default and local. If a user configures a proxy, its operator may receive matching playlist requests and connection metadata, including the user's IP address. Justify permissions:
     - `storage` — save settings and the local diagnostic log.
     - `activeTab` — read the current tab's URL to identify the channel for whitelisting.
     - `host_permissions: *://*.twitch.tv/*` — run the ad-block engine on Twitch only.
4. Submit for review. Review typically takes a few hours to a few days.

**Common rejection reasons to avoid**

- Requesting broad host permissions — blockmaxxing already scopes to Twitch only. ✔
- Remote code execution — the extension bundles all code; nothing is fetched and `eval`'d. ✔
- Undisclosed data flow — disclose the local debug report and user-configured proxy, including the channel/IP data sent to that proxy.

---

## 2. Firefox Add-ons (AMO)

**One-time setup**

1. Create an account at <https://addons.mozilla.org/developers/>.
2. The Firefox manifest includes `browser_specific_settings.gecko.id`
   (`blockmaxxing@local.extension`) and `strict_min_version: "113.0"`. It omits
   `data_collection_permissions`; current `web-ext lint` reports a **notice**, not an error or
   warning, that the property will be required in the future. Mozilla defines this declaration
   for data transmitted outside the add-on or local browser. Because the optional proxy sends
   playlist requests and channel information to a server the user chooses, review the current AMO
   data-use requirements and the appropriate declaration before submitting; do not make an
   unqualified "no data transmission" claim. Mozilla's current developer docs also say Firefox
   115 ESR or Firefox 128 (non-ESR) is the minimum capable of receiving add-on updates, so confirm
   whether retaining `113.0` as the listed minimum is useful for this release.

**Publish (listed)**

1. Go to **Submit a New Add-on** → *On this site*.
2. Upload `artifacts/blockmaxxing-firefox.zip`.
3. Mozilla runs an automated validation (same as `web-ext lint`). Fix any errors and re-upload.
4. Because the extension is minified by esbuild, AMO will ask you to **provide source code**:
   - Upload a zip of the repository (excluding `node_modules/`, `build/`, `artifacts/`).
   - In the reviewer notes, state the build command: `npm ci && npm run build:firefox`,
     output in `build/firefox/`.
5. Fill in the listing (description, category *Privacy & Security*, screenshots, and the working
   privacy-policy URL), complete the data-use disclosure, and submit.

**Self-distribution (optional)**

To distribute outside AMO, choose *On your own* during submission. Mozilla signs the
`.xpi` so users can install it, without a full listing review.

---

## 3. Listing copy (starter)

**Short description**

> Attempts local stream-level Twitch ad blocking. Effectiveness varies with Twitch's delivery. No developer-operated backend or telemetry.

**Detailed description**

> blockmaxxing attempts to remove server-side-inserted (SSAI) ads from Twitch streams by
> inspecting HLS playlists and switching to a clean backup stream when one is available.
> Effectiveness depends on Twitch's current delivery; ads or buffering may occur. The built-in
> engine runs in your browser. There is no developer-operated backend, analytics, or account access.
>
> • Whitelist channels to support your favorite streamers; reload open tabs after changing the list
> • An indicative engine-signal counter (not an exact ad count)
> • Optional on-device diagnostics, off by default. Reports are copied locally, may include browser details and channel names, and are not uploaded automatically; review before sharing.
> • Optional HTTPS proxy mode, off by default; its operator can see matching playlist requests,
>   the channel name, connection metadata, and your IP address. Proxy failure retries Twitch's original request;
>   it does not activate the built-in engine.
> • Chrome and Firefox, Manifest V3, MIT-licensed
>
> Note: Twitch changes ad delivery frequently, so occasional ads may appear until the
> extension is updated. Not affiliated with Twitch Interactive, Inc.

---

## 4. Release checklist

- [ ] `npm run lint` clean
- [ ] `npm test` passes
- [ ] `npm run test:firefox:lint` passes
- [ ] Version bumped in `package.json`, `package-lock.json`, both manifests, and both popup badges; changelog updated
- [ ] `artifacts/*.zip` rebuilt from a clean `npm run extension:build`
- [ ] Screenshots current
- [ ] Store data-use declarations and privacy policy consistently describe no developer-operated data collection, the user-triggered local debug report, and the optional proxy's channel/IP data flow; don't make an unqualified no-transmission claim.
- [ ] Live ad check records an observed ad break and recovered playback; a skipped/no-ad run is inconclusive, not a pass
- [ ] Homepage and privacy-policy URLs both return HTTP 200
