// Turns the SVG files of ops/brand/out/ into the PNG files of assets/ with a headless browser.
// usage: npm i --no-save playwright && npx playwright install chromium && node ops/brand/render.mjs
// Run ops/brand/build.mjs first.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const root = new URL("../../", import.meta.url), out = new URL("out/", import.meta.url);
const font = readFileSync(new URL("assets/fonts/grenze-latin-wght-normal.woff2", root)).toString("base64");
const FILES = [["icon.svg", "icon-512.png", 512, 512], ["icon.svg", "icon-192.png", 192, 192], ["icon-maskable.svg", "icon-maskable-512.png", 512, 512], ["icon.svg", "apple-touch-icon.png", 180, 180], ["og.svg", "og.png", 1200, 630]];
const browser = await chromium.launch();
for (const [from, to, width, height] of FILES) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>@font-face{font-family:Grenze;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0}svg{display:block;width:${width}px;height:${height}px}</style>${readFileSync(new URL(from, out), "utf8")}`);
  await page.evaluate(() => document.fonts.load("600 40px Grenze"));
  await page.waitForTimeout(200);
  writeFileSync(new URL("assets/" + to, root), await page.screenshot());
  console.log("assets/" + to, width + "×" + height);
  await page.close();
}
await browser.close();
