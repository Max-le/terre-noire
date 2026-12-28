import { Container, Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { MONTH_HARVEST, MONTH_SOWING } from '../data/time';
import { dateOf } from '../sim/calendar';
import { CELLS, SIZE, eachNeighbor, xOf, yOf } from '../sim/grid';
import { STAGES, siteHands } from '../sim/systems/monument';
import { REEDS, RIVER, type Building } from '../sim/types';
import type { World } from '../sim/world';
import { LABOR_FRAMES, type Job } from './art/laborers';
import { BIRD_FRAMES } from './art/nature';
import { WALK_FRAMES } from './art/people';
import type { Atlas, Stamp } from './atlas';
import type { Camera } from './camera';
import { Fauna } from './fauna';
import { riverCourse, scatter } from './scenery';

interface Hand {
  u: number;
  v: number;
  /** Hauteur au-dessus du sol, en pixels. */
  z?: number;
  job: Job;
  flip?: boolean;
}

interface Passerby {
  sprite: Sprite;
  look: string;
  tile: number;
  next: number;
  step: number;
  left: number;
  fade: number;
  lane: number;
}

interface Boat {
  sprite: Sprite;
  kind: number;
  at: number;
  way: 1 | -1;
  side: number;
  speed: number;
}

interface Bird {
  sprite: Sprite;
  shade: Sprite;
  dx: number;
  dy: number;
  phase: number;
}

const LOOKS = ['strollerA', 'strollerB', 'strollerC', 'strollerD', 'strollerE', 'strollerF', 'strollerG', 'strollerH'] as const;
const MAX_PASSERSBY = 70;

/**
 * Vie du décor : travailleurs sur leur lieu de travail, passants, barques, oiseaux. Tout ici est
 * décoratif. Rien ne touche la simulation, et rien n'est enregistré.
 */
export class Ambient {
  private readonly crews = new Map<number, { key: string; hands: { sprite: Sprite; job: Job; phase: number }[] }>();
  private readonly people: Passerby[] = [];
  private readonly boats: Boat[] = [];
  private readonly hippos: { sprite: Sprite; phase: number }[] = [];
  private flock: { birds: Bird[]; x: number; y: number; vx: number; vy: number } | null = null;
  private nextFlock = 6;
  private course: { along: 'x' | 'y'; center: number[] } | null = null;
  private spawnClock = 0;
  private readonly fauna: Fauna;

  constructor(
    private readonly atlas: Atlas,
    private readonly things: Container,
    private readonly flat: Container,
    private readonly sky: Container,
  ) {
    this.fauna = new Fauna(atlas, things, flat);
  }

  attach(w: World): void {
    this.fauna.attach(w);
    this.course = riverCourse(w.s.map);
    for (let k = 0; k < 3; k++) {
      this.boats.push({
        sprite: this.add('boat-0-f', this.things), kind: k, at: 8 + k * 21 + (scatter(k + w.s.seed) % 9), way: k % 2 ? -1 : 1, side: k % 2 ? -0.9 : 0.9, speed: 0.5 + k * 0.12,
      });
    }
    const pools: number[] = [];
    for (let t = 0; t < CELLS; t++) {
      if (w.s.map.terrain[t] !== RIVER) continue;
      let reeds = false;
      eachNeighbor(t, (n) => {
        if (w.s.map.terrain[n] === REEDS) reeds = true;
      });
      if (reeds) pools.push(t);
    }
    for (let k = 0; k < Math.min(4, pools.length); k++) {
      const t = pools[scatter(k * 31 + w.s.seed) % pools.length]!;
      const sprite = this.add('hippo', this.flat);
      sprite.position.set((xOf(t) - yOf(t)) * 32, (xOf(t) + yOf(t)) * 16);
      this.hippos.push({ sprite, phase: k * 9 });
    }
  }

  clear(): void {
    this.fauna.clear();
    for (const c of this.crews.values()) for (const h of c.hands) h.sprite.destroy();
    for (const p of this.people) p.sprite.destroy();
    for (const b of this.boats) b.sprite.destroy();
    for (const h of this.hippos) h.sprite.destroy();
    this.crews.clear();
    this.people.length = 0;
    this.boats.length = 0;
    this.hippos.length = 0;
    this.dropFlock();
    this.nextFlock = 6;
  }

  private add(key: string, layer: Container): Sprite {
    const s = new Sprite();
    this.dress(s, this.atlas.get(key));
    layer.addChild(s);
    return s;
  }

  private dress(s: Sprite, stamp: Stamp): void {
    s.texture = stamp.texture;
    s.anchor.set(stamp.anchorX, stamp.anchorY);
  }

  // --- Travailleurs ------------------------------------------------------------------------------

  /** À appeler quand la simulation a avancé : poste ou retire les équipes. */
  syncCrews(w: World, visible: boolean): void {
    this.fauna.sync(w, visible);
    for (const [id, crew] of this.crews) {
      if (w.get(id) && visible) continue;
      for (const h of crew.hands) h.sprite.destroy();
      this.crews.delete(id);
    }
    if (!visible) return;
    for (const b of w.s.buildings) {
      const hands = crewOf(w, b);
      const key = hands.length ? `${hands.length}${hands[0]!.job}` : '';
      const old = this.crews.get(b.id);
      if ((old?.key ?? '') === key) continue;
      for (const h of old?.hands ?? []) h.sprite.destroy();
      if (!key) {
        this.crews.delete(b.id);
        continue;
      }
      const size = BUILDINGS[b.type].size;
      this.crews.set(b.id, {
        key,
        hands: hands.map((h, i) => {
          const sprite = this.add(`work-${h.job}-0`, this.things);
          sprite.position.set((b.x + h.u - b.y - h.v) * 32, (b.x + h.u + b.y + h.v) * 16 - (h.z ?? 0));
          sprite.scale.x = h.flip ? -1 : 1;
          // Devant le bâtiment auquel ils appartiennent, dans l'ordre entre eux.
          sprite.zIndex = (b.x + b.y + size - 1) * 10 + 1 + (h.u + h.v) * 0.1;
          return { sprite, job: h.job, phase: (i * 0.37 + (b.id % 7) * 0.13) % 1 };
        }),
      });
    }
  }

  // --- Image -------------------------------------------------------------------------------------

  /** `dt` : secondes réelles. `pace` : vitesse du jeu, 0 en pause. */
  update(w: World, dt: number, pace: number, now: number, camera: Camera): void {
    const flow = dt * pace;
    if (pace > 0) {
      for (const crew of this.crews.values()) {
        for (const h of crew.hands) {
          const f = Math.floor((now / 900) * Math.min(2, pace) + h.phase * LABOR_FRAMES) % LABOR_FRAMES;
          this.dress(h.sprite, this.atlas.get(`work-${h.job}-${f}`));
        }
      }
    }
    this.sail(dt * Math.min(2, pace || 0.25), now);
    this.walk(w, flow);
    this.fly(dt, now, camera);
    this.fauna.update(w, now, dt, dt * Math.min(2, pace));
    for (const h of this.hippos) {
      const t = (now / 1000 + h.phase) % 26;
      h.sprite.alpha = Math.max(0, Math.min(1, t < 13 ? t : 14 - t));
    }
  }

  private sail(dt: number, now: number): void {
    const { course } = this;
    if (!course) return;
    for (const b of this.boats) {
      b.at += dt * b.speed * b.way;
      if (b.at > SIZE + 8) b.at = -8;
      if (b.at < -8) b.at = SIZE + 8;
      const k = Math.max(0, Math.min(SIZE - 1.001, b.at));
      const i = Math.floor(k);
      const c = course.center[i]! + (course.center[Math.min(SIZE - 1, i + 1)]! - course.center[i]!) * (k - i) + b.side;
      const [u, v] = course.along === 'y' ? [c, b.at] : [b.at, c];
      const back = b.way < 0;
      this.dress(b.sprite, this.atlas.get(`boat-${b.kind}-${back ? 'b' : 'f'}`));
      b.sprite.scale.x = course.along === 'y' ? -1 : 1;
      b.sprite.position.set((u - v) * 32, (u + v - 1) * 16 + Math.sin(now / 800 + b.kind * 2) * 0.9);
      b.sprite.rotation = Math.sin(now / 1300 + b.kind) * 0.018;
      b.sprite.zIndex = (u + v - 1) * 10;
      const out = Math.max(-b.at, b.at - SIZE);
      b.sprite.alpha = out <= 0 ? 1 : Math.max(0, 1 - out / 7);
    }
  }

  /** Quelques habitants flânent près des maisons occupées. */
  private walk(w: World, flow: number): void {
    const wanted = Math.min(MAX_PASSERSBY, Math.floor(w.s.stats.population / 8));
    this.spawnClock += flow;
    if (this.people.length < wanted && this.spawnClock > 0.25) {
      this.spawnClock = 0;
      const homes = w.s.buildings.filter((b) => b.house && b.house.pop > 0);
      const home = homes[Math.floor(Math.random() * homes.length)];
      const doors = home ? w.roadsNear(home) : [];
      const tile = doors[Math.floor(Math.random() * doors.length)];
      if (tile !== undefined) {
        const look = LOOKS[Math.floor(Math.random() * LOOKS.length)]!;
        this.people.push({
          sprite: this.add(`${look}-f0`, this.things), look, tile, next: tile, step: 0, left: 14 + Math.floor(Math.random() * 30), fade: 0, lane: 0.1 + Math.random() * 0.16,
        });
      }
    }
    let n = 0;
    for (const p of this.people) {
      p.fade = Math.max(0, Math.min(1, p.fade + (p.left > 0 ? flow : -flow) * 1.4));
      p.step += flow * 1.7;
      if (p.step >= 1) {
        p.step = 0;
        const from = p.tile;
        p.tile = p.next;
        p.left--;
        p.next = this.stroll(w, p.tile, from);
      }
      if ((p.left <= 0 && p.fade <= 0) || !w.s.map.road[p.tile]) {
        p.sprite.destroy();
        continue;
      }
      const dir = p.next - p.tile;
      const du = dir === 1 ? 1 : dir === -1 ? -1 : 0;
      const dv = dir === SIZE ? 1 : dir === -SIZE ? -1 : 0;
      const u = xOf(p.tile) + 0.5 + du * p.step - dv * p.lane;
      const v = yOf(p.tile) + 0.5 + dv * p.step + du * p.lane;
      const f = dir ? Math.floor(p.step * WALK_FRAMES * 1.6) % WALK_FRAMES : 0;
      this.dress(p.sprite, this.atlas.get(`${p.look}-${du < 0 || dv < 0 ? 'b' : 'f'}${f}`));
      p.sprite.scale.x = du > 0 || dv < 0 ? 1 : -1;
      p.sprite.position.set((u - v) * 32, (u + v) * 16);
      p.sprite.zIndex = (u + v - 1) * 10;
      p.sprite.alpha = p.fade;
      this.people[n++] = p;
    }
    this.people.length = n;
  }

  /** Case suivante d'un passant : tout droit le plus souvent, demi-tour seulement au bout. */
  private stroll(w: World, tile: number, from: number): number {
    const ways: number[] = [];
    eachNeighbor(tile, (t) => {
      if (w.s.map.road[t] && t !== from) ways.push(t);
    });
    if (!ways.length) return w.s.map.road[from] ? from : tile;
    const ahead = tile + (tile - from);
    if (ways.includes(ahead) && Math.random() < 0.75) return ahead;
    return ways[Math.floor(Math.random() * ways.length)]!;
  }

  private fly(dt: number, now: number, camera: Camera): void {
    if (!this.flock) {
      this.nextFlock -= dt;
      if (this.nextFlock > 0) return;
      const right = Math.random() < 0.5;
      const reach = camera.width / camera.zoom / 2 + 80;
      const birds: Bird[] = Array.from({ length: 4 + Math.floor(Math.random() * 5) }, (_, i) => {
        const wing = i % 2 ? 1 : -1;
        const rank = Math.ceil(i / 2);
        const shadeSprite = this.add('bird-0', this.sky);
        shadeSprite.tint = 0x1c1418;
        shadeSprite.alpha = 0.16;
        return { shade: shadeSprite, sprite: this.add('bird-0', this.sky), dx: -rank * 17 + Math.random() * 6, dy: wing * rank * 11 + Math.random() * 5, phase: Math.random() * BIRD_FRAMES };
      });
      this.flock = {
        birds, x: camera.x + (right ? -reach : reach), y: camera.y + (Math.random() - 0.65) * (camera.height / camera.zoom) * 0.7, vx: (right ? 1 : -1) * (74 + Math.random() * 26), vy: (Math.random() - 0.5) * 26,
      };
    }
    const f = this.flock;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const way = Math.sign(f.vx);
    for (const b of f.birds) {
      const stamp = this.atlas.get(`bird-${Math.floor(now / 115 + b.phase) % BIRD_FRAMES}`);
      this.dress(b.sprite, stamp);
      this.dress(b.shade, stamp);
      b.sprite.scale.x = b.shade.scale.x = way;
      b.sprite.position.set(f.x + b.dx * way, f.y + b.dy - 90);
      b.shade.position.set(f.x + b.dx * way + 46, f.y + b.dy + 30);
    }
    if (Math.abs(f.x - camera.x) > camera.width / camera.zoom / 2 + 260) {
      this.dropFlock();
      this.nextFlock = 16 + Math.random() * 26;
    }
  }

  private dropFlock(): void {
    for (const b of this.flock?.birds ?? []) {
      b.sprite.destroy();
      b.shade.destroy();
    }
    this.flock = null;
  }
}

const FIELD: readonly (readonly [number, number])[] = [[0.7, 1.55], [2.2, 1.9], [1.0, 2.45], [2.45, 0.6], [1.9, 2.6], [1.75, 0.45]];

/** Danseuses et harpistes devant le temple, tant que dure la joie d'une fête. */
const REVELERS: readonly Hand[] = [
  { u: 0.15, v: 3.3, job: 'harp' }, { u: 0.75, v: 3.45, job: 'dance' }, { u: 1.3, v: 3.6, job: 'whirl', flip: true }, { u: 1.85, v: 3.5, job: 'dance', flip: true }, { u: 2.4, v: 3.6, job: 'whirl' },
  { u: 2.95, v: 3.3, job: 'harp', flip: true },
];

/** Qui travaille où, d'après l'effectif réel du bâtiment. */
function crewOf(w: World, b: Building): Hand[] {
  if (!b.active || b.burning || (b.workers <= 0 && !b.site)) return [];
  const { month } = dateOf(w.s.tick);
  const feast = w.s.tick < w.s.feastUntil;
  switch (b.type) {
    case 'farm': {
      if (month < MONTH_SOWING || month > MONTH_HARVEST) return [];
      const job: Job = month >= MONTH_HARVEST - 1 ? 'sickle' : 'hoe';
      return FIELD.slice(0, Math.ceil(b.workers / 2.4)).map(([u, v], i) => ({ u, v, job, flip: i % 2 === 1 }));
    }
    case 'quarry':
      return ([[0.9, 1.25], [1.72, 0.75], [0.5, 1.5]] as const).slice(0, Math.ceil(b.workers / 4)).map(([u, v], i) => ({ u, v, job: 'hammer' as const, flip: i !== 1 }));
    case 'claypit':
      return ([[1.45, 1.5], [0.7, 0.72]] as const).slice(0, Math.ceil(b.workers / 4)).map(([u, v], i) => ({ u, v, job: 'hoe' as const, flip: i === 0 }));
    case 'market': {
      const sellers: Hand[] = [{ u: 0.45, v: 1.95, job: 'idle' }, { u: 1.5, v: 1.92, job: 'idle', flip: true }];
      return feast ? [...sellers, { u: 2.5, v: 1.2, job: 'whirl' }, { u: 2.55, v: 0.5, job: 'harp', flip: true }] : sellers;
    }
    case 'potter':
      return [{ u: 1.35, v: 1.35, job: 'idle', flip: true }];
    case 'temple': {
      const priests: Hand[] = [{ u: 1.3, v: 2.85, job: 'idle' }, { u: 1.75, v: 2.9, job: 'idle', flip: true }];
      return feast ? [...priests, ...REVELERS] : priests;
    }
    case 'pyramid': {
      const { stage } = b.site!;
      if (stage >= STAGES) return [];
      const n = Math.min(16, Math.ceil(siteHands(w, b) / 3));
      const inner = 0.45 + stage * 0.5;
      const z = stage * 23;
      return Array.from({ length: n }, (_, i): Hand => {
        const r = scatter(b.id * 17 + i);
        if (i % 3 === 0) return { u: 1 + (r % 50) / 10, v: 7.05 + (r % 3) * 0.12, job: 'pull', flip: i % 2 === 0 };
        const span = Math.max(0.2, 7 - 2 * inner - 0.6);
        return { u: inner + 0.3 + ((r % 97) / 97) * span, v: inner + 0.3 + ((r % 89) / 89) * span, z, job: i % 3 === 1 ? 'hammer' : 'pull', flip: r % 2 === 0 };
      });
    }
    default:
      return [];
  }
}
