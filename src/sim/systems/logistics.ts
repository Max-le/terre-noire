import { WALKERS } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { LOAD, MARKET_GOODS, type Good } from '../../data/goods';
import type { Building, Walker } from '../types';
import type { World } from '../world';

/** Total stocké dans un bâtiment. */
export function stored(b: Building): number {
  const s = b.stock;
  return s ? s.grain + s.fish + s.clay + s.pottery + s.stone + s.papyrus : 0;
}

/** Quantité déjà en route vers ce bâtiment. */
function inbound(w: World, id: number, good?: Good): number {
  let sum = 0;
  for (const a of w.s.walkers) {
    if (a.target === id && a.phase === 'out' && a.amount > 0 && a.id > 0 && (!good || a.good === good)) sum += a.amount;
  }
  return sum;
}

/** Un bâtiment travaille s'il a au moins une personne à son poste. */
export const isOpen = (b: Building): boolean => b.active && b.workers > 0 && !b.burning;

/** Place libre pour ce bien, livraisons en route déduites. */
export function roomFor(w: World, b: Building, good: Good): number {
  if (!isOpen(b)) return 0;
  const def = BUILDINGS[b.type];
  if (b.type === 'granary') {
    return good === 'grain' || good === 'fish' ? def.capacity! - stored(b) - inbound(w, b.id) : 0;
  }
  return 0;
}

/** Envoie des porteurs livrer ce que le bâtiment a produit. */
export function sendPorters(w: World, b: Building, good: Good): void {
  const have = b.stock![good];
  if (have <= 0 || w.crew(b.id, 'porter') >= WALKERS.porters) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;
  w.search.run(w.s.map.road, starts);
  let best: Building | undefined;
  let bestTile = -1;
  let bestDist = Infinity;
  for (const c of w.s.buildings) {
    if (c === b || c.type !== 'granary') continue;
    if (roomFor(w, c, good) <= 0) continue;
    const t = w.search.nearest(w.roadsBeside(c));
    if (t >= 0 && w.search.dist[t]! < bestDist) {
      best = c;
      bestTile = t;
      bestDist = w.search.dist[t]!;
    }
  }
  if (!best) return;
  const amount = Math.min(have, LOAD[good], roomFor(w, best, good));
  b.stock![good] -= amount;
  w.spawn('porter', w.search.pathTo(bestTile), b.id, best.id, { good, amount });
}

/** Le marché envoie un acheteur chercher le bien qui lui manque le plus. */
export function sendBuyer(w: World, b: Building): void {
  if (!isOpen(b) || w.crew(b.id, 'buyer') > 0) return;
  const starts = w.roadsBeside(b);
  if (!starts.length) return;
  const share = BUILDINGS.market.capacity!;
  let searched = false;
  const wanted = MARKET_GOODS.filter((g) => b.stock![g] <= share / 2).sort((p, q) => b.stock![p] - b.stock![q]);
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
      const def = BUILDINGS[target.type];
      const room = Math.max(0, (def.capacity ?? 0) - stored(target));
      const given = Math.min(room, a.amount);
      target.stock[a.good] += given;
      a.amount -= given;
    } else {
      const want = BUILDINGS.market.capacity! - (home?.stock?.[a.good] ?? 0);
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
