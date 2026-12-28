import { planEternity, planReeds } from '../../tests/plans';
import { expect, test } from '../fixtures';
import { ScreenPlayer } from '../screenPlayer';

/** Parties longues, hors de la suite courante : npm run test:e2e:long */
for (const [id, plan] of [['reeds', planReeds], ['eternity', planEternity]] as const) {
  test(`mission « ${id} » gagnée par l’interface`, async ({ page, d, start }) => {
    test.setTimeout(3_600_000);
    await start(id);
    const player = new ScreenPlayer(page, d);
    await d.speed(3);
    expect(await player.play(plan(player), (line) => console.log(`[${id}] ${line}`))).toBe('won');
  });
}
