import { FARM_YIELD, MONEY, WALKERS } from '../data/balance';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import type { Cue } from '../audio/sound';
import { MAPS } from '../data/maps';
import type { ScenarioId } from '../data/scenarios';
import { SPEEDS, TICKS_PER_MONTH, TICK_MS } from '../data/time';
import { DEFAULT_PREFS, autosaveId, saveCity, writePrefs, type Prefs } from '../persistence/store';
import { dateOf } from '../sim/calendar';
import { apply, buildRefusal, demolitionLoss, rectTiles, refundOf, roadRefusal, type Command, type Refusal, type Result } from '../sim/commands';
import { at, eachCell, xOf, yOf } from '../sim/grid';
import { coverage, wouldStrand } from '../sim/queries';
import { tick } from '../sim/sim';
import { fertilityUnder } from '../sim/systems/flood';
import type { Building, GameState } from '../sim/types';
import { World, newGame, type GameEvent } from '../sim/world';
import { WorldView, footprint, type CellMark, type Ghost } from '../render/view';
import { BUILDING_TEXT, HOUSE_NAMES, REFUSAL_TEXT, lossText, n, plural } from '../text/fr';
import { showcaseWorld } from './showcase';
import { Tutorial } from './tutorial';

export type Tool = { kind: 'road' } | { kind: 'demolish' } | { kind: 'build'; type: BuildingType };

export type Selection = { kind: 'building'; id: number } | { kind: 'walker'; id: number } | null;

/** Bulle qui suit la souris pendant un placement. */
export interface Tip {
  title: string;
  lines: string[];
  tone: 'ok' | 'warn' | 'bad';
}

const COLORS = { guide: 0xf7e08a, ok: 0x8fd06a, bad: 0xe0523a, range: 0x5aa7d8, served: 0xf2c24a, picked: 0xffd86b, scar: 0xe0523a } as const;

/** Au plus ce nombre de ticks par image : une machine lente ralentit le jeu au lieu de le figer. */
const MAX_TICKS_PER_FRAME = 30;
const UI_PERIOD_MS = 160;

/** Bâtiments que l'on place en série en glissant la souris. */
const SERIAL: ReadonlySet<BuildingType> = new Set<BuildingType>(['house', 'garden']);

/** Partie en cours : horloge, outils et sélection. Fait le lien entre simulation, vue et interface. */
export class Game {
  world: World | null = null;
  /** 0 : pause. Sinon l'une des trois vitesses. */
  speed: 0 | 1 | 2 | 3 = 0;
  tool: Tool | null = null;
  selection: Selection = null;
  tip: Tip | null = null;
  tipX = 0;
  tipY = 0;
  hover = -1;
  /** Vrai pendant qu'une fenêtre bloque le jeu. */
  held = false;
  /** Vrai si la dernière victoire a battu le meilleur temps de la mission. */
  faster = false;
  /** Vrai quand le joueur a masqué l'interface pour contempler sa ville. */
  bare = false;
  tutorial: Tutorial | null = null;
  prefs: Prefs = { ...DEFAULT_PREFS };
  onPrefs: (p: Prefs) => void = () => {};
  /** Dernier souci d'enregistrement automatique, à montrer au joueur. */
  saveTrouble = false;
  onEvent: (e: { type: Cue; tile: number }) => void = () => {};

  private lastSpeed: 1 | 2 | 3 = 1;
  private backlog = 0;
  private lastFrame = 0;
  private lastUi = 0;
  private dragFrom = -1;
  /** Case où l'on vient de bâtir : l'aperçu s'efface jusqu'au prochain mouvement, sinon il dirait « place prise ». */
  private builtOn = -1;
  private hoverAt = 0;
  private raf = 0;
  private savedYear = 0;
  private guides: CellMark[] = [];
  private sparklers: { at: number; tile: number; color: number }[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly tipListeners = new Set<() => void>();

  constructor(readonly view: WorldView) {}

  // --- Abonnements -------------------------------------------------------------------------------

  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  subscribeTip(f: () => void): () => void {
    this.tipListeners.add(f);
    return () => this.tipListeners.delete(f);
  }

  notify(): void {
    for (const f of this.listeners) f();
  }

  private notifyTip(): void {
    for (const f of this.tipListeners) f();
  }

  // --- Parties -----------------------------------------------------------------------------------

  start(scenario: ScenarioId): void {
    this.open(newGame(scenario));
  }

  open(state: GameState): void {
    this.world = new World(state);
    this.view.attach(this.world);
    this.tool = null;
    this.selection = null;
    this.backlog = 0;
    this.speed = 0;
    this.bare = false;
    this.guides = [];
    this.sparklers = [];
    this.savedYear = dateOf(state.tick).year;
    this.view.camera.zoom = 1;
    const [x, y] = MAPS[this.world.def.map].start;
    this.view.camera.centerOn(x, y);
    this.tutorial = state.scenario === 'lesson' ? new Tutorial(this) : null;
    this.setTip(null);
    this.notify();
  }

  close(): void {
    this.world = null;
    this.bare = false;
    this.tool = null;
    this.selection = null;
    this.tutorial = null;
    this.setTip(null);
    this.showTitleScene();
    this.notify();
  }

  /** Une belle cité derrière l'accueil. Elle bouge, mais rien n'y est simulé. */
  showTitleScene(): void {
    this.view.attach(showcaseWorld(), true);
    this.view.camera.zoom = 1.1;
  }

  /** Lente dérive de la caméra au-dessus de la cité de l'accueil. */
  private driftCamera(now: number): void {
    const { camera } = this.view;
    const t = now / 1000;
    camera.centerOn(33 + Math.sin(t / 34) * 4.5, 31.5 + Math.cos(t / 47) * 5);
    // Le menu occupe la gauche : le sujet se décale vers la droite.
    if (camera.width > 900) camera.pan(-190, 0);
  }

  /** Interface masquée et souris au repos : la vue se promène lentement au-dessus de la ville. */
  private wander(now: number, dt: number): void {
    const idle = (now - this.hoverAt) / 1000 - 6;
    if (!this.bare || idle < 0) return;
    const pace = Math.min(1, idle / 5) * 16 * dt;
    this.view.camera.pan(Math.cos(now / 11_000) * pace, Math.sin(now / 8300) * pace);
  }

  /** Après une victoire : la ville continue, sans objectif. */
  keepPlaying(): void {
    this.command({ type: 'keepPlaying' });
  }

  setPrefs(change: Partial<Prefs>): void {
    this.prefs = { ...this.prefs, ...change };
    this.onPrefs(this.prefs);
    // Sans stockage local, les réglages durent le temps de la visite.
    writePrefs(this.prefs).catch(() => {});
    this.notify();
  }

  /** Enregistre la ville sans rien demander, à chaque nouvel an et quand l'onglet se cache. */
  autosave(): void {
    const w = this.world;
    if (!w || w.s.outcome !== 'playing' || w.s.tick === w.startTick) return;
    saveCity('Automatique', w.s, { id: autosaveId(w.s.scenario), auto: true })
      .then(() => (this.saveTrouble = false))
      .catch(() => (this.saveTrouble = true));
  }

  /** Cases que le tutoriel met en valeur. */
  setGuides(spots: readonly { x: number; y: number; size: number }[]): void {
    this.guides = spots.flatMap((s) => footprint(s.x, s.y, s.size, COLORS.guide, 0.6));
    this.refreshGhost();
  }

  // --- Horloge -----------------------------------------------------------------------------------

  run(): void {
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  frame(now: number): void {
    const dt = Math.min(250, now - this.lastFrame);
    this.lastFrame = now;
    const w = this.world;
    if (w && this.speed > 0 && !this.held && w.s.outcome === 'playing') {
      this.backlog += dt * SPEEDS[(this.speed - 1) as 0 | 1 | 2];
      let steps = 0;
      while (this.backlog >= TICK_MS && steps < MAX_TICKS_PER_FRAME) {
        tick(w);
        this.backlog -= TICK_MS;
        steps++;
      }
      if (steps === MAX_TICKS_PER_FRAME) this.backlog = 0;
      const { year } = dateOf(w.s.tick);
      if (year !== this.savedYear) {
        this.savedYear = year;
        this.autosave();
      }
    }
    if (w?.events.length) {
      for (const e of w.events) this.react(e);
      w.events = [];
    }
    this.lightSparklers(now);
    this.wander(now, dt / 1000);
    const running = w && this.speed > 0 && !this.held && w.s.outcome === 'playing';
    // Sans partie, la vue montre la cité de l'accueil, qui vit à vitesse normale.
    if (!w) {
      this.driftCamera(now);
      this.view.frame(0, now, dt / 1000, 1);
      this.tickUi(now, w);
      return;
    }
    this.view.frame(Math.min(1, this.backlog / TICK_MS), now, dt / 1000, running ? SPEEDS[(this.speed - 1) as 0 | 1 | 2] : 0);
    this.tickUi(now, w);
  }

  /** Rafraîchit l'interface quelques fois par seconde. */
  private tickUi(now: number, w: World | null): void {
    if (now - this.lastUi < UI_PERIOD_MS) return;
    this.lastUi = now;
    this.hoverLabel(now);
    if (w && this.selection) this.checkSelection();
    if (w && this.tutorial?.update(w)) this.onEvent({ type: 'good', tile: -1 });
    this.notify();
  }

  private react(e: GameEvent): void {
    if (e.type === 'won' || e.type === 'lost') this.setBare(false);
    const scenario = this.world?.s.scenario as ScenarioId;
    if (e.type === 'won') this.record(scenario);
    if (e.type === 'stage' || e.type === 'monument') this.celebrate(e.tile, e.type === 'monument' ? 26 : 8, [0xffe08a, 0xffc145, 0xfff3d0]);
    if (e.type === 'monument') this.view.camera.glideTo(xOf(e.tile), yOf(e.tile));
    if (e.type === 'won') this.admire();
    if (e.type === 'feast' || e.type === 'won') this.celebrate(-1, 34, [0xe0523a, 0x4f9fd0, 0xffc145, 0x5fb48a, 0xfff3d0]);
    if (e.type === 'harvest') this.celebrate(-2, 12, [0xf2c84a, 0xffe08a]);
    if (e.type === 'upgrade') this.view.burst(e.tile, 0xffe08a);
    else if (e.type === 'decay') this.view.burst(e.tile, 0x8a6a52);
    else if (e.type === 'demolished') this.view.dust(e.tile, 2);
    this.onEvent(e);
  }

  /** Mois de jeu écoulés depuis le début de la partie. */
  get months(): number {
    const w = this.world;
    return w ? Math.max(1, Math.round((w.s.tick - w.startTick) / TICKS_PER_MONTH)) : 0;
  }

  /** Retient la mission réussie et, s'il est battu, son meilleur temps. */
  private record(scenario: ScenarioId): void {
    const { won, best } = this.prefs;
    const before = best[scenario];
    this.faster = before !== undefined && this.months < before;
    this.setPrefs({ won: won.includes(scenario) ? won : [...won, scenario], best: { ...best, [scenario]: Math.min(before ?? Infinity, this.months) } });
  }

  /** À la victoire, la vue recule et glisse vers le cœur de la ville. La pyramide achevée garde la vedette. */
  private admire(): void {
    const w = this.world!;
    const { camera } = this.view;
    const pyramid = w.s.buildings.find((b) => b.site && b.site.stage > 0);
    const homes = w.s.buildings.filter((b) => b.house && b.house.pop > 0);
    if (!homes.length) return;
    camera.zoomAt(Math.min(1, 0.85 / camera.zoom), camera.width / 2, camera.height / 2);
    if (pyramid) camera.glideTo(pyramid.x + 3.5, pyramid.y + 3.5);
    else camera.glideTo(homes.reduce((s, b) => s + b.x, 0) / homes.length + 1, homes.reduce((s, b) => s + b.y, 0) / homes.length + 1);
  }

  /** Gerbes de couleur étalées sur quelques secondes. `tile` : -1 pour toute la ville, -2 pour les fermes. */
  private celebrate(tile: number, count: number, colors: readonly number[]): void {
    const w = this.world;
    if (!w) return;
    const spots = tile >= 0 ? [] : w.s.buildings.filter((b) => (tile === -2 ? b.farm : b.house && b.house.pop > 0)).map((b) => b.y * 64 + b.x);
    if (tile < 0 && !spots.length) return;
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      this.sparklers.push({ at: now + i * 130, tile: tile >= 0 ? tile : spots[(i * 7) % spots.length]!, color: colors[i % colors.length]! });
    }
    this.sparklers.sort((a, b) => a.at - b.at);
  }

  private lightSparklers(now: number): void {
    while (this.sparklers.length && this.sparklers[0]!.at <= now) {
      const s = this.sparklers.shift()!;
      this.view.burst(s.tile, s.color, 13);
    }
  }

  setSpeed(speed: 0 | 1 | 2 | 3): void {
    if (speed > 0) this.lastSpeed = speed as 1 | 2 | 3;
    this.speed = speed;
    this.notify();
  }

  /** Montre ou masque toute l'interface. Le temps continue. */
  setBare(bare: boolean): void {
    if (!this.world || bare === this.bare) return;
    this.setTool(null);
    this.select(null);
    this.bare = bare;
    this.hoverAt = performance.now();
    if (bare) this.view.setOverlay('none');
    this.view.setQuiet(bare);
    this.notify();
  }

  togglePause(): void {
    this.setSpeed(this.speed === 0 ? this.lastSpeed : 0);
  }

  // --- Ordres ------------------------------------------------------------------------------------

  command(c: Command): Result {
    if (!this.world) return { ok: false, reason: 'nothing' };
    const r = apply(this.world, c);
    if (!r.ok) this.onEvent({ type: 'warn', tile: -1 });
    this.checkSelection();
    this.refreshGhost();
    this.notify();
    return r;
  }

  setTool(tool: Tool | null): void {
    this.tool = tool;
    this.dragFrom = -1;
    this.builtOn = -1;
    if (tool) this.select(null);
    this.refreshGhost();
    this.notify();
  }

  select(s: Selection): void {
    this.selection = s;
    this.view.highlight(s?.kind === 'building' ? s.id : 0);
    this.refreshGhost();
    this.notify();
  }

  private checkSelection(): void {
    const s = this.selection;
    if (!s || !this.world) return;
    const alive = s.kind === 'building' ? !!this.world.get(s.id) : this.world.s.walkers.some((a) => a.id === s.id);
    if (!alive) this.select(null);
  }

  // --- Souris ------------------------------------------------------------------------------------

  pointTo(sx: number, sy: number): void {
    this.tipX = sx;
    this.tipY = sy;
    const t = this.view.tileAt(sx, sy);
    this.hoverAt = performance.now();
    if (!this.tool && this.tip) this.setTip(null);
    if (t !== this.hover) {
      this.hover = t;
      this.builtOn = -1;
      if (this.tool) this.refreshGhost();
    } else if (this.tip) this.notifyTip();
  }

  /** Souris immobile sur un bâtiment, sans outil : une étiquette dit ce que c'est. */
  private hoverLabel(now: number): void {
    const w = this.world;
    if (!w || this.tool || this.tip || this.held || this.hover < 0 || now - this.hoverAt < 320) return;
    const found = this.view.pick(this.tipX, this.tipY);
    const b = found?.kind === 'building' ? w.get(found.id) : undefined;
    if (!b || (this.selection?.kind === 'building' && this.selection.id === b.id)) return;
    this.setTip(describe(b));
  }

  leave(): void {
    if (!this.tool) this.setTip(null);
    this.hover = -1;
    if (this.dragFrom < 0) this.refreshGhost();
  }

  beginDrag(): void {
    this.dragFrom = this.hover;
    this.refreshGhost();
  }

  cancelDrag(): void {
    this.dragFrom = -1;
    this.refreshGhost();
  }

  get dragging(): boolean {
    return this.dragFrom >= 0;
  }

  /** Fin du geste : on exécute ce que l'aperçu montrait. */
  endDrag(): void {
    const w = this.world;
    const from = this.dragFrom;
    this.dragFrom = -1;
    if (!w || !this.tool || from < 0) return;
    const to = this.hover < 0 ? from : this.hover;
    const tool = this.tool;
    let result: Result = { ok: false, reason: 'nothing' };
    if (tool.kind === 'road') {
      result = apply(w, { type: 'road', tiles: this.roadTiles(from, to) });
      if (result.ok) {
        w.events = w.events.filter((e) => e.type !== 'built');
        this.onEvent({ type: 'road', tile: to });
      }
    }
    else if (tool.kind === 'demolish') result = apply(w, { type: 'demolish', tiles: rectTiles(from, to) });
    else {
      for (const [x, y] of this.buildSpots(tool.type, from, to)) {
        const r = apply(w, { type: 'build', building: tool.type, x, y });
        if (r.ok || !result.ok) result = r;
      }
      if (result.ok) this.builtOn = this.hover;
    }
    if (!result.ok) this.onEvent({ type: 'warn', tile: -1 });
    this.refreshGhost(result.ok ? undefined : result.reason);
    this.notify();
  }

  /** Clic sans outil : sélectionne ce qui se trouve sous la souris. */
  clickAt(sx: number, sy: number): void {
    this.select(this.view.pick(sx, sy));
  }

  // --- Aperçus -----------------------------------------------------------------------------------

  /** Route en L. Des deux coudes possibles, on garde celui qui rencontre le moins d'obstacles. */
  private roadTiles(from: number, to: number): number[] {
    const w = this.world!;
    const corner = (cx: number, cy: number): number[] => {
      const c = at(cx, cy);
      return [...new Set([...line(from, c), ...line(c, to)])];
    };
    const a = corner(xOf(to), yOf(from));
    const b = corner(xOf(from), yOf(to));
    const blocked = (list: number[]): number => list.filter((t) => !w.s.map.road[t] && roadRefusal(w, t)).length;
    return blocked(b) < blocked(a) ? b : a;
  }

  private buildSpots(type: BuildingType, from: number, to: number): [number, number][] {
    const size = BUILDINGS[type].size;
    if (!SERIAL.has(type) || from === to) return [originFor(type, to)];
    const [x0, y0] = originFor(type, from);
    const nx = Math.trunc((xOf(to) - x0) / size);
    const ny = Math.trunc((yOf(to) - y0) / size);
    const spots: [number, number][] = [];
    for (let j = 0; j <= Math.abs(ny); j++) {
      for (let i = 0; i <= Math.abs(nx); i++) spots.push([x0 + Math.sign(nx) * i * size, y0 + Math.sign(ny) * j * size]);
    }
    return spots;
  }

  refreshGhost(refused?: Refusal): void {
    const w = this.world;
    if (!w) return;
    const { tool, hover } = this;
    if (!tool) {
      this.view.setGhost(this.selectionGhost(w));
      this.setTip(null);
      return;
    }
    if (hover < 0 || (hover === this.builtOn && this.dragFrom < 0)) {
      this.view.setGhost(this.guides.length ? { sprites: [], marks: this.guides } : null);
      this.setTip(null);
      return;
    }
    const from = this.dragFrom >= 0 ? this.dragFrom : hover;
    if (tool.kind === 'road') this.roadGhost(w, from, hover);
    else if (tool.kind === 'demolish') this.demolishGhost(w, from, hover);
    else this.buildGhost(w, tool.type, from, hover);
    if (refused && this.tip) this.setTip({ ...this.tip, tone: 'bad', lines: [REFUSAL_TEXT[refused]] });
  }

  private roadGhost(w: World, from: number, to: number): void {
    const tiles = this.roadTiles(from, to);
    let cost = 0;
    let bad: Refusal | null = null;
    const marks: CellMark[] = tiles.map((t) => {
      const refusal = w.s.map.road[t] ? null : roadRefusal(w, t);
      if (refusal) bad = refusal;
      else if (!w.s.map.road[t]) cost += MONEY.road;
      return { t, color: refusal ? COLORS.bad : COLORS.ok, alpha: 0.62 };
    });
    this.view.setGhost({ sprites: [], marks: [...this.guides, ...marks] });
    const poor = cost > 0 && w.s.money - cost < MONEY.creditLimit;
    this.setTip({
      title: `Route · ${n(cost)} debens`,
      lines: poor ? [REFUSAL_TEXT.money] : bad && tiles.length === 1 ? [REFUSAL_TEXT[bad]] : tiles.length === 1 ? ['Glissez pour tracer.'] : [plural(tiles.length, 'case', 'cases')],
      tone: poor || (bad && tiles.length === 1) ? 'bad' : 'ok',
    });
  }

  private demolishGhost(w: World, from: number, to: number): void {
    const tiles = rectTiles(from, to);
    const marks: CellMark[] = tiles.map((t) => ({ t, color: COLORS.scar, alpha: 0.4 }));
    let refund = 0;
    const doomed = new Set<Building>();
    for (const t of tiles) {
      const b = w.at(t);
      if (!b || doomed.has(b)) continue;
      doomed.add(b);
      refund += refundOf(w, b);
      eachCell(b.x, b.y, BUILDINGS[b.type].size, (c) => marks.push({ t: c, color: COLORS.scar, alpha: 0.75 }));
    }
    this.view.setGhost({ sprites: [], marks });
    const loss = lossText(demolitionLoss([...doomed]));
    this.setTip({
      title: 'Démolir',
      lines: doomed.size ? [`${plural(doomed.size, 'bâtiment', 'bâtiments')}, ${plural(refund, 'deben rendu', 'debens rendus')}`, ...loss] : ['Routes, bâtiments ou roseaux'],
      tone: loss.length ? 'bad' : 'warn',
    });
  }

  private buildGhost(w: World, type: BuildingType, from: number, to: number): void {
    const def = BUILDINGS[type];
    const spots = this.buildSpots(type, from, to);
    const ghost: Ghost = { sprites: [], marks: [] };
    const good: [number, number][] = [];
    let refusal: Refusal | null = null;
    for (const [x, y] of spots) {
      const why = buildRefusal(w, type, x, y);
      if (why) refusal = why;
      else good.push([x, y]);
      ghost.sprites.push({ type, x, y, ok: !why });
      ghost.marks.push(...footprint(x, y, def.size, why ? COLORS.bad : COLORS.ok, 0.6));
    }
    const [x, y] = spots[spots.length - 1]!;
    const lines: string[] = [];
    let tone: Tip['tone'] = 'ok';
    if (!good.length && refusal) {
      lines.push(REFUSAL_TEXT[refusal]);
      tone = 'bad';
    } else {
      const detail = this.placementNotes(w, type, x, y, ghost);
      lines.push(...detail.lines);
      if (detail.warn) tone = 'warn';
      const stranded = wouldStrand(w, type, good);
      if (stranded) {
        lines.unshift(plural(stranded, 'maison deviendrait inaccessible : laissez un passage.', 'maisons deviendraient inaccessibles : laissez un passage.'));
        tone = 'bad';
      }
    }
    ghost.marks.unshift(...this.guides);
    this.view.setGhost(ghost);
    this.setTip({ title: `${titleOf(type, spots.length)} · ${n(def.cost * Math.max(1, good.length))} debens`, lines, tone });
  }

  /** Ce que le joueur doit savoir avant de poser un bâtiment ici. */
  private placementNotes(w: World, type: BuildingType, x: number, y: number, ghost: Ghost): { lines: string[]; warn: boolean } {
    const def = BUILDINGS[type];
    const lines: string[] = [];
    let warn = false;
    if (def.needsRoad && !touchesRoad(w, x, y, def.size)) {
      lines.push('Aucune route à côté.');
      warn = true;
    }
    if (type === 'house') {
      if (!roadWithin(w, x, y, def.size, WALKERS.reach)) {
        lines.push(`À plus de ${WALKERS.reach} cases d’une route : aucun marchand ne passera.`);
        warn = true;
      }
      lines.push(w.hasWater({ type, x, y }) ? 'Eau à portée' : 'Pas de puits à portée');
    }
    if (type === 'farm') {
      let low = 99;
      let high = 0;
      eachCell(x, y, def.size, (t) => {
        low = Math.min(low, w.s.map.height[t]!);
        high = Math.max(high, w.s.map.height[t]!);
      });
      lines.push(`Couverte par une crue de ${high} coudées${low < high ? `, touchée dès ${low}` : ''}`);
      lines.push(`Récolte pleine : ${n(Math.floor((FARM_YIELD * fertilityUnder(w, x, y)) / 100))} grains`);
    }
    if (def.radius) {
      const r = def.radius;
      eachCell(x - r, y - r, def.size + 2 * r, (t) => ghost.marks.push({ t, color: COLORS.range, alpha: 0.3 }));
      const houses = w.s.buildings.filter((b) => b.house && b.x + 1 >= x - r && b.x <= x + r && b.y + 1 >= y - r && b.y <= y + r);
      lines.push(`${plural(houses.length, 'maison', 'maisons')} à portée`);
    }
    if (def.range) {
      const { roads, houses } = coverage(w, type, x, y);
      for (const t of roads) ghost.marks.push({ t, color: COLORS.range, alpha: 0.55 });
      for (const b of houses) ghost.marks.push(...footprint(b.x, b.y, 2, COLORS.served, 0.5));
      if (roads.length) lines.push(`${plural(houses.length, 'maison', 'maisons')} à portée`);
    }
    return { lines, warn };
  }

  /** Met en valeur le bâtiment choisi et ce qu'il dessert. */
  private selectionGhost(w: World): Ghost | null {
    const b = this.selection?.kind === 'building' ? w.get(this.selection.id) : undefined;
    if (!b) return this.guides.length ? { sprites: [], marks: this.guides } : null;
    const def = BUILDINGS[b.type];
    const marks: CellMark[] = [];
    if (def.radius) {
      const r = def.radius;
      eachCell(b.x - r, b.y - r, def.size + 2 * r, (t) => marks.push({ t, color: COLORS.range, alpha: 0.28 }));
    }
    if (def.range) {
      const { roads, houses } = coverage(w, b.type, b.x, b.y);
      for (const t of roads) marks.push({ t, color: COLORS.range, alpha: 0.5 });
      for (const h of houses) marks.push(...footprint(h.x, h.y, 2, COLORS.served, 0.5));
    }
    marks.push(...footprint(b.x, b.y, def.size, COLORS.picked, 0.75));
    return { sprites: [], marks };
  }

  private setTip(tip: Tip | null): void {
    this.tip = tip;
    this.notifyTip();
  }
}

/** Une ligne sur ce que fait un bâtiment en ce moment. */
function describe(b: Building): Tip {
  const def = BUILDINGS[b.type];
  if (b.house) {
    const { level, pop, sick } = b.house;
    return { title: HOUSE_NAMES[level]!, lines: [b.burning ? 'En flammes !' : sick ? 'Maison malade' : level ? plural(pop, 'habitant', 'habitants') : 'En attente d’habitants'], tone: b.burning || sick ? 'bad' : 'ok' };
  }
  const lines = b.burning ? ['En flammes !'] : !b.active ? ['Suspendu'] : def.workers ? [`${b.workers} sur ${def.workers} au travail`] : [];
  return { title: BUILDING_TEXT[b.type].name, lines, tone: b.burning ? 'bad' : b.active && b.workers < def.workers ? 'warn' : 'ok' };
}

const titleOf = (type: BuildingType, count: number): string =>
  count > 1 ? `${BUILDING_TEXT[type].name} × ${count}` : BUILDING_TEXT[type].name;

/** Le bâtiment est centré sur la case pointée. */
function originFor(type: BuildingType, t: number): [number, number] {
  const back = (BUILDINGS[type].size - 1) >> 1;
  return [xOf(t) - back, yOf(t) - back];
}

function line(a: number, b: number): number[] {
  const tiles: number[] = [];
  let x = xOf(a);
  let y = yOf(a);
  const dx = Math.sign(xOf(b) - x);
  const dy = Math.sign(yOf(b) - y);
  tiles.push(at(x, y));
  while (x !== xOf(b) || y !== yOf(b)) {
    x += dx;
    y += dy;
    tiles.push(at(x, y));
  }
  return tiles;
}

function roadWithin(w: World, x: number, y: number, size: number, d: number): boolean {
  let found = false;
  eachCell(x - d, y - d, size + 2 * d, (t) => {
    if (w.s.map.road[t]) found = true;
  });
  return found;
}

function touchesRoad(w: World, x: number, y: number, size: number): boolean {
  let found = false;
  eachCell(x - 1, y - 1, size + 2, (t, cx, cy) => {
    const beside = (cx >= x && cx < x + size) || (cy >= y && cy < y + size);
    if (beside && w.s.map.road[t]) found = true;
  });
  return found;
}
