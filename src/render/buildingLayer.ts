import { Container, Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { WAREHOUSE_BAY } from '../data/goods';
import { PYRAMID_STAGES } from '../data/monument';
import { TICKS_PER_DAY } from '../data/time';
import { TRADE_GOODS } from '../data/trade';
import { deliveryState } from '../sim/queries';
import { missingFor } from '../sim/systems/housing';
import { stored } from '../sim/systems/logistics';
import { OUTPUT_LIMIT } from '../sim/systems/production';
import type { Building } from '../sim/types';
import type { World } from '../sim/world';
import type { SignName } from './art/signs';
import { FLAG_FRAMES, FLAME_FRAMES, MASTS } from './art/works';
import type { Atlas, Stamp } from './atlas';
import { overlayScore, rampColor, type OverlayId } from './overlays';
import { buildingKey } from './sprites';

interface View {
  sprite: Sprite;
  key: string;
  extras: Sprite[];
  extraKey: string;
  flags: { sprite: Sprite; color: string; phase: number }[];
  sign: Sprite | null;
  signKey: string;
  /** Position au sol et taille, pour les animations. */
  baseY: number;
  size: number;
}

/** Animation courte d'un bâtiment : sortie de terre, ou rebond quand une maison s'embellit. */
interface Motion {
  view: View;
  kind: 'rise' | 'bounce';
  t: number;
}

const RISE_S = 0.42;
const BOUNCE_S = 0.4;

interface Puff {
  sprite: Sprite;
  age: number;
  life: number;
  vx: number;
  vy: number;
  grow: number;
  strength: number;
}

/** Bâtiments, stocks visibles, étendards, pastilles, flammes et fumées. */
export class BuildingLayer {
  private readonly views = new Map<number, View>();
  private readonly flames = new Map<number, Sprite[]>();
  private readonly puffs: Puff[] = [];
  private motions: Motion[] = [];
  private smokeClock = 0;
  /** Vrai pour la cité de l'accueil : pas de pastilles d'alerte. */
  quiet = false;

  constructor(
    private readonly atlas: Atlas,
    private readonly things: Container,
    private readonly signs: Container,
  ) {}

  clear(): void {
    for (const v of this.views.values()) this.discard(v);
    for (const p of this.puffs) p.sprite.destroy();
    for (const list of this.flames.values()) for (const f of list) f.destroy();
    this.views.clear();
    this.flames.clear();
    this.puffs.length = 0;
    this.motions = [];
  }

  private discard(v: View): void {
    v.sprite.destroy();
    v.sign?.destroy();
    for (const e of v.extras) e.destroy();
    for (const f of v.flags) f.sprite.destroy();
  }

  private stamp(s: Stamp): Sprite {
    const sprite = new Sprite(s.texture);
    sprite.anchor.set(s.anchorX, s.anchorY);
    return sprite;
  }

  private dress(s: Sprite, stamp: Stamp): void {
    s.texture = stamp.texture;
    s.anchor.set(stamp.anchorX, stamp.anchorY);
  }

  private place(s: Sprite, x: number, y: number, depth: number): void {
    s.position.set((x - y) * 32, (x + y) * 16);
    s.zIndex = depth * 10;
  }

  // --- État vers dessins -------------------------------------------------------------------------

  /**
   * `fresh` : la ville vient d'être ouverte, on n'anime pas ce qui existait déjà. `force` : revoir toutes
   * les pastilles. Sinon chacune est revue une fois par jour de jeu, car leur diagnostic explore les routes.
   */
  sync(w: World, selected: number, overlay: OverlayId, fresh: boolean, force: boolean): void {
    for (const [id, v] of this.views) {
      if (w.get(id)) continue;
      this.motions = this.motions.filter((m) => m.view !== v);
      this.discard(v);
      this.views.delete(id);
    }
    for (const b of w.s.buildings) {
      const key = buildingKey(w, b);
      const { size } = BUILDINGS[b.type];
      const depth = b.x + b.y + size - 1;
      let v = this.views.get(b.id);
      if (!v) {
        const sprite = this.stamp(this.atlas.get(key));
        this.place(sprite, b.x, b.y, depth);
        this.things.addChild(sprite);
        v = { sprite, key, extras: [], extraKey: '', flags: [], sign: null, signKey: '', baseY: sprite.y, size };
        this.views.set(b.id, v);
        this.raiseFlags(v, b, depth);
        if (!fresh && b.type !== 'ruin') {
          this.motions.push({ view: v, kind: 'rise', t: 0 });
          this.dust(b.x, b.y, size);
        }
      } else if (v.key !== key) {
        if (b.house && v.key < key) this.motions.push({ view: v, kind: 'bounce', t: 0 });
        v.key = key;
        this.dress(v.sprite, this.atlas.get(key));
      }
      this.syncExtras(w, b, v, depth);
      let tint = 0xffffff;
      let alpha = 1;
      if (overlay !== 'none') {
        const score = overlayScore(w, b, overlay);
        tint = score === null ? 0xffffff : rampColor(score);
        alpha = score === null ? 0.28 : 1;
      } else if (b.id === selected) tint = 0xfff0b8;
      else if (b.burning) tint = 0xd8a48c;
      else if (!b.active) tint = 0xb9b0a6;
      v.sprite.tint = tint;
      v.sprite.alpha = alpha;
      for (const e of v.extras) {
        e.tint = tint;
        e.alpha = alpha;
      }
      for (const f of v.flags) f.sprite.visible = overlay === 'none';
      if (force || (w.s.tick + b.id) % TICKS_PER_DAY === 0) this.syncSign(w, b, v);
    }
  }

  private raiseFlags(v: View, b: Building, depth: number): void {
    (MASTS[b.type] ?? []).forEach((m, i) => {
      const sprite = this.stamp(this.atlas.get(`flag-${m.color}-0`));
      const u = b.x + m.u;
      const w = b.y + m.v;
      sprite.position.set((u - w) * 32, (u + w) * 16 - m.top);
      sprite.zIndex = depth * 10 + 0.4;
      this.things.addChild(sprite);
      v.flags.push({ sprite, color: m.color, phase: i * 1.3 + (b.id % 5) });
    });
  }

  private syncExtras(w: World, b: Building, v: View, depth: number): void {
    const wanted = extrasOf(w, b);
    const key = wanted.map((e) => e.key).join();
    if (key === v.extraKey) return;
    v.extraKey = key;
    for (const e of v.extras) e.destroy();
    v.extras = wanted.map((e) => {
      const s = this.stamp(this.atlas.get(e.key));
      this.place(s, b.x + e.u, b.y + e.v, depth);
      s.zIndex = depth * 10 + 0.2 + (e.u + e.v) * 0.01;
      this.things.addChild(s);
      return s;
    });
  }

  private syncSign(w: World, b: Building, v: View): void {
    const name = this.quiet ? '' : signOf(w, b);
    if (name === v.signKey) return;
    v.signKey = name;
    v.sign?.destroy();
    v.sign = null;
    if (!name) return;
    const s = this.stamp(this.atlas.get(`sign-${name}`));
    const { size } = BUILDINGS[b.type];
    s.position.set((b.x - b.y) * 32, (b.x + b.y + size) * 16 - (b.type === 'farm' ? 16 : b.type === 'granary' ? 52 : 34));
    this.signs.addChild(s);
    v.sign = s;
  }

  // --- Mouvement ---------------------------------------------------------------------------------

  /** `dt` en secondes réelles, `now` en millisecondes. */
  animate(w: World, dt: number, now: number, smoky: boolean): void {
    this.move(dt);
    const f = Math.floor(now / 130);
    for (const v of this.views.values()) {
      for (const flag of v.flags) this.dress(flag.sprite, this.atlas.get(`flag-${flag.color}-${Math.floor(f + flag.phase) % FLAG_FRAMES}`));
      if (v.sign) v.sign.pivot.y = Math.sin(now / 420 + v.sprite.x) * 1.4;
    }
    this.burn(w, now);
    this.drift(w, dt, smoky);
  }

  private move(dt: number): void {
    this.motions = this.motions.filter((m) => {
      const { sprite, baseY, size } = m.view;
      m.t += dt;
      if (m.kind === 'rise') {
        const k = Math.min(1, m.t / RISE_S);
        // Dépasse un peu, puis se pose.
        const c = 1.7;
        const s = 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
        sprite.scale.y = 0.15 + 0.85 * s;
        sprite.y = baseY + (1 - sprite.scale.y) * size * 16;
        for (const e of m.view.extras) e.visible = k >= 1;
        for (const f of m.view.flags) f.sprite.visible = k >= 1;
        if (k < 1) return true;
      } else {
        const k = Math.min(1, m.t / BOUNCE_S);
        const s = 1 + Math.sin(k * Math.PI) * 0.09 * (1 - k * 0.4);
        sprite.scale.y = s;
        sprite.y = baseY + (1 - s) * size * 16;
        if (k < 1) return true;
      }
      sprite.scale.y = 1;
      sprite.y = baseY;
      return false;
    });
  }

  private burn(w: World, now: number): void {
    for (const [id, list] of this.flames) {
      if (w.get(id)?.burning) continue;
      for (const f of list) f.destroy();
      this.flames.delete(id);
    }
    for (const b of w.s.buildings) {
      if (!b.burning) continue;
      let list = this.flames.get(b.id);
      const { size } = BUILDINGS[b.type];
      if (!list) {
        list = Array.from({ length: size * 2 }, (_, i) => {
          const s = new Sprite();
          const u = b.x + ((i * 0.37 + 0.25) % 1) * size;
          const v = b.y + ((i * 0.61 + 0.35) % 1) * size;
          s.position.set((u - v) * 32, (u + v) * 16 - 8 - (i % 3) * 8);
          s.zIndex = (b.x + b.y + size - 1) * 10 + 0.8;
          this.things.addChild(s);
          return s;
        });
        this.flames.set(b.id, list);
      }
      list.forEach((s, i) => {
        this.dress(s, this.atlas.get(`flame-${Math.floor(now / 90 + i * 2) % FLAME_FRAMES}`));
        s.scale.set(0.7 + (i % 3) * 0.18);
      });
    }
  }

  // --- Fumée et poussière ------------------------------------------------------------------------

  private puff(u: number, v: number, z: number, tint: number, life: number, vx: number, vy: number, grow: number, strength: number): void {
    if (this.puffs.length > 140) return;
    const s = this.stamp(this.atlas.get('smoke'));
    s.position.set((u - v) * 32, (u + v) * 16 - z);
    s.tint = tint;
    s.alpha = 0;
    s.scale.set(0.3);
    this.signs.addChildAt(s, 0);
    this.puffs.push({ sprite: s, age: 0, life, vx, vy, grow, strength });
  }

  /** Nuage de poussière autour d'une emprise. */
  dust(x: number, y: number, size: number): void {
    const n = 5 + size * 3;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const u = x + size / 2 + Math.cos(a) * size * 0.52;
      const v = y + size / 2 + Math.sin(a) * size * 0.52;
      this.puff(u, v, 3, 0xfdf0d2, 0.55 + Math.random() * 0.4, (Math.cos(a) - Math.sin(a)) * 18, (Math.cos(a) + Math.sin(a)) * 8 - 8, 1.25, 0.95);
    }
  }

  private drift(w: World, dt: number, smoky: boolean): void {
    let n = 0;
    for (const p of this.puffs) {
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.sprite.destroy();
        continue;
      }
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.scale.set(0.3 + k * p.grow);
      p.sprite.alpha = p.strength * (1 - k) * Math.min(1, k * 7);
      this.puffs[n++] = p;
    }
    this.puffs.length = n;
    this.smokeClock += dt;
    if (!smoky || this.smokeClock < 0.24) return;
    this.smokeClock = 0;
    for (const b of w.s.buildings) {
      if (b.burning > 0) {
        const { size } = BUILDINGS[b.type];
        this.puff(b.x + Math.random() * size, b.y + Math.random() * size, 26, 0x4a403c, 2.4, 6, -17, 1.4, 0.5);
      } else if (b.type === 'potter' && b.active && b.workers > 0 && b.stock!.clay > 1 && Math.random() < 0.55) {
        this.puff(b.x + 1.55, b.y + 0.6, 31, 0xd9cfc2, 2.6 + Math.random(), 5 + Math.random() * 6, -14, 1.1, 0.42);
      } else if (b.type === 'temple' && b.workers > 0 && Math.random() < 0.22) {
        this.puff(b.x + 1.5, b.y + 2.75, 10, 0xf4ead8, 2.2, 3, -11, 0.7, 0.36);
      }
    }
  }

  // --- Sélection ---------------------------------------------------------------------------------

  /** Bâtiment dont le dessin couvre ce point du monde, transparence comprise. */
  pickAt(wx: number, wy: number): { id: number; depth: number } | null {
    let best: { id: number; depth: number } | null = null;
    for (const [id, v] of this.views) {
      const s = v.sprite;
      if (best && s.zIndex < best.depth) continue;
      if (solidAt(this.atlas.get(v.key), wx - s.x, wy - s.y)) best = { id, depth: s.zIndex };
    }
    return best;
  }
}

function solidAt(s: Stamp, dx: number, dy: number): boolean {
  const px = Math.floor(dx * 2 + s.anchorX * s.w);
  const py = Math.floor(dy * 2 + s.anchorY * s.h);
  if (px < 0 || py < 0 || px >= s.w || py >= s.h) return false;
  return s.page.getImageData(s.x + px, s.y + py, 1, 1).data[3]! > 140;
}

const BAYS: readonly (readonly [number, number])[] = [[1.12, 1.1], [1.96, 1.12], [1.1, 1.92], [1.94, 1.94]];
const third = (v: number, max: number): number => (v <= 0 ? 0 : Math.min(3, Math.max(1, Math.ceil((v / max) * 3))));

/** Détails ajoutés selon ce que contient le bâtiment. */
function extrasOf(w: World, b: Building): { key: string; u: number; v: number }[] {
  void w;
  if (b.type === 'granary') {
    const level = third(stored(b), BUILDINGS.granary.capacity!);
    return level ? [{ key: `grain-pile-${level}`, u: 0, v: 0 }] : [];
  }
  if (b.farm) return b.stock!.grain > 0 ? [{ key: 'sheaf', u: 0, v: 0 }] : [];
  if (b.type === 'warehouse') {
    return TRADE_GOODS.flatMap((g, i) => {
      const level = third(b.stock![g], WAREHOUSE_BAY);
      return level ? [{ key: `stack-${g}-${level}`, u: BAYS[i]![0], v: BAYS[i]![1] }] : [];
    });
  }
  if (b.site && b.site.stage < PYRAMID_STAGES.length) {
    const part = Math.floor((b.site.work / PYRAMID_STAGES[b.site.stage]!.work) * 3);
    return part > 0 ? [{ key: `course-${b.site.stage}-${Math.min(2, part)}`, u: 0, v: 0 }] : [];
  }
  return [];
}

/** Problème le plus urgent d'un bâtiment, montré par une pastille. */
export function signOf(w: World, b: Building): SignName | '' {
  if (b.burning) return '';
  if (b.house) {
    const h = b.house;
    if (h.pop <= 0) return '';
    if (h.sick > 0) return 'sick';
    if (h.down < 4) return '';
    const cause = missingFor(w, b, h.level);
    return cause === 'variety' ? 'food' : cause === 'beauty' || cause === 'papyrus' || !cause ? '' : cause;
  }
  const def = BUILDINGS[b.type];
  if (!b.active) return 'paused';
  if (def.needsRoad && w.roadsBeside(b).length === 0) return 'road';
  if (def.workers > 0 && b.workers === 0 && !(b.site && b.site.stage >= PYRAMID_STAGES.length)) return 'worker';
  if (b.farm || def.makes) {
    const state = deliveryState(w, b);
    if (state === 'cut' || state === 'none') return 'road';
  }
  if (b.farm && b.stock!.grain > 0 && w.crew(b.id, 'porter') === 0) return 'full';
  if (b.type === 'potter' && b.stock!.clay < 2 && b.workers > 0) return 'clay';
  if (def.makes && b.stock![def.makes.good] >= OUTPUT_LIMIT) return 'full';
  return '';
}
