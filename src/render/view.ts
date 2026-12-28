import { Application, Container, Sprite } from 'pixi.js';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import type { ScenarioId } from '../data/scenarios';
import { DAYS_PER_MONTH, TICKS_PER_DAY } from '../data/time';
import { dateOf } from '../sim/calendar';
import { CELLS, SIZE, at, eachCell, inMap, xOf, yOf } from '../sim/grid';
import { paceOf } from '../sim/systems/walkers';
import { RIVER, ROYAL_ROAD, type Building, type Walker } from '../sim/types';
import type { World } from '../sim/world';
import { Ambient } from './ambient';
import { WALK_FRAMES } from './art/people';
import type { Atlas, Stamp } from './atlas';
import { BuildingLayer } from './buildingLayer';
import { Camera } from './camera';
import { SkyLayer } from './clouds';
import { diorama } from './dioramas';
import { HAZE, bakeGround, destroyGround, makeNoise } from './ground';
import { overlayCells, type OverlayId } from './overlays';
import { SceneryLayer, riverCourse } from './scenery';
import { PeopleSheet, buildAtlas, buildingKey, menuKey, previewKey } from './sprites';
import { WaterLayer, seasonLook } from './water';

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
  /** Rendu allégé pour les machines sans carte graphique : eau fixe, pas d'ombres de nuages. */
  calm?: boolean;
  resolution?: number;
}

interface Spark {
  sprite: Sprite;
  vx: number;
  vy: number;
  life: number;
}

/** Niveau de maison à partir duquel les rues voisines sont pavées. */
const PAVED_FROM = 5;

/** Affiche une ville. Lit l'état de la simulation et ne le modifie jamais. */
export class WorldView {
  readonly camera = new Camera();
  readonly canvas: HTMLCanvasElement;
  /** Nom de la carte graphique, pour les mesures. */
  readonly gpu: string;
  readonly software: boolean;
  readonly calm: boolean;
  selected = 0;

  private readonly root = new Container({ isRenderGroup: true, label: 'monde' });
  // Ces deux couches bougent rarement : à part, PixiJS garde leur dessin prêt d'une image à l'autre.
  private readonly flat = new Container({ isRenderGroup: true, label: 'sol vivant' });
  private readonly roads = new Container({ isRenderGroup: true, label: 'routes' });
  private readonly tints = new Container({ label: 'calque' });
  private readonly marks = new Container({ label: 'cases' });
  private readonly things = new Container({ label: 'objets', sortableChildren: true });
  private readonly signs = new Container({ label: 'pastilles' });
  private readonly sky = new Container({ label: 'oiseaux' });

  private readonly people: PeopleSheet;
  private readonly buildings: BuildingLayer;
  private readonly scenery: SceneryLayer;
  private readonly ambient: Ambient;

  private world: World | null = null;
  private ground: Container | null = null;
  private water: WaterLayer | null = null;
  private clouds: SkyLayer | null = null;
  private topology = -1;
  private tick = -1;
  private day = -1;
  private fresh = true;
  private paved = '';
  private overlay: OverlayId = 'none';
  private overlayStamp = -1;
  private readonly roadSprites = new Map<number, Sprite>();
  private readonly walkers = new Map<number, { sprite: Sprite; seen: number }>();
  private readonly idle: Sprite[] = [];
  private readonly ghosts: Sprite[] = [];
  private readonly sparks: Spark[] = [];
  private frameNo = 0;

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
    // L'atlas tient en quelques pages. Un shader prévu pour 4 textures au lieu de 16 est bien moins lourd.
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
    this.buildings = new BuildingLayer(atlas, this.things, this.signs);
    this.scenery = new SceneryLayer(atlas, this.things, this.flat);
    this.ambient = new Ambient(atlas, this.things, this.flat, this.sky);
    app.stage.addChild(this.root);
    this.root.addChild(this.flat, this.roads, this.tints, this.marks, this.things, this.signs, this.sky);
    this.resize(app.renderer.screen.width, app.renderer.screen.height);
  }

  // --- Cycle de vie ------------------------------------------------------------------------------

  /** Affiche une nouvelle ville. `quiet` : simple décor, sans alertes. */
  attach(world: World, quiet = false): void {
    this.detach();
    this.world = world;
    this.buildings.quiet = quiet;
    const noise = makeNoise(world.s.seed + 77);
    this.water = new WaterLayer(world.s.map, noise, this.calm, riverCourse(world.s.map).along);
    this.ground = bakeGround(world.s.map, noise, this.calm ? null : this.water.noise);
    this.root.addChildAt(this.ground, 0);
    this.root.addChildAt(this.water.mesh, 1);
    if (!this.calm) {
      this.clouds = new SkyLayer(this.water.noise);
      this.root.addChildAt(this.clouds.mesh, this.root.getChildIndex(this.things) + 1);
    }
    this.scenery.attach(world);
    this.ambient.attach(world);
    this.topology = -1;
    this.tick = -1;
    this.day = -1;
    this.fresh = true;
    this.paved = '';
  }

  detach(): void {
    this.setGhost(null);
    this.setOverlay('none');
    this.scenery.clear();
    this.ambient.clear();
    this.buildings.clear();
    this.clouds?.destroy();
    if (this.ground) destroyGround(this.ground);
    // En dernier : le ciel et le sol lisent la texture de bruit de l'eau.
    this.water?.destroy();
    this.clouds = null;
    this.water = null;
    this.ground = null;
    this.world = null;
    this.selected = 0;
    for (const s of this.roadSprites.values()) s.destroy();
    for (const a of this.walkers.values()) a.sprite.destroy();
    for (const s of this.sparks) s.sprite.destroy();
    this.roadSprites.clear();
    this.walkers.clear();
    this.sparks.length = 0;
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

  /** Dessine une image. `alpha` : fraction du tick en cours, `now` : ms, `dt` : secondes, `pace` : vitesse du jeu. */
  frame(alpha: number, now: number, dt: number, pace = 1): void {
    const { world, camera } = this;
    if (world) this.updateWorld(world, alpha, now, dt, pace);
    camera.settle(dt);
    const z = camera.zoom;
    this.root.scale.set(z);
    // Calé sur les pixels réels de l'écran : net partout, et deux fois plus fluide sur un écran Retina.
    const dense = this.app.renderer.resolution;
    this.root.position.set(Math.round((camera.width / 2 - camera.x * z) * dense) / dense, Math.round((camera.height / 2 - camera.y * z) * dense) / dense);
    this.canvas.dataset.camera = `${camera.x.toFixed(2)},${camera.y.toFixed(2)},${z.toFixed(4)}`;
    this.app.renderer.render(this.app.stage);
  }

  private updateWorld(w: World, alpha: number, now: number, dt: number, pace: number): void {
    this.frameNo++;
    const moved = w.topology !== this.topology;
    if (moved) {
      this.topology = w.topology;
      this.syncRoads(w);
      this.scenery.sync(w);
    }
    const day = Math.floor(w.s.tick / TICKS_PER_DAY);
    if (moved || day !== this.day) {
      this.day = day;
      this.water!.refresh(w.s.map);
      this.scenery.season(w);
      this.ambient.syncCrews(w, this.overlay === 'none');
      this.syncPaving(w);
    }
    if (moved || w.s.tick !== this.tick) {
      const force = moved || this.tick < 0;
      this.tick = w.s.tick;
      this.buildings.sync(w, this.selected, this.overlay, this.fresh, force);
      this.fresh = false;
    }
    const date = dateOf(w.s.tick);
    const look = seasonLook(date.month, (date.day - 1) / DAYS_PER_MONTH);
    this.water!.animate(w.s.flood.level / 10, now / 1000, look);
    this.clouds?.animate(now / 1000, look.light);
    if (!this.calm) this.scenery.sway(now);
    this.syncOverlay(w);
    this.syncWalkers(w, alpha);
    this.ambient.update(w, dt, pace, now, this.camera);
    this.buildings.animate(w, dt, now, this.overlay === 'none');
    this.moveSparks(dt);
    for (const layer of [this.things, this.flat, this.roads]) this.cull(layer);
  }

  /** Écarte du dessin ce qui est hors de l'écran. `visible` reste libre pour les autres usages. */
  private cull(layer: Container): void {
    const { x, y, zoom, width, height } = this.camera;
    // La caméra peut encore bouger un peu avant le dessin : on garde une marge.
    const halfW = width / 2 / zoom + 48;
    const halfH = height / 2 / zoom + 48;
    for (const child of layer.children) {
      const s = child as Sprite;
      if (!s.visible) continue;
      const { width: w, height: h } = s.texture;
      const on = Math.abs(s.x - x) < halfW + w && Math.abs(s.y - y) < halfH + h;
      if (s.renderable !== on) s.renderable = on;
    }
  }

  // --- Routes ------------------------------------------------------------------------------------

  private syncRoads(w: World): void {
    const { road } = w.s.map;
    for (let t = 0; t < CELLS; t++) {
      const old = this.roadSprites.get(t);
      if (!road[t]) {
        old?.destroy();
        this.roadSprites.delete(t);
      } else if (!old) {
        const s = new Sprite();
        s.position.set((xOf(t) - yOf(t)) * 32, (xOf(t) + yOf(t)) * 16);
        this.roads.addChild(s);
        this.roadSprites.set(t, s);
      }
    }
    this.paved = '';
  }

  /** Forme et revêtement des routes. Les rues des beaux quartiers sont pavées. */
  private syncPaving(w: World): void {
    const fine = w.s.buildings.filter((b) => (b.house ? b.house.level >= PAVED_FROM : b.type === 'temple' || b.type === 'pyramid'));
    const stamp = `${w.topology}/${fine.map((b) => b.id).join()}`;
    if (stamp === this.paved) return;
    this.paved = stamp;
    const { road } = w.s.map;
    const smart = new Set(fine.flatMap((b) => w.roadsNear(b)));
    for (const [t, s] of this.roadSprites) {
      const x = xOf(t);
      const y = yOf(t);
      const royal = road[t] === ROYAL_ROAD;
      const link = (nx: number, ny: number, bit: number, edge: boolean): number => ((inMap(nx, ny) ? road[at(nx, ny)] : edge) ? bit : 0);
      const mask = link(x, y - 1, 1, royal) | link(x + 1, y, 2, false) | link(x, y + 1, 4, royal) | link(x - 1, y, 8, false);
      this.dress(s, this.atlas.get(`${royal ? 'royal' : smart.has(t) ? 'paved' : 'road'}-${mask}`));
    }
  }

  // --- Marcheurs ---------------------------------------------------------------------------------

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
      const visible = Math.abs(x - camera.x) < halfW && Math.abs(y - camera.y) < halfH;
      let view = this.walkers.get(a.id);
      if (!view) {
        view = { sprite: this.idle.pop() ?? new Sprite(), seen: frameNo };
        this.walkers.set(a.id, view);
        this.things.addChild(view.sprite);
      }
      view.seen = frameNo;
      const s = view.sprite;
      if (s.visible !== visible) s.visible = visible;
      if (!visible) continue;
      const f = Math.floor((a.walked * pace + a.step + alpha + a.id) * 0.95) % WALK_FRAMES;
      this.dress(s, this.people.frame(a, du < 0 || dv < 0, f));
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

  private dress(s: Sprite, stamp: Stamp): void {
    if (s.texture === stamp.texture) return;
    s.texture = stamp.texture;
    s.anchor.set(stamp.anchorX, stamp.anchorY);
  }

  // --- Placement et calques ----------------------------------------------------------------------

  setGhost(ghost: Ghost | null): void {
    for (const s of this.ghosts) s.destroy();
    this.ghosts.length = 0;
    this.fillMarks(this.marks, ghost?.marks ?? []);
    for (const g of ghost?.sprites ?? []) {
      const s = this.stamp(this.atlas.get(previewKey(g.type)));
      s.position.set((g.x - g.y) * 32, (g.x + g.y) * 16);
      s.zIndex = (g.x + g.y + BUILDINGS[g.type].size - 1) * 10;
      s.alpha = 0.72;
      s.tint = g.ok ? 0xf2ffe0 : 0xff8f7a;
      this.things.addChild(s);
      this.ghosts.push(s);
    }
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

  get currentOverlay(): OverlayId {
    return this.overlay;
  }

  setOverlay(id: OverlayId): void {
    this.overlay = id;
    this.overlayStamp = -1;
    this.tick = -1;
    this.day = -1;
    if (id === 'none') this.fillMarks(this.tints, []);
  }

  private syncOverlay(w: World): void {
    if (this.overlay === 'none') return;
    const stamp = w.topology * 1_000_000 + (w.s.tick >> 5);
    if (stamp === this.overlayStamp) return;
    this.overlayStamp = stamp;
    this.fillMarks(this.tints, overlayCells(w, this.overlay));
  }

  // --- Sélection ---------------------------------------------------------------------------------

  /** Cache les pastilles d'alerte, pour contempler la ville. */
  setQuiet(quiet: boolean): void {
    this.buildings.quiet = quiet;
    this.tick = -1;
  }

  /** Met en valeur un bâtiment. */
  highlight(id: number): void {
    this.selected = id;
    this.tick = -1;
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
    const found = this.buildings.pickAt(wx, wy);
    if (found && found.depth >= depth) return { kind: 'building', id: found.id };
    if (best) return best;
    const t = this.tileAt(sx, sy);
    const b = t >= 0 ? this.world.at(t) : undefined;
    return b ? { kind: 'building', id: b.id } : null;
  }

  // --- Images pour l'interface -------------------------------------------------------------------

  thumbnail(type: BuildingType, width: number, height: number): string {
    return this.picture(menuKey(type), width, height);
  }

  walkerThumb(a: Walker): string {
    return cutout(this.people.frame(a, false, 1), 44, 44);
  }

  buildingThumb(b: Building, width: number, height: number): string {
    return this.world ? this.picture(buildingKey(this.world, b), width, height) : '';
  }

  /** Scène composée pour un ordre de mission ou une fin de partie. */
  diorama(name: ScenarioId | 'won' | 'lost', width: number, height: number): string {
    return diorama(this.atlas, name, width, height);
  }

  /** Image d'un dessin de l'atlas, centrée dans un cadre. */
  picture(key: string, width: number, height: number): string {
    return cutout(this.atlas.get(key), width, height);
  }

  // --- Éclats ------------------------------------------------------------------------------------

  /** Gerbe d'éclats au-dessus d'une case. */
  burst(t: number, color: number, count = 9): void {
    if (t < 0 || this.sparks.length > 220) return;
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
      this.signs.addChild(s);
      this.sparks.push({ sprite: s, vx: (Math.random() - 0.5) * 16, vy: -14 - Math.random() * 22, life: 0.7 + Math.random() * 0.5 });
    }
  }

  /** Poussière soulevée, par exemple par une démolition. */
  dust(t: number, size = 1): void {
    if (t >= 0) this.buildings.dust(xOf(t), yOf(t), size);
  }

  private moveSparks(dt: number): void {
    let n = 0;
    for (const p of this.sparks) {
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.destroy();
        continue;
      }
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.alpha = Math.min(1, p.life * 1.8);
      this.sparks[n++] = p;
    }
    this.sparks.length = n;
  }

  /** Part du fleuve autour du centre de l'écran, de 0 à 1. Sert à l'ambiance sonore. */
  waterNearness(): number {
    if (!this.world) return 0;
    const [u, v] = this.camera.cellAt(this.camera.width / 2, this.camera.height / 2);
    const { terrain, height } = this.world.s.map;
    const level = this.world.s.flood.level / 10;
    let wet = 0;
    let n = 0;
    eachCell(Math.floor(u) - 7, Math.floor(v) - 7, 15, (t) => {
      n++;
      if (terrain[t] === RIVER || (level > 8 && height[t]! > 0 && height[t]! <= level)) wet++;
    });
    return n ? Math.min(1, (wet / n) * 2.2) : 0;
  }

  /** Objets actuellement affichés, pour les mesures. */
  get spriteCount(): number {
    return this.things.children.length + this.flat.children.length;
  }
}

/** Vignettes déjà faites. Une fiche ouverte se redessine plusieurs fois par seconde. */
const cutouts = new WeakMap<Stamp, Map<number, string>>();

function cutout(s: Stamp, width: number, height: number): string {
  const sizes = cutouts.get(s) ?? new Map<number, string>();
  const ready = sizes.get(width * 4096 + height);
  if (ready) return ready;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  // Les petits dessins (personnages, animaux) sont agrandis pour occuper leur cadre.
  const k = Math.min((width * 1.84) / s.w, (height * 1.84) / s.h, 1.7);
  ctx.drawImage(s.page.canvas, s.x, s.y, s.w, s.h, width - (s.w * k) / 2, height - (s.h * k) / 2, s.w * k, s.h * k);
  const url = canvas.toDataURL();
  cutouts.set(s, sizes.set(width * 4096 + height, url));
  return url;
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
