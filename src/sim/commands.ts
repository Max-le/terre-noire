import { MONEY } from '../data/balance';
import { BUILDINGS, LABOR_GROUPS, type BuildingType, type LaborGroup } from '../data/buildings';
import { TICKS_PER_DAY } from '../data/time';
import { CELLS, eachCell, inMap, xOf, yOf } from './grid';
import { TAX } from '../data/balance';
import { PARTNERS, TRADE_GOODS, type PartnerId, type TradeGood } from '../data/trade';
import { answerRefusal, resolve, type Answer } from './systems/encounters';
import { feastRefusal, holdFeast } from './systems/favor';
import { leaveCity } from './systems/population';
import { openRoute, routeRefusal } from './systems/trade';
import { dealWithPalace, palaceRefusal, type PalaceDeal } from './systems/palace';
import { DESERT, PLAIN, REEDS, RIVER, ROAD, ROCK, ROYAL_ROAD, type Building, type Terrain, type TradeRule } from './types';
import type { World } from './world';

/** Tout ce que le joueur peut faire. L'interface n'agit sur la ville que par ces ordres. */
export type Command =
  | { type: 'road'; tiles: number[] }
  | { type: 'build'; building: BuildingType; x: number; y: number }
  | { type: 'demolish'; tiles: number[] }
  | { type: 'toggle'; id: number }
  | { type: 'laborOrder'; order: LaborGroup[] }
  | { type: 'palace'; deal: PalaceDeal }
  | { type: 'tax'; rate: number }
  | { type: 'feast' }
  | { type: 'answer'; answer: Answer }
  | { type: 'keepPlaying' }
  | { type: 'route'; partner: PartnerId }
  | { type: 'trade'; good: TradeGood; rule: TradeRule };

export type Refusal =
  | 'outside' | 'occupied' | 'locked' | 'money' | 'needDry' | 'needPlain' | 'needRiver' | 'needRock' | 'needReeds'
  | 'nearPlain' | 'royalRoad' | 'nothing' | 'granary' | 'noGrain' | 'noRoom' | 'noYard' | 'fullLoad' | 'busy' | 'wait' | 'open' | 'invalid';

export type Result = { ok: true; cost: number } | { ok: false; reason: Refusal };

const no = (reason: Refusal): Result => ({ ok: false, reason });
const NEAR_REFUSAL = { river: 'needRiver', rock: 'needRock', reeds: 'needReeds', plain: 'nearPlain' } as const;
const NEAR_TERRAIN: Record<keyof typeof NEAR_REFUSAL, Terrain> = { river: RIVER, rock: ROCK, reeds: REEDS, plain: PLAIN };

export function apply(w: World, c: Command): Result {
  if (c.type === 'keepPlaying') {
    if (w.s.outcome !== 'won') return no('nothing');
    w.s.outcome = 'playing';
    w.s.freed = true;
    return { ok: true, cost: 0 };
  }
  if (w.s.outcome !== 'playing') return no('nothing');
  switch (c.type) {
    case 'road':
      return layRoad(w, c.tiles);
    case 'build':
      return build(w, c.building, c.x, c.y);
    case 'demolish':
      return demolish(w, c.tiles);
    case 'toggle': {
      const b = w.get(c.id);
      if (!b || !BUILDINGS[b.type].workers) return no('nothing');
      b.active = !b.active;
      return { ok: true, cost: 0 };
    }
    case 'laborOrder':
      if (c.order.length !== LABOR_GROUPS.length || LABOR_GROUPS.some((g) => !c.order.includes(g))) return no('invalid');
      w.s.laborOrder = [...c.order];
      return { ok: true, cost: 0 };
    case 'palace': {
      const refusal = palaceRefusal(w, c.deal);
      if (refusal) return no(refusal);
      return dealWithPalace(w, c.deal) ? { ok: true, cost: 0 } : no('granary');
    }
    case 'tax':
      if (!Number.isInteger(c.rate) || c.rate < TAX.min || c.rate > TAX.max) return no('invalid');
      w.s.taxRate = c.rate;
      return { ok: true, cost: 0 };
    case 'feast': {
      const refusal = feastRefusal(w);
      if (refusal) return no(refusal);
      holdFeast(w);
      return { ok: true, cost: 0 };
    }
    case 'answer': {
      const refusal = answerRefusal(w, c.answer);
      if (refusal) return no(refusal);
      resolve(w, c.answer);
      return { ok: true, cost: 0 };
    }
    case 'route': {
      if (!Object.hasOwn(PARTNERS, c.partner)) return no('invalid');
      const refusal = routeRefusal(w, c.partner);
      if (refusal) return no(refusal);
      openRoute(w, c.partner);
      return { ok: true, cost: PARTNERS[c.partner].cost };
    }
    case 'trade': {
      const { mode, limit } = c.rule;
      if (!TRADE_GOODS.includes(c.good) || !['none', 'import', 'export'].includes(mode)) return no('invalid');
      if (!Number.isInteger(limit) || limit < 0 || limit > 2000) return no('invalid');
      w.s.trade.policy[c.good] = { mode, limit };
      return { ok: true, cost: 0 };
    }
  }
}

const canSpend = (w: World, cost: number): boolean => w.s.money - cost >= MONEY.creditLimit || cost === 0;

// --- Routes ------------------------------------------------------------------------------------

/** Une case peut recevoir une route : sol libre, plaine comprise. */
export function roadRefusal(w: World, t: number): Refusal | null {
  if (t < 0 || t >= CELLS) return 'outside';
  const ground = w.s.map.terrain[t];
  if (w.s.map.road[t] || w.building[t]) return 'occupied';
  return ground === DESERT || ground === PLAIN ? null : 'needDry';
}

function layRoad(w: World, tiles: number[]): Result {
  const free = [...new Set(tiles)].filter((t) => Number.isInteger(t) && !roadRefusal(w, t));
  if (!free.length) return no('occupied');
  const cost = free.length * MONEY.road;
  if (!canSpend(w, cost)) return no('money');
  for (const t of free) w.s.map.road[t] = ROAD;
  w.pay('building', -cost);
  w.changed();
  w.emit('built', free[free.length - 1]);
  return { ok: true, cost };
}

// --- Bâtiments ---------------------------------------------------------------------------------

/** Pourquoi ce bâtiment ne peut pas être posé ici, ou null s'il peut l'être. */
export function buildRefusal(w: World, type: BuildingType, x: number, y: number): Refusal | null {
  const def = BUILDINGS[type];
  if (!w.def.unlocked.includes(type)) return 'locked';
  if (!Number.isInteger(x) || !Number.isInteger(y)) return 'invalid';
  if (!inMap(x, y) || !inMap(x + def.size - 1, y + def.size - 1)) return 'outside';
  let refusal: Refusal | null = null;
  eachCell(x, y, def.size, (t) => {
    if (refusal) return;
    const ground = w.s.map.terrain[t]!;
    if (w.building[t] || w.s.map.road[t]) refusal = 'occupied';
    else if (def.ground === 'plain' && ground !== PLAIN) refusal = 'needPlain';
    else if (def.ground === 'dry' && ground !== DESERT) refusal = 'needDry';
    else if (def.ground === 'any' && ground !== DESERT && ground !== PLAIN) refusal = 'needDry';
  });
  if (refusal) return refusal;
  if (def.near) {
    const { terrain, distance } = def.near;
    let found = false;
    eachCell(x - distance, y - distance, def.size + 2 * distance, (t) => {
      if (w.s.map.terrain[t] === NEAR_TERRAIN[terrain]) found = true;
    });
    if (!found) return NEAR_REFUSAL[terrain];
  }
  // Une seule pyramide par ville.
  if (type === 'pyramid' && w.s.buildings.some((b) => b.type === 'pyramid')) return 'occupied';
  return canSpend(w, def.cost) ? null : 'money';
}

function build(w: World, type: BuildingType, x: number, y: number): Result {
  const refusal = buildRefusal(w, type, x, y);
  if (refusal) return no(refusal);
  const b = w.addBuilding(type, x, y);
  w.pay('building', -BUILDINGS[type].cost);
  w.emit('built', y * 64 + x);
  return { ok: true, cost: BUILDINGS[b.type].cost };
}

// --- Démolition --------------------------------------------------------------------------------

/** Somme rendue si ce bâtiment est démoli maintenant. */
export function refundOf(w: World, b: Building): number {
  const recent = w.s.tick - b.born <= MONEY.regretDays * TICKS_PER_DAY;
  return Math.floor((BUILDINGS[b.type].cost * (recent ? 100 : MONEY.refund)) / 100);
}

/** Ce que l'on perd en démolissant ces bâtiments, en plus de leur prix. */
export function demolitionLoss(list: readonly Building[]): { people: number; food: number; goods: number; works: boolean } {
  const loss = { people: 0, food: 0, goods: 0, works: false };
  for (const b of list) {
    loss.people += b.house?.pop ?? 0;
    if (b.stock) {
      loss.food += b.stock.grain + b.stock.fish;
      loss.goods += b.stock.clay + b.stock.pottery + b.stock.papyrus + b.stock.stone;
    }
    if (b.site && (b.site.stage > 0 || b.site.used > 0)) loss.works = true;
  }
  return loss;
}

function demolish(w: World, tiles: number[]): Result {
  let refund = 0;
  let cost = 0;
  let done = 0;
  let royal = false;
  for (const t of new Set(tiles)) {
    if (!Number.isInteger(t) || t < 0 || t >= CELLS) continue;
    const b = w.at(t);
    if (b) {
      refund += refundOf(w, b);
      evict(w, b);
      w.removeBuilding(b);
      done++;
    } else if (w.s.map.road[t] === ROYAL_ROAD) {
      royal = true;
    } else if (w.s.map.road[t]) {
      w.s.map.road[t] = 0;
      refund += MONEY.road / 2;
      done++;
    } else if (w.s.map.terrain[t] === REEDS && canSpend(w, cost + MONEY.clearReeds)) {
      w.s.map.terrain[t] = PLAIN;
      cost += MONEY.clearReeds;
      done++;
    }
  }
  if (!done) return no(royal ? 'royalRoad' : 'nothing');
  if (refund) w.pay('refunds', refund);
  if (cost) w.pay('building', -cost);
  w.changed();
  const last = tiles[tiles.length - 1]!;
  w.emit('demolished', last);
  return { ok: true, cost: cost - refund };
}

/** Les habitants d'une maison démolie quittent la ville. Ceux qui arrivaient font demi-tour. */
function evict(w: World, b: Building): void {
  if (!b.house) return;
  if (b.house.pop > 0) leaveCity(w, b, b.house.pop);
  for (const a of w.s.walkers) if (a.kind === 'settler' && a.target === b.id) w.dismiss(a);
  w.sweepWalkers();
}

/** Cases d'un rectangle entre deux coins, dans l'ordre de lecture. */
export function rectTiles(a: number, b: number): number[] {
  const x0 = Math.min(xOf(a), xOf(b));
  const x1 = Math.max(xOf(a), xOf(b));
  const y0 = Math.min(yOf(a), yOf(b));
  const y1 = Math.max(yOf(a), yOf(b));
  const tiles: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push(y * 64 + x);
  return tiles;
}
