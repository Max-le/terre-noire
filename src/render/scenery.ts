import { Container, Sprite } from 'pixi.js';
import { dateOf } from '../sim/calendar';
import { CELLS, SIZE, at, eachNeighbor, inMap, xOf, yOf } from '../sim/grid';
import { DESERT, PLAIN, REEDS, RIVER, ROCK, type MapState } from '../sim/types';
import type { World } from '../sim/world';
import type { Atlas } from './atlas';

/** Nombre stable propre à chaque case, pour varier le décor sans hasard. */
export const scatter = (t: number): number => {
  let h = Math.imul(t + 11, 0x27d4eb2d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

export const CLIFFS = { 1: 6, 2: 5, 3: 4 } as const;
export const TUFTS = 5;
export const CRACKS = 3;
export const LILIES = 3;

/** Couleur des herbes selon le mois : vertes après la crue, dorées à la moisson, sèches ensuite. */
const GRASS = [0x9dbd5e, 0x9dbd5e, 0xa6c763, 0xa6d068, 0x9fd06a, 0x94cc62, 0x9cc75e, 0xb4c45c, 0xd3c35c, 0xdcb75a, 0xd0ab62, 0xc2a468];

/** Nature posée sur la carte : falaises, roseaux, arbres, herbes. Suit les constructions et les saisons. */
export class SceneryLayer {
  private readonly standing = new Map<number, Sprite>();
  private readonly grass = new Map<number, Sprite>();
  private readonly cracks = new Map<number, Sprite>();
  private readonly fixed: Sprite[] = [];
  private readonly palms: { sprite: Sprite; phase: number }[] = [];
  private stamp = '';
  /** Cases de désert proches de la terre noire, où l'eau du sous-sol nourrit les palmiers. */
  private moist: Uint8Array = new Uint8Array(CELLS);

  constructor(
    private readonly atlas: Atlas,
    /** Objets triés en profondeur. */
    private readonly things: Container,
    /** Décor à plat, sous les objets. */
    private readonly flat: Container,
  ) {}

  attach(w: World): void {
    this.moist = moistDesert(w.s.map);
    this.raiseCliffs(w.s.map);
    this.floatLilies(w.s.map);
    this.stamp = '';
  }

  clear(): void {
    for (const s of [...this.standing.values(), ...this.grass.values(), ...this.cracks.values(), ...this.fixed]) s.destroy();
    this.standing.clear();
    this.grass.clear();
    this.cracks.clear();
    this.fixed.length = 0;
    this.palms.length = 0;
  }

  private sprite(key: string, x: number, y: number, size: number, layer: Container): Sprite {
    const stamp = this.atlas.get(key);
    const s = new Sprite(stamp.texture);
    s.anchor.set(stamp.anchorX, stamp.anchorY);
    s.position.set((x - y) * 32, (x + y) * 16);
    s.zIndex = (x + y + size - 1) * 10;
    layer.addChild(s);
    return s;
  }

  /** Remplit les massifs avec les plus gros blocs possibles : le quadrillage disparaît. */
  private raiseCliffs(map: MapState): void {
    const used = new Uint8Array(CELLS);
    const fits = (x: number, y: number, size: number): boolean => {
      for (let cy = y; cy < y + size; cy++) {
        for (let cx = x; cx < x + size; cx++) if (!inMap(cx, cy) || map.terrain[at(cx, cy)] !== ROCK || used[at(cx, cy)]) return false;
      }
      return true;
    };
    for (const size of [3, 2, 1] as const) {
      for (let t = 0; t < CELLS; t++) {
        const x = xOf(t);
        const y = yOf(t);
        // Un tirage par case évite que les gros blocs s'alignent.
        if (size > 1 && scatter(t + size * 977) % 5 > 2) continue;
        if (!fits(x, y, size)) continue;
        for (let cy = y; cy < y + size; cy++) for (let cx = x; cx < x + size; cx++) used[at(cx, cy)] = 1;
        this.fixed.push(this.sprite(`cliff-${size}-${scatter(t) % CLIFFS[size]}`, x, y, size, this.things));
      }
    }
  }

  private floatLilies(map: MapState): void {
    for (let t = 0; t < CELLS; t++) {
      if (map.terrain[t] !== RIVER || scatter(t) % 5 > 1) continue;
      let shore = false;
      eachNeighbor(t, (n) => {
        if (map.terrain[n] === REEDS) shore = true;
      });
      if (shore) this.fixed.push(this.sprite(`lily-${scatter(t) % LILIES}`, xOf(t), yOf(t), 1, this.flat));
    }
  }

  /** Met à jour ce qui pousse librement : rien sous une route ou un bâtiment. */
  sync(w: World): void {
    const { map } = w.s;
    for (let t = 0; t < CELLS; t++) {
      const key = w.building[t] || map.road[t] ? null : standingKey(map, t, this.moist);
      const seen = this.standing.get(t);
      if (key && !seen) {
        const s = this.sprite(key, xOf(t), yOf(t), 1, this.things);
        this.standing.set(t, s);
        if (key.startsWith('palm')) this.palms.push({ sprite: s, phase: scatter(t) % 628 / 100 });
      } else if (!key && seen) {
        seen.destroy();
        this.standing.delete(t);
        const i = this.palms.findIndex((p) => p.sprite === seen);
        if (i >= 0) this.palms.splice(i, 1);
      }
    }
    this.stamp = '';
  }

  /** Herbes et terre craquelée : dépendent du niveau de l'eau, du mois et de la fertilité. */
  season(w: World): void {
    const { map, flood } = w.s;
    const { month } = dateOf(w.s.tick);
    const level = Math.floor(flood.level / 10);
    const stamp = `${month}/${level}/${flood.history.length}/${w.topology}`;
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    const wet = flood.level > 80;
    for (let t = 0; t < CELLS; t++) {
      const h = map.height[t]!;
      if (!h || map.terrain[t] !== PLAIN) continue;
      const bare = !w.building[t] && !map.road[t] && !(wet && h <= level);
      const roll = scatter(t * 3 + 5) % 100;
      const lush = bare && map.fertility[t]! >= 55 && roll < 62 - (h - 11) * 8;
      const dry = bare && map.fertility[t]! < 70 && roll < 55;
      this.toggle(this.grass, t, lush, () => `tuft-${roll % TUFTS}`);
      this.toggle(this.cracks, t, dry, () => `crack-${roll % CRACKS}`);
      const g = this.grass.get(t);
      if (g) g.tint = GRASS[month - 1]!;
    }
  }

  private toggle(map: Map<number, Sprite>, t: number, on: boolean, key: () => string): void {
    const seen = map.get(t);
    if (on && !seen) map.set(t, this.sprite(key(), xOf(t), yOf(t), 1, this.flat));
    else if (!on && seen) {
      seen.destroy();
      map.delete(t);
    }
  }

  /** Les palmes bougent à peine. */
  sway(now: number): void {
    for (const p of this.palms) p.sprite.skew.x = Math.sin(now / 1400 + p.phase) * 0.028;
  }
}

/** Désert à cinq cases au plus de la plaine ou des roseaux. */
function moistDesert(map: MapState): Uint8Array {
  const near = new Uint8Array(CELLS);
  for (let t = 0; t < CELLS; t++) {
    if (map.terrain[t] !== PLAIN && map.terrain[t] !== REEDS) continue;
    for (let y = yOf(t) - 5; y <= yOf(t) + 5; y++) for (let x = xOf(t) - 5; x <= xOf(t) + 5; x++) if (inMap(x, y)) near[at(x, y)] = 1;
  }
  return near;
}

/** Les palmiers poussent en bosquets près de l'eau. Plus loin, il ne reste que des buissons, des pierres et de rares isolés. */
function standingKey(map: MapState, t: number, moist: Uint8Array): string | null {
  const g = map.terrain[t];
  const roll = scatter(t);
  const pick = roll % 97;
  if (g === REEDS) return `reeds-${roll % 4}`;
  const grove = scatter((xOf(t) >> 2) + (yOf(t) >> 2) * 16 + 901) % 9 < 2;
  if (g === DESERT) {
    if (pick < (moist[t] ? (grove ? 26 : 1) : 1)) return `palm-${roll % 4}`;
    if (pick > 88) return `shrub-${roll % 4}`;
  }
  if (g === PLAIN && map.height[t]! >= 15 && pick < (grove ? 24 : 4)) return `palm-${roll % 4}`;
  return null;
}

/** Position moyenne du lit pour chaque rang de la carte, dans le sens du courant. */
export function riverCourse(map: MapState): { along: 'x' | 'y'; center: number[] } {
  const course = (byRow: boolean): number[] =>
    Array.from({ length: SIZE }, (_, a) => {
      let sum = 0;
      let n = 0;
      for (let b = 0; b < SIZE; b++) {
        if (map.terrain[byRow ? at(b, a) : at(a, b)] === RIVER) {
          sum += b + 0.5;
          n++;
        }
      }
      return n ? sum / n : -1;
    });
  const rows = course(true);
  return rows.every((c) => c >= 0) && spread(rows) < 20 ? { along: 'y', center: rows } : { along: 'x', center: course(false) };
}

const spread = (list: readonly number[]): number => Math.max(...list) - Math.min(...list);
