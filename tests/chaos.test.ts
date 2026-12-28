import { describe, expect, it } from 'vitest';
import { BUILDINGS, LABOR_GROUPS, type BuildingType } from '../src/data/buildings';
import { GOODS } from '../src/data/goods';
import { HOUSE_LEVELS } from '../src/data/housing';
import type { ScenarioId } from '../src/data/scenarios';
import { PARTNERS, TRADE_GOODS, type PartnerId } from '../src/data/trade';
import { apply, rectTiles, type Command } from '../src/sim/commands';
import { CELLS, at, eachCell } from '../src/sim/grid';
import { dateOf } from '../src/sim/calendar';
import { cityIssues, houseReport } from '../src/sim/queries';
import { fingerprint, parseSave, toSaveFile } from '../src/sim/save';
import { run } from '../src/sim/sim';
import { World, newGame } from '../src/sim/world';
import { AutoPlayer, PLANS } from './plans';

/** Hasard reproductible, propre au test. */
function dice(seed: number): (n: number) => number {
  let s = seed >>> 0;
  return (n) => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) % n;
  };
}

/** Un ordre quelconque, souvent maladroit, parfois impossible. */
function whim(w: World, roll: (n: number) => number): Command {
  const x = 18 + roll(30);
  const y = 14 + roll(36);
  const some = w.s.buildings.length ? w.s.buildings[roll(w.s.buildings.length)]! : null;
  switch (roll(22)) {
    case 0: case 1: case 2:
      return { type: 'road', tiles: rectTiles(at(x, y), roll(2) ? at(Math.min(63, x + roll(12)), y) : at(x, Math.min(63, y + roll(12)))) };
    case 3:
      return { type: 'demolish', tiles: rectTiles(at(x, y), at(x + roll(3), y + roll(3))) };
    case 4:
      return some ? { type: 'demolish', tiles: [at(some.x, some.y)] } : { type: 'feast' };
    case 5:
      return some ? { type: 'toggle', id: some.id } : { type: 'feast' };
    case 6:
      return { type: 'laborOrder', order: [...LABOR_GROUPS].sort(() => roll(3) - 1) };
    case 7:
      return { type: 'palace', deal: roll(2) ? 'palaceBuys' : 'palaceSells' };
    case 8:
      return { type: 'tax', rate: roll(21) };
    case 9:
      return { type: 'feast' };
    case 10:
      return { type: 'answer', answer: roll(2) as 0 | 1 };
    case 11:
      return { type: 'route', partner: Object.keys(PARTNERS)[roll(3)] as PartnerId };
    case 12:
      return { type: 'trade', good: TRADE_GOODS[roll(TRADE_GOODS.length)]!, rule: { mode: (['none', 'import', 'export'] as const)[roll(3)]!, limit: roll(11) * 20 } };
    default: {
      const list: BuildingType[] = ['house', 'house', 'house', 'house', 'well', ...w.def.unlocked];
      return { type: 'build', building: list[roll(list.length)]!, x, y };
    }
  }
}

/** Ce qui doit rester vrai quoi que fasse le joueur. */
function audit(w: World, where: string): void {
  const { s } = w;
  const wrong: string[] = [];
  const check = (ok: boolean, what: string): void => void (ok || wrong.push(what));
  check(Number.isInteger(s.money), `trésor ${s.money}`);
  check(s.morale >= 0 && s.morale <= 100 && s.favor >= 0 && s.favor <= 100, `moral ${s.morale}, faveur ${s.favor}`);
  const cover = new Int32Array(CELLS);
  const coming = new Map<number, number>();
  for (const a of s.walkers) if (a.kind === 'settler') coming.set(a.target, (coming.get(a.target) ?? 0) + a.amount);
  for (const b of s.buildings) {
    const name = `${b.type} ${b.x},${b.y}`;
    eachCell(b.x, b.y, BUILDINGS[b.type].size, (t) => {
      check(!cover[t] && !s.map.road[t], `${name} chevauche`);
      cover[t] = b.id;
    });
    check(b.workers >= 0 && b.workers <= BUILDINGS[b.type].workers, `${name} : ${b.workers} bras`);
    check(b.fire >= 0 && b.fire <= 100 && b.burning >= 0, `${name} : feu ${b.fire}`);
    if (b.stock) for (const g of GOODS) check(Number.isInteger(b.stock[g]) && b.stock[g] >= 0 && b.stock[g] < 20_000, `${name} : ${g} ${b.stock[g]}`);
    if (b.type === 'granary') check(b.stock!.grain + b.stock!.fish <= 2400 + 400, `${name} déborde : ${b.stock!.grain}`);
    if (b.house) {
      const h = b.house;
      check(h.pop >= 0 && h.pop <= HOUSE_LEVELS[Math.max(1, h.level)]!.capacity, `${name} : ${h.pop} habitants au niveau ${h.level}`);
      check(h.incoming === (coming.get(b.id) ?? 0), `${name} : ${h.incoming} attendus, ${coming.get(b.id) ?? 0} en route`);
      for (const v of [h.grain, h.fish, h.pottery, h.papyrus]) check(Number.isInteger(v) && v >= 0, `${name} : réserve ${v}`);
      houseReport(w, b);
    }
  }
  for (let t = 0; t < CELLS; t++) if (w.building[t] !== cover[t]) check(false, `index faux en ${t}`);
  for (const a of s.walkers) {
    check(a.amount >= 0 && Number.isInteger(a.amount), `${a.kind} porte ${a.amount}`);
    check(a.tile >= 0 && a.tile < CELLS && a.next >= 0 && a.next < CELLS, `${a.kind} hors carte`);
  }
  check(s.walkers.length < 600, `${s.walkers.length} marcheurs`);
  cityIssues(w);
  expect(wrong.slice(0, 5), where).toEqual([]);
}

/** Quatre parties d'ordinaire. CHAOS=50 npx vitest run tests/chaos.test.ts en joue cinquante de plus. */
const MAPS_PLAYED: readonly ScenarioId[] = ['freeBend', 'freeMarsh', 'freeCliffs', 'reeds'];
const GAMES = Array.from({ length: 4 + Number(process.env.CHAOS ?? 0) }, (_, i) => [MAPS_PLAYED[i % 4]!, 3 + i * 4] as const);

/** Grande ville de la mission 3, avec chantier, commerce et tous les métiers. */
function bigCity(): World {
  const p = new AutoPlayer('eternity');
  let file = '';
  p.play(PLANS.eternity(p), () => {
    if (!file && dateOf(p.s.tick).year >= 6) file = JSON.stringify(toSaveFile(p.s));
  });
  return new World(parseSave(file).state);
}

describe('joueur imprévisible', () => {
  it('une grande ville livrée au hasard reste cohérente, chantier et caravanes compris', () => {
    const roll = dice(5);
    let w = bigCity();
    w.s.money = 30_000;
    expect(w.s.stats.population).toBeGreaterThan(300);
    for (let step = 0; step < 500 && w.s.outcome !== 'lost'; step++) {
      if (w.s.outcome === 'won') apply(w, { type: 'keepPlaying' });
      const c = whim(w, roll);
      apply(w, c);
      run(w, 1 + roll(24));
      if (step % 10 === 0) audit(w, `grande ville, étape ${step}, après ${JSON.stringify(c).slice(0, 80)}`);
      if (step % 125 === 124) {
        const copy = new World(parseSave(JSON.stringify(toSaveFile(w.s))).state);
        run(w, 150);
        run(copy, 150);
        expect(fingerprint(copy.s), `grande ville, étape ${step}`).toBe(fingerprint(w.s));
        w = copy;
      }
    }
    audit(w, 'grande ville, fin');
    if (process.env.CHAOS) console.log('grande ville', w.s.outcome, dateOf(w.s.tick), w.s.stats);
  });

  for (const [scenario, seed] of GAMES) {
    it(`${scenario}, graine ${seed} : six ans d’ordres au hasard, sans état impossible ni perte au rechargement`, () => {
      const roll = dice(seed);
      let w = new World(newGame(scenario));
      w.s.money = 60_000;
      for (let step = 0; step < 900 && w.s.outcome === 'playing'; step++) {
        const c = whim(w, roll);
        apply(w, c);
        run(w, 1 + roll(38));
        if (step % 10 === 0) audit(w, `${scenario}, étape ${step}, après ${JSON.stringify(c).slice(0, 80)}`);
        if (step % 150 === 149) {
          // La ville rechargée doit continuer exactement comme l'originale.
          const copy = new World(parseSave(JSON.stringify(toSaveFile(w.s))).state);
          run(w, 200);
          run(copy, 200);
          expect(fingerprint(copy.s), `${scenario}, étape ${step}`).toBe(fingerprint(w.s));
          w = copy;
        }
      }
      audit(w, `${scenario}, fin`);
      if (process.env.CHAOS) console.log(scenario, seed, `${w.s.buildings.length} bâtiments, pic ${w.s.stats.peak}, décès ${w.s.stats.deaths}, ${[...new Set(w.s.log.map((e) => e.key.split('.')[0]))].join(' ')}, pyramide ${w.s.buildings.find((b) => b.site)?.site!.stage ?? '-'}`);
    });
  }
});
