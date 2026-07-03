# Blockmaxxing Test Status

This report records only checks supported by reproducible repository commands. It does not claim live Twitch ad-block effectiveness or browser-store readiness.

## Automated coverage

| Check | Command | Scope |
| --- | --- | --- |
| TypeScript typecheck | `npm run lint` | Extension and test source types |
| Unit simulations | `npm run test:unit` | Local mock player state only |
| Build integrity | `npm run test:integrity` | Both builds and all manifest/HTML local references |
| Chromium smoke test | `npm run test:smoke:chromium` | Loads unpacked extension; opens popup and options |
| Firefox validation | `npm run test:firefox:lint` | Mozilla `web-ext` manifest/package validation |

## Verification status

| Area | Status |
| --- | --- |
| Chromium unpacked extension loading | Covered by automated smoke test |
| Chromium popup and options rendering | Covered by automated smoke test |
| Firefox manifest and packaged-file validation | Covered by `web-ext lint` |
| Firefox temporary add-on interactive browser launch | NOT VERIFIED automatically |
| Logged-out Twitch playback | NOT VERIFIED |
| Logged-in Twitch playback | NOT VERIFIED |
| Twitch pre-roll or mid-roll blocking | NOT VERIFIED |
| Chrome Web Store readiness | NOT VERIFIED |
| Firefox Add-ons readiness | NOT VERIFIED |

The simulation tests do not demonstrate Twitch behavior. A real Twitch playback test must be performed and recorded before making any effectiveness claim.
