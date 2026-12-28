import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { cityIssues } from '../src/sim/queries';
import { days, months, put, road, village, world } from './helpers';

/** Situations qu'un joueur provoque sans le vouloir, et qui ne doivent pas casser sa ville. */
describe('pièges de placement', () => {
  it('une maison encerclée n’empêche pas les autres de se peupler', () => {
    const w = world('freeBend');
    // Neuf maisons en carré : celle du milieu ne touche aucune case libre.
    for (const y of [24, 26, 28]) for (const x of [33, 35, 37]) put(w, 'house', x, y);
    const middle = w.at(at(35, 26))!;
    put(w, 'well', 32, 27);
    days(w, 45);
    const others = w.s.buildings.filter((b) => b.house && b !== middle);
    expect(middle.house!.pop).toBe(0);
    expect(others.every((b) => b.house!.pop >= 5)).toBe(true);
    expect(cityIssues(w).find((i) => i.key === 'shutIn')?.tile).toBe(at(35, 26));
  });
});

describe('caravanes', () => {
  it('le don du palais arrive même si le premier grenier est démoli en route', () => {
    const w = world('furrow');
    const { granary } = village(w);
    while (!w.s.giftSent) days(w, 1);
    apply(w, { type: 'demolish', tiles: [at(granary.x, granary.y)] });
    const other = put(w, 'granary', 33, 38);
    road(w, 31, 38, 32, 38);
    months(w, 2);
    const eaten = w.s.buildings.reduce((sum, b) => sum + (b.stock?.grain ?? 0) + (b.house?.grain ?? 0), 0);
    expect(other.stock!.grain + eaten).toBeGreaterThan(0);
  });

  it('le grain acheté est livré ailleurs ou remboursé si le grenier disparaît', () => {
    const w = world('furrow');
    const { granary } = village(w);
    months(w, 2);
    const before = w.s.money;
    expect(apply(w, { type: 'palace', deal: 'palaceSells' }).ok).toBe(true);
    expect(w.s.money).toBe(before - 200);
    const refund = apply(w, { type: 'demolish', tiles: [at(granary.x, granary.y)] });
    expect(refund.ok).toBe(true);
    const after = w.s.money;
    days(w, 25);
    expect(w.s.ledger.year.relief).toBe(0);
    expect(w.s.money).toBeGreaterThan(after + 150);
  });

  it('une caravane va à l’entrepôt qui a de quoi la satisfaire', () => {
    const w = world('freeBend');
    w.s.money = 20_000;
    village(w);
    months(w, 2);
    put(w, 'warehouse', 33, 38);
    const full = put(w, 'warehouse', 28, 41);
    road(w, 31, 38, 32, 38);
    days(w, 2);
    full.stock!.pottery = 200;
    apply(w, { type: 'route', partner: 'abou' });
    apply(w, { type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 0 } });
    months(w, 5);
    expect(w.s.ledger.year.exports + w.s.ledger.last.exports).toBeGreaterThan(100);
  });
});
