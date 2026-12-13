// Renders the SVG logos to the PNG sizes the app and stores need. Needs Playwright with Chromium.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const jobs = [
  ["icon-fullbleed", 1024, "branding/png/icon-1024.png"],        // App Store (no transparency, no rounding)
  ["icon-fullbleed", 180, "public/apple-touch-icon.png"],
  ["icon-fullbleed", 512, "branding/png/play-store-512.png"],     // Google Play listing icon
  ["icon-rounded", 192, "public/icon-192.png"],
  ["icon-rounded", 512, "public/icon-512.png"],
  ["icon-maskable", 512, "public/icon-maskable-512.png"],
  ["android-foreground", 432, "branding/png/android-foreground-432.png"],
];
fs.mkdirSync("branding/png", { recursive: true });
const b = await chromium.launch();
for (const [name, size, out] of jobs) {
  const svg = fs.readFileSync(`branding/${name}.svg`, "utf8");
  const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${svg.replace(/width="120" height="120"/, `width="${size}" height="${size}"`)}</div></body>`);
  await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  await p.close();
  console.log("wrote", out);
}
await b.close();
