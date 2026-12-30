# Diagnostic Data Policy

## Default and control

- Diagnostic mode is disabled by default.
- On upgrade, one migration turns the old diagnostic setting off once because its stored `true` value did not distinguish the shipped default from explicit consent. Existing diagnostics and all other settings are retained; users can opt in again.
- Events are stored only after the user enables diagnostic mode.
- Disabling diagnostic mode stops new writes.
- When a page loads for an excluded channel, the ad-block engine is not injected and player monitoring does not run. If diagnostics are enabled, the extension may store one `extension_disabled_on_channel` event containing that channel identifier. Reload an already-open tab after changing the whitelist; the injected page-world engine cannot be removed in place.
- Clearing diagnostics removes events without resetting settings.

## Allowed event types

- `page_loaded`
- `player_found`
- `video_playing`
- `video_paused`
- `video_stalled`
- `playback_error`
- `ad_ui_signal_detected`
- `player_ui_changed`
- `recovery_candidate_detected`
- `extension_disabled_on_channel`
- `diagnostic_export_requested`

## Allowed fields

- timestamp
- event type
- browser target
- page category: live, VOD, clip, or unknown
- channel identifier only when derived from the visible URL
- short safe status text
- duration when relevant

## Prohibited data

Diagnostics do not store or transmit cookies, tokens, authorization data, request headers, full URLs or query strings, viewer identity, account data, IP addresses, chat messages, page HTML snapshots, request or response payloads, or network traffic.

The `ad_ui_signal_detected` event is a best-effort signal from Twitch's page world, not a cryptographic attestation. The background accepts it only from this extension's own content scripts running on an HTTPS `twitch.tv` page, but a script running on that same Twitch page can still forge the DOM event. The counter tracks engine signals, not individual ads: the built-in engine can signal when it asks Twitch to reload the player to change streams (including when it returns to the primary stream), so one ad break can produce more than one signal. In proxy mode, each successful proxied playlist fetch emits a signal. Treat the badge and total as indicative, not authoritative.

## Storage and export

- Storage uses browser-local extension storage only.
- No analytics, telemetry upload, developer-operated backend, remote rules, or external diagnostic service exists. The optional user-configured proxy is not operated by the project and may receive matching playlist requests as described in the privacy policy.
- The queue is capped at 200 events; older events are removed locally.
- Export contains only the stored approved event objects.
- The separately generated **Copy debug report** is copied to the clipboard locally and is not uploaded. It includes the browser user agent, extension version, limited boolean settings (including `proxyEnabled`, never `proxyUrl`), whitelist count, signal total, and up to 20 recent events; those events may contain channel identifiers. Review it before sharing.
- Status text removes URL-shaped content and is limited to 160 characters.
- Channel identifiers must match the Twitch-compatible lowercase identifier format before storage.
