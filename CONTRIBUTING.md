# Contributing to blockmaxxing

Thanks for helping keep blockmaxxing reliable, local-first, and honest.

## Ground rules

- **No telemetry, analytics, remote executable code, or mandatory backend/proxy.**
- **Preserve extension IDs:** Chrome `ibkcleanjahcmbnmhogeampmhoakejfd` and Firefox `blockmaxxing@local.extension`.
- **Keep claims honest:** do not claim 100% ad removal, guaranteed uninterrupted playback, or verified live success without observing real ad breaks.
- **Keep diffs focused:** avoid renaming legacy internal `TwitchShield/` directories or refactoring unrelated code.

## Setup & checks

```bash
npm ci
npm run lint
npm test
npm run extension:build
npm run test:smoke:chromium
npm run test:firefox:lint
```

## Updating the vendored engine

Upstream updates are checked daily by `.github/workflows/update-engine.yml` (read-only). To test a reviewed upstream commit on a feature branch:

```bash
node scripts/update-engine.mjs --commit <40-hex-sha> --strategy helli24-vaft
```

Verify the full automated suite and run a live check against an active Twitch stream before opening a PR (`RUN_LIVE=1 TWITCH_CHANNEL=<channel> npm run test:live:adblock`).

## Pull requests

Branch off `main`, keep PRs small, ensure both required CI checks pass (`Lint, test, build` and `Chromium smoke test`), and never commit secrets, cookies, `build/`, or `artifacts/`.
