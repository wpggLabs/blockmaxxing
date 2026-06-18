# Diagnostic Data Policy

## Default and control

- Diagnostic mode is disabled by default.
- Events are stored only after the user enables diagnostic mode.
- Disabling diagnostic mode stops new writes.
- Excluded channels are not observed.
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

## Storage and export

- Storage uses browser-local extension storage only.
- No analytics, telemetry upload, backend, remote rules, or external diagnostic service exists.
- The queue is capped at 200 events; older events are removed locally.
- Export contains only the stored approved event objects.
- Status text removes URL-shaped content and is limited to 160 characters.
- Channel identifiers must match the Twitch-compatible lowercase identifier format before storage.
