import { expect, it } from 'vitest';
import { MISSIONS } from '../src/data/scenarios';
import { dateOf } from '../src/sim/calendar';
import { AutoPlayer, PLANS } from './plans';

it.each(MISSIONS)('la mission « %s » est gagnable dans les délais', (id) => {
  const p = new AutoPlayer(id);
  p.play(PLANS[id](p));
  expect(p.refusals).toEqual([]);
  expect(p.s.outcomeKey).toBe('won');
  const { year } = dateOf(p.s.tick);
  // Assez de marge pour un joueur qui apprend, sans que ce soit joué d'avance.
  expect(year).toBeLessThanOrEqual(p.w.def.years - 2);
  expect(year).toBeGreaterThanOrEqual(3);
});
