# Windows PowerShell Commands

Run these commands from the repository root with Node.js 20 or newer.

```powershell
npm ci
npm run lint
npm test
npm run extension:build
npm run test:smoke:chromium
npm run test:firefox:lint
npm run pack:chromium
npm run pack:firefox
npm run screenshots
```

Generated unpacked extensions are under `build/`. ZIP archives are under `artifacts/`. Package scripts are Node-based and do not require Unix shell commands or a separate ZIP utility.

For the opt-in live check, use a channel that is live now: `RUN_LIVE=1 TWITCH_CHANNEL=<channel> npm run test:live:adblock`. If no ad break occurs, it skips as inconclusive; that is not a pass. Do not claim live ad-blocking effectiveness from the simulation or injection checks alone.
