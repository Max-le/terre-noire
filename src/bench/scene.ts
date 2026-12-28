import { BUILDINGS, type BuildingType } from '../data/buildings';
import { HOUSE_LEVELS } from '../data/housing';
import { CELLS, SIZE, at, inMap } from '../sim/grid';
import { randInt } from '../sim/rng';
import { DESERT, ROAD, WALKER_KINDS, type Walker } from '../sim/types';
import { World, newGame } from '../sim/world';

export const BENCH_WALKERS = 1000;

/** Apparences mêlées aux passants, pour que l'atlas soit sollicité comme dans une vraie ville. */
const SERVICES: readonly BuildingType[] = [
  'market', 'temple', 'potter', 'clinic', 'granary', 'taxoffice', 'warehouse', 'garden', 'statue', 'well', 'firehouse', 'papermaker',
];

/**
 * Grande ville toujours identique : rues en damier, maisons de tous les niveaux, services et
 * pyramide, avec 1 000 marcheurs. Construite sans passer par les règles de placement.
 */
export function benchWorld(): World {
  const state = newGame('freeBend');
  state.seed = 4242;
  state.rng = 4242;
  state.money = 1_000_000;
  const w = new World(state);
  const { map } = state;
  const x0 = 24;
  const y0 = 6;
  const x1 = 50;
  const y1 = 58;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = at(x, y);
      if (map.terrain[t] !== DESERT || map.road[t]) continue;
      if ((x - x0) % 5 === 0 || (y - y0) % 8 === 0) map.road[t] = ROAD;
    }
  }
  w.changed();

  const free = (x: number, y: number, size: number): boolean => {
    for (let cy = y; cy < y + size; cy++) {
      for (let cx = x; cx < x + size; cx++) {
        if (!inMap(cx, cy)) return false;
        const t = at(cx, cy);
        if (map.terrain[t] !== DESERT || map.road[t] || w.building[t]) return false;
      }
    }
    return true;
  };
  if (free(46, 30, 7)) w.addBuilding('pyramid', 46, 30);
  let n = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const special = SERVICES[(n * 7) % SERVICES.length]!;
      const size = BUILDINGS[special].size;
      if (n % 5 === 4 && free(x, y, size)) {
        w.addBuilding(special, x, y);
        n++;
      } else if (free(x, y, 2)) {
        const b = w.addBuilding('house', x, y);
        const h = b.house!;
        h.level = 1 + (n % 7);
        h.pop = HOUSE_LEVELS[h.level]!.capacity;
        h.grain = 400;
        h.fish = 400;
        h.pottery = 200;
        h.papyrus = 200;
        h.priest = h.healer = state.tick;
        n++;
      }
    }
  }
  // Un puits près de chaque maison à sec : la ville reste stable pendant toute la mesure.
  for (const b of [...state.buildings]) {
    if (!b.house || w.hasWater(b)) continue;
    search: for (let y = b.y - 3; y <= b.y + 4; y++) {
      for (let x = b.x - 3; x <= b.x + 4; x++) {
        if (!free(x, y, 1)) continue;
        w.addBuilding('well', x, y);
        break search;
      }
    }
  }
  populate(w, BENCH_WALKERS);
  return w;
}

/** Répartit des passants sur les routes. Ils marchent sans fin d'un point à un autre. */
export function populate(w: World, count: number): void {
  const roads: number[] = [];
  for (let t = 0; t < CELLS; t++) if (w.s.map.road[t] && t % SIZE >= 20) roads.push(t);
  for (let i = 0; i < count; i++) {
    const a: Walker = w.spawn('stroller', [roads[randInt(w.s, roads.length)]!], 0, 0);
    a.step = i % 6;
  }
}

export const benchStats = (w: World): { walkers: number; buildings: number; kinds: number } => ({
  walkers: w.s.walkers.length,
  buildings: w.s.buildings.length,
  kinds: WALKER_KINDS.length,
});
