import { WALKERS } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { LOAD, MARKET_GOODS, MARKET_STOCK, WAREHOUSE_BAY, type Good } from '../../data/goods';
import { TRADE_GOODS } from '../../data/trade';
import type { Building, Walker } from '../types';
import type { World } from '../world';
import { siteRoom } from './monument';
import { INPUT_LIMIT } from './production';

/** Total stocké dans un bâtiment. */
export function stored(b: Building): number {
  const s = b.stock;
  return s ? s.grain + s.fish + s.clay + s.pottery + s.stone + s.papyrus : 0;
}

/** Quantité déjà en route vers ce bâtiment. */
export function inbound(w: World, id: number, good?: Good): number {
  let sum = 0;
  for (const a of w.s.walkers) {
    if (a.target === id && a.kind === 'porter' && a.phase === 'out' && a.id > 0 && (!good || a.good === good)) sum += a.amount;
  }
  return sum;
}

/** Un bâtiment travaille s'il a au moins une personne à son poste. */
export const isOpen = (b: Building): boolean => b.active && b.workers > 0 && !b.burning;

const isFood = (good: Good): boolean => good === 'grain' || good === 'fish';
const isStored = (good: Good): boolean => (TRADE_GOODS as readonly Good[]).includes(good);

/** Place libre dans la réserve de ce bien d'un entrepôt, livraisons en route déduites. */
export const bayRoom = (w: World, b: Building, good: Good): number =>
  isStored(good) ? WAREHOUSE_BAY - b.stock![good] - inbound(w, b.id, good) : 0;

/** Place libre pour ce bien, livraisons en route déduites. */
export function roomFor(w: World, b: Building, good: Good): number {
  if (b.site) return good === 'stone' ? siteRoom(w, b) : 0;
  if (!isOpen(b)) return 0;
  switch (b.type) {
    case 'granary':
      return isFood(good) ? BUILDINGS.granary.capacity! - stored(b) - inbound(w, b.id) : 0;
    case 'warehouse':
      return bayRoom(w, b, good);
    case 'potter':
      return good === 'clay' ? INPUT_LIMIT - b.stock!.clay - inbound(w, b.id, 'clay') : 0;
    default:
      return 0;
  }
}

/** Les chantiers et les ateliers passent avant les réserves. */
const rank = (b: Building): number => (b.type === 'warehouse' || b.type === 'granary' ? 1 : 0);

/** Envoie un porteur livrer un bien. `usersOnly` : ne pas viser les réserves. */
export function sendPorters(w: World, b: Building, good: Good, usersOnly = false): void {
  const have = b.stock![good];
  if (have <= 0 || w.crew(b.id, 'porter') >= WALKERS.porters) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;
  let searched = false;
  let best: Building | undefined;
  let bestTile = -1;
  let bestScore = Infinity;
  for (const c of w.s.buildings) {
    if (c === b || (usersOnly && rank(c) > 0) || roomFor(w, c, good) <= 0) continue;
    if (!searched) {
      w.search.run(w.s.map.road, starts);
      searched = true;
    }
    const t = w.search.nearest(w.roadsBeside(c));
    if (t < 0) continue;
    const score = rank(c) * 10_000 + w.search.dist[t]!;
    if (score < bestScore) {
      best = c;
      bestTile = t;
      bestScore = score;
    }
  }
  if (!best) return;
  const amount = Math.min(have, LOAD[good], roomFor(w, best, good));
  b.stock![good] -= amount;
  w.spawn('porter', w.search.pathTo(bestTile), b.id, best.id, { good, amount });
}

/** L'entrepôt ravitaille les ateliers et le chantier. */
export function warehouseDay(w: World, b: Building): void {
  if (!isOpen(b)) return;
  sendPorters(w, b, 'stone', true);
  sendPorters(w, b, 'clay', true);
}

/** Ce qu'un acheteur de ce marché, déjà parti ou sur le retour, va rapporter. */
function expected(w: World, b: Building, good: Good): number {
  let sum = 0;
  for (const a of w.s.walkers) if (a.home === b.id && a.kind === 'buyer' && a.good === good && a.id > 0) sum += a.phase === 'out' ? LOAD[good] : a.amount;
  return sum;
}

/** Le marché envoie un acheteur chercher le bien qui lui manque le plus. Le second part si le premier ne suffira pas. */
export function sendBuyer(w: World, b: Building): void {
  if (!isOpen(b) || w.crew(b.id, 'buyer') >= WALKERS.buyers) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;
  let searched = false;
  const fill = (g: (typeof MARKET_GOODS)[number]): number => (b.stock![g] + expected(w, b, g)) / MARKET_STOCK[g];
  const wanted = MARKET_GOODS.filter((g) => fill(g) <= 0.5).sort((p, q) => fill(p) - fill(q));
  for (const good of wanted) {
    if (!searched) {
      w.search.run(w.s.map.road, starts);
      searched = true;
    }
    let best: Building | undefined;
    let bestTile = -1;
    let bestDist = Infinity;
    for (const c of w.s.buildings) {
      if ((c.type !== 'granary' && c.type !== 'warehouse') || !isOpen(c) || c.stock![good] <= 0) continue;
      const t = w.search.nearest(w.roadsBeside(c));
      if (t >= 0 && w.search.dist[t]! < bestDist) {
        best = c;
        bestTile = t;
        bestDist = w.search.dist[t]!;
      }
    }
    if (best) {
      w.spawn('buyer', w.search.pathTo(bestTile), b.id, best.id, { good });
      return;
    }
  }
}

/** Arrivée d'un porteur ou d'un acheteur au bout de son chemin. */
export function carrierArrives(w: World, a: Walker): void {
  const home = w.get(a.home);
  if (a.phase === 'back') {
    if (home?.stock && a.good && a.amount > 0) home.stock[a.good] += a.amount;
    w.dismiss(a);
    return;
  }
  const target = w.get(a.target);
  if (target?.stock && a.good) {
    if (a.kind === 'porter') {
      // La place calculée déduit déjà cette livraison : on la rajoute.
      const given = Math.max(0, Math.min(roomFor(w, target, a.good) + a.amount, a.amount));
      target.stock[a.good] += given;
      a.amount -= given;
    } else {
      const want = MARKET_STOCK[a.good as (typeof MARKET_GOODS)[number]] - (home?.stock?.[a.good] ?? 0);
      const taken = Math.max(0, Math.min(want, LOAD[a.good], target.stock[a.good]));
      target.stock[a.good] -= taken;
      a.amount = taken;
    }
  }
  goHome(w, a);
}

/** Renvoie un marcheur chez lui par la route la plus courte. Sinon, il disparaît. */
export function goHome(w: World, a: Walker): void {
  const home = w.get(a.home);
  if (!home) return w.dismiss(a);
  w.search.run(w.s.map.road, [a.tile]);
  const t = w.search.nearest(w.roadsBeside(home));
  if (t < 0) {
    // Plus de route : la charge revient au bâtiment plutôt que de se perdre.
    if (home.stock && a.good && a.amount > 0) home.stock[a.good] += a.amount;
    return w.dismiss(a);
  }
  a.phase = 'back';
  a.target = 0;
  a.path = w.search.pathTo(t).slice(1);
}
