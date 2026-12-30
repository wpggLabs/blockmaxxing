import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * Refresh the vendored ad-block engine from upstream TwitchAdSolutions (video-swap-new).
 *
 *   node scripts/update-engine.mjs
 *
 * Downloads the latest upstream userscript, strips its metadata header, re-applies our
 * attribution banner and the `twitchshield:blocked` counter hook, and writes it into both
 * browser targets. Prints the upstream version and whether anything changed. A scheduled
 * GitHub Action runs this and opens a PR when the engine changes — so the extension keeps
 * working as Twitch changes, with a human still approving each update.
 */

const UPSTREAM =
  "https://raw.githubusercontent.com/pixeltris/TwitchAdSolutions/master/video-swap-new/video-swap-new.user.js";

const TARGETS = [
  "TwitchShield/apps/chromium-extension/vendor/twitch-adblock-engine.js",
  "TwitchShield/apps/firefox-extension/vendor/twitch-adblock-engine.js"
];

const HOOK_ANCHOR =
  "} else if (e.data.key == 'UboReloadPlayer') {\n                        reloadTwitchPlayer(false);";
const HOOK_INJECT =
  "\n                        try { window.dispatchEvent(new CustomEvent('twitchshield:blocked')); } catch (err) {}";

function banner(version) {
  return `/*
 * blockmaxxing ad-block engine.
 *
 * Vendored from TwitchAdSolutions (video-swap-new v${version}) by pixeltris, MIT-licensed:
 *   https://github.com/pixeltris/TwitchAdSolutions
 * See the vendor/NOTICE file for the upstream license.
 *
 * Local modifications: userscript metadata header removed; a 'twitchshield:blocked'
 * window event is dispatched when the engine asks Twitch to reload the player to switch
 * streams. This is an indicative engine signal, not an exact count of individual ads.
 */
`;
}

async function main() {
  const response = await fetch(UPSTREAM);
  if (!response.ok) throw new Error(`Upstream fetch failed: ${response.status}`);
  const raw = await response.text();

  const version = (raw.match(/@version\s+([0-9.]+)/) || [])[1] || "unknown";
  let body = raw.replace(/^[\s\S]*?\/\/ ==\/UserScript==\r?\n/, "");
  if (!body.includes(HOOK_ANCHOR)) {
    throw new Error("Counter-hook anchor not found — upstream structure changed; update update-engine.mjs.");
  }
  body = body.replace(HOOK_ANCHOR, HOOK_ANCHOR + HOOK_INJECT);
  const output = banner(version) + body;

  let changed = false;
  for (const target of TARGETS) {
    const path = resolve(target);
    const previous = await readFile(path, "utf8").catch(() => "");
    if (previous !== output) {
      await writeFile(path, output);
      changed = true;
    }
  }

  console.log(`upstream video-swap-new v${version}`);
  console.log(changed ? "engine updated" : "engine already up to date");
  // Signal for CI: exit 0 always; the workflow diffs the working tree.
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
