# TwitchShield - Local Twitch Ad Blocker & Recovery Engine

TwitchShield is a high-security, local-first browser extension designed to protect Twitch stream playback against disruptive ad-injection disruptions. It contains zero trackers, zero cloud connections, and records anonymized diagnostic details solely on-device.

---

## 1. Core Functions

- **Local Request Blockers (Tier 1)**: Employs standard Declarative Net Request filters to drop third-party ad telemetry trackers and ad-server segments immediately.
- **Audio Clamping (Tier 2)**: Detects advertising milestones during stream play-runs via DOM observers and mutes commercial volume.
- **Playback Stalling Auto-Recovery (Tier 3)**: Identifies video-element freezers or Twitch's player "Error 3000" during ad checks and automatically triggers hot restarts on-device in `< 1.2s`.
- **Channel Whitelist**: Allows quick toggling to whitelist favorite broadcasters, letting ads play fully to assist them.
- **On-Device Diagnostics Box**: Keeps brief technical traces on-device to help troubleshoot. **No personal identities, profiles, or tracking details leave your computer.**

---

## 2. What It Does NOT Guarantee

- **100% Perfect Blocking**: Twitch alters its Server-Side Ad Insertion (SSAI) mechanisms, manifest structure, and tokens frequently. During code upgrades on their servers, short commercial flashes or transient stream pauses may occur before we deliver hotfixes.
- **Permanent Exemption**: No remote executable scripts are loaded in order to honor browser-store guidelines. Hotfixes are released strictly via extension updates.

---

## 3. Local Side-loading Guide

### Chromium Browsers (Google Chrome, Microsoft Edge, Brave, Vivaldi, Opera)
1. Open the browser and navigate to the extensions control page:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
   - Brave: `brave://extensions/`
2. Toggle and enable **Developer Mode** (usually located in the top-right corner).
3. Click on the **Load unpacked** button (top-left).
4. Select the directory containing the compiled Chromium files:
   `./TwitchShield/apps/chromium-extension/`
5. The TwitchShield badge will appear on your toolbar. Pin the extension to access its quick-actions popup!

### Firefox Browser
1. In the address bar, type and load `about:debugging`.
2. Click on **This Firefox** in the left sidebar menu.
3. Under the **Temporary Extensions** header, click on **Load Temporary Add-on...**.
4. Select any file (e.g. `manifest.json`) inside the compiled Firefox directory:
   `./TwitchShield/apps/firefox-extension/manifest.json`
5. TwitchShield is now temporarily active! (Note: Temporary items in Firefox unload when the browser shuts down. For permanent installation, package and submit the folder to Firefox Add-ons).

---

## 4. Detailed Permissions Disclosure & Store Review Transparency

TwitchShield is engineered with a strict adherence to the **principle of least privilege**. It operates entirely locally on the user's machine, does not inject remote scripts, and makes no remote data connections. 

To aid in seamless browser web store reviews (Google Chrome Web Store, Mozilla Add-ons, and Apple App Store) and to provide complete open-source transparency for users, the full technical justification for each requested permission is detailed below:

### 4.1 Required API Permissions

| Permission Name | Technical API Usage | Why It Is Crucially Necessary |
| :--- | :--- | :--- |
| **`declarativeNetRequest`** <br>*(Manifest V3)* | Registers rule schemas inside the browser browser network engine via rulesets or dynamic filters. | Allows high-speed, zero-latency blocking of malicious tracker, telemetry, and tracking endpoints (see `packages/rules`) at the network layer. This runs natively inside the browser, meaning the extension never intercepts or reads your private request URLs. |
| **`webRequest`** & <br>**`webRequestBlocking`** <br>*(Manifest V2 / Dual-Use)* | Intercepts Web requests synchronously before body loading on Firefox and legacy browsers. | Necessary to inspect, rewrite, and cleanly strip server-inserted SSAI advertisement payloads from HLS `.m3u8` playlist strings locally in memory, entirely bypassing "Error 3000" and blocking stream locks. |
| **`storage`** | Queries and writes structured objects via the `chrome.storage.local` API. | Required to persist user settings (e.g. Protection Mode profile), maintain the streamer `Whitelist Sandbox`, and stack anonymized technical logs inside the temporary local Diagnostics viewport. This data never leaves your device. |
| **`scripting`** | Injecting scripts programmatically into web targets. | Necessary to inject the lightweight player-wrapper mechanism (`MAIN` world scope) into active Twitch tabs, letting us safely hook standard player worker constructors. |
| **`activeTab`** | Requests temporary host permission on the actively focused tab. | Allows the context popup to correctly evaluate if the currently focused website is a Twitch channel, and quickly let users toggle its whitelist/blacklist status. |

### 4.2 Host & Domain Permissions

| Host Pattern | Scope | Purpose & Deep Justification |
| :--- | :--- | :--- |
| **`*://*.twitch.tv/*`** | Wildcard access for all subdomain endpoints on `twitch.tv`. | Key to running content scripts on stream pages. Used to bind Mutation Observers for video player elements, execute automated audio-mute routines when commercial labels display, and monitor current playtimes to trigger playback recovery. |
| **`*://usher.ttvnw.net/*`** | Specific access to the Twitch-wide HLS Master Playlist resolver. | Necessary to intercept and parse index playlist responses, letting us sanitise dynamic pre-rolls/mid-rolls and query headers before they reach the main HTML5 player engine. |

### 4.3 Data Privacy Policy
- **Zero Remote Logs**: TwitchShield does not collect, sell, or transmit any browsing history, IP logs, account details, or session metrics.
- **On-Device Only**: 100% of diagnostic logs and settings are saved on-device inside your sandboxed browser profile (`storage.local` and local browser state).
- **Independent Compliance**: Devoid of external script execution or third-party tracking scripts, ensuring it fully satisfies strict MV3 and Manifest V2 security parameters.

---

## 5. Diagnostic Exporting

1. Click on the TwitchShield toolbar icon to launch the Action Popup.
2. Select **Dashboard** (options page).
3. Scroll down to the **Anonymized Technical Diagnostics Exporter** viewport.
4. Review the local raw JSON data consisting purely of time-logs and block events. No browsing history or accounts are recorded.
5. Click **Download Diagnostic JSON** to obtain the plain-text file.

---

## 6. How to Disable/Remove TwitchShield Cleanly

### Chromium Browsers
1. Navigate to the extensions manager (e.g., `chrome://extensions/`).
2. Search for the **TwitchShield** card.
3. Toggle the switch off (to pause it), or click **Remove** (to delete it completely alongside all local storage values).

### Firefox
1. Input `about:addons` in the address bar.
2. Find **TwitchShield** list entry.
3. Click the three-dots icon and choose **Disable** or **Remove**.

---

## 7. Known Technical Limitations

- **Simultaneous Multi-Streams**: Operating more than 3 active Twitch stream tabs concurrently results in heightened CPU allocation as multiple local handlers clean manifest files on separate thread contexts.
- **WebSocket Handshake Dependency**: When Twitch is in extreme mid-roll injection, the stream loader might fallback to standard `480p` temporarily to keep the playback from buffering. This behavior is normal and avoids black screen interruptions.
