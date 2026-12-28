import { FIRE, ILLNESS } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { DAYS_PER_MONTH } from '../../data/time';
import { distToSquare } from '../grid';
import { chance } from '../rng';
import type { Building } from '../types';
import type { World } from '../world';
import { needMet } from './housing';
import { leaveCity } from './population';

/** Deux bâtiments sont voisins si moins de `d` cases les séparent. */
function near(a: Building, b: Building, d: number): boolean {
  const size = BUILDINGS[a.type].size;
  const other = BUILDINGS[b.type].size;
  const cx = Math.max(a.x, Math.min(b.x + (other >> 1), a.x + size - 1));
  const cy = Math.max(a.y, Math.min(b.y + (other >> 1), a.y + size - 1));
  return distToSquare(cx, cy, b.x, b.y, other) <= d;
}

export function fireDay(w: World, b: Building): void {
  if (!w.def.hazards) return;
  if (b.burning > 0) {
    b.burning--;
    if (b.burning === 0) return burnDown(w, b);
    if (chance(w.s, FIRE.buckets, 1000)) return putOut(w, b);
    if (chance(w.s, FIRE.spread, 1000)) {
      const next = w.s.buildings.find((c) => c !== b && !c.burning && BUILDINGS[c.type].fire > 0 && near(b, c, 1));
      if (next) ignite(w, next);
    }
    return;
  }
  const risk = BUILDINGS[b.type].fire;
  if (!risk || (b.house && b.house.pop <= 0)) return;
  b.fire = Math.min(100, b.fire + risk / DAYS_PER_MONTH);
  if (b.fire > FIRE.danger && chance(w.s, Math.round(b.fire - FIRE.danger), FIRE.odds)) ignite(w, b);
}

export function ignite(w: World, b: Building): void {
  b.burning = FIRE.days;
  w.log('bad', 'fire.start', { type: b.type }, b.y * 64 + b.x);
}

/** Le garde arrive à temps : le bâtiment est sauvé. */
export function putOut(w: World, b: Building): void {
  b.burning = 0;
  b.fire = 0;
  w.log('good', 'fire.out', { type: b.type }, b.y * 64 + b.x);
}

function burnDown(w: World, b: Building): void {
  const { x, y, type } = b;
  if (b.house && b.house.pop > 0) leaveCity(w, b, b.house.pop);
  w.removeBuilding(b);
  const size = BUILDINGS[type].size;
  for (let cy = y; cy < y + size; cy++) for (let cx = x; cx < x + size; cx++) w.addBuilding('ruin', cx, cy);
  w.log('bad', 'fire.ruin', { type }, y * 64 + x);
}

export function illnessDay(w: World, b: Building): void {
  const h = b.house!;
  if (!w.def.hazards || h.pop <= 0) return;
  if (h.sick > 0) {
    h.sick--;
    if (h.pop > 1 && chance(w.s, ILLNESS.deaths, 1000)) {
      h.pop--;
      w.s.stats.deaths++;
    }
    if (h.sick === 0) h.illness = 30;
    return;
  }
  let change: number = ILLNESS.base;
  if (!needMet(w, b, 'water')) change += ILLNESS.noWater;
  if (!needMet(w, b, 'food')) change += ILLNESS.hungry;
  if (needMet(w, b, 'health')) change -= ILLNESS.healed;
  h.illness = Math.max(0, Math.min(100, h.illness + change));
  if (h.illness > ILLNESS.danger && chance(w.s, Math.round(h.illness - ILLNESS.danger), ILLNESS.odds)) {
    h.sick = ILLNESS.days;
    w.logEvery(30, 'bad', 'illness.start', {}, b.y * 64 + b.x);
    for (const c of w.s.buildings) {
      if (c !== b && c.house && c.house.pop > 0 && near(b, c, 3)) c.house.illness = Math.min(100, c.house.illness + ILLNESS.contagion);
    }
  }
}
