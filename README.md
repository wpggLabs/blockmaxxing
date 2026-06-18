# TwitchShield

TwitchShield is a local-first Chromium and Firefox browser extension that applies configurable request-blocking rules and player recovery behavior on Twitch pages. It has no backend, analytics, telemetry upload, or remote executable code.

Twitch ad-block effectiveness has **not been verified with real Twitch playback**. The current automated coverage verifies unit simulations, package integrity, Firefox manifest validation, and Chromium popup/options loading.

## Requirements

- Node.js 20 or newer
- npm

## Install and verify

```powershell
npm install
npm run lint
npm run test:unit
npm run test:integrity
```

## Build

```powershell
npm run extension:build
```

Generated unpacked extensions:

- Chromium: `build/chromium/`
- Firefox: `build/firefox/`

Load `build/chromium/` through `chrome://extensions` with Developer mode enabled. Load `build/firefox/manifest.json` through `about:debugging#/runtime/this-firefox` as a temporary add-on.

## Package

```powershell
npm run pack:chromium
npm run pack:firefox
```

Archives are written to `artifacts/`. Each archive contains `manifest.json` at its root.

## Tests

```powershell
npm test
npm run test:smoke:chromium
npm run test:firefox:lint
```

- `test:unit`: local player-state simulations only; no browser or Twitch traffic.
- `test:integrity`: builds both targets and verifies every manifest-referenced local asset.
- `test:smoke:chromium`: loads the unpacked Chromium extension and opens its popup and options pages.
- `test:firefox:lint`: validates the generated Firefox extension with Mozilla `web-ext`.

No automated test currently verifies live Twitch playback or ad blocking.

## Permissions

- `activeTab`: used only when the popup's whitelist action reads the active tab URL to identify the current Twitch channel. It does not provide persistent browsing access.
