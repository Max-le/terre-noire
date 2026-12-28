/** Session de jeu pilotée : ouvre le jeu et exécute un scénario JavaScript, avec captures. */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';

const [script, dir = '.', w = '1440', h = '900'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.setDefaultTimeout(8000);
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`console ${m.type()} :`, m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('erreur :', e.stack?.slice(0, 600)));
await page.goto(process.env.URL ?? 'http://localhost:5173/');
await page.waitForSelector('body[data-ready]', { timeout: 30000 });
const { default: play } = await import(pathToFileURL(script).href);
await play(page, (name) => page.screenshot({ path: `${dir}/${name}.png` }));
await browser.close();
