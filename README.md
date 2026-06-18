# TwitchShield

TwitchShield is a local-first Chromium and Firefox browser extension for passive Twitch page and player observation. Its diagnostic mode is optional, disabled by default, and stores only approved event fields on the device. It has no backend, analytics, telemetry upload, or remote executable code.

Twitch ad-block effectiveness is **not verified** and this observation build performs no blocking. Automated coverage verifies diagnostic privacy rules, package integrity, Firefox manifest validation, Chromium popup/options loading, and opt-in local event recording.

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
npm run test:live:chromium
npm run test:firefox:lint
```

- `test:unit`: local diagnostic storage and privacy-policy checks.
- `test:integrity`: builds both targets and verifies every manifest-referenced local asset.
- `test:smoke:chromium`: loads the unpacked Chromium extension and opens its popup and options pages.
- `test:live:chromium`: opens public Twitch live, VOD, and clip pages without login and reports passive observation evidence only.
- `test:firefox:lint`: validates the generated Firefox extension with Mozilla `web-ext`.

No test verifies ad blocking, recovery, or the appearance of a real Twitch ad.

## Permissions

- `activeTab`: used only when the popup's whitelist action reads the active tab URL to identify the current Twitch channel. It does not provide persistent browsing access.
