import { describe, expect, it } from 'vitest';
import { MARKET_FEEDS } from '../src/data/goods';
import { apply } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { dateOf } from '../src/sim/calendar';
import { cityIssues, diagnose, foodForecast, foodOutlook, wouldStrand } from '../src/sim/queries';
import { ISSUE_TEXT } from '../src/text/fr';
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

  it('l’aperçu prévient avant de bâtir un carré de maisons sans passage', () => {
    const w = world('freeBend');
    const square = [24, 26, 28].flatMap((y) => [33, 35, 37].map((x) => [x, y] as const));
    expect(wouldStrand(w, 'house', square)).toBe(1);
    expect(wouldStrand(w, 'house', square.filter(([x, y]) => x !== 35 || y !== 24))).toBe(0);
    // Un autre bâtiment peut aussi fermer le dernier passage d'une maison déjà là.
    for (const [x, y] of square) if (x !== 35 || y !== 24) put(w, 'house', x, y);
    expect(wouldStrand(w, 'market', [[35, 24]])).toBe(1);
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

describe('prévision de nourriture', () => {
  /** Village nourri par quatre fermes, amené au mois voulu de l'an 2. */
  const at2 = (month: number, day = 2) => {
    const w = world('furrow');
    village(w);
    put(w, 'farm', 23, 35);
    put(w, 'farm', 23, 39);
    while (!(dateOf(w.s.tick).year === 2 && dateOf(w.s.tick).month === month && dateOf(w.s.tick).day === day)) days(w, 1);
    return w;
  };

  it('annonce la prochaine moisson toute l’année, pas seulement pendant les semailles', () => {
    for (const month of [1, 3, 5, 8, 11]) {
      const w = at2(month);
      const months = foodForecast(w);
      const reaped = months.filter((m) => m.reaped);
      expect(reaped, `mois ${month}`).toHaveLength(1);
      expect(reaped[0]!.month).toBe(10);
      expect(reaped[0]!.harvest, `mois ${month}`).toBeGreaterThan(500);
    }
  });

  it('au mois de la moisson, compte le grain aux champs comme une rentrée, pas comme la récolte suivante', () => {
    const w = at2(10);
    const { fields, harvest } = foodOutlook(w);
    const months = foodForecast(w);
    expect(fields).toBeGreaterThan(500);
    expect(harvest).toBeGreaterThan(500);
    expect(months[0]).toMatchObject({ month: 10, harvest: fields, reaped: false });
  });

  it('prévoit à peu près la récolte réelle dès la fin de la crue', () => {
    const w = at2(5);
    const planned = foodOutlook(w).harvest;
    while (dateOf(w.s.tick).month < 10) days(w, 1);
    expect(w.s.stats.lastHarvest).toBeGreaterThan(planned * 0.8);
    expect(w.s.stats.lastHarvest).toBeLessThan(planned * 1.25);
  });
});

it('les sauterelles laissent répondre avant la moisson, jamais après', () => {
  const w = world('freeBend');
  village(w);
  put(w, 'farm', 23, 35);
  put(w, 'farm', 23, 39);
  let seen = 0;
  for (let d = 0; d < 360 * 12; d++) {
    days(w, 1);
    if (w.s.encounter?.id === 'locusts') {
      const end = dateOf(w.s.encounter.until);
      expect(end.month).toBeLessThan(10);
      seen++;
    }
    if (w.s.encounter) apply(w, { type: 'answer', answer: 1 });
  }
  expect(seen).toBeGreaterThan(0);
});

describe('marchés', () => {
  /** Quartier compact de rues parallèles, avec des greniers toujours pleins. Renvoie la part du temps passée sans nourriture. */
  function hunger(streets: number, markets: number): { people: number; share: number } {
    const w = world('freeBend');
    w.s.money = 1e6;
    for (let s = 0; s < streets; s++) {
      const y = 6 + s * 5;
      road(w, 34, y, 44, y);
      for (let i = 0; i < 5; i++) for (const dy of [-2, 1]) put(w, 'house', 34 + i * 2, y + dy);
    }
    put(w, 'granary', 30, 4);
    put(w, 'granary', 30, 8);
    for (let m = 0; m < markets; m++) put(w, 'market', 31, 11 + m * 2);
    const homes = w.s.buildings.filter((b) => b.house);
    const settle = (): void => {
      for (const b of homes) Object.assign(b.house!, { pop: 12, level: 3, down: 0 });
      for (const b of w.s.buildings) if (b.type === 'granary') b.stock!.grain = 2000;
    };
    for (const b of homes) b.house!.grain = 24;
    let without = 0;
    for (let d = 0; d < 300; d++) {
      settle();
      days(w, 1);
      if (d >= 60) without += homes.filter((b) => b.house!.grain <= 0).length;
    }
    return { people: homes.length * 12, share: without / (240 * homes.length) };
  }

  it('un marché proche de son grenier nourrit ce que sa fiche annonce', () => {
    const { people, share } = hunger(3, 1);
    expect(people).toBeGreaterThanOrEqual(MARKET_FEEDS);
    expect(share).toBeLessThan(0.02);
  });

  it('quand il ne suffit plus, un second marché règle le problème', () => {
    expect(hunger(4, 1).share).toBeGreaterThan(0.1);
    expect(hunger(4, 2).share).toBeLessThan(0.02);
  });
});

describe('conseil', () => {
  it('nomme chaque cause de recul et sa raison, sans compter la pyramide achevée comme un bâtiment vide', () => {
    const w = world('freeCliffs');
    w.s.money = 20_000;
    const homes = [20, 22, 24].flatMap((y) => [29, 32].map((x) => put(w, 'house', x, y)));
    put(w, 'well', 34, 22);
    const site = put(w, 'pyramid', 32, 32);
    site.site!.stage = 6;
    days(w, 1);
    for (const b of homes) Object.assign(b.house!, { level: 5, pop: 20, grain: 200, priest: w.s.tick, pottery: 0, down: 3 });
    const issues = cityIssues(w);
    expect(issues.find((i) => i.key === 'lack.pottery')?.params).toMatchObject({ count: 6, why: 'pottery.stock' });
    expect(issues.some((i) => i.key === 'idle')).toBe(false);
    // Un potier qui ne suit pas : le conseil donne les deux chiffres.
    const potter = put(w, 'potter', 29, 27);
    potter.workers = 1;
    expect(cityIssues(w).find((i) => i.key === 'lack.pottery')?.params).toMatchObject({ why: 'pottery.short', use: 14, make: 4 });
  });

  it('explique un marché vide : greniers vides, trop loin, ou coupés de lui', () => {
    const w = world('freeBend');
    w.s.money = 20_000;
    const home = put(w, 'house', 29, 24);
    put(w, 'market', 32, 24);
    const near = put(w, 'granary', 28, 29);
    days(w, 40);
    for (const b of w.s.buildings) if (b.stock) Object.assign(b.stock, { grain: 0, fish: 0 });
    Object.assign(home.house!, { grain: 0, fish: 0 });
    for (const b of w.s.buildings) b.workers = Math.max(b.workers, 1);
    expect(diagnose(w, home, 'food').key).toBe('food.empty');
    near.stock!.grain = 500;
    expect(diagnose(w, home, 'food').key).toBe('food.onTheWay');
    near.stock!.grain = 0;
    const far = put(w, 'granary', 32, 41);
    far.stock!.grain = 500;
    expect(diagnose(w, home, 'food')).toMatchObject({ key: 'food.farGranary' });
    apply(w, { type: 'demolish', tiles: [at(far.x, far.y)] });
    put(w, 'granary', 40, 30).stock!.grain = 500;
    expect(diagnose(w, home, 'food').key).toBe('food.cutMarket');
  });

  it('chaque ligne du conseil et chaque raison a un texte en français', () => {
    const w = world('freeCliffs');
    for (const need of ['religion', 'pottery', 'health', 'variety', 'beauty', 'papyrus'] as const) {
      const home = put(w, 'house', 29, 20);
      expect(ISSUE_TEXT[`lack.${need}`]!({ count: 2, why: diagnose(w, home, need).key, ...diagnose(w, home, need).params })).not.toMatch(/undefined|NaN/);
      apply(w, { type: 'demolish', tiles: [at(29, 20)] });
    }
  });
});
