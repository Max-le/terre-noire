import type { MapDef } from '../data/maps';
import { CELLS, SIZE, at, eachNeighbor, inMap } from './grid';
import { hash01 } from './rng';
import { DESERT, PLAIN, REEDS, RIVER, ROCK, ROYAL_ROAD, type MapState } from './types';

/** Bruit lissé à une dimension. N'utilise que des opérations exactes, pour donner
 *  la même carte dans tous les navigateurs. */
function noise1(seed: number, v: number): number {
  const i = Math.floor(v);
  const f = v - i;
  const s = f * f * (3 - 2 * f);
  return hash01(seed, i) * (1 - s) + hash01(seed, i + 1) * s;
}

function noise2(seed: number, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash01(seed, ix, iy) * (1 - sx) + hash01(seed, ix + 1, iy) * sx;
  const bottom = hash01(seed, ix, iy + 1) * (1 - sx) + hash01(seed, ix + 1, iy + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Hauteurs de crue de la plaine, de la berge à la lisière du désert. */
const LOWEST = 11;
const HIGHEST = 16;

export function generateMap(def: MapDef): MapState {
  const terrain = new Uint8Array(CELLS);
  const height = new Uint8Array(CELLS);
  const fertility = new Uint8Array(CELLS);
  const road = new Uint8Array(CELLS);
  const { seed, river } = def;

  for (let along = 0; along < SIZE; along++) {
    const center = river.center + river.bend * (2 * noise1(seed, along / river.bendLength) - 1);
    const half = river.width / 2 + 0.7 * noise1(seed + 1, along / 6);
    const widths = [
      def.plain[0] + 3 * noise1(seed + 2, along / 7) - 1.5,
      def.plain[1] + 3.6 * noise1(seed + 3, along / 8) - 1.8,
    ] as const;
    for (let across = 0; across < SIZE; across++) {
      const t = river.along === 'y' ? at(across, along) : at(along, across);
      const offset = across - center;
      const d = Math.abs(offset) - half;
      if (d <= 0) {
        terrain[t] = RIVER;
        continue;
      }
      const width = offset < 0 ? widths[0] : widths[1];
      if (d <= width) {
        terrain[t] = PLAIN;
        const step = Math.floor((d / width) * (HIGHEST - LOWEST + 1));
        height[t] = Math.min(HIGHEST, LOWEST + step);
      }
    }
  }

  for (const rock of def.rocks) {
    const r = Math.ceil(rock.r * 1.3);
    for (let y = rock.y - r; y <= rock.y + r; y++) {
      for (let x = rock.x - r; x <= rock.x + r; x++) {
        if (!inMap(x, y) || terrain[at(x, y)] !== DESERT) continue;
        const dx = x - rock.x;
        const dy = y - rock.y;
        const limit = rock.r * (0.55 + 0.7 * noise2(seed + 4, x / 3, y / 3));
        if (dx * dx + dy * dy < limit * limit) terrain[at(x, y)] = ROCK;
      }
    }
  }

  // Roseaux : seulement des cases de plaine qui touchent l'eau.
  for (let t = 0; t < CELLS; t++) {
    if (terrain[t] !== PLAIN) continue;
    let wet = false;
    eachNeighbor(t, (n) => {
      if (terrain[n] === RIVER) wet = true;
    });
    if (wet && noise2(seed + 5, (t % SIZE) / 3, Math.floor(t / SIZE) / 3) * 100 < def.reeds) {
      terrain[t] = REEDS;
    }
  }

  const cells = traceRoad(def.road);
  for (const t of cells) {
    if (terrain[t] !== PLAIN) {
      terrain[t] = DESERT;
      height[t] = 0;
    }
    road[t] = ROYAL_ROAD;
  }

  for (let t = 0; t < CELLS; t++) {
    if (terrain[t] === PLAIN || terrain[t] === REEDS) fertility[t] = height[t]! <= 14 ? 100 : 75;
  }

  return { terrain, height, fertility, road, entry: cells[0]!, exit: cells[cells.length - 1]! };
}

function traceRoad(points: MapDef['road']): number[] {
  const cells: number[] = [];
  let [x, y] = points[0]!;
  cells.push(at(x, y));
  for (const [tx, ty] of points.slice(1)) {
    while (x !== tx || y !== ty) {
      if (x !== tx) x += Math.sign(tx - x);
      else y += Math.sign(ty - y);
      cells.push(at(x, y));
    }
  }
  return cells;
}
