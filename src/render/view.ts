import { Application, Container, Sprite } from 'pixi.js';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { CELLS, SIZE, at, eachCell, inMap, xOf, yOf } from '../sim/grid';
import { ROYAL_ROAD, type Building, type Walker } from '../sim/types';
import { missingFor } from '../sim/systems/housing';
import { OUTPUT_LIMIT } from '../sim/systems/production';
import { deliveryState } from '../sim/queries';
import { paceOf } from '../sim/systems/walkers';
import type { World } from '../sim/world';
import type { Atlas, Stamp } from './atlas';
import { WALK_FRAMES } from './art/people';
import { FLAME_FRAMES } from './art/works';
import type { SignName } from './art/signs';
import { Camera } from './camera';
import { HAZE, bakeGround, destroyGround, makeNoise } from './ground';
import { PeopleSheet, buildAtlas, buildingKey, menuKey, previewKey, sceneryKey } from './sprites';
import { overlayCells, overlayScore, rampColor, type OverlayId } from './overlays';
import { WaterLayer } from './water';

export interface CellMark {
  t: number;
  color: number;
  alpha: number;
}

/** Bâtiment ou route en cours de placement. */
export interface Ghost {
  sprites: { type: BuildingType; x: number; y: number; ok: boolean }[];
  marks: CellMark[];
}

export type Picked = { kind: 'building'; id: number } | { kind: 'walker'; id: number } | null;

export interface ViewOptions {
  /** Rendu allégé pour les machines sans carte graphique : eau fixe. */
  calm?: boolean;
  resolution?: number;
}

interface Puff {
  sprite: Sprite;
  age: number;
  life: number;
  drift: number;
}

interface Spark {
  sprite: Sprite;
  vx: number;
  vy: number;
  life: number;
}

/** Affiche une ville. Lit l'état de la simulation et ne le modifie jamais. */
export class WorldView {
  readonly camera = new Camera();
  readonly canvas: HTMLCanvasElement;
  /** Nom de la carte graphique, pour les mesures. */
  readonly gpu: string;
  readonly software: boolean;
  calm: boolean;

  private readonly root = new Container({ isRenderGroup: true, label: 'monde' });
  private readonly roads = new Container({ label: 'routes' });
  private readonly tints = new Container({ label: 'calque' });
  private readonly marks = new Container({ label: 'cases' });
  private readonly things = new Container({ label: 'objets', sortableChildren: true });
  private readonly signs = new Container({ label: 'pastilles' });
  private readonly people: PeopleSheet;

  private world: World | null = null;
  private ground: Container | null = null;
  private water: WaterLayer | null = null;
  private topology = -1;
  private tick = -1;
  private fertilityTick = -1;
  private readonly roadSprites = new Map<number, Sprite>();
  private readonly scenery = new Map<number, Sprite>();
  private readonly buildings = new Map<number, { sprite: Sprite; key: string; sign: Sprite | null; signKey: string }>();
  private readonly flames = new Map<number, Sprite[]>();
  private readonly puffs: Puff[] = [];
  private smokeClock = 0;
  private overlay: OverlayId = 'none';
  private overlayStamp = -1;
  private readonly walkers = new Map<number, { sprite: Sprite; seen: number }>();
  private readonly idle: Sprite[] = [];
  private readonly ghosts: Sprite[] = [];
  private readonly sparks: Spark[] = [];
  private frameNo = 0;
  selected = 0;

  static async create(host: HTMLElement, options: ViewOptions = {}): Promise<WorldView> {
    const app = new Application();
    await app.init({
      preference: 'webgl',
      background: HAZE,
      antialias: false,
      autoDensity: true,
      resolution: options.resolution ?? Math.min(2, window.devicePixelRatio || 1),
      width: Math.max(1, host.clientWidth),
      height: Math.max(1, host.clientHeight),
      autoStart: false,
      sharedTicker: false,
      powerPreference: 'high-performance',
    });
    // L'atlas tient en deux pages. Un shader prévu pour 4 textures au lieu de 16 est bien moins lourd.
    limitBatchTextures(app, 4);
    host.appendChild(app.canvas);
    return new WorldView(app, buildAtlas(), options);
  }

  private constructor(
    private readonly app: Application,
    private readonly atlas: Atlas,
    options: ViewOptions,
  ) {
    this.canvas = app.canvas;
    this.canvas.dataset.testid = 'world';
    this.people = new PeopleSheet(atlas);
    this.gpu = gpuName(app);
    this.software = /swiftshader|llvmpipe|software|basic render/i.test(this.gpu);
    this.calm = options.calm ?? this.software;
    app.stage.addChild(this.root);
    this.root.addChild(this.roads, this.tints, this.marks, this.things, this.signs);
    this.resize(app.renderer.screen.width, app.renderer.screen.height);
  }

  // --- Cycle de vie ------------------------------------------------------------------------------

  /** Affiche une nouvelle ville. */
  attach(world: World): void {
    this.detach();
    this.world = world;
    const noise = makeNoise(world.s.seed + 77);
    this.ground = bakeGround(world.s.map, noise);
    this.water = new WaterLayer(world.s.map, noise, this.calm);
    this.root.addChildAt(this.ground, 0);
    this.root.addChildAt(this.water.mesh, 1);
    this.topology = -1;
    this.tick = -1;
  }

  detach(): void {
    if (this.ground) destroyGround(this.ground);
    this.water?.destroy();
    this.ground = null;
    this.water = null;
    this.world = null;
    this.selected = 0;
    for (const s of this.roadSprites.values()) s.destroy();
    for (const s of this.scenery.values()) s.destroy();
    for (const b of this.buildings.values()) {
      b.sprite.destroy();
      b.sign?.destroy();
    }
    for (const a of this.walkers.values()) a.sprite.destroy();
    for (const s of this.sparks) s.sprite.destroy();
    for (const p of this.puffs) p.sprite.destroy();
    for (const list of this.flames.values()) for (const f of list) f.destroy();
    this.puffs.length = 0;
    this.flames.clear();
    this.setOverlay('none');
    this.roadSprites.clear();
    this.scenery.clear();
    this.buildings.clear();
    this.walkers.clear();
    this.sparks.length = 0;
    this.setGhost(null);
  }

  destroy(): void {
    this.detach();
    this.app.destroy(true, { children: true, texture: true });
  }

  resize(width: number, height: number): void {
    this.app.renderer.resize(width, height);
    this.camera.width = width;
    this.camera.height = height;
  }

  // --- Image -------------------------------------------------------------------------------------

  /** Dessine une image. `alpha` : fraction du tick en cours, `now` : millisecondes. */
  frame(alpha: number, now: number, dt: number): void {
    const { world, camera } = this;
    if (world) {
      this.frameNo++;
      if (world.topology !== this.topology) {
        this.syncGround(world);
        this.tick = -1;
      }
      if (world.s.tick !== this.tick) {
        this.tick = world.s.tick;
        this.syncBuildings(world);
      }
      // La fertilité ne change qu'au plus haut de la crue ; une lecture par jour suffit.
      const day = world.s.tick >> 3;
      if (day !== this.fertilityTick || this.topology !== world.topology) {
        this.fertilityTick = day;
        this.water!.refresh(world.s.map);
      }
      this.topology = world.topology;
      this.water!.animate(world.s.flood.level / 10, now / 1000);
      this.syncOverlay(world);
      this.syncWalkers(world, alpha);
      this.syncFlames(world, now);
      this.moveSmoke(world, dt);
      this.moveSparks(dt);
    }
    const z = camera.zoom;
    this.root.scale.set(z);
    this.root.position.set(Math.round(camera.width / 2 - camera.x * z), Math.round(camera.height / 2 - camera.y * z));
    this.canvas.dataset.camera = `${camera.x.toFixed(2)},${camera.y.toFixed(2)},${z.toFixed(4)}`;
    this.app.renderer.render(this.app.stage);
  }

  private syncGround(w: World): void {
    const { road } = w.s.map;
    for (let t = 0; t < CELLS; t++) {
      const old = this.roadSprites.get(t);
      if (road[t]) {
        const x = xOf(t);
        const y = yOf(t);
        const link = (nx: number, ny: number, bit: number, edge: boolean): number =>
          (inMap(nx, ny) ? road[at(nx, ny)] : edge) ? bit : 0;
        const royal = road[t] === ROYAL_ROAD;
        const mask = link(x, y - 1, 1, royal) | link(x + 1, y, 2, false) | link(x, y + 1, 4, royal) | link(x - 1, y, 8, false);
        const stamp = this.atlas.get(`${royal ? 'royal' : 'road'}-${mask}`);
        if (old) old.texture = stamp.texture;
        else {
          const s = this.stamp(stamp);
          s.position.set((x - y) * 32, (x + y) * 16);
          this.roads.addChild(s);
          this.roadSprites.set(t, s);
        }
        const s = this.roadSprites.get(t)!;
        s.anchor.set(stamp.anchorX, stamp.anchorY);
      } else if (old) {
        old.destroy();
        this.roadSprites.delete(t);
      }

      const key = w.building[t] ? null : sceneryKey(w.s.map, t);
      const seen = this.scenery.get(t);
      if (key && !seen) {
        const s = this.stamp(this.atlas.get(key));
        this.place(s, xOf(t), yOf(t), 1);
        this.things.addChild(s);
        this.scenery.set(t, s);
      } else if (!key && seen) {
        seen.destroy();
        this.scenery.delete(t);
      }
    }
  }

  private syncBuildings(w: World): void {
    for (const [id, view] of this.buildings) {
      if (!w.get(id)) {
        view.sprite.destroy();
        view.sign?.destroy();
        this.buildings.delete(id);
      }
    }
    for (const b of w.s.buildings) {
      const key = buildingKey(w, b);
      let view = this.buildings.get(b.id);
      if (!view) {
        view = { sprite: this.stamp(this.atlas.get(key)), key, sign: null, signKey: '' };
        this.place(view.sprite, b.x, b.y, BUILDINGS[b.type].size);
        this.things.addChild(view.sprite);
        this.buildings.set(b.id, view);
      } else if (view.key !== key) {
        const stamp = this.atlas.get(key);
        view.key = key;
        view.sprite.texture = stamp.texture;
        view.sprite.anchor.set(stamp.anchorX, stamp.anchorY);
      }
      if (this.overlay !== 'none') {
        const score = overlayScore(w, b, this.overlay);
        view.sprite.tint = score === null ? 0xffffff : rampColor(score);
        view.sprite.alpha = score === null ? 0.28 : 1;
      } else {
        view.sprite.alpha = 1;
        view.sprite.tint = b.id === this.selected ? 0xfff0b8 : b.burning ? 0xd8a48c : b.active ? 0xffffff : 0xb9b0a6;
      }
      this.syncSign(w, b, view);
    }
  }

  private syncSign(w: World, b: Building, view: { sign: Sprite | null; signKey: string }): void {
    const name = signOf(w, b);
    if (name === view.signKey) return;
    view.signKey = name;
    view.sign?.destroy();
    view.sign = null;
    if (!name) return;
    const size = BUILDINGS[b.type].size;
    const s = this.stamp(this.atlas.get(`sign-${name}`));
    const [px, py] = [(b.x - b.y) * 32, (b.x + b.y + size) * 16];
    s.position.set(px, py - (b.type === 'farm' ? 16 : b.type === 'granary' ? 52 : 34));
    this.signs.addChild(s);
    view.sign = s;
  }

  private syncWalkers(w: World, alpha: number): void {
    const { camera, frameNo } = this;
    const halfW = camera.width / 2 / camera.zoom + 40;
    const halfH = camera.height / 2 / camera.zoom + 50;
    for (const a of w.s.walkers) {
      const moving = a.next !== a.tile;
      const pace = paceOf(a.kind);
      const k = moving ? Math.min(1, (a.step + alpha) / pace) : 0;
      const dir = a.next - a.tile;
      const du = dir === 1 ? 1 : dir === -1 ? -1 : 0;
      const dv = dir === SIZE ? 1 : dir === -SIZE ? -1 : 0;
      // Chacun marche à sa droite, avec un petit écart personnel : les groupes restent lisibles.
      const lane = 0.15 + ((a.id * 7) % 5) * 0.03;
      const u = (a.tile % SIZE) + 0.5 + du * k - dv * lane;
      const v = ((a.tile / SIZE) | 0) + 0.5 + dv * k + du * lane;
      const x = (u - v) * 32;
      const y = (u + v) * 16;
      let view = this.walkers.get(a.id);
      const visible = Math.abs(x - camera.x) < halfW && Math.abs(y - camera.y) < halfH;
      if (!view) {
        const sprite = this.idle.pop() ?? new Sprite();
        view = { sprite, seen: frameNo };
        this.walkers.set(a.id, view);
        this.things.addChild(sprite);
      }
      view.seen = frameNo;
      view.sprite.visible = visible;
      if (!visible) continue;
      const back = du < 0 || dv < 0;
      const f = Math.floor((a.walked * pace + a.step + alpha + a.id) * 0.95) % WALK_FRAMES;
      const stamp = this.people.frame(a, back, f);
      const s = view.sprite;
      s.texture = stamp.texture;
      s.anchor.set(stamp.anchorX, stamp.anchorY);
      s.position.set(x, y);
      s.scale.x = du > 0 || dv < 0 ? 1 : -1;
      s.zIndex = (u + v - 1) * 10;
    }
    for (const [id, view] of this.walkers) {
      if (view.seen === frameNo) continue;
      view.sprite.removeFromParent();
      view.sprite.visible = true;
      this.idle.push(view.sprite);
      this.walkers.delete(id);
    }
  }

  private stamp(s: Stamp): Sprite {
    const sprite = new Sprite(s.texture);
    sprite.anchor.set(s.anchorX, s.anchorY);
    return sprite;
  }

  private place(s: Sprite, x: number, y: number, size: number): void {
    s.position.set((x - y) * 32, (x + y) * 16);
    s.zIndex = (x + y + size - 1) * 10;
  }

  // --- Placement et sélection --------------------------------------------------------------------

  setGhost(ghost: Ghost | null): void {
    for (const s of this.ghosts) s.destroy();
    this.ghosts.length = 0;
    this.setMarks(ghost?.marks ?? []);
    for (const g of ghost?.sprites ?? []) {
      const s = this.stamp(this.atlas.get(previewKey(g.type)));
      this.place(s, g.x, g.y, BUILDINGS[g.type].size);
      s.alpha = 0.72;
      s.tint = g.ok ? 0xf2ffe0 : 0xff8f7a;
      this.things.addChild(s);
      this.ghosts.push(s);
    }
  }

  private setMarks(marks: readonly CellMark[]): void {
    this.fillMarks(this.marks, marks);
  }

  private fillMarks(layer: Container, marks: readonly CellMark[]): void {
    const { children } = layer;
    const stamp = this.atlas.get('cell');
    marks.forEach((m, i) => {
      let s = children[i] as Sprite | undefined;
      if (!s) {
        s = this.stamp(stamp);
        layer.addChild(s);
      }
      s.visible = true;
      s.position.set((xOf(m.t) - yOf(m.t)) * 32, (xOf(m.t) + yOf(m.t)) * 16);
      s.tint = m.color;
      s.alpha = m.alpha;
    });
    for (let i = marks.length; i < children.length; i++) children[i]!.visible = false;
  }

  // --- Calques -----------------------------------------------------------------------------------

  get currentOverlay(): OverlayId {
    return this.overlay;
  }

  setOverlay(id: OverlayId): void {
    this.overlay = id;
    this.overlayStamp = -1;
    this.tick = -1;
    if (id === 'none') this.fillMarks(this.tints, []);
  }

  private syncOverlay(w: World): void {
    if (this.overlay === 'none') return;
    const stamp = w.topology * 1_000_000 + (w.s.tick >> 5);
    if (stamp === this.overlayStamp) return;
    this.overlayStamp = stamp;
    this.fillMarks(this.tints, overlayCells(w, this.overlay));
  }

  /** Case sous un point de l'écran, ou -1. */
  tileAt(sx: number, sy: number): number {
    const [u, v] = this.camera.cellAt(sx, sy);
    const x = Math.floor(u);
    const y = Math.floor(v);
    return inMap(x, y) ? at(x, y) : -1;
  }

  /** Bâtiment ou marcheur dessiné sous un point de l'écran, transparence comprise. */
  pick(sx: number, sy: number): Picked {
    if (!this.world) return null;
    const [wx, wy] = this.camera.toWorld(sx, sy);
    let best: Picked = null;
    let depth = -Infinity;
    for (const [id, view] of this.walkers) {
      const s = view.sprite;
      if (s.visible && s.zIndex >= depth && Math.abs(wx - s.x) < 9 && wy < s.y + 4 && wy > s.y - 28) {
        depth = s.zIndex;
        best = { kind: 'walker', id };
      }
    }
    for (const [id, view] of this.buildings) {
      const s = view.sprite;
      if (s.zIndex < depth) continue;
      if (this.solidAt(this.atlas.get(view.key), wx - s.x, wy - s.y)) {
        depth = s.zIndex;
        best = { kind: 'building', id };
      }
    }
    if (best) return best;
    const t = this.tileAt(sx, sy);
    const b = t >= 0 ? this.world.at(t) : undefined;
    return b ? { kind: 'building', id: b.id } : null;
  }

  private solidAt(s: Stamp, dx: number, dy: number): boolean {
    const px = Math.floor(dx * 2 + s.anchorX * s.w);
    const py = Math.floor(dy * 2 + s.anchorY * s.h);
    if (px < 0 || py < 0 || px >= s.w || py >= s.h) return false;
    return s.page.getImageData(s.x + px, s.y + py, 1, 1).data[3]! > 140;
  }

  /** Image d'un dessin pour l'interface HTML. */
  thumbnail(type: BuildingType, width: number, height: number): string {
    return cutout(this.atlas.get(menuKey(type)), width, height);
  }

  walkerThumb(a: Walker): string {
    return cutout(this.people.frame(a, false, 1), 44, 44);
  }

  buildingThumb(b: Building, width: number, height: number): string {
    return this.world ? cutout(this.atlas.get(buildingKey(this.world, b)), width, height) : '';
  }

  // --- Effets ------------------------------------------------------------------------------------

  private syncFlames(w: World, now: number): void {
    for (const [id, list] of this.flames) {
      const b = w.get(id);
      if (b?.burning) continue;
      for (const f of list) f.destroy();
      this.flames.delete(id);
    }
    for (const b of w.s.buildings) {
      if (!b.burning) continue;
      let list = this.flames.get(b.id);
      const size = BUILDINGS[b.type].size;
      if (!list) {
        list = Array.from({ length: size * 2 }, (_, i) => {
          const s = new Sprite();
          const u = b.x + ((i * 0.37 + 0.25) % 1) * size;
          const v = b.y + ((i * 0.61 + 0.35) % 1) * size;
          s.position.set((u - v) * 32, (u + v) * 16 - 8 - (i % 3) * 8);
          s.zIndex = (b.x + b.y + size - 1) * 10 + 1;
          this.things.addChild(s);
          return s;
        });
        this.flames.set(b.id, list);
      }
      list.forEach((s, i) => {
        const stamp = this.atlas.get(`flame-${Math.floor(now / 90 + i * 2) % FLAME_FRAMES}`);
        s.texture = stamp.texture;
        s.anchor.set(stamp.anchorX, stamp.anchorY);
        s.scale.set(0.7 + (i % 3) * 0.18);
      });
    }
  }

  /** Fumée des fours en activité et des incendies. */
  private moveSmoke(w: World, dt: number): void {
    const { puffs } = this;
    let n = 0;
    for (const p of puffs) {
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.sprite.destroy();
        continue;
      }
      p.sprite.y -= dt * 15;
      p.sprite.x += dt * p.drift;
      p.sprite.scale.set(0.35 + k * 1.1);
      p.sprite.alpha = 0.42 * (1 - k) * Math.min(1, k * 6);
      puffs[n++] = p;
    }
    puffs.length = n;
    this.smokeClock += dt;
    if (this.smokeClock < 0.24 || puffs.length > 90 || this.overlay !== 'none') return;
    this.smokeClock = 0;
    for (const b of w.s.buildings) {
      const fire = b.burning > 0;
      const kiln = b.type === 'potter' && b.active && b.workers > 0 && b.stock!.clay > 1;
      if (!fire && !(kiln && Math.random() < 0.5)) continue;
      const s = this.stamp(this.atlas.get('smoke'));
      const size = BUILDINGS[b.type].size;
      const u = fire ? b.x + Math.random() * size : b.x + 1.55;
      const v = fire ? b.y + Math.random() * size : b.y + 0.6;
      s.position.set((u - v) * 32, (u + v) * 16 - (fire ? 26 : 31));
      s.tint = fire ? 0x4a403c : 0xd9cfc2;
      s.alpha = 0;
      this.signs.addChildAt(s, 0);
      puffs.push({ sprite: s, age: 0, life: 2.2 + Math.random() * 1.4, drift: 4 + Math.random() * 7 });
    }
  }

  /** Gerbe d'éclats au-dessus d'une case. */
  burst(t: number, color: number, count = 9): void {
    if (t < 0 || this.sparks.length > 160) return;
    const b = this.world?.at(t);
    const size = b ? BUILDINGS[b.type].size : 1;
    const x = b ? b.x : xOf(t);
    const y = b ? b.y : yOf(t);
    for (let i = 0; i < count; i++) {
      const s = this.stamp(this.atlas.get('spark'));
      const u = x + Math.random() * size;
      const v = y + Math.random() * size;
      s.position.set((u - v) * 32, (u + v) * 16 - Math.random() * 26);
      s.tint = color;
      s.zIndex = (x + y + 2 * size) * 10;
      this.signs.addChild(s);
      this.sparks.push({ sprite: s, vx: (Math.random() - 0.5) * 16, vy: -14 - Math.random() * 22, life: 0.7 + Math.random() * 0.5 });
    }
  }

  private moveSparks(dt: number): void {
    const { sparks } = this;
    let n = 0;
    for (const p of sparks) {
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.destroy();
        continue;
      }
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.alpha = Math.min(1, p.life * 1.8);
      sparks[n++] = p;
    }
    sparks.length = n;
  }

  /** Bâtiments et marcheurs actuellement affichés. */
  get spriteCount(): number {
    return this.things.children.length;
  }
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
  if (def.workers > 0 && b.workers === 0) return 'worker';
  if (b.farm || def.makes) {
    const state = deliveryState(w, b);
    if (state === 'cut' || state === 'none') return 'road';
  }
  if (b.farm && b.stock!.grain > 0 && w.crew(b.id, 'porter') === 0) return 'full';
  if (b.type === 'potter' && b.stock!.clay < 2 && b.workers > 0) return 'clay';
  if (def.makes && b.stock![def.makes.good] >= OUTPUT_LIMIT) return 'full';
  return '';
}

function cutout(s: Stamp, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  const k = Math.min((width * 2) / s.w, (height * 2) / s.h, 1);
  ctx.drawImage(s.page.canvas, s.x, s.y, s.w, s.h, width - (s.w * k) / 2, height - (s.h * k) / 2, s.w * k, s.h * k);
  return canvas.toDataURL();
}

function limitBatchTextures(app: Application, count: number): void {
  const { limits } = app.renderer as unknown as { limits?: { maxBatchableTextures: number } };
  if (limits && limits.maxBatchableTextures > count) limits.maxBatchableTextures = count;
}

function gpuName(app: Application): string {
  const gl = (app.renderer as { gl?: WebGL2RenderingContext }).gl;
  if (!gl) return 'inconnue';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Marques de toutes les cases d'une emprise. */
export function footprint(x: number, y: number, size: number, color: number, alpha: number): CellMark[] {
  const marks: CellMark[] = [];
  eachCell(x, y, size, (t) => marks.push({ t, color, alpha }));
  return marks;
}
