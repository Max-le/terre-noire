import { WALKERS } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { MARKET_GOODS } from '../../data/goods';
import { HOUSE_STOCK_MONTHS, HOUSE_USE_PER_MONTH } from '../../data/housing';
import { TICKS_PER_DAY } from '../../data/time';
import type { Building, ServiceKind, Walker } from '../types';
import type { World } from '../world';
import { goHome, stored } from './logistics';

/** Métier de service de chaque type de bâtiment. */
export const SERVICE_OF: Partial<Record<Building['type'], ServiceKind>> = {
  market: 'seller',
  temple: 'priest',
  clinic: 'healer',
  taxoffice: 'scribe',
  firehouse: 'warden',
};

/** Tick du dernier passage de ce service dans une maison. */
const lastVisit = (b: Building, kind: ServiceKind): number => (kind === 'warden' ? -1 : b.house![kind]);

/** Un marcheur de ce métier a-t-il quelque chose à faire ici ? */
function wantsVisit(b: Building, kind: ServiceKind): boolean {
  return kind !== 'warden' && !!b.house && b.house.pop > 0;
}

/** Prépare la prochaine tournée quand l'équipe est reposée. */
export function serviceDay(w: World, b: Building): void {
  const kind = SERVICE_OF[b.type];
  if (!kind || !b.active || b.workers <= 0 || b.burning) return;
  if (w.crew(b.id, kind) > 0) return;
  // Une équipe incomplète met plus longtemps à repartir.
  b.work += b.workers / BUILDINGS[b.type].workers;
  if (b.work < WALKERS.restDays) return;
  if (kind === 'seller' && stored(b) <= 0) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;

  const range = BUILDINGS[b.type].range!;
  w.search.run(w.s.map.road, starts, range);
  let best = -1;
  let bestAge = -1;
  for (const c of w.s.buildings) {
    if (!wantsVisit(c, kind)) continue;
    const t = w.search.nearest(w.roadsNear(c));
    if (t < 0) continue;
    const last = lastVisit(c, kind);
    const age = last < 0 ? Infinity : w.s.tick - last;
    if (age > bestAge || (age === bestAge && w.search.dist[t]! < w.search.dist[best]!)) {
      best = t;
      bestAge = age;
    }
  }
  if (best < 0) return;
  b.work = 0;
  const a = w.spawn(kind, w.search.pathTo(best), b.id, 0);
  serveAround(w, a);
}

/** En bout de chemin : la maison la plus proche pas encore servie, sinon retour. */
export function serviceArrives(w: World, a: Walker): void {
  const home = w.get(a.home);
  if (a.phase === 'back' || !home) return w.dismiss(a);
  const kind = a.kind as ServiceKind;
  if (kind === 'seller' && stored(home) <= 0) return goHome(w, a);
  const range = BUILDINGS[home.type].range!;
  const budget = range * WALKERS.budgetFactor;
  w.searchHome.run(w.s.map.road, w.roadsBeside(home), range);
  w.search.run(w.s.map.road, [a.tile], budget - a.walked);
  let best = -1;
  for (const c of w.s.buildings) {
    if (!wantsVisit(c, kind) || lastVisit(c, kind) >= a.since) continue;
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
    if (kind === 'seller') sellTo(home, c, w.s.tick);
  }
}

function sellTo(market: Building, house: Building, tick: number): void {
  const h = house.house!;
  let sold = false;
  for (const good of MARKET_GOODS) {
    const have = market.stock![good];
    if (have <= 0) continue;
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

/** Durée d'un pas de tournée, en jours. Sert aux estimations affichées. */
export const DAYS_PER_STEP = WALKERS.ticksPerTile / TICKS_PER_DAY;
