/** Questions que l'interface pose à la simulation. Aucune de ces fonctions ne modifie l'état. */
import { FAVOR, FIRE, WALKERS } from '../data/balance';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { WAREHOUSE_BAY, type Good } from '../data/goods';
import { BEAUTY_FOR_VILLA, DECAY_DAYS, HOUSE_LEVELS, HOUSE_USE_PER_MONTH, UPGRADE_DAYS, type Need } from '../data/housing';
import { FLOOD_HANDS, PYRAMID_STAGES } from '../data/monument';
import { DAYS_PER_MONTH, MONTH_HARVEST } from '../data/time';
import { TRADE_GOODS } from '../data/trade';
import { dateOf, dayOfYear, daysBetween } from './calendar';
import { CELLS, eachCell } from './grid';
import { RoadSearch, landReach } from './path';
import { nextHarvest } from './systems/flood';
import { foodReserve } from './systems/goals';
import { beautyAt, missingFor, needMet, supportedLevel } from './systems/housing';
import { isOpen, roomFor, stored } from './systems/logistics';
import { STAGES } from './systems/monument';
import { monthlyOutput } from './systems/production';
import { warehouseStock } from './systems/trade';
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
    return { need, met, reason: met ? metReason(w, b, need) : diagnose(w, b, need) };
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

function metReason(w: World, b: Building, need: Need): Reason {
  const h = b.house!;
  if (need === 'food') return why('food.ok', { months: Math.round(foodMonths(b) * 10) / 10 });
  if (need === 'religion') return why('religion.ok', { days: daysBetween(h.priest, w.s.tick) });
  if (need === 'health') return why('health.ok', { days: daysBetween(h.healer, w.s.tick) });
  if (need === 'beauty') return why('beauty.ok', { now: beautyAt(w, b) });
  return why(`${need}.ok`);
}

/** Remonte la chaîne jusqu'à la vraie cause : route, marché, bras, stock, greniers. */
export function diagnose(w: World, b: Building, need: Need): Reason {
  if (need === 'water') return why('water.none', { radius: BUILDINGS.well.radius! });
  if (!w.roadsNear(b).length) return why('road.none', { reach: WALKERS.reach });
  const h = b.house!;
  switch (need) {
    case 'food':
      return diagnoseMarket(w, b);
    case 'variety':
      return why(h.fish > 0 ? 'variety.grain' : 'variety.fish');
    case 'religion':
      return diagnoseVisit(w, b, 'temple', 'religion', h.priest);
    case 'health':
      return diagnoseVisit(w, b, 'clinic', 'health', h.healer);
    case 'beauty':
      return why('beauty.none', { now: beautyAt(w, b), goal: BEAUTY_FOR_VILLA });
    default:
      return diagnoseWare(w, need);
  }
}

/** Poterie ou papyrus : le marchand va passer, ou la ville en use plus qu'elle n'en fabrique. */
function diagnoseWare(w: World, good: 'pottery' | 'papyrus'): Reason {
  if (warehouseStock(w, good) > 0 || w.s.buildings.some((c) => c.type === 'market' && c.stock![good] > 0)) return why(`${good}.market`);
  let make = 0;
  let use = 0;
  for (const c of w.s.buildings) {
    if (BUILDINGS[c.type].makes?.good === good) make += monthlyOutput(w, c);
    if (c.house && c.house.level >= (good === 'pottery' ? 4 : 6)) use += (c.house.pop * HOUSE_USE_PER_MONTH[good]) / 100;
  }
  return make > 0 && make < use ? why(`${good}.short`, { make: Math.round(make), use: Math.round(use) }) : why(`${good}.stock`);
}

/** Même recherche de cause pour les services rendus par un marcheur. */
function diagnoseVisit(w: World, b: Building, type: BuildingType, need: Need, last: number): Reason {
  const all = w.s.buildings.filter((c) => c.type === type);
  if (!all.length) return why(`${need}.building`);
  const range = BUILDINGS[type].range!;
  search.run(w.s.map.road, w.roadsNear(b), range);
  const close = all.filter((c) => search.nearest(w.roadsBeside(c)) >= 0);
  if (!close.length) return why(`${need}.far`, { range });
  if (close.every((c) => !isOpen(c))) return why(`${need}.idle`);
  return last < 0 ? why(`${need}.waiting`) : why(`${need}.slow`, { days: daysBetween(last, w.s.tick) });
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
  const full = w.s.buildings.filter((c) => c.type === 'granary' && stored(c) > 0);
  if (!full.length) return why('food.empty');
  // Distance du marché au grenier plein le plus proche.
  search.run(w.s.map.road, markets.flatMap((m) => w.roadsBeside(m)));
  const door = search.nearest(full.flatMap((c) => w.roadsBeside(c)));
  if (door < 0) return why('food.cutMarket');
  const steps = search.dist[door]!;
  return steps > 15 ? why('food.farGranary', { steps }) : why('food.onTheWay');
}

/** Habitants que ce marché doit nourrir : ceux à sa portée, partagés avec les autres marchés ouverts. */
export function marketLoad(w: World, b: Building): number {
  const share = new Map<Building, number>();
  let mine: Building[] = [];
  for (const m of w.s.buildings) {
    if (m.type !== 'market' || (m !== b && !isOpen(m))) continue;
    const { houses } = coverage(w, 'market', m.x, m.y);
    if (m === b) mine = houses;
    for (const h of houses) share.set(h, (share.get(h) ?? 0) + 1);
  }
  return Math.round(mine.reduce((sum, h) => sum + h.house!.pop / share.get(h)!, 0));
}

/** Cause la plus fréquente d'un manque, sur un échantillon de maisons. */
function mainReason(w: World, homes: readonly Building[], need: Need): Reason | null {
  const seen = new Map<string, { reason: Reason; count: number }>();
  for (const b of homes.slice(0, 8)) {
    const reason = diagnose(w, b, need);
    const entry = seen.get(reason.key);
    if (entry) entry.count++;
    else seen.set(reason.key, { reason, count: 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count)[0]?.reason ?? null;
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

/** Maisons que ces constructions rendraient inaccessibles à pied, parmi les nouvelles et les anciennes. */
export function wouldStrand(w: World, type: BuildingType, spots: readonly (readonly [number, number])[]): number {
  const { size } = BUILDINGS[type];
  const taken = new Uint8Array(CELLS);
  for (const [x, y] of spots) eachCell(x, y, size, (t) => {
    taken[t] = 1;
  });
  const reach = landReach((t) => !taken[t] && w.walkable(t), w.s.map.entry);
  const shut = (x: number, y: number, s: number): boolean => {
    let open = false;
    eachCell(x - 1, y - 1, s + 2, (t) => {
      if (reach[t]) open = true;
    });
    return !open;
  };
  const fresh = type === 'house' ? spots.filter(([x, y]) => shut(x, y, size)).length : 0;
  return fresh + w.s.buildings.filter((b) => b.house && w.canReach(b) && shut(b.x, b.y, 2)).length;
}

export interface FoodOutlook {
  reserve: number;
  capacity: number;
  /** Consommation par mois de toute la ville. */
  perMonth: number;
  /** Mois de réserve, Infinity si personne ne mange. */
  months: number;
  /** Prochaine récolte attendue avec les effectifs actuels, et mois avant qu'elle arrive. */
  harvest: number;
  monthsToHarvest: number;
  /** Grain déjà moissonné, que les porteurs rentrent. */
  fields: number;
}

export function foodOutlook(w: World): FoodOutlook {
  let capacity = 0;
  let harvest = 0;
  let fields = 0;
  for (const b of w.s.buildings) {
    if (b.type === 'granary') capacity += BUILDINGS.granary.capacity!;
    if (!b.farm) continue;
    harvest += nextHarvest(w, b);
    fields += b.stock!.grain;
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
    fields,
  };
}

/** Bâtiments qui acceptent chaque bien. */
const TAKERS: Record<Good, readonly BuildingType[]> = {
  grain: ['granary'], fish: ['granary'], clay: ['potter', 'warehouse'], pottery: ['warehouse'], papyrus: ['warehouse'], stone: ['pyramid', 'warehouse'],
};

/** Peut-on livrer ce que ce bâtiment a produit ? `none` : personne n'en veut, `cut` : aucune route n'y mène, `full` : plus de place. */
export type Delivery = 'ok' | 'none' | 'cut' | 'full';

export function deliveryState(w: World, b: Building): Delivery {
  const good: Good | undefined = b.farm ? 'grain' : BUILDINGS[b.type].makes?.good;
  if (!good) return 'ok';
  const takers = w.s.buildings.filter((c) => TAKERS[good].includes(c.type) && !(c.site && c.site.stage >= STAGES));
  if (!takers.length) return 'none';
  search.run(w.s.map.road, w.roadsBeside(b));
  const linked = takers.filter((c) => search.nearest(w.roadsBeside(c)) >= 0);
  if (!linked.length) return 'cut';
  return linked.some((c) => roomFor(w, c, good) > 0) ? 'ok' : 'full';
}

export interface FoodMonth {
  /** Mois de l'année, de 1 à 12. */
  month: number;
  /** Réserve attendue à la fin du mois. */
  reserve: number;
  /** Grain qui arrive dans les greniers ce mois-là, et vrai si c'est une nouvelle moisson. */
  harvest: number;
  reaped: boolean;
  /** Nourriture qui manquera ce mois-là. */
  missing: number;
}

/** Réserves des douze prochains mois si rien ne change. */
export function foodForecast(w: World): FoodMonth[] {
  const f = foodOutlook(w);
  const start = dateOf(w.s.tick).month;
  let fish = 0;
  for (const b of w.s.buildings) if (b.type === 'fishery') fish += monthlyOutput(w, b);
  let reserve = f.reserve;
  const months: FoodMonth[] = [];
  for (let i = 0; i < 12; i++) {
    const month = ((start - 1 + i) % 12) + 1;
    // Pendant le mois de la moisson, le grain coupé est aux champs : la suivante est à un an d'ici.
    const reaped = month === MONTH_HARVEST && i > 0;
    const harvest = reaped ? f.harvest : i === 0 ? f.fields : 0;
    const wanted = reserve + harvest + fish - f.perMonth;
    reserve = Math.min(Math.max(0, wanted), Math.max(f.capacity, reserve));
    months.push({ month, reserve: Math.round(reserve), harvest: Math.round(harvest), reaped, missing: Math.round(Math.max(0, -wanted)) });
  }
  return months;
}

/** Mois avant que les greniers soient vides, s'ils le sont avant la prochaine moisson, et mois avant celle-ci. */
export function foodGap(months: readonly FoodMonth[]): { empty: number; wait: number } | null {
  const empty = months.findIndex((m) => m.missing > 0);
  if (empty < 0) return null;
  const reaped = months.findIndex((m) => m.reaped);
  // Au mois de la moisson, la suivante tombe juste au-delà des douze mois prévus.
  const wait = reaped < 0 ? months.length : reaped;
  return empty < wait ? { empty, wait } : null;
}

export interface SiteOutlook {
  /** Pierre qui manque encore, stocks déduits, et pierre taillée chaque mois. */
  stone: number;
  perMonth: number;
  /** Mois avant la fin au rythme actuel. Infinity si rien n'avance. */
  months: number;
  /** Ce qui retient le plus le chantier : trop peu de pierre, des carrières sans bras, ou le chantier sans bras. */
  brake: 'stone' | 'quarry' | 'hands';
}

/** Reste à faire de la pyramide, avec la pierre et les bras d'aujourd'hui, crues comprises. */
export function siteOutlook(w: World, b: Building): SiteOutlook {
  const site = b.site!;
  let stone = -site.used - b.stock!.stone - warehouseStock(w, 'stone');
  let work = -site.work;
  for (const s of PYRAMID_STAGES.slice(site.stage)) {
    stone += s.stone;
    work += s.work;
  }
  stone = Math.max(0, stone);
  let perMonth = 0;
  let farmers = 0;
  let cutters = 0;
  let posts = 0;
  for (const c of w.s.buildings) {
    if (c.type === 'quarry') {
      perMonth += monthlyOutput(w, c);
      cutters += c.workers;
      posts += BUILDINGS.quarry.workers;
    }
    if (c.type === 'farm') farmers += c.workers;
  }
  // Un tiers de l'année, la crue libère une partie des paysans.
  const hands = b.active ? b.workers + (farmers * FLOOD_HANDS) / 300 : 0;
  const forStone = stone > 0 ? stone / perMonth : 0;
  const forHands = work > 0 ? work / (hands * DAYS_PER_MONTH) : 0;
  return { stone: Math.round(stone), perMonth: Math.round(perMonth), months: Math.ceil(Math.max(forStone, forHands)), brake: forStone <= forHands ? 'hands' : cutters < posts * 0.6 ? 'quarry' : 'stone' };
}

export interface Issue {
  key: string;
  kind: 'bad' | 'warn';
  params: Record<string, string | number>;
  /** Endroit à montrer, -1 si aucun. */
  tile: number;
}

/** Ce qui demande l'attention du joueur, le plus grave d'abord. */
export function cityIssues(w: World): Issue[] {
  const { s } = w;
  const issues: Issue[] = [];
  const spot = (b: Building | undefined): number => (b ? b.y * 64 + b.x : -1);
  const add = (kind: Issue['kind'], key: string, list: Building[], params: Issue['params'] = {}): void => {
    if (list.length) issues.push({ kind, key, params: { count: list.length, ...params }, tile: spot(list[0]) });
  };
  const homes = s.buildings.filter((b) => b.house && b.house.pop > 0);
  const works = s.buildings.filter((b) => BUILDINGS[b.type].workers > 0);
  const food = foodOutlook(w);
  const relying = homes.some((b) => b.house!.level >= 3);

  add('bad', 'burning', s.buildings.filter((b) => b.burning > 0));
  add('bad', 'sick', homes.filter((b) => b.house!.sick > 0));
  const hungry = homes.filter((b) => b.house!.level >= 3 && b.house!.grain + b.house!.fish <= 0);
  const cause = mainReason(w, hungry, 'food');
  add('bad', 'hungry', hungry, { ...cause?.params, why: cause?.key ?? '' });
  // Une ligne par cause de recul, avec la raison la plus fréquente. L'eau et la nourriture ont déjà la leur.
  const sinking = new Map<Need, Building[]>();
  for (const b of homes) {
    if (b.house!.down < 1) continue;
    const need = missingFor(w, b, b.house!.level);
    if (need && need !== 'water' && need !== 'food') sinking.set(need, [...(sinking.get(need) ?? []), b]);
  }
  for (const [need, list] of sinking) {
    const reason = mainReason(w, list, need);
    add('warn', `lack.${need}`, list, { ...reason?.params, why: reason?.key ?? '' });
  }
  const gap = relying ? foodGap(foodForecast(w)) : null;
  if (gap) issues.push({ kind: gap.empty < 1 ? 'bad' : 'warn', key: 'shortage', params: { months: gap.empty, wait: gap.wait }, tile: -1 });
  if (s.money < 0) issues.push({ kind: 'bad', key: 'debt', params: { days: s.debtDays }, tile: -1 });
  add('warn', 'noRoad', s.buildings.filter((b) => BUILDINGS[b.type].needsRoad && !w.roadsBeside(b).length));
  const makers = s.buildings.filter((b) => (b.farm || BUILDINGS[b.type].makes) && w.roadsBeside(b).length > 0);
  add('bad', 'cutOff', makers.filter((b) => deliveryState(w, b) === 'cut'));
  add('warn', 'noTaker', makers.filter((b) => deliveryState(w, b) === 'none'));
  add('warn', 'shutIn', s.buildings.filter((b) => b.house && !w.canReach(b)));
  add('warn', 'houseNoRoad', homes.filter((b) => !w.roadsNear(b).length));
  add('warn', 'noWater', homes.filter((b) => !w.hasWater(b)));
  add('warn', 'idle', works.filter((b) => b.active && b.workers === 0 && w.roadsBeside(b).length > 0 && !(b.site && b.site.stage >= STAGES)));
  if (s.stats.jobs > s.stats.employed) issues.push({ kind: 'warn', key: 'jobs', params: { count: s.stats.jobs - s.stats.employed }, tile: -1 });
  const spare = food.capacity - food.reserve + food.perMonth * food.monthsToHarvest;
  if (food.harvest > 0 && food.monthsToHarvest <= 5 && food.harvest > spare) issues.push({ kind: 'warn', key: 'granaryRoom', params: { extra: Math.round(food.harvest - spare) }, tile: -1 });
  add('warn', 'fireRisk', s.buildings.filter((b) => b.fire > FIRE.danger));
  add('warn', 'noClay', s.buildings.filter((b) => b.type === 'potter' && b.workers > 0 && b.stock!.clay < 2));
  add('warn', 'bayFull', s.buildings.filter((b) => b.type === 'warehouse' && TRADE_GOODS.some((g) => b.stock![g] >= WAREHOUSE_BAY)));
  if (w.def.unlocked.includes('temple') && s.favor < 35 && s.stats.population >= FAVOR.noticed) issues.push({ kind: 'warn', key: 'favor', params: {}, tile: -1 });
  return issues.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'bad' ? -1 : 1));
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
