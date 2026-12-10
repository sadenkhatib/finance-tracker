// Captures the landing-page device previews and feature screenshots from the running dev server.
// Usage: npm run dev (in another terminal), then: node scripts/capture-previews.mjs [baseUrl]
import puppeteer from '../node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import { mkdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] || 'http://localhost:5173';
const out = join(root, 'frontend', 'public', 'previews');
mkdirSync(out, { recursive: true });

const home = { clarity_screen: 'dashboard' };
const shots = [
  { name: 'laptop', width: 1440, height: 900, scale: 1, mobile: false, store: home, ready: 'Net balance' },
  // 390x830 is the iPhone 14 Pro screen in the device frame; the top 47px is the status bar.
  { name: 'phone', width: 390, height: 830, scale: 2, mobile: true, store: home, ready: 'Net balance' },
  // Landing-page Features list: one screenshot per tab.
  ...[
    { name: 'feature-transactions', store: { clarity_screen: 'transactions' }, ready: 'Money out' },
    { name: 'feature-statistics', store: { clarity_screen: 'analytics', clarity_stats_tab: 'overview' }, ready: 'Payday effect' },
    { name: 'feature-budgets', store: { clarity_screen: 'budgets' }, ready: 'Total spent' },
    { name: 'feature-cashflow', store: { clarity_screen: 'analytics', clarity_stats_tab: 'cashflow' }, ready: 'Money in' },
  ].map((f) => ({ ...f, width: 1280, height: 800, scale: 1.25, mobile: false })),
  // Landing-page Privacy section: the top of the Settings Privacy card, with the Gemini switch.
  // Phone width so the text stays readable once it's scaled into the page.
  { name: 'privacy-card', width: 440, height: 1400, scale: 3, mobile: false, store: { clarity_screen: 'settings' }, ready: 'Categorise with Gemini', card: '#ai-label' },
];

/** Paints an iOS-style status bar above the app, like a phone browser in standalone mode. */
function addStatusBar() {
  const H = 47;
  const top = document.querySelector('.mobile-top');
  const bg = top ? getComputedStyle(top).backgroundColor : getComputedStyle(document.body).backgroundColor;
  const fg = getComputedStyle(document.body).color;
  const frame = document.querySelector('.app-frame');
  if (frame) frame.style.height = `calc(100dvh - ${H}px)`;
  document.body.style.paddingTop = `${H}px`;
  const bar = document.createElement('div');
  bar.style.cssText = `position:fixed;inset:0 0 auto 0;height:${H}px;z-index:9999;background:${bg};color:${fg};` +
    'display:flex;align-items:center;justify-content:space-between;padding:4px 30px 0 42px;' +
    "font:600 16px/1 -apple-system,'SF Pro Text','Helvetica Neue',sans-serif;letter-spacing:-0.01em";
  bar.innerHTML = '<span>9:41</span><span style="display:flex;gap:6px;align-items:center">' +
    '<svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
    '<svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M8 2.6c2.2 0 4.2.8 5.7 2.2l1.1-1.2A10 10 0 0 0 8 1 10 10 0 0 0 1.2 3.6l1.1 1.2A8.4 8.4 0 0 1 8 2.6Zm0 3.2c1.3 0 2.5.5 3.4 1.3l1.1-1.2A6.5 6.5 0 0 0 8 4.2c-1.7 0-3.3.6-4.5 1.7l1.1 1.2c.9-.8 2.1-1.3 3.4-1.3Zm0 3.2c-.5 0-1 .2-1.3.5L8 11l1.3-1.5c-.3-.3-.8-.5-1.3-.5Z"/></svg>' +
    '<svg width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x=".5" y=".5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="currentColor" opacity=".45"/></svg>' +
    '</span>';
  document.body.appendChild(bar);
}

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-gpu', '--use-angle=swiftshader'] });
try {
  for (const theme of ['dark', 'light']) {
    for (const s of shots) {
      const page = await browser.newPage();
      await page.setViewport({
        width: s.width, height: s.height, deviceScaleFactor: s.scale, isMobile: s.mobile, hasTouch: s.mobile,
      });
      await page.evaluateOnNewDocument((t, store) => {
        localStorage.setItem('clarity_theme', t);
        for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v);
        sessionStorage.removeItem('clarity_demo');
      }, theme, s.store);
      await page.goto(`${base}/?demo`, { waitUntil: 'networkidle2', timeout: 20000 });
      // The demo banner is for live visitors, not the marketing image.
      await page.addStyleTag({ content: '.demo-bar{display:none!important} *{animation:none!important;caret-color:transparent!important}' });
      await page.waitForFunction((text) => document.body.innerText.includes(text), { timeout: 15000 }, s.ready);
      if (s.mobile) await page.evaluate(addStatusBar);
      await new Promise((r) => setTimeout(r, 1500)); // let charts settle
      const file = join(out, `${s.name}-${theme}.webp`);
      // `card`: crop to the card around this element instead of the whole page.
      const clip = s.card ? await page.evaluate((sel) => {
        let el = document.querySelector(sel);
        while (el && getComputedStyle(el).borderRadius !== '18px') el = el.parentElement;
        const r = el.getBoundingClientRect();
        // Stop at the card's first divider, so only the heading and switch are shown.
        const divider = [...el.querySelectorAll('div')].find((d) => parseFloat(getComputedStyle(d).borderTopWidth) > 0 && d.getBoundingClientRect().top > r.top + 1);
        const bottom = divider ? divider.getBoundingClientRect().top : r.bottom;
        return { x: r.x, y: r.y + window.scrollY, width: r.width, height: bottom - r.top };
      }, s.card) : undefined;
      await page.screenshot({ path: file, type: 'webp', quality: 86, clip });
      console.log(`${s.name}-${theme}.webp  ${(statSync(file).size / 1024).toFixed(0)} KB`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
