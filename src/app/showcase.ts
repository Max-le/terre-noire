import { BUILDINGS, type BuildingType } from '../data/buildings';
import { HOUSE_LEVELS } from '../data/housing';
import { TICKS_PER_MONTH } from '../data/time';
import { START_TICK } from '../sim/calendar';
import { at } from '../sim/grid';
import { ROAD, type Building } from '../sim/types';
import { World, newGame } from '../sim/world';

/** Cité montrée derrière l'accueil : composée à la main, sans simulation. */
export function showcaseWorld(): World {
  const state = newGame('freeCliffs');
  state.seed = 77;
  state.tick = START_TICK + Math.round(2.6 * TICKS_PER_MONTH);
  state.stats.population = 560;
  const w = new World(state);
  const road = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!state.map.road[at(x, y)]) state.map.road[at(x, y)] = ROAD;
  };
  const put = (type: BuildingType, x: number, y: number, change?: (b: Building) => void): void => {
    const b = w.addBuilding(type, x, y);
    b.workers = BUILDINGS[type].workers;
    if (b.farm) b.farm.growth = 7200;
    if (b.site) b.site.stage = 6;
    if (type === 'potter') b.stock!.clay = 60;
    if (type === 'granary') b.stock!.grain = 2200;
    if (type === 'warehouse') Object.assign(b.stock!, { pottery: 190, clay: 60, stone: 120, papyrus: 150 });
    change?.(b);
  };
  const home = (level: number, x: number, y: number): void =>
    put('house', x, y, (b) => {
      const h = b.house!;
      h.level = level;
      h.pop = HOUSE_LEVELS[level]!.capacity;
      h.grain = h.fish = h.pottery = h.papyrus = 100;
    });

  road(32, 27, 46, 27);
  road(22, 28, 30, 28);
  road(22, 35, 30, 35);
  road(32, 38, 46, 38);
  road(36, 28, 36, 37);
  put('pyramid', 38, 29);
  put('temple', 32, 28);
  put('temple', 32, 34);
  for (const [x, y] of [[37, 29], [37, 31], [37, 33], [37, 35]] as const) put('statue', x, y);
  for (const [x, y] of [[37, 30], [37, 32], [37, 34], [37, 36], [35, 28], [35, 29], [35, 30], [35, 34], [35, 35], [35, 36], [32, 32], [33, 32], [34, 32], [32, 33], [33, 33], [34, 33]] as const) put('garden', x, y);
  for (const [l, x, y] of [[7, 32, 25], [6, 34, 25], [7, 36, 25], [6, 38, 25], [7, 40, 25], [5, 42, 25], [6, 29, 24], [5, 29, 22], [6, 29, 20], [7, 29, 26], [6, 32, 23], [5, 32, 21], [6, 32, 19]] as const) home(l, x, y);
  for (const [l, x, y] of [[6, 29, 36], [7, 29, 38], [5, 29, 40], [6, 29, 42], [7, 32, 39], [6, 34, 39], [7, 36, 39], [5, 38, 39], [6, 40, 39], [5, 42, 39], [4, 32, 41], [5, 32, 43]] as const) home(l, x, y);
  for (const [x, y] of [[25, 25], [22, 25], [25, 29], [22, 29], [25, 32], [22, 32], [25, 36]] as const) put('farm', x, y);
  put('granary', 28, 29);
  put('granary', 28, 32);
  put('market', 34, 41);
  put('potter', 44, 25);
  put('warehouse', 46, 28);
  put('quarry', 45, 31);
  put('clinic', 44, 39);
  put('well', 34, 24);
  put('well', 28, 25);
  put('firehouse', 32, 45);
  return w;
}
