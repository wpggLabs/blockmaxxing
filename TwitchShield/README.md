# blockmaxxing Extension Source

The repository-root `README.md` contains build, test, packaging, and side-loading instructions.

## Layout

- `apps/chromium-extension/`: Chromium MV3 manifest, HTML, and TypeScript entry points.
- `apps/firefox-extension/`: Firefox MV3 manifest (`id: blockmaxxing@local.extension`, `strict_min_version: 140.0`, `data_collection_permissions`), HTML, and TypeScript entry points.
- `packages/core/src/`: shared settings, storage, HTTPS proxy validation, self-contained `installProxyEngine`, `MuteController`, `RecoveryHealthMonitor`, Twitch route parsing, strategy registry, and sender/schema checks.
- `tests/`: unit (`diagnostics.test.ts`), build-integrity/adapter/proxy-serialization (`build-integrity.test.mjs`), Chromium smoke (`browser-smoke.test.ts`), and opt-in live ad-break test (`live-adblock.test.ts`).
- `docs/`: `engine-provenance.json`, `test-report.md`, and `windows-commands.md`.

Generated files are written to the repository-root `build/` directory. Do not load the source folders directly as unpacked extensions.

No `web_accessible_resources` are exposed to Twitch pages; injection uses `scripting.executeScript({ world: "MAIN" })` from the background worker.
