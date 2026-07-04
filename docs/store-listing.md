# Store listing metadata

Copy-paste values for the Chrome Web Store and Firefox AMO submissions. Keep claims
honest — no "100%/guaranteed" wording (reviewers flag unverifiable claims).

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
Block Twitch ads locally in your browser. Stream-level ad removal — private, open source, no backend, no telemetry.
```

**Category:** Tools · **Language:** English

**Single purpose**

```
Block advertisements on twitch.tv.
```

**Permission justifications**

- `activeTab` — Used only when you click the toolbar button to whitelist the current channel: it reads the active tab's URL to identify the Twitch channel. No persistent browsing access.
- `storage` — Stores your settings (on/off, whitelist, options), the ads-blocked counter, and the optional local diagnostic log on your device.
- Host `*://*.twitch.tv/*` — The ad-blocking content script and engine run only on Twitch pages.
- Remote code: **No** — all code is bundled in the package.

**Data usage:** Does not collect user data. Certify: not sold, not used for unrelated purposes, not used for creditworthiness.

---

## Firefox Add-ons (AMO)

**Name** (≤50)

```
blockmaxxing — Ad Blocker for Twitch
```

**Summary** (≤250)

```
Remove ads from Twitch, including stream-level (server-side) ads, entirely in your browser. Private and open source — no backend, no telemetry, no accounts. Whitelist your favorite channels; optional on-device diagnostics. Not affiliated with Twitch.
```

**Categories:** Privacy & Security, Other
**Tags:** twitch, adblock, ad blocker, ads, streaming, privacy
**Data collection:** Does not collect any data.

**Source-code reviewer notes**

```
Build: Node 20+. Run `npm install` then `npm run build:firefox`. Output is in build/firefox/.
The ad-block engine at TwitchShield/apps/*/vendor/twitch-adblock-engine.js is vendored from
the MIT-licensed https://github.com/pixeltris/TwitchAdSolutions (see vendor/NOTICE).
```

---

## Detailed description (both stores)

```
blockmaxxing removes ads from Twitch — including the stream-level (server-side inserted) ads that ordinary blockers can't touch — entirely on your device.

Twitch stitches ads directly into the video stream, so simply hiding an element or blocking a URL doesn't work. blockmaxxing runs inside the player, detects the ad-stitched segments in the stream playlist, and swaps in an ad-free stream.

FEATURES
• Stream-level (SSAI) ad removal — the approach that actually works on Twitch
• Toolbar badge showing how many ads were blocked on the current tab
• Per-channel whitelist — support your favorite streamers by letting their ads play
• Optional "mute during ad swap" to avoid any ad audio
• Optional on-device diagnostics you can inspect and export
• Works on Chrome and Edge (and Firefox)

PRIVATE BY DESIGN
• No backend, no analytics, no accounts
• No data ever leaves your device
• Talks only to Twitch's own APIs
• Open source (MIT) — read every line

HONEST NOTE
No Twitch ad blocker is perfect. Twitch changes how it serves ads frequently, so occasional ads may appear until the extension is updated. blockmaxxing blocks the large majority of ads and is designed to update quickly.

Not affiliated with or endorsed by Twitch Interactive, Inc.
```
