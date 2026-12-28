/** Refait les images du README : node tools/docs.mjs <ville.json> (serveur de développement lancé). */
import { chromium } from '@playwright/test';

const city = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1.25 });
await page.goto('http://localhost:5173/?calm=0');
await page.waitForSelector('body[data-ready]', { timeout: 40000 });
await page.waitForTimeout(5000);
await page.screenshot({ path: 'docs/accueil.jpg', type: 'jpeg', quality: 86 });
if (city) {
  await page.getByTestId('open-saves').click();
  await page.getByTestId('import-file').setInputFiles(city);
  await page.getByTestId('load').first().click();
  await page.waitForSelector('[data-testid=date]');
  await page.evaluate(() => window.__game.view.camera.centerOn(27, 31));
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'docs/ville.jpg', type: 'jpeg', quality: 86 });
  // La même ville sans l'interface, vue de plus loin.
  await page.keyboard.press('h');
  await page.evaluate(() => {
    window.__game.view.camera.zoom = 0.72;
    window.__game.view.camera.centerOn(35, 34);
  });
  await page.waitForTimeout(6500);
  await page.screenshot({ path: 'docs/contemplation.jpg', type: 'jpeg', quality: 84 });
}
await browser.close();
