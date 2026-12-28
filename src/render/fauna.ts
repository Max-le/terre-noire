import { Sprite, type Container } from 'pixi.js';
import { MONTH_HARVEST, MONTH_SOWING } from '../data/time';
import { dateOf } from '../sim/calendar';
import { CELLS, eachNeighbor, inMap, at, xOf, yOf } from '../sim/grid';
import { DESERT, REEDS, RIVER, type Building } from '../sim/types';
import type { World } from '../sim/world';
import { CAT_COATS, CAT_FRAMES, WADER_FRAMES } from './art/fauna';
import type { Atlas, Stamp } from './atlas';
import { scatter } from './scenery';

/** Animal immobile, animé sur place. */
interface Still {
  sprite: Sprite;
  key: string;
  frames: number;
  phase: number;
  /** Durée d'une image, en millisecondes. */
  beat: number;
}

interface Gazelle {
  sprite: Sprite;
  u: number;
  v: number;
  tu: number;
  tv: number;
  /** Secondes à attendre sur place. */
  rest: number;
  stride: number;
}

interface Herd {
  beasts: Gazelle[];
  home: number;
  /** Présence, de 0 à 1 : le troupeau s'efface avant de changer de pâture. */
  fade: number;
  leaving: boolean;
}

const HERDS = 2;
const HERD_RADIUS = 3;
const WADERS = 9;

/** Animaux du décor. Comme les passants, ils ne changent rien à la partie et ne sont pas enregistrés. */
export class Fauna {
  private readonly cats = new Map<number, Still>();
  private readonly fieldBirds = new Map<number, Still[]>();
  private readonly waders: { still: Still; tile: number }[] = [];
  private readonly crocs: { sprite: Sprite; phase: number }[] = [];
  private readonly herds: Herd[] = [];
  private tries = 0;

  constructor(
    private readonly atlas: Atlas,
    private readonly things: Container,
    private readonly flat: Container,
  ) {}

  attach(w: World): void {
    const reeds: number[] = [];
    const pools: number[] = [];
    for (let t = 0; t < CELLS; t++) {
      const g = w.s.map.terrain[t];
      if (g !== RIVER && g !== REEDS) continue;
      let edge = false;
      eachNeighbor(t, (n) => {
        if (w.s.map.terrain[n] === (g === RIVER ? REEDS : RIVER)) edge = true;
      });
      if (edge) (g === RIVER ? pools : reeds).push(t);
    }
    for (let k = 0; k < Math.min(WADERS, reeds.length); k++) {
      const tile = reeds[scatter(k * 53 + w.s.seed) % reeds.length]!;
      const still = this.stand('wader', WADER_FRAMES, 620, k * 1.7, xOf(tile) + 0.75, yOf(tile) + 0.8, this.things);
      still.sprite.scale.x = k % 2 ? -1 : 1;
      this.waders.push({ still, tile });
    }
    for (let k = 0; k < Math.min(3, pools.length); k++) {
      const t = pools[scatter(k * 47 + w.s.seed + 9) % pools.length]!;
      const sprite = this.sprite('croc', this.flat);
      sprite.position.set((xOf(t) - yOf(t)) * 32, (xOf(t) + yOf(t) + 1) * 16);
      sprite.scale.x = k % 2 ? -1 : 1;
      this.crocs.push({ sprite, phase: k * 13 + 5 });
    }
    this.tries = 0;
    for (let k = 0; k < HERDS; k++) this.gather(w, k);
  }

  clear(): void {
    for (const c of this.cats.values()) c.sprite.destroy();
    for (const list of this.fieldBirds.values()) for (const b of list) b.sprite.destroy();
    for (const { still } of this.waders) still.sprite.destroy();
    for (const c of this.crocs) c.sprite.destroy();
    for (const h of this.herds) for (const g of h.beasts) g.sprite.destroy();
    this.cats.clear();
    this.fieldBirds.clear();
    this.waders.length = 0;
    this.crocs.length = 0;
    this.herds.length = 0;
  }

  private sprite(key: string, layer: Container): Sprite {
    const s = new Sprite();
    this.dress(s, this.atlas.get(key));
    layer.addChild(s);
    return s;
  }

  private dress(s: Sprite, stamp: Stamp): void {
    if (s.texture === stamp.texture) return;
    s.texture = stamp.texture;
    s.anchor.set(stamp.anchorX, stamp.anchorY);
  }

  private stand(key: string, frames: number, beat: number, phase: number, u: number, v: number, layer: Container): Still {
    const sprite = this.sprite(`${key}-0`, layer);
    sprite.position.set((u - v) * 32, (u + v) * 16);
    sprite.zIndex = (u + v - 1) * 10;
    return { sprite, key, frames, phase, beat };
  }

  // --- Suivi de la ville -------------------------------------------------------------------------

  /** À appeler une fois par jour de jeu. `visible` : faux quand un calque est affiché. */
  sync(w: World, visible: boolean): void {
    const { month } = dateOf(w.s.tick);
    const wet = w.s.flood.level > 90;
    // Les échassiers suivent la charrue, puis la faucille.
    const working = month === MONTH_SOWING || month === MONTH_SOWING + 1 || month === MONTH_HARVEST;
    const keep = new Set<number>();
    const tended = new Set<number>();
    if (visible) {
      for (const b of w.s.buildings) {
        const spot = catSpot(b);
        if (spot) {
          keep.add(b.id);
          if (!this.cats.has(b.id)) {
            const coat = scatter(b.id * 5 + 3) % CAT_COATS;
            const cat = this.stand(`cat-${b.type === 'temple' ? 0 : coat}`, CAT_FRAMES, 480, b.id, b.x + spot[0], b.y + spot[1], this.things);
            if (b.id % 2) cat.sprite.scale.x = -1;
            this.cats.set(b.id, cat);
          }
        }
        if (b.farm && working && b.id % 2 === 0) {
          tended.add(b.id);
          if (!this.fieldBirds.has(b.id)) {
            this.fieldBirds.set(b.id, ([[1.35, 2.2], [2.55, 1.35]] as const).slice(0, 1 + (scatter(b.id) % 2)).map(([u, v], i) => {
              const bird = this.stand('wader', WADER_FRAMES, 560, b.id + i * 2.3, b.x + u, b.y + v, this.things);
              // Devant le champ, qui occupe trois cases.
              bird.sprite.zIndex = (b.x + b.y + 2) * 10 + 1 + (u + v) * 0.1;
              if (i) bird.sprite.scale.x = -1;
              return bird;
            }));
          }
        }
      }
    }
    for (const [id, cat] of this.cats) if (!keep.has(id)) {
      cat.sprite.destroy();
      this.cats.delete(id);
    }
    for (const [id, birds] of this.fieldBirds) if (!tended.has(id)) {
      for (const b of birds) b.sprite.destroy();
      this.fieldBirds.delete(id);
    }
    for (const { still, tile } of this.waders) still.sprite.visible = visible && !wet && w.s.map.terrain[tile] === REEDS;
    for (const h of this.herds) {
      if (!isPasture(w, h.home)) h.leaving = true;
      for (const g of h.beasts) g.sprite.visible = visible;
    }
  }

  // --- Troupeaux ---------------------------------------------------------------------------------

  /** Installe un troupeau dans un coin de désert libre. */
  private gather(w: World, k: number): void {
    const home = this.pasture(w);
    if (home < 0) return;
    const count = 4 + (scatter(home) % 3);
    const beasts: Gazelle[] = Array.from({ length: count }, () => {
      const [u, v] = around(home);
      return { sprite: this.sprite('gazelle-0', this.things), u, v, tu: u, tv: v, rest: Math.random() * 6, stride: 0 };
    });
    this.herds[k] = { beasts, home, fade: 0, leaving: false };
  }

  private pasture(w: World): number {
    for (let i = 0; i < 60; i++) {
      const t = scatter(++this.tries * 71 + w.s.seed) % CELLS;
      if (isPasture(w, t) && this.herds.every((h) => Math.abs(xOf(h.home) - xOf(t)) + Math.abs(yOf(h.home) - yOf(t)) > 14)) return t;
    }
    return -1;
  }

  /** `flow` : secondes de jeu écoulées, 0 en pause. */
  update(w: World, now: number, dt: number, flow: number): void {
    for (const c of this.cats.values()) this.pose(c, now);
    for (const list of this.fieldBirds.values()) for (const b of list) this.pose(b, now);
    for (const { still } of this.waders) if (still.sprite.visible) this.pose(still, now);
    for (const c of this.crocs) {
      const t = (now / 1000 + c.phase) % 38;
      c.sprite.alpha = Math.max(0, Math.min(1, t < 20 ? t / 2 : (24 - t) / 2));
    }
    this.herds.forEach((h, k) => {
      h.fade = Math.max(0, Math.min(1, h.fade + (h.leaving ? -dt : dt) * 0.8));
      if (h.leaving && h.fade <= 0) {
        for (const g of h.beasts) g.sprite.destroy();
        h.beasts.length = 0;
        this.gather(w, k);
        return;
      }
      for (const g of h.beasts) this.roam(g, h, now, flow);
    });
  }

  private pose(s: Still, now: number): void {
    this.dress(s.sprite, this.atlas.get(`${s.key}-${Math.floor(now / s.beat + s.phase) % s.frames}`));
  }

  /** Broute un moment, fait quelques pas, recommence. */
  private roam(g: Gazelle, h: Herd, now: number, flow: number): void {
    const du = g.tu - g.u;
    const dv = g.tv - g.v;
    const far = Math.hypot(du, dv);
    let frame: number;
    if (far > 0.04) {
      const move = Math.min(far, flow * 0.75);
      g.u += (du / far) * move;
      g.v += (dv / far) * move;
      g.stride += move * 7;
      frame = 3 + (Math.floor(g.stride) % 4);
      const right = du - dv;
      if (Math.abs(right) > 0.02) g.sprite.scale.x = Math.sign(right);
    } else {
      g.rest -= flow;
      const beat = Math.floor(now / 700 + g.stride * 3 + g.u * 9);
      frame = beat % 9 < 2 ? 0 : 1 + (beat % 2);
      if (g.rest <= 0) {
        [g.tu, g.tv] = around(h.home);
        g.rest = 3 + Math.random() * 7;
      }
    }
    this.dress(g.sprite, this.atlas.get(`gazelle-${frame}`));
    g.sprite.position.set((g.u - g.v) * 32, (g.u + g.v) * 16);
    g.sprite.zIndex = (g.u + g.v - 1) * 10;
    g.sprite.alpha = h.fade;
  }
}

/** Point au hasard autour du centre d'une pâture. */
function around(home: number): [number, number] {
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * (HERD_RADIUS - 0.8);
  return [xOf(home) + 0.5 + Math.cos(a) * r, yOf(home) + 0.5 + Math.sin(a) * r];
}

/** Un coin de désert sans rien de bâti, ni rocher, ni eau. */
function isPasture(w: World, home: number): boolean {
  const { terrain, road } = w.s.map;
  for (let y = yOf(home) - HERD_RADIUS; y <= yOf(home) + HERD_RADIUS; y++) {
    for (let x = xOf(home) - HERD_RADIUS; x <= xOf(home) + HERD_RADIUS; x++) {
      if (!inMap(x, y)) return false;
      const t = at(x, y);
      if (terrain[t] !== DESERT || road[t] || w.building[t]) return false;
    }
  }
  return true;
}

/** Les chats gardent les greniers et le temple, et adoptent quelques maisons. */
function catSpot(b: Building): readonly [number, number] | null {
  if (b.burning) return null;
  if (b.type === 'granary') return [2.72, 3.1];
  if (b.type === 'temple') return [3.12, 2.2];
  if (b.house && b.house.level >= 3 && scatter(b.y * 64 + b.x) % 5 === 0) return [2.1, 1.35];
  return null;
}
