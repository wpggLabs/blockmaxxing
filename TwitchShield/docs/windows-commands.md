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

Check upstream `ryanbr/TwitchAdSolutions` freshness (read-only; never modifies files):

```powershell
node scripts/update-engine.mjs --check --strategy video-swap-new
```

Apply an explicitly reviewed upstream commit SHA:

```powershell
node scripts/update-engine.mjs --commit <40-hex-sha> --strategy video-swap-new
```

Generated unpacked extensions are under `build/`. Deterministic ZIP archives are under `artifacts/`.

For the opt-in live check, use a channel that is live now:

```powershell
$env:RUN_LIVE = "1"
$env:TWITCH_CHANNEL = "<channel>"
npm run test:live:adblock
```

If no ad break occurs, it skips as inconclusive; that is not a pass.
