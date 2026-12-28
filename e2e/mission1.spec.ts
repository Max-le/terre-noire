import { expect, test } from './fixtures';

/**
 * Mission 1, de l'accueil à la victoire. Seuls les boutons, la souris, le clavier et les vitesses du
 * jeu sont utilisés. Les décisions s'appuient sur ce que la barre du haut affiche.
 */
test('mission 1 gagnée par l’interface', async ({ page, d, start }) => {
  // Une vingtaine de mois de jeu en vraie vitesse : deux à trois minutes, davantage sans carte graphique.
  test.setTimeout(600_000);
  await start('furrow');

  // En pause : le premier quartier, au bord de la route royale, et une ferme sur la plaine.
  await d.build('house', [29, 24], [29, 26], [29, 28], [32, 24], [32, 26], [32, 28]);
  await d.build('well', [28, 27]);
  await d.road([30, 38], [20, 38]);
  await d.build('farm', [23, 35]);
  await d.build('granary', [28, 34]);
  await d.build('market', [32, 34]);
  await d.putAway();
  await d.speed(2);

  const population = () => d.figure('population');
  const money = () => d.figure('money');
  const lacking = async () => (await page.getByTestId('workers').innerText()).includes('manque');

  /** La suite du plan. Chaque étape attend que la ville puisse se la permettre. */
  const plan: { name: string; ready: () => Promise<boolean>; act: () => Promise<void> }[] = [
    { name: 'fin de la rue', ready: async () => (await population()) >= 25, act: () => d.build('house', [29, 30], [32, 30], [29, 22], [32, 32]) },
    { name: 'deuxième ferme', ready: async () => (await population()) >= 60, act: async () => {
      await d.build('farm', [20, 39]);
      await d.build('house', [32, 36], [32, 38]);
      await d.build('well', [34, 35]);
    } },
    { name: 'troisième ferme', ready: async () => (await population()) >= 100, act: async () => {
      await d.build('farm', [23, 39]);
      await d.build('house', [32, 40], [32, 42]);
      await d.build('well', [34, 41]);
    } },
    { name: 'après la moisson', ready: async () => (await d.date()).month >= 11, act: async () => {
      await d.build('farm', [20, 35]);
      await d.build('granary', [28, 39]);
      await d.putAway();
      await d.speed(3);
    } },
    { name: 'rue de l’est', ready: async () => (await money()) > 420, act: async () => {
      await d.road([34, 34], [36, 34], [36, 24]);
      await d.build('house', [34, 24], [34, 26], [34, 28], [34, 30]);
    } },
    { name: 'rue de l’est, suite', ready: async () => (await money()) > 330, act: async () => {
      await d.build('house', [37, 24], [37, 26], [37, 28], [37, 30]);
      await d.build('well', [39, 27]);
    } },
    { name: 'ferme du nord', ready: async () => (await money()) > 300, act: async () => {
      await d.road([26, 37], [26, 33]);
      await d.build('farm', [23, 31]);
    } },
    { name: 'derniers toits', ready: async () => (await money()) > 250 && !(await lacking()), act: () => d.build('house', [37, 32], [34, 22], [37, 22]) },
  ];

  const outcome = page.getByTestId('outcome');
  while (!(await outcome.count())) {
    const step = plan[0];
    if (step && (await step.ready())) {
      plan.shift();
      await test.step(step.name, step.act);
      await d.putAway();
    }
    await page.waitForTimeout(250);
  }
  await expect(outcome).toHaveAttribute('data-outcome', 'won');
  await expect(page.getByTestId('ending')).toContainText('Mission accomplie');
  await expect(page.getByTestId('next-mission')).toBeVisible();

  // La réussite est retenue sur l'accueil.
  await page.getByRole('button', { name: 'Accueil' }).click();
  await expect(page.getByTestId('start-furrow')).toContainText('Réussie');

  // La sauvegarde automatique du dernier nouvel an permet de reprendre, même après avoir rechargé la page.
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('date').waitFor();
  expect((await d.date()).year).toBeGreaterThanOrEqual(2);
  expect(await population()).toBeGreaterThan(100);
});
