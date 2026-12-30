# Store listing metadata

Copy-paste values for the Chrome Web Store and Firefox AMO submissions. Keep claims
honest — no "100%/guaranteed" wording (reviewers flag unverifiable claims).

**Do not submit the web URLs below yet:** GitHub Pages is disabled and the configured homepage and privacy policy both returned HTTP 404 on 19 October 2026. Restore Pages and confirm HTTP 200 before using them; the privacy-policy link is currently broken in CWS and absent from the current AMO listing.

- **Homepage:** https://wpgglabs.github.io/blockmaxxing/
- **Privacy policy:** https://wpgglabs.github.io/blockmaxxing/privacy.html
- **Support:** https://github.com/wpggLabs/blockmaxxing/issues
- **Support email:** wpgglabs@gmail.com
- **License:** MIT

---

## Chrome Web Store

**Item name**

```
blockmaxxing — Ad Blocker for Twitch
```

**Summary** (≤132 chars)

```
Attempts local stream-level Twitch ad blocking. Effectiveness varies with Twitch's delivery; no developer backend or telemetry.
```

**Category:** Tools · **Language:** English

**Single purpose**

```
Attempts local stream-level ad blocking for Twitch.
```

**Permission justifications**

- `activeTab` — Used only when you click the toolbar button to whitelist the current channel: it reads the active tab's URL to identify the Twitch channel. No persistent browsing access.
- `storage` — Stores your settings (on/off, whitelist, options), an indicative engine-signal counter (not an exact ad count), and the optional local diagnostic log on your device.
- Host `*://*.twitch.tv/*` — The ad-blocking content script and engine run only on Twitch pages.
- Remote code: **No** — all code is bundled in the package.

**Data usage:** The extension developer does not collect user data. Certify: not sold, not used for unrelated purposes, not used for creditworthiness. Diagnostics are off by default and local; user-triggered debug reports may include browser details and recent channel names and are not uploaded automatically. If the user enables the optional proxy, its operator can receive matching playlist requests, the channel name, and connection metadata including the user's IP address; the project does not operate that server.

---

## Firefox Add-ons (AMO)

**Name** (≤50)

```
blockmaxxing — Ad Blocker for Twitch
```

**Summary** (≤250)

```
Attempts local removal of stream-level Twitch ads. Effectiveness varies with Twitch's delivery. Open source; no developer-operated backend or telemetry. Whitelist channels; optional diagnostics are off by default. Not affiliated with Twitch.
```

**Categories:** Privacy & Security, Other
**Tags:** twitch, adblock, ad blocker, ads, streaming, privacy
**Data collection:** The extension developer does not collect data. The optional diagnostic log is off by default and stored locally. A proxy is used only if the user configures one; its operator may receive matching playlist requests, the channel name, and connection metadata including the user's IP address.

**Source-code reviewer notes**

```
Build: Node 20+. Run `npm ci` then `npm run build:firefox`. Output is in build/firefox/.
The ad-block engine at TwitchShield/apps/*/vendor/twitch-adblock-engine.js is vendored from
the MIT-licensed https://github.com/pixeltris/TwitchAdSolutions (see vendor/NOTICE).
```

---

## Detailed description (both stores)

```
blockmaxxing attempts to remove Twitch stream-level (server-side inserted) ads by inspecting HLS playlists and switching to a clean backup stream when available. Effectiveness depends on Twitch's current ad delivery; occasional ads or buffering may occur.

Twitch stitches ads directly into the video stream, so simply hiding an element or blocking a URL doesn't work. blockmaxxing runs in the browser, detects ad-stitched playlist segments, and asks the player to switch streams when a clean backup is available.

FEATURES
• Stream-level (SSAI) ad blocking designed for Twitch's stitched-stream delivery
• Toolbar badge showing indicative engine signals on the current tab (not an exact ad count)
• Per-channel whitelist — support your favorite streamers by letting their ads play; reload open tabs after changing the list
• Optional mute while the player switches streams
• Optional on-device diagnostics, off by default; exported events may include channel names. Debug reports are user-initiated and not uploaded automatically.
• Works on Chrome and Edge (and Firefox)

PRIVATE BY DESIGN
• The built-in engine communicates with Twitch; there is no developer-operated backend, analytics, telemetry, or account system
• Optional HTTPS proxy mode is off by default; its operator can see matching playlist requests, the channel, and connection metadata including your IP address. Proxy failure retries Twitch's original request, not the built-in engine
• Diagnostics are off by default, stored only on your device when enabled, and can include a channel name
• Open source (MIT) — read every line

HONEST NOTE
Twitch changes how it serves ads frequently, so effectiveness can vary and ads may get through. Automated tests do not establish a live success rate. The toolbar count is an indicative engine signal, not proof of an ad being removed.

Not affiliated with or endorsed by Twitch Interactive, Inc.
```
