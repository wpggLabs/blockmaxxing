# Store listing metadata

Copy-paste values for the Chrome Web Store and Firefox AMO submissions. Keep claims
honest — no "100%/guaranteed", "no data ever leaves your device", or "exact ads blocked" wording.

- **Homepage:** https://wpgglabs.github.io/blockmaxxing/
- **Privacy policy:** https://wpgglabs.github.io/blockmaxxing/privacy.html
- **Support:** https://github.com/wpggLabs/blockmaxxing/issues
- **Support email:** wpgglabs@gmail.com
- **License:** MIT
- **Extension IDs (MUST preserve):**
  - Chrome Web Store: `ibkcleanjahcmbnmhogeampmhoakejfd`
  - Firefox AMO: `blockmaxxing@local.extension`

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

**Category:** Privacy & Security · **Language:** English

**Single purpose**

```
Attempts local stream-level ad blocking for Twitch.
```

**Permission justifications**

- `activeTab` — Used only when you open the toolbar popup to identify the current Twitch channel for one-click whitelisting. No persistent browsing access across other sites.
- `storage` — Stores settings (on/off, whitelist, options), an indicative engine-signal counter (not an exact ad count), ephemeral per-tab badge totals, and the optional local diagnostic log on your device.
- `scripting` — Injects the bundled engine (or the user-authorized HTTPS proxy function) into Twitch's main world from the background service worker, eliminating exposed `web_accessible_resources` so Twitch page scripts cannot trigger proxy mode.
- Host `*://*.twitch.tv/*` — Runs only on Twitch pages.
- Remote code: **No** — all executable code is bundled in the package.

**Data usage:** The extension developer does not collect user data. Certify: not sold, not used for unrelated purposes, not used for creditworthiness. Diagnostics are off by default and local; user-triggered debug reports may include browser details and recent channel names (never the proxy URL) and are not uploaded automatically. If the user explicitly enables optional HTTPS proxy mode, its operator can see matching playlist requests (`GET /live/<channel>`), the channel name, and connection metadata including the user's IP address; cookies/credentials and referrer headers are omitted, and the project does not operate that server.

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

**Categories:** Privacy & Security
**Tags:** twitch, adblock, ad blocker, ads, streaming, privacy
**Firefox manifest declarations:** `id: "blockmaxxing@local.extension"`, `strict_min_version: "140.0"`, `gecko_android.strict_min_version: "142.0"`, `data_collection_permissions: { required: ["none"], optional: ["websiteActivity"] }` (optional consent requested before enabling proxy mode).

**Source-code reviewer notes**

```
Build: Node 20+. Run `npm ci` then `npm run build:firefox`. Output is in build/firefox/.
The ad-block engine at TwitchShield/apps/*/vendor/twitch-adblock-engine.js is vendored from
the MIT-licensed fork https://github.com/Helli24/TwitchAdSolutions (vaft v68.24.2 with
LiveRecordingBackup enabled and remote update check disabled; pinned commit SHA and LF SHA-256
recorded in TwitchShield/docs/engine-provenance.json; see vendor/NOTICE).
```

---

## Detailed description (both stores)

```
blockmaxxing attempts to reduce Twitch stream-level (server-side inserted) ads by inspecting HLS playlists inside the Twitch player and switching to a clean backup stream when one is available. Effectiveness depends on Twitch's current ad delivery; occasional ads or buffering may occur.

Twitch stitches ads directly into the video stream, so simply hiding a page element or blocking an ad URL doesn't work. blockmaxxing runs in the browser, detects ad-stitched playlist segments, and asks the player to switch streams when a clean backup is available.

FEATURES
• Stream-level (SSAI) ad mitigation designed for Twitch's stitched-stream delivery
• Toolbar badge showing indicative engine reload signals on the current tab (not an exact ad count)
• Per-channel whitelist — support your favorite streamers by letting their ads play; reload open tabs after changing the list
• Optional mute while the player switches streams (preserves your original mute state across repeated events)
• Optional on-device diagnostics, off by default; exported events may include channel names. Debug reports are user-initiated and not uploaded automatically.
• Works on Chrome, Edge, and Firefox 140+ (Android 142+)

PRIVATE BY DESIGN
• The built-in engine communicates with Twitch; there is no developer-operated backend, analytics, telemetry, or account system
• No web-accessible proxy script exposed to Twitch pages — injection is controlled solely by the extension background worker
• Optional HTTPS proxy mode is off by default and requires explicit authorization (including Firefox optional websiteActivity consent); requests omit cookies/credentials and referrer headers, though its operator can see matching channel requests and your IP address. Proxy failure retries Twitch's original request, not the built-in engine.
• Diagnostics are off by default, stored only on your device when enabled, and capped at 200 entries
• Open source (MIT) — read every line

HONEST NOTE
Twitch changes how it serves ads frequently, so effectiveness varies and ads may get through. blockmaxxing targets server-side inserted (SSAI) stream ads; separate client-side inserted (CSAI) ads (e.g., gcdn.2mdn.net) may still appear. When every backup player type carries ads on a channel with public broadcasts enabled, blockmaxxing switches to Twitch's live recording (slightly behind live, ~5–25s) to keep video playing before returning to live when the break ends; on channels without accessible public recordings (HTTP 403), it strips ad segments (brief blank/loading screen) until the break ends. No blocker guarantees 100% ad removal. The toolbar count is an indicative engine signal, not proof of an ad being removed.

Not affiliated with or endorsed by Twitch Interactive, Inc.
```
