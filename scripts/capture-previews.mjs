// Captures the landing-page device previews from the running dev server.
// Usage: npm run dev (in another terminal), then: node scripts/capture-previews.mjs [baseUrl]
import puppeteer from '../node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import { mkdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] || 'http://localhost:5173';
const out = join(root, 'frontend', 'public', 'previews');
mkdirSync(out, { recursive: true });

const shots = [
  { name: 'laptop', width: 1440, height: 900, scale: 1, mobile: false },
  { name: 'phone', width: 390, height: 844, scale: 2, mobile: true },
];

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const theme of ['dark', 'light']) {
    for (const s of shots) {
      const page = await browser.newPage();
      await page.setViewport({
        width: s.width, height: s.height, deviceScaleFactor: s.scale, isMobile: s.mobile, hasTouch: s.mobile,
      });
      await page.evaluateOnNewDocument((t) => {
        localStorage.setItem('clarity_theme', t);
        sessionStorage.removeItem('clarity_demo');
      }, theme);
      await page.goto(`${base}/?demo`, { waitUntil: 'networkidle2', timeout: 20000 });
      // The demo banner is for live visitors, not the marketing image.
      await page.addStyleTag({ content: '.demo-bar{display:none!important} *{animation:none!important;caret-color:transparent!important}' });
      await page.waitForFunction(() => document.body.innerText.includes('Net Balance'), { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 1500)); // let charts settle
      const file = join(out, `${s.name}-${theme}.webp`);
      await page.screenshot({ path: file, type: 'webp', quality: 82 });
      console.log(`${s.name}-${theme}.webp  ${(statSync(file).size / 1024).toFixed(0)} KB`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
