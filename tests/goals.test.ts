import { describe, expect, it } from 'vitest';
import { apply, rectTiles } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { tick } from '../src/sim/sim';
import { goalProgress } from '../src/sim/systems/goals';
import { days, months, put, village, world } from './helpers';

describe('victoire et défaite', () => {
  it('on ne gagne que si tous les objectifs sont réunis en même temps', () => {
    const w = world();
    const { granary } = village(w);
    months(w, 2);
    w.def.goals.forEach((g) => expect(goalProgress(w, g).done).toBe(false));
    granary.stock!.grain = 2400;
    days(w, 2);
    expect(w.s.outcome).toBe('playing');
  });

  it('une année entière de dette fait perdre, pas une dette passagère', () => {
    const w = world();
    village(w);
    w.s.money = -5000;
    months(w, 11);
    expect(w.s.outcome).toBe('playing');
    w.s.money = 100;
    days(w, 1);
    expect(w.s.debtDays).toBe(0);
    w.s.money = -5000;
    months(w, 13);
    expect(w.s.outcomeKey).toBe('lost.debt');
  });

  it('une ville abandonnée est perdue, une ville pas encore peuplée ne l’est pas', () => {
    const w = world();
    months(w, 6);
    expect(w.s.outcome).toBe('playing');
    village(w);
    months(w, 2);
    expect(w.s.stats.peak).toBeGreaterThan(30);
    apply(w, { type: 'demolish', tiles: rectTiles(at(29, 24), at(33, 33)) });
    days(w, 60);
    expect(w.s.outcomeKey).toBe('lost.empty');
  });

  it('le délai de la mission est respecté', () => {
    const w = world();
    put(w, 'house', 29, 24);
    months(w, 12 * 8 - 5);
    expect(w.s.outcome).toBe('playing');
    months(w, 2);
    expect(w.s.outcomeKey).toBe('lost.time');
    const { tick: end } = w.s;
    tick(w);
    expect(w.s.tick).toBe(end);
  });

  it('après une victoire, on peut continuer la ville sans objectif ni délai', () => {
    const w = world();
    expect(apply(w, { type: 'keepPlaying' })).toEqual({ ok: false, reason: 'nothing' });
    w.s.outcome = 'won';
    expect(apply(w, { type: 'keepPlaying' }).ok).toBe(true);
    months(w, 12 * 9);
    expect(w.s.outcome).toBe('playing');
  });

  it('le bac à sable n’a ni objectif ni délai', () => {
    const w = world('freeBend');
    village(w);
    months(w, 12 * 25);
    expect(w.s.outcome).toBe('playing');
  });
});
