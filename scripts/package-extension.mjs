import { ZipArchive } from "archiver";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { buildExtension } from "./build-extensions.mjs";

const target = process.argv[2];
if (!["chromium", "firefox"].includes(target)) throw new Error(`Unknown target: ${target}`);

await buildExtension(target);
await mkdir(resolve("artifacts"), { recursive: true });
const destination = resolve(`artifacts/blockmaxxing-${target}.zip`);
const output = createWriteStream(destination);
const archive = new ZipArchive({ zlib: { level: 9 } });
const completed = new Promise((resolveDone, reject) => {
  output.on("close", resolveDone);
  output.on("error", reject);
  archive.on("error", reject);
});
archive.pipe(output);
// Fixed timestamp ensures byte-identical ZIP checksums across reproducible builds (BM-19).
archive.directory(resolve(`build/${target}`), false, { date: new Date("2026-01-01T00:00:00.000Z") });
await archive.finalize();
await completed;
console.log(`Packaged ${target}: ${destination}`);
