import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../src/data/buildings';
import { FARM_YIELD, PALACE } from '../src/data/balance';
import { DECAY_DAYS, HOUSE_LEVELS } from '../src/data/housing';
import { dateOf } from '../src/sim/calendar';
import { apply, buildRefusal } from '../src/sim/commands';
import { CELLS, at } from '../src/sim/grid';
import { houseReport } from '../src/sim/queries';
import { fertilityUnder } from '../src/sim/systems/flood';
import { foodReserve } from '../src/sim/systems/goals';
import { DESERT, PLAIN, RIVER } from '../src/sim/types';
import { days, months, put, road, village, world } from './helpers';

describe('carte', () => {
  it('contient les cinq terrains et une route royale continue', () => {
    const { map } = world().s;
    const kinds = new Set(map.terrain);
    expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4]);
    let royal = 0;
    for (let t = 0; t < CELLS; t++) if (map.road[t] === 2) royal++;
    expect(royal).toBeGreaterThan(60);
    expect(map.terrain[map.entry]).toBe(DESERT);
  });

  it('donne une hauteur de crue à la plaine et à elle seule', () => {
    const { map } = world().s;
    for (let t = 0; t < CELLS; t++) {
      const wet = map.terrain[t] === PLAIN || map.terrain[t] === 4;
      expect(map.height[t]! > 0).toBe(wet);
    }
  });
});

describe('placement', () => {
  it('refuse les terrains et les places interdits avec la bonne raison', () => {
    const w = world();
    expect(buildRefusal(w, 'farm', 28, 34)).toBe('needPlain');
    expect(buildRefusal(w, 'granary', 20, 35)).toBe('needDry');
    expect(buildRefusal(w, 'house', 31, 30)).toBe('occupied');
    expect(buildRefusal(w, 'house', 63, 63)).toBe('outside');
    expect(buildRefusal(w, 'temple', 40, 30)).toBe('locked');
    const river = w.s.map.terrain.indexOf(RIVER);
    expect(buildRefusal(w, 'well', river % 64, Math.floor(river / 64))).toBe('needDry');
  });

  it('débite le prix, et rend tout pendant dix jours puis la moitié', () => {
    const w = world();
    const start = w.s.money;
    put(w, 'granary', 28, 34);
    expect(w.s.money).toBe(start - BUILDINGS.granary.cost);
    apply(w, { type: 'demolish', tiles: [at(28, 34)] });
    expect(w.s.money).toBe(start);
    put(w, 'granary', 28, 34);
    days(w, 11);
    const before = w.s.money;
    apply(w, { type: 'demolish', tiles: [at(29, 35)] });
    expect(w.s.money).toBe(before + BUILDINGS.granary.cost / 2);
  });

  it('ne construit plus au-delà du crédit', () => {
    const w = world();
    w.s.money = -150;
    expect(buildRefusal(w, 'granary', 28, 34)).toBe('money');
    expect(buildRefusal(w, 'house', 29, 24)).toBeNull();
  });

  it('ne laisse pas démolir la route royale', () => {
    const w = world();
    expect(apply(w, { type: 'demolish', tiles: [at(31, 30)] })).toEqual({ ok: false, reason: 'royalRoad' });
  });
});

describe('maisons', () => {
  it('se peuplent par la route royale, puis montent avec l’eau et la nourriture', () => {
    const w = world();
    const { houses } = village(w);
    expect(houses.every((h) => h.house!.pop === 0)).toBe(true);
    days(w, 40);
    expect(w.s.stats.population).toBeGreaterThan(40);
    months(w, 1);
    expect(houses.filter((h) => h.house!.level === 3).length).toBeGreaterThan(5);
  });

  it('restent des abris sans puits, et la fiche dit pourquoi', () => {
    const w = world();
    const h = put(w, 'house', 29, 24);
    months(w, 2);
    expect(h.house!.level).toBe(1);
    expect(houseReport(w, h).next).toMatchObject([{ need: 'water', met: false, reason: { key: 'water.none' } }]);
  });

  it('redescendent après le délai annoncé quand le puits disparaît', () => {
    const w = world();
    const h = put(w, 'house', 29, 24);
    const well = put(w, 'well', 28, 24);
    months(w, 2);
    expect(h.house!.level).toBe(2);
    apply(w, { type: 'demolish', tiles: [at(well.x, well.y)] });
    days(w, 5);
    const report = houseReport(w, h);
    expect(report.cause).toBe('water');
    expect(report.downIn).toBeLessThanOrEqual(DECAY_DAYS);
    days(w, report.downIn + 1);
    expect(h.house!.level).toBe(1);
    expect(h.house!.pop).toBeLessThanOrEqual(HOUSE_LEVELS[1]!.capacity);
  });

  it('expliquent la vraie cause d’un manque de nourriture', () => {
    const w = world();
    const h = put(w, 'house', 40, 40);
    put(w, 'well', 42, 40);
    months(w, 3);
    const food = (): string => houseReport(w, h).next[0]!.reason.key;
    expect(food()).toBe('road.none');
    road(w, 36, 42, 41, 42);
    expect(food()).toBe('food.noMarket');
    put(w, 'market', 32, 24);
    expect(food()).toBe('food.farMarket');
    put(w, 'market', 38, 43);
    expect(food()).toBe('food.idleMarket');
  });
});

describe('fermes et crue', () => {
  it('la récolte suit la fertilité et les bras', () => {
    const w = world();
    const { farms } = village(w);
    months(w, 5);
    const total = w.s.stats.lastHarvest;
    expect(dateOf(w.s.tick).month).toBe(10);
    expect(total).toBeGreaterThan(FARM_YIELD);
    expect(total).toBeLessThanOrEqual(FARM_YIELD * farms.length);
  });

  it('la crue couvre les cases selon leur hauteur et épuise les autres', () => {
    const w = world();
    // De mai de l'an 1 au deuxième mois de l'an 2.
    months(w, 9);
    const { map, flood } = w.s;
    expect(flood.history).toHaveLength(1);
    const height = flood.history[0]!;
    for (let t = 0; t < CELLS; t++) {
      if (!map.height[t]) continue;
      if (map.height[t]! <= height) expect(map.fertility[t]).toBe(100);
      else expect(map.fertility[t]).toBeLessThan(100);
    }
  });

  it('une terre haute donne moins après une crue faible', () => {
    const w = world();
    months(w, 9 + 12);
    expect(w.s.flood.history).toEqual([15, 12]);
    expect(fertilityUnder(w, 18, 39)).toBeGreaterThan(fertilityUnder(w, 23, 39));
  });

  it('le grain sans grenier est perdu à la crue suivante', () => {
    const w = world();
    const { granary } = village(w);
    months(w, 4);
    apply(w, { type: 'demolish', tiles: [at(granary.x, granary.y)] });
    months(w, 5);
    expect(w.s.stats.lostHarvest).toBeGreaterThan(0);
  });
});

describe('palais', () => {
  it('offre du grain au premier grenier, une seule fois', () => {
    const w = world();
    village(w);
    days(w, 45);
    expect(w.s.log.filter((e) => e.key === 'gift.done')).toHaveLength(1);
    expect(w.s.giftSent).toBe(true);
  });

  it('achète et vend du grain par caravane', () => {
    const w = world();
    const { granary } = village(w);
    months(w, 2);
    granary.stock!.grain = 1000;
    const money = w.s.money;
    expect(apply(w, { type: 'palace', deal: 'palaceBuys' }).ok).toBe(true);
    expect(apply(w, { type: 'palace', deal: 'palaceBuys' })).toEqual({ ok: false, reason: 'busy' });
    days(w, 29);
    expect(w.s.ledger.year.exports).toBe(PALACE.buysAt);
    expect(w.s.money).toBeGreaterThan(money);
    expect(granary.stock!.grain).toBeLessThanOrEqual(600);
  });
});

describe('reprise après une erreur', () => {
  it('une ville affamée décline sans mourir, puis se relève avec la récolte', () => {
    const w = world();
    const { granary, houses } = village(w);
    months(w, 3);
    const peak = w.s.stats.population;
    // Erreur grave : tout le grain disparaît.
    granary.stock!.grain = 0;
    for (const h of houses) h.house!.grain = 0;
    months(w, 2);
    const low = w.s.stats.population;
    expect(low).toBeLessThan(peak);
    expect(low).toBeGreaterThan(30);
    months(w, 2);
    expect(w.s.stats.population).toBeGreaterThan(low);
    expect(w.s.outcome).toBe('playing');
    expect(foodReserve(w)).toBeGreaterThan(0);
  });
});
