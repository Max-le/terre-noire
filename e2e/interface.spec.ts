import { expect, test } from './fixtures';

test('le tutoriel guide jusqu’aux premières maisons de briques', async ({ page, d, start }) => {
  await start('lesson');
  const lesson = page.getByTestId('lesson');
  const at = (id: string) => expect(lesson).toHaveAttribute('data-lesson', id, { timeout: 60_000 });
  await at('look');
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 200);
  await page.mouse.down();
  await page.mouse.move(420, 340, { steps: 4 });
  await page.mouse.up();
  await at('houses');
  await d.build('house', [29, 26], [29, 28], [32, 26], [32, 28], [29, 30], [32, 30]);
  await at('well');
  await d.build('well', [28, 29]);
  await d.putAway();
  await at('time');
  await page.keyboard.press('Space');
  await at('road');
  await d.road([30, 38], [20, 38]);
  await at('farm');
  await d.build('farm', [23, 35]);
  await at('granary');
  await d.build('granary', [28, 34]);
  await at('market');
  await d.build('market', [32, 34]);
  await at('inspect');
  expect(await d.inspect([29, 26])).toContain('Ce qui la maintient');
  await page.keyboard.press('Escape');
  await d.speed(3);
  await at('advice');
  await page.getByTestId('food').click();
  await expect(page.getByTestId('advisors')).toContainText('Réserve à la fin de chaque mois');
  await page.keyboard.press('Escape');
  await at('harvest');
  await at('done');
  await page.getByTestId('to-mission').click();
  await expect(page.getByTestId('brief')).toContainText('Le premier sillon');
});

test('bac à sable : conseillers, calques, commerce et raccourcis', async ({ page, d, start }) => {
  await start('freeMarsh');
  await d.build('house', [20, 23], [22, 23], [24, 23], [20, 26], [22, 26]);
  await d.build('well', [23, 22]);
  await d.build('warehouse', [30, 26]);
  await d.build('temple', [31, 22]);
  await d.build('firehouse', [33, 26]);
  await d.putAway();

  for (const id of ['city', 'food', 'work', 'money', 'trade', 'gods', 'site']) {
    if (id === 'city') await page.getByTestId('council').click();
    else await page.getByTestId(`advice-${id}`).click();
    await expect(page.getByTestId(`advice-${id}`)).toHaveAttribute('aria-selected', 'true');
  }
  await page.getByTestId('advice-trade').click();
  await page.getByTestId('route-gebal').click();
  await expect(page.getByTestId('advisors')).toContainText('Route ouverte');
  await page.getByTestId('trade-papyrus').selectOption('export');
  await page.getByTestId('advice-gods').click();
  const before = await d.figure('money');
  await page.getByTestId('feast').click();
  await expect(page.getByTestId('advisors')).toContainText('Prochaine fête possible');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('advisors')).toHaveCount(0);
  expect(await d.figure('money')).toBeLessThan(before);

  const overlay = page.getByTestId('overlay');
  for (const id of await overlay.locator('option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))) await overlay.selectOption(id);
  await overlay.selectOption('none');
  await overlay.blur();

  await page.keyboard.press('2');
  await expect(page.getByRole('button', { name: 'Vitesse 2' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('r');
  await expect(page.getByTestId('tool-road')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');

  // Une erreur de placement se rembourse en entier.
  const money = await d.figure('money');
  await d.build('statue', [40, 32]);
  await d.demolish([40, 32]);
  await expect.poll(() => d.figure('money')).toBe(money);
});

test('la page de mesure rend un rapport complet', async ({ page }) => {
  await page.goto('/?bench&auto&seconds=3');
  const report = page.getByTestId('bench-report');
  await report.waitFor({ timeout: 90_000 });
  const text = await report.inputValue();
  for (const line of ['Navigateur', 'Moyenne', '1 % le plus lent', 'Images les plus lentes']) expect(text).toContain(line);
  expect(Number(/Scène \| ([\d\s\u202f]+) marcheurs/.exec(text)![1]!.replace(/\D/g, ''))).toBeGreaterThanOrEqual(1000);
});

test('le mode contemplation masque tout, prévient d’une rencontre et rend l’interface', async ({ page, d, start }) => {
  await start('furrow');
  await d.build('house', [29, 24], [32, 24]);
  await d.putAway();
  await page.keyboard.press('h');
  await expect(page.locator('.topbar')).toHaveCount(0);
  await expect(page.locator('.build')).toHaveCount(0);
  await expect(page.getByTestId('bare')).toBeVisible();
  // Les raccourcis de construction dorment, le temps et la touche H restent.
  await page.keyboard.press('r');
  await page.keyboard.press('c');
  await expect(page.getByTestId('advisors')).toHaveCount(0);
  await page.keyboard.press('h');
  await expect(page.locator('.topbar')).toBeVisible();
  await expect(page.getByTestId('tool-road')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('h');
  await page.keyboard.press('Escape');
  await expect(page.locator('.topbar')).toBeVisible();
  // Enregistrer pendant la contemplation rend l'interface, sinon le jeu s'arrêterait sans rien montrer.
  await page.keyboard.press('h');
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-name')).toBeVisible();
});
