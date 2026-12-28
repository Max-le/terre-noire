/** Questions que l'interface pose à la simulation. Aucune de ces fonctions ne modifie l'état. */
import { WALKERS } from '../data/balance';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { FOODS } from '../data/goods';
import { DECAY_DAYS, HOUSE_LEVELS, HOUSE_USE_PER_MONTH, UPGRADE_DAYS, type Need } from '../data/housing';
import { DAYS_PER_MONTH, MONTH_HARVEST } from '../data/time';
import { dateOf, dayOfYear, daysBetween } from './calendar';
import { CELLS, eachCell } from './grid';
import { RoadSearch } from './path';
import { harvestOf, projectedGrowth } from './systems/flood';
import { foodReserve } from './systems/goals';
import { missingFor, needMet, supportedLevel } from './systems/housing';
import { stored } from './systems/logistics';
import type { Building } from './types';
import type { World } from './world';

const search = new RoadSearch();

/** Pourquoi un besoin n'est pas satisfait. La clé renvoie à un texte. */
export interface Reason {
  key: string;
  params: Record<string, string | number>;
}
const why = (key: string, params: Record<string, string | number> = {}): Reason => ({ key, params });

export interface NeedStatus {
  need: Need;
  met: boolean;
  reason: Reason;
}

export interface HouseReport {
  level: number;
  /** Besoins du niveau actuel, puis du niveau suivant s'il existe. */
  current: NeedStatus[];
  next: NeedStatus[];
  /** Jours avant de monter ou de descendre, 0 si rien n'est en cours. */
  upIn: number;
  downIn: number;
  cause: Need | null;
  atTop: boolean;
}

export function houseReport(w: World, b: Building): HouseReport {
  const h = b.house!;
  const status = (need: Need): NeedStatus => {
    const met = needMet(w, b, need);
    return { need, met, reason: met ? metReason(b, need) : diagnose(w, b, need) };
  };
  const current: NeedStatus[] = [];
  for (let l = 1; l <= h.level; l++) for (const n of HOUSE_LEVELS[l]!.adds) current.push(status(n));
  const atTop = h.level >= w.def.maxHouse;
  const next = !atTop && h.level > 0 ? HOUSE_LEVELS[h.level + 1]!.adds.map(status) : [];
  const target = h.pop > 0 ? supportedLevel(w, b) : h.level;
  return {
    level: h.level,
    current,
    next,
    upIn: target > h.level ? Math.max(1, UPGRADE_DAYS - h.up) : 0,
    downIn: target < h.level ? Math.max(1, DECAY_DAYS - h.down) : 0,
    cause: target < h.level ? missingFor(w, b, h.level) : null,
    atTop,
  };
}

const foodMonths = (b: Building): number => {
  const h = b.house!;
  return h.pop > 0 ? ((h.grain + h.fish) * 100) / (h.pop * HOUSE_USE_PER_MONTH.food) : 0;
};

function metReason(b: Building, need: Need): Reason {
  if (need === 'food') return why('food.ok', { months: Math.round(foodMonths(b) * 10) / 10 });
  return why(`${need}.ok`);
}

/** Remonte la chaîne jusqu'à la vraie cause : route, marché, bras, stock, greniers. */
export function diagnose(w: World, b: Building, need: Need): Reason {
  if (need === 'water') return why('water.none', { radius: BUILDINGS.well.radius! });
  if (!w.roadsNear(b).length) return why('road.none', { reach: WALKERS.reach });
  if (need === 'food') return diagnoseMarket(w, b);
  return why(`${need}.none`);
}

function diagnoseMarket(w: World, b: Building): Reason {
  const range = BUILDINGS.market.range!;
  search.run(w.s.map.road, w.roadsNear(b), range);
  const all = w.s.buildings.filter((c) => c.type === 'market');
  const markets = all.filter((c) => search.nearest(w.roadsBeside(c)) >= 0);
  if (!all.length) return why('food.noMarket');
  if (!markets.length) return why('food.farMarket', { range });
  if (markets.every((m) => !m.active)) return why('food.pausedMarket');
  if (markets.every((m) => m.workers === 0)) return why('food.idleMarket');
  if (markets.some((m) => stored(m) > 0)) {
    const last = b.house!.seller;
    return last < 0 ? why('food.waiting') : why('food.slowMarket', { days: daysBetween(last, w.s.tick) });
  }
  if (!w.s.buildings.some((c) => c.type === 'granary')) return why('food.noGranary');
  if (foodReserve(w) <= 0) return why('food.empty');
  return why('food.onTheWay');
}

/** Maisons qu'un marcheur de ce type de bâtiment peut servir, et routes à sa portée. */
export function coverage(w: World, type: BuildingType, x: number, y: number): { roads: number[]; houses: Building[] } {
  const def = BUILDINGS[type];
  const starts: number[] = [];
  eachCell(x - 1, y - 1, def.size + 2, (t, cx, cy) => {
    const beside = (cx >= x && cx < x + def.size) || (cy >= y && cy < y + def.size);
    if (beside && w.s.map.road[t]) starts.push(t);
  });
  if (!starts.length || !def.range) return { roads: [], houses: [] };
  search.run(w.s.map.road, starts, def.range);
  const roads: number[] = [];
  for (let t = 0; t < CELLS; t++) if (w.s.map.road[t] && search.reached(t)) roads.push(t);
  const houses = w.s.buildings.filter((b) => b.house && search.nearest(w.roadsNear(b)) >= 0);
  return { roads, houses };
}

export interface FoodOutlook {
  reserve: number;
  capacity: number;
  /** Consommation par mois de toute la ville. */
  perMonth: number;
  /** Mois de réserve, Infinity si personne ne mange. */
  months: number;
  /** Récolte attendue avec les effectifs actuels, et mois avant qu'elle arrive. */
  harvest: number;
  monthsToHarvest: number;
}

export function foodOutlook(w: World): FoodOutlook {
  let capacity = 0;
  let harvest = 0;
  for (const b of w.s.buildings) {
    if (b.type === 'granary') capacity += BUILDINGS.granary.capacity!;
    if (b.farm) harvest += harvestOf(w, b, projectedGrowth(w, b)) + b.stock!.grain;
  }
  const reserve = foodReserve(w);
  const perMonth = Math.round((w.s.stats.population * HOUSE_USE_PER_MONTH.food) / 100);
  const day = dayOfYear(dateOf(w.s.tick));
  const harvestDay = (MONTH_HARVEST - 1) * DAYS_PER_MONTH;
  const wait = day <= harvestDay ? harvestDay - day : harvestDay - day + 360;
  return {
    reserve,
    capacity,
    perMonth,
    months: perMonth > 0 ? reserve / perMonth : Infinity,
    harvest,
    monthsToHarvest: wait / DAYS_PER_MONTH,
  };
}

/** Durée de la dernière tournée en cours, en jours, et maisons à portée. */
export function serviceReport(w: World, b: Building): { houses: number; people: number; away: boolean } {
  const { houses } = coverage(w, b.type, b.x, b.y);
  return {
    houses: houses.filter((h) => h.house!.pop > 0).length,
    people: houses.reduce((sum, h) => sum + h.house!.pop, 0),
    away: w.s.walkers.some((a) => a.home === b.id && a.kind !== 'buyer'),
  };
}

export const foodIn = (b: Building): number => FOODS.reduce((sum, f) => sum + b.stock![f], 0);
