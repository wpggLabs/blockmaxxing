import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * Keep the version in sync across package metadata, both manifests, and popup badges.
 *
 *   node scripts/bump-version.mjs 1.0.1
 */

const arg = process.argv[2];

async function resolveVersion() {
  if (arg && /^\d+\.\d+\.\d+$/.test(arg)) return arg;
  if (["patch", "minor", "major"].includes(arg)) {
    const pkg = JSON.parse(await readFile(resolve("package.json"), "utf8"));
    const [major, minor, patch] = pkg.version.split(".").map(Number);
    if (arg === "major") return `${major + 1}.0.0`;
    if (arg === "minor") return `${major}.${minor + 1}.0`;
    return `${major}.${minor}.${patch + 1}`;
  }
  console.error("Usage: node scripts/bump-version.mjs <major.minor.patch | patch | minor | major>");
  process.exit(1);
}

const version = await resolveVersion();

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

const packageJson = JSON.parse(await readFile(resolve("package.json"), "utf8"));
await patchJson("package.json", (json) => { json.version = version; });
await patchJson("package-lock.json", (json) => {
  json.name = packageJson.name;
  json.version = version;
  if (json.packages?.[""]) {
    json.packages[""].name = packageJson.name;
    json.packages[""].version = version;
  }
});
for (const manifest of manifests) await patchJson(manifest, (json) => { json.version = version; });

for (const popup of popups) {
  const html = await readFile(resolve(popup), "utf8");
  const next = html.replace(/(<span class="version">v)\d+\.\d+\.\d+(<\/span>)/, `$1${version}$2`);
  await writeFile(resolve(popup), next);
  console.log(`updated ${popup}`);
}

console.log(`\nBumped to v${version}. Rebuild with: npm run extension:build`);
