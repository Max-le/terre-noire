import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const openSaves = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByTestId('menu-saves').click();
  await page.getByTestId('save-list').waitFor();
};

const read = async (d: Download): Promise<{ city: string; checksum: string; version: number }> => JSON.parse(await readFile(await d.path(), 'utf8'));

/** Contenu exact de la ville à l'écran, obtenu par le bouton d'export du jeu. */
const exportNow = async (page: Page) => {
  const waiting = page.waitForEvent('download');
  await page.getByTestId('export-now').click();
  return read(await waiting);
};

test('une ville est identique après sauvegarde, chargement, export et import', async ({ page, d, start }, info) => {
  await start('furrow');
  await d.build('house', [29, 24], [29, 26], [32, 24], [32, 26]);
  await d.build('well', [28, 26]);
  await d.build('granary', [28, 34]);
  await d.build('market', [32, 34]);
  await d.putAway();
  await d.speed(3);
  await expect.poll(async () => (await d.date()).month, { timeout: 60_000 }).toBeGreaterThanOrEqual(7);
  await d.speed(0);

  await openSaves(page);
  const original = await exportNow(page);
  await page.getByTestId('save-name').fill('Ville témoin');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('notice')).toContainText('enregistrée');

  // La ville change, puis on revient à la sauvegarde.
  await page.keyboard.press('Escape');
  await d.build('house', [29, 28]);
  await d.putAway();
  await openSaves(page);
  expect((await exportNow(page)).city).not.toBe(original.city);
  const row = page.getByTestId('save-item').filter({ hasText: 'Ville témoin' });
  await row.getByTestId('load').click();
  await openSaves(page);
  expect((await exportNow(page)).city).toBe(original.city);

  // Export du fichier, suppression de la partie, puis import.
  const waiting = page.waitForEvent('download');
  await row.getByTestId('export').click();
  const file = info.outputPath('ville.json');
  await (await waiting).saveAs(file);
  await row.getByRole('button', { name: 'Supprimer' }).click();
  await row.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(row).toHaveCount(0);
  await page.getByTestId('import-file').setInputFiles(file);
  await expect(page.getByTestId('notice')).toContainText('Ville importée');
  await page.getByTestId('save-item').filter({ hasText: 'ville' }).first().getByTestId('load').click();
  await openSaves(page);
  expect((await exportNow(page)).city).toBe(original.city);
});

test('les fichiers invalides ou incompatibles sont refusés avec un message clair', async ({ page, start }) => {
  await start('furrow');
  await openSaves(page);
  const good = await exportNow(page);
  const refuse = async (body: string, message: string): Promise<void> => {
    await page.getByTestId('import-file').setInputFiles({ name: 'essai.json', mimeType: 'application/json', buffer: Buffer.from(body) });
    await expect(page.getByTestId('notice')).toContainText(message);
    await expect(page.getByTestId('save-item')).toHaveCount(0);
  };
  await refuse('ceci n’est pas du JSON', 'illisible');
  await refuse('{"hello":"world"}', 'ne vient pas de Terre Noire');
  await refuse(JSON.stringify({ ...good, version: good.version + 1 }), 'version plus récente');
  await refuse(JSON.stringify({ ...good, version: 0 }), 'version trop ancienne');
  await refuse(JSON.stringify({ ...good, city: good.city.replace('"money":', '"money":9') }), 'abîmée');
});
