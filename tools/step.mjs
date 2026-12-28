/** Rejoint le navigateur de jeu déjà ouvert (port 9333) et exécute une étape : node tools/step.mjs <script> <dossier> */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { Driver } from '../e2e/driver.ts';

const [script, dir] = process.argv.slice(2);
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const page = browser.contexts()[0].pages().find((p) => p.url().startsWith('http')) ?? browser.contexts()[0].pages()[0];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels') && console.log(`console ${m.type()} :`, m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('erreur :', e.stack?.slice(0, 600)));
await page.waitForSelector('body[data-ready]', { timeout: 15000 });
const d = new Driver(page);
const status = async () => {
  const t = await d.date();
  const f = {};
  for (const k of ['money', 'population', 'food', 'morale']) f[k] = await d.figure(k);
  const workers = await page.getByTestId('workers').innerText();
  console.log(`an ${t.year} mois ${t.month} jour ${t.day} | argent ${f.money} | pop ${f.population} | ${workers.replace(/\n/g, ' ')} | réserve ${f.food} mois | moral ${f.morale}`);
  const news = await page.getByTestId('messages').innerText();
  if (news.trim()) console.log('  ' + news.trim().replace(/\n/g, ' · '));
};
const { default: play } = await import(pathToFileURL(script).href);
await play({ page, d, status, shot: (name) => page.screenshot({ path: `${dir}/${name}.png` }) });
process.exit(0);
