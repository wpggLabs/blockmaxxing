import { build } from "esbuild";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const targets = ["chromium", "firefox"];

export async function buildExtension(target) {
  if (!targets.includes(target)) throw new Error(`Unknown target: ${target}`);
  await import(`${pathToFileURL(resolve("scripts/generate-icons.mjs")).href}?t=${Date.now()}`);
  const source = resolve(`TwitchShield/apps/${target}-extension`);
  const output = resolve(`build/${target}`);
  await rm(output, { force: true, recursive: true });
  await mkdir(resolve(output, "icons"), { recursive: true });

  for (const name of ["background", "content", "adblock", "popup", "options"]) {
    await build({
      entryPoints: [resolve(source, `${name}.ts`)],
      outfile: resolve(output, `${name}.js`),
      bundle: true,
      format: "iife",
      platform: "browser",
      target: target === "firefox" ? "firefox100" : "chrome109",
      define: { __BROWSER_TARGET__: JSON.stringify(target) },
      legalComments: "none"
    });
  }

  for (const name of ["manifest.json", "popup.html", "options.html"]) {
    await cp(resolve(source, name), resolve(output, name));
  }
  await cp(resolve("TwitchShield/assets/icons"), resolve(output, "icons"), { recursive: true });
  JSON.parse(await readFile(resolve(output, "manifest.json"), "utf8"));
  console.log(`Built ${target}: ${output}`);
}

const requested = process.argv[2];
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectRun && requested) {
  for (const target of requested === "all" ? targets : [requested]) await buildExtension(target);
}
