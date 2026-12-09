import puppeteer from './node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import { readdirSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const url   = process.argv[2] || 'http://localhost:5173';
const label = process.argv[3] ?? '';

const dir = join(__dirname, 'screenshots');
mkdirSync(dir, { recursive: true });

// Auto-increment N
const existing = readdirSync(dir).filter((f) => f.startsWith('screenshot-') && f.endsWith('.png'));
const nums = existing.map((f) => parseInt(f.match(/screenshot-(\d+)/)?.[1] ?? '0')).filter(Boolean);
const n = nums.length ? Math.max(...nums) + 1 : 1;

const filename = label ? `screenshot-${n}-${label}.png` : `screenshot-${n}.png`;
const outPath  = join(dir, filename);

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-gpu', '--use-angle=swiftshader'] });
const page    = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
await new Promise((r) => setTimeout(r, 2000));
await page.screenshot({ path: outPath, fullPage: false });
await browser.close();

console.log(`Saved: screenshots/${filename}`);
