# Submitting blockmaxxing to the browser stores

This guide covers publishing to the **Chrome Web Store** and **Firefox Add-ons (AMO)**.
Both accept the same source; only the packaging and review flow differ.

---

## 0. Get the packages

**Easiest — from a release (recommended).** Every merge that bumps the version auto-builds
a GitHub release. Download the two zips from the
[latest release](https://github.com/wpggLabs/blockmaxxing/releases/latest):
`blockmaxxing-chromium.zip` and `blockmaxxing-firefox.zip`. These are the exact files you
upload — skip to section 1.

**Or build locally:**

```bash
npm install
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
   - **Description:** Explain that it blocks Twitch ads locally with no data collection. Do **not** over-promise ("100% / guaranteed") — reviewers penalize unverifiable claims.
   - **Privacy practices:** Declare **no data collected**. Justify permissions:
     - `storage` — save settings and the local diagnostic log.
     - `activeTab` — read the current tab's URL to identify the channel for whitelisting.
     - `host_permissions: *://*.twitch.tv/*` — run the ad-block engine on Twitch only.
4. Submit for review. Review typically takes a few hours to a few days.

**Common rejection reasons to avoid**

- Requesting broad host permissions — blockmaxxing already scopes to Twitch only. ✔
- Remote code execution — the extension bundles all code; nothing is fetched and `eval`'d. ✔
- Undisclosed data use — declare "no data collected". ✔

---

## 2. Firefox Add-ons (AMO)

**One-time setup**

1. Create an account at <https://addons.mozilla.org/developers/>.
2. The Firefox manifest already includes `browser_specific_settings.gecko.id`
   (`twitchshield@local.extension`) and `data_collection_permissions: { required: ["none"] }`.

**Publish (listed)**

1. Go to **Submit a New Add-on** → *On this site*.
2. Upload `artifacts/blockmaxxing-firefox.zip`.
3. Mozilla runs an automated validation (same as `web-ext lint`). Fix any errors and re-upload.
4. Because the extension is minified by esbuild, AMO will ask you to **provide source code**:
   - Upload a zip of the repository (excluding `node_modules/`, `build/`, `artifacts/`).
   - In the reviewer notes, state the build command: `npm install && npm run build:firefox`,
     output in `build/firefox/`.
5. Fill in the listing (description, category *Privacy & Security*, screenshots) and submit.

**Self-distribution (optional)**

To distribute outside AMO, choose *On your own* during submission. Mozilla signs the
`.xpi` so users can install it, without a full listing review.

---

## 3. Listing copy (starter)

**Short description**

> Blocks stream-level Twitch ads locally in your browser. Private, open source, no telemetry.

**Detailed description**

> blockmaxxing removes server-side-inserted (SSAI) ads from Twitch streams by
> intercepting the video playlist and swapping ad segments for an ad-free stream —
> entirely on your device. No backend, no analytics, no account access.
>
> • Whitelist channels to support your favorite streamers
> • Optional on-device diagnostics you can inspect and export
> • Chrome and Firefox, Manifest V3, MIT-licensed
>
> Note: Twitch changes ad delivery frequently, so occasional ads may appear until the
> extension is updated. Not affiliated with Twitch Interactive, Inc.

---

## 4. Release checklist

- [ ] `npm run lint` clean
- [ ] `npm test` passes
- [ ] `npm run test:firefox:lint` passes
- [ ] Version bumped in both `manifest.json` files and `package.json`
- [ ] `artifacts/*.zip` rebuilt from a clean `npm run extension:build`
- [ ] Screenshots current
- [ ] Privacy declarations: **no data collected** on both stores
