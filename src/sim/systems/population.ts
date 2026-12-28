import { MIGRATION, WORKER_SHARE } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { HOUSE_LEVELS } from '../../data/housing';
import { landPath } from '../path';
import type { Building, Walker } from '../types';
import type { World } from '../world';

/** Un bâtiment peut-il employer du monde ? */
export const canHire = (w: World, b: Building): boolean =>
  b.active && !b.burning && BUILDINGS[b.type].workers > 0 && w.roadsBeside(b).length > 0;

/** Compte la population puis répartit les bras, famille de métiers par famille de métiers. */
export function laborDay(w: World): void {
  const { stats, laborOrder } = w.s;
  let population = 0;
  for (const b of w.s.buildings) if (b.house) population += b.house.pop;
  stats.population = population;
  stats.peak = Math.max(stats.peak, population);
  stats.workers = Math.floor((population * WORKER_SHARE) / 100);

  let free = stats.workers;
  stats.jobs = 0;
  for (const group of laborOrder) {
    const team = w.s.buildings.filter((b) => BUILDINGS[b.type].labor === group);
    const hiring = team.filter((b) => canHire(w, b));
    for (const b of team) b.workers = 0;
    const need = hiring.reduce((sum, b) => sum + BUILDINGS[b.type].workers, 0);
    stats.jobs += need;
    const given = Math.min(need, free);
    free -= given;
    let left = given;
    for (const b of hiring) {
      b.workers = Math.floor((BUILDINGS[b.type].workers * given) / need);
      left -= b.workers;
    }
    // Les bras restants vont aux plus anciens bâtiments.
    for (const b of hiring) {
      if (left <= 0) break;
      if (b.workers < BUILDINGS[b.type].workers) {
        b.workers++;
        left--;
      }
    }
  }
  stats.employed = stats.workers - free;
}

export interface MoraleFactor {
  key: 'base' | 'water' | 'food' | 'jobs' | 'debt';
  value: number;
}

/** Ce qui pousse le moral vers le haut ou vers le bas. La somme est la valeur visée. */
export function moraleFactors(w: World): MoraleFactor[] {
  const { stats } = w.s;
  let people = 0;
  let wet = 0;
  let fed = 0;
  for (const b of w.s.buildings) {
    const h = b.house;
    if (!h || h.pop <= 0) continue;
    people += h.pop;
    if (w.hasWater(b)) wet += h.pop;
    if (h.grain + h.fish > 0) fed += h.pop;
  }
  const factors: MoraleFactor[] = [{ key: 'base', value: 50 }];
  if (people > 0) {
    factors.push({ key: 'water', value: Math.round((10 * wet) / people) });
    factors.push({ key: 'food', value: Math.round((25 * fed) / people) });
  }
  const idle = stats.workers > 0 ? (stats.workers - stats.employed) / stats.workers : 0;
  if (stats.population >= 40 && idle > 0.25) factors.push({ key: 'jobs', value: -Math.round((idle - 0.25) * 30) });
  if (w.s.money < 0) factors.push({ key: 'debt', value: -10 });
  return factors;
}

export function moraleDay(w: World): void {
  const goal = Math.max(0, Math.min(100, moraleFactors(w).reduce((sum, f) => sum + f.value, 0)));
  if (w.s.morale < goal) w.s.morale++;
  else if (w.s.morale > goal) w.s.morale--;
}

const vacancy = (b: Building): number => {
  const h = b.house!;
  return HOUSE_LEVELS[h.level]!.capacity - h.pop - h.incoming;
};

export function migrationDay(w: World): void {
  const { s } = w;
  if (s.morale >= MIGRATION.arriveAbove) {
    if (s.arrivals < 0) s.arrivals = 0;
    s.arrivals = Math.min(MIGRATION.firstWave * 100, s.arrivals + Math.min(80, 20 + (s.morale - MIGRATION.arriveAbove) * 1.2));
    while (s.arrivals >= 100) {
      const house = roomiest(w);
      if (!house) break;
      s.arrivals -= 100;
      sendSettlers(w, house);
    }
  } else if (s.morale < MIGRATION.leaveBelow) {
    if (s.arrivals > 0) s.arrivals = 0;
    s.arrivals -= 25;
    if (s.arrivals <= -100) {
      s.arrivals += 100;
      const house = s.buildings.find((b) => b.house && b.house.pop > 0);
      if (house) {
        const n = Math.min(house.house!.pop, MIGRATION.group);
        house.house!.pop -= n;
        leaveCity(w, house, n);
        w.logEvery(30, 'bad', 'city.leaving');
      }
    }
  }
}

/** La maison la plus vide, la plus ancienne en cas d'égalité. */
function roomiest(w: World): Building | undefined {
  let best: Building | undefined;
  let bestShare = 0;
  for (const b of w.s.buildings) {
    if (!b.house || b.burning) continue;
    const share = vacancy(b) / HOUSE_LEVELS[b.house.level]!.capacity;
    if (share > bestShare) {
      best = b;
      bestShare = share;
    }
  }
  return best;
}

function sendSettlers(w: World, house: Building): void {
  const amount = Math.min(MIGRATION.group, vacancy(house));
  const path = landPath(w.walkable, w.s.map.road, w.s.map.entry, (t) => w.isBeside(house, t));
  if (!path) {
    w.logEvery(60, 'warn', 'house.unreachable', {}, house.y * 64 + house.x);
    return;
  }
  house.house!.incoming += amount;
  w.spawn('settler', path, 0, house.id, { amount });
}

export function settlersArrive(w: World, a: Walker): void {
  const house = w.get(a.target);
  if (house?.house) {
    const h = house.house;
    h.incoming = Math.max(0, h.incoming - a.amount);
    const room = Math.max(0, HOUSE_LEVELS[Math.max(1, h.level)]!.capacity - h.pop);
    h.pop += Math.min(room, a.amount);
    if (h.level === 0 && h.pop > 0) h.level = 1;
  }
  w.dismiss(a);
}

/** Des habitants quittent la ville par la route royale. */
export function leaveCity(w: World, from: Building, amount: number): void {
  const beside = w.roadsNear(from)[0];
  const start = beside ?? w.s.map.exit;
  const path = landPath(w.walkable, w.s.map.road, start, (t) => t === w.s.map.exit);
  if (path && path.length > 1) w.spawn('leaver', path, 0, 0, { amount });
}
