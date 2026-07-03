import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * Render the TwitchShield toolbar/store icon to PNG at 16/48/128 px.
 *
 *   npm run icons
 *
 * The icon is authored as SVG and rasterized with Chromium so it stays crisp at every
 * size. Output PNGs are committed, so a normal build does not need a browser.
 */

const OUT = resolve("TwitchShield/assets/icons");
const SIZES = [16, 48, 128];

const icon = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#a86bff"/>
      <stop offset="1" stop-color="#6f2dd6"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#2a0f5c" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2"/>
  <g filter="url(#soft)">
    <path d="M64 20 L98 32 V60 C98 89 79 103 64 110 C49 103 30 89 30 60 V32 Z" fill="#ffffff"/>
    <path d="M49 65 l10 10 21 -27" fill="none" stroke="#7a34e0" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    for (const size of SIZES) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<body style="margin:0;background:transparent">${icon(size)}</body>`,
        { waitUntil: "networkidle" }
      );
      const png = await page.locator("svg").screenshot({ omitBackground: true });
      await writeFile(resolve(OUT, `icon${size}.png`), png);
      console.log(`wrote icon${size}.png (${png.length} bytes)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
