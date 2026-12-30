# blockmaxxing Extension Source

The repository-root `README.md` contains build, test, packaging, and side-loading instructions.

## Layout

- `apps/chromium-extension/`: Chromium manifest, HTML, and TypeScript entry points.
- `apps/firefox-extension/`: Firefox manifest, HTML, and TypeScript entry points.
- `packages/core/src/`: shared settings, storage, proxy validation, observation, and signal checks.
- `tests/`: unit, build-integrity, and browser smoke tests.
- `docs/`: current test-status report and Windows commands.

Generated files are written to the repository-root `build/` directory. Do not load the source folders directly as unpacked extensions.

Live Twitch playback and ad-block effectiveness are not verified by the automated tests.
