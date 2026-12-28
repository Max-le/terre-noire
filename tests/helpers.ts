import type { BuildingType } from '../src/data/buildings';
import type { ScenarioId } from '../src/data/scenarios';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/data/time';
import { apply, rectTiles } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { run } from '../src/sim/sim';
import type { Building } from '../src/sim/types';
import { World, newGame } from '../src/sim/world';

export const world = (scenario: ScenarioId = 'furrow'): World => new World(newGame(scenario));

/** Pose un bâtiment et exige que l'ordre soit accepté. */
export function put(w: World, type: BuildingType, x: number, y: number): Building {
  const r = apply(w, { type: 'build', building: type, x, y });
  if (!r.ok) throw new Error(`${type} refusé en ${x},${y} : ${r.reason}`);
  return w.at(at(x, y))!;
}

export function road(w: World, x0: number, y0: number, x1: number, y1: number): void {
  const r = apply(w, { type: 'road', tiles: rectTiles(at(x0, y0), at(x1, y1)) });
  if (!r.ok) throw new Error(`route refusée : ${r.reason}`);
}

export const days = (w: World, n: number): void => run(w, n * TICKS_PER_DAY);
export const months = (w: World, n: number): void => run(w, n * TICKS_PER_MONTH);

/** Village de départ le long de la route royale : dix maisons, un puits, deux fermes, un grenier, un marché. */
export function village(w: World): { houses: Building[]; farms: Building[]; granary: Building; market: Building; well: Building } {
  const houses: Building[] = [];
  for (const y of [24, 26, 28, 30, 32]) houses.push(put(w, 'house', 29, y), put(w, 'house', 32, y));
  const well = put(w, 'well', 28, 28);
  road(w, 20, 38, 30, 38);
  const farms = [put(w, 'farm', 20, 35), put(w, 'farm', 20, 39)];
  const granary = put(w, 'granary', 28, 34);
  const market = put(w, 'market', 32, 34);
  return { houses, farms, granary, market, well };
}
