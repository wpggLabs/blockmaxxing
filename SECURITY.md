# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `1.0.x` (latest release) | Yes |
| `< 1.0.4` | No — upgrade to latest release |

## Reporting a Vulnerability

Please **do not** open a public issue with exploit details, credentials, cookies, tokens, or private proxy URLs.

Report security issues privately via **GitHub Security Advisories**:
<https://github.com/wpggLabs/blockmaxxing/security/advisories/new>

If private reporting is unavailable, email `wpgglabs@gmail.com` with the subject `[blockmaxxing security]` and include steps to reproduce and affected browser/extension version.

## Scope & Design Boundaries

- **No remote executable code:** all JavaScript is bundled in the signed extension package.
- **No `web_accessible_resources`:** main-world injection runs via `scripting.executeScript({ world: "MAIN" })` from the background worker after independent settings, whitelist, origin, and (on Firefox 140+) optional consent checks.
- **Optional HTTPS proxy:** off by default, HTTPS-only, `credentials: "omit"`, `referrerPolicy: "no-referrer"`.
- **Known trust boundary:** Twitch page scripts can forge the `twitchshield:blocked` DOM event (which only affects the indicative signal counter, skip overlay, or optional mute-through-ad window).
