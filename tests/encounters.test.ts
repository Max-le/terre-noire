import { describe, expect, it } from 'vitest';
import { EVENTS, EVENT_IDS, type EventId } from '../src/data/events';
import { apply } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { fingerprint, parseSave, toSaveFile } from '../src/sim/save';
import { World } from '../src/sim/world';
import { days, months, put, road, village, world } from './helpers';

function town(): World {
  const w = world('freeBend');
  village(w);
  put(w, 'temple', 34, 28);
  road(w, 34, 31, 34, 31);
  months(w, 3);
  return w;
}
const meet = (w: World, id: EventId): void => {
  w.s.encounter = { id, until: w.s.tick + EVENTS.answerDays * 8 };
};
const granary = (w: World) => w.at(at(28, 34))!;

describe('rencontres', () => {
  it('surviennent avec le temps, et laissent un délai pour répondre', () => {
    const w = town();
    const seen = new Set<string>();
    for (let m = 0; m < 60 && seen.size < 3; m++) {
      months(w, 1);
      if (!w.s.encounter) continue;
      seen.add(w.s.encounter.id);
      expect(w.s.encounter.until).toBeGreaterThan(w.s.tick);
      apply(w, { type: 'answer', answer: 1 });
      expect(w.s.encounter).toBeNull();
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('n’arrivent pas dans la première mission', () => {
    const w = world('furrow');
    village(w);
    months(w, 40);
    expect(w.s.log.some((e) => e.key.startsWith('event.'))).toBe(false);
  });

  it('appliquent la seconde réponse quand le délai est passé', () => {
    const w = town();
    granary(w).stock!.grain = 900;
    meet(w, 'levy');
    const { favor } = w.s;
    days(w, EVENTS.answerDays + 1);
    expect(w.s.encounter).toBeNull();
    expect(w.s.favor).toBeLessThan(favor);
  });

  it('refusent une réponse que la ville ne peut pas payer', () => {
    const w = town();
    w.s.money = 10;
    meet(w, 'master');
    expect(apply(w, { type: 'answer', answer: 0 })).toEqual({ ok: false, reason: 'money' });
    expect(w.s.encounter).not.toBeNull();
    granary(w).stock!.grain = 0;
    meet(w, 'levy');
    expect(apply(w, { type: 'answer', answer: 0 })).toEqual({ ok: false, reason: 'noGrain' });
  });

  it('ne font rien payer quand la promesse ne peut pas être tenue', () => {
    const w = town();
    w.s.money = 5000;
    granary(w).stock!.grain = 1500;
    // Aucun entrepôt pour la pierre, puis aucune place pour les nomades.
    meet(w, 'barge');
    expect(apply(w, { type: 'answer', answer: 0 })).toEqual({ ok: false, reason: 'noYard' });
    for (const b of w.s.buildings) if (b.house) b.house.pop = 32;
    meet(w, 'nomads');
    expect(apply(w, { type: 'answer', answer: 0 })).toEqual({ ok: false, reason: 'noRoom' });
    expect(w.s.money).toBe(5000);
    expect(granary(w).stock!.grain).toBe(1500);
  });

  it('tiennent exactement leurs promesses', () => {
    const w = town();
    granary(w).stock!.grain = 1000;
    w.s.money = 1000;
    meet(w, 'levy');
    apply(w, { type: 'answer', answer: 0 });
    expect(granary(w).stock!.grain).toBe(1000 - EVENTS.levy.grain);
    expect(w.s.money).toBe(1000 + EVENTS.levy.pay);
    meet(w, 'bull');
    const { favor, money } = w.s;
    apply(w, { type: 'answer', answer: 0 });
    expect(w.s.favor).toBe(Math.min(100, favor + EVENTS.bull.favor));
    expect(w.s.money).toBe(money - EVENTS.bull.cost);
  });

  it('chaque rencontre accepte ses deux réponses sans erreur, et se recharge à l’identique', () => {
    for (const id of EVENT_IDS) {
      for (const answer of [0, 1] as const) {
        const w = town();
        w.s.money = 5000;
        put(w, 'warehouse', 33, 38);
        road(w, 31, 38, 32, 38);
        days(w, 1);
        put(w, 'house', 35, 26);
        granary(w).stock!.grain = 1500;
        meet(w, id);
        const copy = new World(parseSave(JSON.stringify(toSaveFile(w.s))).state);
        expect(apply(w, { type: 'answer', answer }).ok).toBe(true);
        apply(copy, { type: 'answer', answer });
        months(w, 3);
        months(copy, 3);
        expect(fingerprint(copy.s)).toBe(fingerprint(w.s));
      }
    }
  });
});
