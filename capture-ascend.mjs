import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const output = 'public/images/projects';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const { name, width, height, captureHeight, mobile } of [
    { name: 'desktop', width: 1440, height: 900, captureHeight: 1500, mobile: false },
    { name: 'mobile', width: 390, height: 780, captureHeight: 1600, mobile: true },
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    await page.goto('https://ascendlearning.courses/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(async (distance) => {
      for (let y = 0; y < distance; y += 250) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); }
      window.scrollTo(0, 0);
    }, captureHeight);
    await page.waitForTimeout(1200);
    // Playwright screenshots support PNG/JPEG; use sharp for WebP.
    const png = await page.screenshot({ clip: { x: 0, y: 0, width, height: captureHeight }, animations: 'disabled' });
    const { default: sharp } = await import('sharp');
    await sharp(png).webp({ quality: 85 }).toFile(`${output}/ascend-${name}.webp`);
    await page.close();
  }
} finally { await browser.close(); }
