# Live Test Matrix

Test date: 2026-06-18

| Browser | Version | Page type/action | Result | Player behavior | Ad UI signal | Stall/error | Event recording | Remaining status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Playwright Chromium | 149.0.7827.55 | Load unpacked extension | VERIFIED | Service worker started | NOT OBSERVED | NOT OBSERVED | Default off | None for loading |
| Playwright Chromium | 149.0.7827.55 | Popup and options | VERIFIED | Both pages rendered | NOT OBSERVED | NOT OBSERVED | Toggle worked | None for UI smoke |
| Playwright Chromium | 149.0.7827.55 | Public live channel | VERIFIED | Video element found | NOT OBSERVED | NOT OBSERVED | 4 passive events | Ad behavior NOT VERIFIED |
| Playwright Chromium | 149.0.7827.55 | Switch to second public channel | VERIFIED | Video element found; playing event observed | NOT OBSERVED | NOT OBSERVED | 4 passive events | Ad behavior NOT VERIFIED |
| Playwright Chromium | 149.0.7827.55 | Public VOD | VERIFIED | Video element found; play/pause observed | NOT OBSERVED | NOT OBSERVED | 13 passive events | Ad behavior NOT VERIFIED |
| Playwright Chromium | 149.0.7827.55 | Public clip | VERIFIED | Video element found; play/pause observed | NOT OBSERVED | NOT OBSERVED | 28 passive events | Ad behavior NOT VERIFIED |
| Playwright Chromium | 149.0.7827.55 | Disable diagnostics then reload | VERIFIED | Page reloaded | NOT OBSERVED | NOT OBSERVED | Event count unchanged | None for toggle behavior |
| Google Chrome | 149.0.7827.156 | Headless unpacked load | BLOCKED BY ENVIRONMENT | Extension service worker did not start within 20 seconds | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | Manual Chrome test required |
| Firefox | 152.0 | Temporary extension through `web-ext run` | BLOCKED BY ENVIRONMENT | Headless process started but no inspectable automation endpoint/confirmation was available before timeout | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | Manual Firefox test required |

Controlled local fixture results are covered by `npm run test:smoke:chromium`. Those synthetic media events are not Twitch ad detection.
