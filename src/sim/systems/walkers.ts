import { WALKERS } from '../../data/balance';
import { CELLS } from '../grid';
import { randInt } from '../rng';
import type { Walker, WalkerKind } from '../types';
import type { World } from '../world';
import { carrierArrives, goHome } from './logistics';
import { caravanArrives, divertCaravan } from './palace';
import { serveAround, serviceArrives } from './services';
import { settlersArrive } from './population';

/** Ces marcheurs peuvent quitter la route. */
const OFF_ROAD: ReadonlySet<WalkerKind> = new Set<WalkerKind>(['settler', 'leaver', 'merchant']);
const SERVICE: ReadonlySet<WalkerKind> = new Set<WalkerKind>(['seller', 'priest', 'healer', 'scribe', 'warden']);

/** Ticks nécessaires pour traverser une case. */
export const paceOf = (kind: WalkerKind): number => (OFF_ROAD.has(kind) ? WALKERS.travelerTicksPerTile : WALKERS.ticksPerTile);

export function walkersTick(w: World): void {
  // La liste peut grandir pendant la boucle : les nouveaux venus bougent dès ce tick.
  const list = w.s.walkers;
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    if (a.id < 0) continue;
    if (a.next === a.tile) {
      advance(w, a);
      continue;
    }
    if (++a.step < paceOf(a.kind)) continue;
    a.step = 0;
    a.tile = a.next;
    a.walked++;
    if (SERVICE.has(a.kind)) serveAround(w, a);
    advance(w, a);
  }
  w.sweepWalkers();
}

/** Choisit la case suivante, ou déclenche l'arrivée en bout de chemin. */
function advance(w: World, a: Walker): void {
  if (a.path.length === 0) {
    a.next = a.tile;
    arrive(w, a);
    // Une nouvelle destination a pu être choisie : on repart sans attendre.
    if (a.id < 0 || a.path.length === 0) return;
  }
  const next = a.path[0]!;
  const open = OFF_ROAD.has(a.kind) ? w.walkable(next) : w.s.map.road[next] !== 0;
  if (!open) return blocked(w, a);
  a.path.shift();
  a.next = next;
}

function arrive(w: World, a: Walker): void {
  switch (a.kind) {
    case 'settler':
      return settlersArrive(w, a);
    case 'leaver':
      return w.dismiss(a);
    case 'porter':
    case 'buyer':
      return carrierArrives(w, a);
    case 'merchant':
      return caravanArrives(w, a);
    case 'stroller':
      return strollOn(w, a);
    default:
      return serviceArrives(w, a);
  }
}

/** Un passant repart vers une autre case de route, tirée au sort parmi les cases atteignables. */
function strollOn(w: World, a: Walker): void {
  const { road } = w.s.map;
  w.search.run(road, [a.tile], 60);
  for (let tries = 0; tries < 12; tries++) {
    const t = randInt(w.s, CELLS);
    if (!road[t] || t === a.tile || !w.search.reached(t)) continue;
    a.path = w.search.pathTo(t).slice(1);
    return;
  }
}

/** Le chemin est coupé : on en cherche un autre, sinon on rentre ou on disparaît. */
function blocked(w: World, a: Walker): void {
  a.path = [];
  if (a.kind === 'settler' || a.kind === 'leaver' || a.kind === 'merchant') {
    const path = w.landRoute(a);
    if (path) {
      a.path = path.slice(1);
      return;
    }
    if (a.kind === 'merchant' && a.phase === 'out') return divertCaravan(w, a);
    if (a.kind === 'settler') {
      const h = w.get(a.target)?.house;
      if (h) h.incoming = Math.max(0, h.incoming - a.amount);
    }
    return w.dismiss(a);
  }
  if (!w.s.map.road[a.tile]) {
    const home = w.get(a.home);
    if (home?.stock && a.good && a.amount > 0) home.stock[a.good] += a.amount;
    return w.dismiss(a);
  }
  goHome(w, a);
}
