import { test as base, expect } from '@playwright/test';
import type { ScenarioId } from '../src/data/scenarios';
import { Driver } from './driver';

/** Chaque test échoue si la page écrit une erreur dans la console ou lève une exception. */
export const test = base.extend<{ d: Driver; start: (id: ScenarioId) => Promise<void> }>({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await use(page);
    expect(errors, 'erreurs dans la console').toEqual([]);
  },
  d: async ({ page }, use) => use(new Driver(page)),
  start: async ({ page }, use) => {
    await use(async (id) => {
      await page.goto('/');
      await page.locator('body[data-ready]').waitFor();
      await page.getByTestId(`start-${id}`).click();
      await page.getByTestId('date').waitFor();
      if (id !== 'lesson') await page.getByTestId('begin').click();
    });
  },
});
export { expect };
