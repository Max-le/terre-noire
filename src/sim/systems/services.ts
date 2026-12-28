import { WALKERS } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { MARKET_GOODS, type MarketGood } from '../../data/goods';
import { HOUSE_STOCK_MONTHS, HOUSE_USE_PER_MONTH } from '../../data/housing';
import type { Building, HouseState, ServiceKind, Walker } from '../types';
import type { World } from '../world';
import { putOut } from './hazards';
import { goHome, isOpen, stored } from './logistics';

/** Métier de service de chaque type de bâtiment. */
export const SERVICE_OF: Partial<Record<Building['type'], ServiceKind>> = {
  market: 'seller',
  temple: 'priest',
  clinic: 'healer',
  taxoffice: 'scribe',
  firehouse: 'warden',
};

/** Risque de feu à partir duquel la ronde s'arrête devant un bâtiment. */
const FIRE_CHECK = 6;

/** Un marcheur de ce métier a-t-il quelque chose à faire ici ? */
function wantsVisit(b: Building, kind: ServiceKind): boolean {
  if (kind === 'warden') return b.burning > 0 || b.fire >= FIRE_CHECK;
  return !!b.house && b.house.pop > 0 && !b.burning;
}

/** Plus la valeur est grande, plus le bâtiment attend sa visite. */
function urgency(w: World, b: Building, kind: ServiceKind): number {
  if (kind === 'warden') return b.fire;
  if (kind === 'healer' && b.house!.sick > 0) return Infinity;
  const last = b.house![kind];
  return last < 0 ? 1e9 : w.s.tick - last;
}

/** Ce bâtiment a-t-il déjà été servi pendant cette tournée ? */
const servedSince = (b: Building, kind: ServiceKind, tick: number): boolean =>
  kind === 'warden' ? b.fire < FIRE_CHECK : b.house![kind] >= tick;

/** Bâtiments vers lesquels un collègue du même métier marche déjà : chacun prend un autre bout de la ville. */
function claimed(w: World, kind: ServiceKind): Set<Building> {
  const taken = new Set<Building>();
  for (const a of w.s.walkers) {
    if (a.kind !== kind || a.phase !== 'out' || a.id < 0) continue;
    const end = a.path.length ? a.path[a.path.length - 1]! : a.tile;
    for (const c of w.buildingsNear(end)) taken.add(c);
  }
  return taken;
}

/** Prépare la prochaine tournée quand l'équipe est reposée. */
export function serviceDay(w: World, b: Building): void {
  const kind = SERVICE_OF[b.type];
  if (!kind || !isOpen(b)) return;
  if (kind === 'warden' && answerFire(w, b)) return;
  if (w.crew(b.id, kind) > 0) return;
  // Une équipe incomplète met plus longtemps à repartir.
  b.work += b.workers / BUILDINGS[b.type].workers;
  if (b.work < WALKERS.restDays) return;
  if (kind === 'seller' && stored(b) <= 0) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;

  w.search.run(w.s.map.road, starts, BUILDINGS[b.type].range!);
  let best = -1;
  let most = -1;
  const taken = claimed(w, kind);
  for (const c of w.s.buildings) {
    if (!wantsVisit(c, kind) || taken.has(c)) continue;
    const t = w.search.nearest(w.roadsNear(c));
    if (t < 0) continue;
    const u = urgency(w, c, kind);
    if (u > most || (u === most && w.search.dist[t]! < w.search.dist[best]!)) {
      best = t;
      most = u;
    }
  }
  if (best < 0) return;
  b.work = 0;
  const a = w.spawn(kind, w.search.pathTo(best), b.id, 0);
  serveAround(w, a);
}

/** Un feu à portée : un garde part tout droit, même si une ronde est en cours. */
function answerFire(w: World, b: Building): boolean {
  if (w.crew(b.id, 'warden') >= 2) return false;
  const fires = w.s.buildings.filter((c) => c.burning > 0 && !w.s.walkers.some((a) => a.kind === 'warden' && a.target === c.id && a.id > 0));
  if (!fires.length) return false;
  w.search.run(w.s.map.road, w.roadsBeside(b));
  let best: Building | undefined;
  let tile = -1;
  for (const c of fires) {
    const t = w.search.nearest(w.roadsNear(c));
    if (t >= 0 && (tile < 0 || w.search.dist[t]! < w.search.dist[tile]!)) {
      best = c;
      tile = t;
    }
  }
  if (!best) return false;
  w.spawn('warden', w.search.pathTo(tile), b.id, best.id);
  return true;
}

/** En bout de chemin : la visite la plus proche qui reste à faire, sinon retour. */
export function serviceArrives(w: World, a: Walker): void {
  const home = w.get(a.home);
  if (a.phase === 'back' || !home) return w.dismiss(a);
  const kind = a.kind as ServiceKind;
  if (a.target) {
    const fire = w.get(a.target);
    if (fire?.burning) putOut(w, fire);
    return goHome(w, a);
  }
  if (kind === 'seller' && stored(home) <= 0) return goHome(w, a);
  const range = BUILDINGS[home.type].range!;
  const budget = range * WALKERS.budgetFactor;
  w.searchHome.run(w.s.map.road, w.roadsBeside(home), range);
  w.search.run(w.s.map.road, [a.tile], budget - a.walked);
  let best = -1;
  const taken = claimed(w, kind);
  // Sa propre case d'arrivée ne compte pas : il vient d'y servir tout le monde.
  for (const c of w.s.buildings) {
    if (!wantsVisit(c, kind) || taken.has(c) || servedSince(c, kind, a.since)) continue;
    for (const t of w.roadsNear(c)) {
      if (!w.search.reached(t) || !w.searchHome.reached(t)) continue;
      if (a.walked + w.search.dist[t]! + w.searchHome.dist[t]! > budget) continue;
      if (best < 0 || w.search.dist[t]! < w.search.dist[best]!) best = t;
    }
  }
  if (best < 0 || best === a.tile) return goHome(w, a);
  a.path = w.search.pathTo(best).slice(1);
}

/** Sert tous les bâtiments à portée de la case où se trouve le marcheur. */
export function serveAround(w: World, a: Walker): void {
  const kind = a.kind as ServiceKind;
  const home = w.get(a.home);
  if (!home) return;
  for (const c of w.buildingsNear(a.tile)) {
    if (!wantsVisit(c, kind)) continue;
    const h = c.house;
    if (kind === 'warden') {
      if (c.burning) putOut(w, c);
      c.fire = 0;
    } else if (kind === 'seller') sellTo(home, c, w.s.tick);
    else {
      h![kind] = w.s.tick;
      if (kind === 'healer') cure(h!);
    }
  }
}

function cure(h: HouseState): void {
  h.illness = h.sick > 0 ? 10 : Math.max(0, h.illness - 35);
  h.sick = 0;
}

/** Une maison n'achète que ce que son niveau, ou le suivant, réclame. */
const buys = (level: number, good: MarketGood): boolean =>
  good === 'grain' || good === 'fish' ? true : good === 'pottery' ? level >= 4 : level >= 6;

function sellTo(market: Building, house: Building, tick: number): void {
  const h = house.house!;
  let sold = false;
  for (const good of MARKET_GOODS) {
    const have = market.stock![good];
    if (have <= 0 || !buys(h.level, good)) continue;
    const rate = good === 'grain' || good === 'fish' ? HOUSE_USE_PER_MONTH.food : HOUSE_USE_PER_MONTH[good];
    const target = Math.ceil((h.pop * rate * HOUSE_STOCK_MONTHS[good]) / 100);
    const amount = Math.min(have, target - h[good]);
    if (amount > 0) {
      market.stock![good] -= amount;
      h[good] += amount;
    }
    sold = true;
  }
  if (sold) h.seller = tick;
}
