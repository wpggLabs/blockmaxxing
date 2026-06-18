# TwitchShield Extension Source

The repository-root `README.md` contains build, test, packaging, and side-loading instructions.

## Layout

- `apps/chromium-extension/`: Chromium manifest, HTML, and TypeScript entry points.
- `apps/firefox-extension/`: Firefox manifest, HTML, and TypeScript entry points.
- `packages/core/`: shared settings and local-storage code.
- `packages/rules/`: local request rules and player-detection helpers.
- `packages/test-fixtures/`: simulation-only test fixtures.
- `tests/`: unit, build-integrity, and browser smoke tests.
- `docs/`: Windows commands, test status, and research notes.

Generated files are written to the repository-root `build/` directory. Do not load the source folders directly as unpacked extensions.

Live Twitch playback and ad-block effectiveness are not verified by the automated tests.
