/** Capture une page du serveur de développement : node tools/shot.mjs <chemin> <image> [largeur] [hauteur] [échelle] */
import { chromium } from '@playwright/test';

const [path, out, w = '1280', h = '800', scale = '1'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
page.on('console', (m) => m.type() === 'error' && console.log('console :', m.text()));
page.on('pageerror', (e) => console.log('erreur :', e.message));
await page.goto(`http://localhost:5173/${path}`);
await page.waitForSelector('[data-ready]', { timeout: 20000 });
await page.screenshot({ path: out });
await browser.close();
