import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import { buildExtension } from "../../scripts/build-extensions.mjs";

function collectManifestFiles(manifest) {
  const files = new Set();
  if (manifest.background?.service_worker) files.add(manifest.background.service_worker);
  for (const script of manifest.background?.scripts ?? []) files.add(script);
  for (const entry of manifest.content_scripts ?? []) {
    for (const script of entry.js ?? []) files.add(script);
    for (const stylesheet of entry.css ?? []) files.add(stylesheet);
  }
  if (manifest.action?.default_popup) files.add(manifest.action.default_popup);
  for (const icon of Object.values(manifest.action?.default_icon ?? {})) files.add(icon);
  if (manifest.options_ui?.page) files.add(manifest.options_ui.page);
  for (const icon of Object.values(manifest.icons ?? {})) files.add(icon);
  for (const entry of manifest.web_accessible_resources ?? []) {
    for (const resource of entry.resources ?? []) files.add(resource);
  }
  return files;
}

function collectHtmlFiles(html) {
  const files = new Set();
  for (const match of html.matchAll(/<(?:script|link)\b[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
    if (!/^(?:https?:|data:|#)/.test(match[1])) files.add(match[1]);
  }
  return files;
}

for (const target of ["chromium", "firefox"]) {
  test(`build integrity: ${target} manifest references exist`, async () => {
    await buildExtension(target);
    const root = resolve(`build/${target}`);
    const manifest = JSON.parse(await readFile(resolve(root, "manifest.json"), "utf8"));
    const files = collectManifestFiles(manifest);
    for (const file of [...files]) {
      await assert.doesNotReject(access(resolve(root, file)), `Missing manifest reference: ${file}`);
      if (file.endsWith(".html")) {
        const html = await readFile(resolve(root, file), "utf8");
        for (const nested of collectHtmlFiles(html)) files.add(nested);
      }
    }
    for (const file of files) {
      await assert.doesNotReject(access(resolve(root, file)), `Missing generated reference: ${file}`);
    }
  });
}
