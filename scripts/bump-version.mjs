import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * Keep the version in sync across package.json, both manifests, and the popup badge.
 *
 *   node scripts/bump-version.mjs 1.0.1
 */

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("Usage: node scripts/bump-version.mjs <major.minor.patch>");
  process.exit(1);
}

const manifests = [
  "TwitchShield/apps/chromium-extension/manifest.json",
  "TwitchShield/apps/firefox-extension/manifest.json"
];
const popups = [
  "TwitchShield/apps/chromium-extension/popup.html",
  "TwitchShield/apps/firefox-extension/popup.html"
];

async function patchJson(path, mutate) {
  const json = JSON.parse(await readFile(resolve(path), "utf8"));
  mutate(json);
  await writeFile(resolve(path), JSON.stringify(json, null, 2) + "\n");
  console.log(`updated ${path}`);
}

await patchJson("package.json", (json) => { json.version = version; });
for (const manifest of manifests) await patchJson(manifest, (json) => { json.version = version; });

for (const popup of popups) {
  const html = await readFile(resolve(popup), "utf8");
  const next = html.replace(/(<span class="version">v)\d+\.\d+\.\d+(<\/span>)/, `$1${version}$2`);
  await writeFile(resolve(popup), next);
  console.log(`updated ${popup}`);
}

console.log(`\nBumped to v${version}. Rebuild with: npm run extension:build`);
