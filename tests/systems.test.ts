import { describe, expect, it } from 'vitest';
import { FAVOR, FIRE, TAX } from '../src/data/balance';
import { PYRAMID_STAGES } from '../src/data/monument';
import { PARTNERS, PRICES } from '../src/data/trade';
import { apply } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { cityIssues, deliveryState, foodForecast, houseReport, siteOutlook } from '../src/sim/queries';
import { fingerprint, parseSave, toSaveFile } from '../src/sim/save';
import { favorGoal } from '../src/sim/systems/favor';
import { monthlyTaxes } from '../src/sim/systems/finance';
import { floodHeight } from '../src/sim/systems/flood';
import { ignite } from '../src/sim/systems/hazards';
import { siteHands } from '../src/sim/systems/monument';
import { World } from '../src/sim/world';
import { days, months, put, road, world } from './helpers';

/** Quartier de la carte « boucle », en bac à sable, avec assez de monde pour tout faire tourner. */
function town(): World {
  const w = world('freeBend');
  w.s.money = 20_000;
  for (const y of [24, 26, 28, 30, 32]) for (const x of [29, 32]) put(w, 'house', x, y);
  for (const y of [36, 38, 40, 42]) put(w, 'house', 32, y);
  put(w, 'well', 28, 28);
  put(w, 'well', 34, 39);
  put(w, 'well', 31 - 3, 32);
  road(w, 20, 38, 30, 38);
  for (const [x, y] of [[20, 35], [20, 39], [23, 35], [23, 39]] as const) put(w, 'farm', x, y);
  put(w, 'granary', 28, 34);
  put(w, 'market', 32, 34);
  return w;
}

const craftsFirst = (w: World): void => void apply(w, { type: 'laborOrder', order: ['crafts', 'food', 'services', 'works'] });

describe('ateliers et entrepôt', () => {
  it('l’argile devient de la poterie, livrée à l’entrepôt', () => {
    const w = town();
    put(w, 'claypit', 18, 39);
    road(w, 18, 38, 19, 38);
    const potter = put(w, 'potter', 29, 39);
    const store = put(w, 'warehouse', 28, 41);
    craftsFirst(w);
    months(w, 7);
    expect(potter.workers).toBeGreaterThan(0);
    expect(store.stock!.pottery).toBeGreaterThan(10);
  });

  it('un bien ne prend jamais la place d’un autre', () => {
    const w = town();
    put(w, 'claypit', 18, 39);
    road(w, 18, 38, 19, 38);
    const store = put(w, 'warehouse', 28, 41);
    craftsFirst(w);
    months(w, 14);
    expect(store.stock!.clay).toBeLessThanOrEqual(200);
    expect(store.stock!.clay).toBeGreaterThan(100);
  });
});

describe('services', () => {
  it('le prêtre fait monter les maisons et la faveur', () => {
    const w = town();
    put(w, 'temple', 34, 28);
    road(w, 34, 31, 36, 31);
    road(w, 32 + 5, 24, 37, 31);
    road(w, 32, 23, 37, 23);
    months(w, 5);
    expect(w.s.buildings.filter((b) => b.house && b.house.level >= 4).length).toBeGreaterThan(4);
    expect(favorGoal(w)).toBeGreaterThan(FAVOR.start);
    expect(w.s.favor).toBeGreaterThan(FAVOR.start);
  });

  it('seules les maisons vues par le scribe paient, selon le taux', () => {
    const w = town();
    months(w, 4);
    expect(monthlyTaxes(w).due).toBe(0);
    put(w, 'taxoffice', 34, 34);
    road(w, 34, 36, 35, 36);
    put(w, 'taxoffice', 29, 39);
    months(w, 3);
    const normal = monthlyTaxes(w);
    expect(normal.due).toBeGreaterThan(0);
    apply(w, { type: 'tax', rate: TAX.max });
    expect(monthlyTaxes(w).due).toBeGreaterThan(normal.due);
    expect(apply(w, { type: 'tax', rate: 90 })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('un garde éteint un feu, et sans garde un feu peut tout détruire', () => {
    const w = town();
    const post = put(w, 'firehouse', 30, 34 + 6);
    road(w, 30, 39, 30, 39);
    months(w, 4);
    expect(post.workers).toBeGreaterThan(0);
    const house = w.at(at(32, 30))!;
    ignite(w, house);
    days(w, 25);
    expect(w.get(house.id)?.burning).toBe(0);
    expect(w.s.log.some((e) => e.key === 'fire.out')).toBe(true);
  });

  it('un bâtiment qui brûle jusqu’au bout laisse des ruines qu’on peut déblayer', () => {
    const w = town();
    months(w, 1);
    const house = w.at(at(29, 24))!;
    let burned = false;
    for (let i = 0; i < 20 && !burned; i++) {
      if (!w.get(house.id)) break;
      ignite(w, house);
      days(w, FIRE.days + 1);
      burned = !w.get(house.id);
    }
    expect(burned).toBe(true);
    expect(w.at(at(29, 24))?.type).toBe('ruin');
    expect(apply(w, { type: 'demolish', tiles: [at(29, 24), at(30, 24), at(29, 25), at(30, 25)] }).ok).toBe(true);
    expect(apply(w, { type: 'build', building: 'house', x: 29, y: 24 }).ok).toBe(true);
  });

  it('chaque bâtiment garde une personne quand les bras manquent', () => {
    const w = town();
    months(w, 3);
    for (const y of [24, 27, 30]) put(w, 'warehouse', 34, y);
    road(w, 34 + 3, 24, 37, 33);
    road(w, 34, 33, 36, 33);
    days(w, 2);
    expect(w.s.stats.jobs).toBeGreaterThan(w.s.stats.workers);
    const staffed = w.s.buildings.filter((b) => ['farm', 'granary', 'market', 'warehouse'].includes(b.type));
    expect(staffed.every((b) => b.workers >= 1)).toBe(true);
  });
});

describe('commerce', () => {
  it('une route ouverte vend le surplus au-dessus du seuil', () => {
    const w = town();
    const store = put(w, 'warehouse', 28, 41);
    months(w, 3);
    store.stock!.pottery = 150;
    expect(apply(w, { type: 'route', partner: 'abou' }).ok).toBe(true);
    expect(apply(w, { type: 'route', partner: 'abou' })).toEqual({ ok: false, reason: 'open' });
    apply(w, { type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 20 } });
    months(w, 6);
    // Le marché de la ville a pu en prendre une part avant la caravane.
    expect(store.stock!.pottery).toBe(20);
    const earned = w.s.ledger.last.exports + w.s.ledger.year.exports;
    expect(earned).toBeGreaterThan(0);
    expect(earned).toBeLessThanOrEqual(130 * PRICES.pottery.export);
  });

  it('une route ouverte achète jusqu’au seuil', () => {
    const w = town();
    const store = put(w, 'warehouse', 28, 41);
    months(w, 2);
    apply(w, { type: 'route', partner: 'abou' });
    apply(w, { type: 'trade', good: 'stone', rule: { mode: 'import', limit: 50 } });
    months(w, 8);
    expect(store.stock!.stone).toBe(50);
    expect(PARTNERS.abou.sells.stone).toBeLessThan(50);
  });
});

describe('dieux et crue', () => {
  it('la faveur rapproche la crue du bon niveau, la colère l’en éloigne', () => {
    const w = world('freeCliffs');
    const gap = (favor: number): number => {
      let sum = 0;
      for (let year = 3; year < 60; year++) sum += Math.abs(floodHeight(w, year, favor) - 15.5);
      return sum;
    };
    expect(gap(100)).toBeLessThan(gap(50));
    expect(gap(50)).toBeLessThan(gap(0));
  });

  it('une fête coûte de l’argent, plaît tout de suite, et ne se répète pas aussitôt', () => {
    const w = town();
    const { favor, money } = w.s;
    expect(apply(w, { type: 'feast' }).ok).toBe(true);
    expect(w.s.favor).toBe(favor + FAVOR.feastGain);
    expect(w.s.money).toBeLessThan(money);
    expect(apply(w, { type: 'feast' })).toEqual({ ok: false, reason: 'wait' });
  });
});

describe('pyramide', () => {
  it('monte avec la pierre livrée, plus vite pendant la crue', () => {
    const w = town();
    put(w, 'pyramid', 36, 38);
    road(w, 36, 45, 37, 45);
    expect(apply(w, { type: 'build', building: 'pyramid', x: 38, y: 22 })).toEqual({ ok: false, reason: 'occupied' });
    const site = w.at(at(39, 41))!;
    months(w, 2);
    expect(site.site!.work).toBe(0);
    site.stock!.stone = PYRAMID_STAGES[0].stone;
    const dry = siteHands(w, site);
    months(w, 9);
    expect(site.site!.stage).toBeGreaterThanOrEqual(1);
    expect(siteHands(w, site)).toBeGreaterThan(dry);
  });
});

describe('conseil du chantier', () => {
  it('dit ce qui freine la pyramide : la pierre, puis les bras', () => {
    const w = town();
    const site = put(w, 'pyramid', 38, 30);
    site.workers = 20;
    expect(siteOutlook(w, site)).toMatchObject({ stone: 560, perMonth: 0, months: Infinity, brake: 'stone' });
    const quarry = w.addBuilding('quarry', 50, 20);
    quarry.workers = 2;
    expect(siteOutlook(w, site).brake).toBe('quarry');
    const store = put(w, 'warehouse', 38, 38);
    store.stock!.stone = 200;
    site.stock!.stone = 560;
    const left = siteOutlook(w, site);
    expect(left).toMatchObject({ stone: 0, brake: 'hands' });
    expect(left.months).toBeGreaterThan(12);
    site.site!.stage = 5;
    expect(siteOutlook(w, site).months).toBeLessThan(6);
  });
});

describe('conseils', () => {
  it('signale la pénurie à venir et les bâtiments sans route', () => {
    const w = town();
    put(w, 'granary', 45, 45);
    months(w, 4);
    const keys = cityIssues(w).map((i) => i.key);
    expect(keys).toContain('noRoad');
    expect(foodForecast(w)).toHaveLength(12);
  });

  it('distingue une route coupée, une réserve absente et une réserve pleine', () => {
    const w = town();
    const farm = w.at(at(23, 35))!;
    const granary = w.at(at(28, 34))!;
    days(w, 30);
    expect(deliveryState(w, farm)).toBe('ok');
    granary.stock!.grain = 2400;
    expect(deliveryState(w, farm)).toBe('full');
    granary.stock!.grain = 0;
    apply(w, { type: 'demolish', tiles: [at(27, 38)] });
    expect(deliveryState(w, farm)).toBe('cut');
    expect(cityIssues(w).map((i) => i.key)).toContain('cutOff');
    apply(w, { type: 'demolish', tiles: [at(28, 34)] });
    expect(deliveryState(w, farm)).toBe('none');
  });

  it('nomme la cause d’un manque de poterie', () => {
    const w = town();
    put(w, 'temple', 34, 28);
    months(w, 4);
    const h = w.s.buildings.find((b) => b.house && b.house.level === 4);
    if (h) expect(houseReport(w, h).next[0]!.reason.key).toBe('pottery.stock');
  });
});

it('une grande ville avec feu, maladie et commerce reste identique après rechargement', () => {
  const w = town();
  put(w, 'claypit', 18, 39);
  road(w, 18, 38, 19, 38);
  put(w, 'potter', 29, 39);
  put(w, 'warehouse', 28, 41);
  put(w, 'temple', 34, 28);
  put(w, 'pyramid', 36, 38);
  road(w, 36, 45, 37, 45);
  apply(w, { type: 'route', partner: 'oasis' });
  apply(w, { type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 0 } });
  months(w, 13);
  days(w, 11);
  const copy = new World(parseSave(JSON.stringify(toSaveFile(w.s))).state);
  expect(copy.s).toEqual(w.s);
  months(w, 20);
  months(copy, 20);
  expect(fingerprint(copy.s)).toBe(fingerprint(w.s));
});
