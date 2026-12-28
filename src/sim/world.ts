import { BUILDINGS, LABOR_GROUPS, type BuildingType } from '../data/buildings';
import { FAVOR, MIGRATION, TAX, WALKERS } from '../data/balance';
import { EVENTS } from '../data/events';
import { GOODS } from '../data/goods';
import { MAPS } from '../data/maps';
import { SCENARIOS, type ScenarioDef, type ScenarioId } from '../data/scenarios';
import { TICKS_PER_DAY } from '../data/time';
import { TRADE_GOODS } from '../data/trade';
import { START_TICK } from './calendar';
import { CELLS, distToSquare, eachCell, xOf, yOf } from './grid';
import { generateMap } from './mapgen';
import { RoadSearch, landPath, landReach } from './path';
import {
  LEDGER_KEYS, PLAIN, DESERT, WALKER_KINDS,
  type Building, type GameState, type HouseState, type Ledger, type LedgerKey, type LogKind, type Stock, type TradeState,
  type Walker, type WalkerKind,
} from './types';

/** Signaux ponctuels pour les sons et l'affichage. Ils ne sont pas enregistrés. */
export interface GameEvent {
  type:
    | 'built' | 'demolished' | 'upgrade' | 'decay' | 'coin' | 'good' | 'warn' | 'bad' | 'flood' | 'harvest' | 'feast' | 'event' | 'stage' | 'monument'
    | 'won' | 'lost';
  tile: number;
}

const LOG_LIMIT = 80;

/** Ces bâtiments gardent des biens. */
export const hasStock = (type: BuildingType): boolean =>
  !!BUILDINGS[type].capacity || !!BUILDINGS[type].makes || type === 'farm' || type === 'pyramid';

export const emptyLedger = (): Ledger => Object.fromEntries(LEDGER_KEYS.map((k) => [k, 0])) as Ledger;
export const emptyStock = (): Stock => Object.fromEntries(GOODS.map((g) => [g, 0])) as Stock;

export function scenarioOf(id: string): ScenarioDef {
  const def = (SCENARIOS as Record<string, ScenarioDef>)[id];
  if (!def) throw new Error(`Scénario inconnu : ${id}`);
  return def;
}

export function newGame(scenario: ScenarioId): GameState {
  const def = scenarioOf(scenario);
  return {
    scenario,
    seed: def.seed,
    rng: def.seed,
    tick: START_TICK,
    nextId: 1,
    money: def.money,
    morale: 60,
    map: generateMap(MAPS[def.map]),
    buildings: [],
    walkers: [],
    flood: { level: 80, height: 0, forecastMin: 0, forecastMax: 0, history: [] },
    favor: FAVOR.start,
    feastReady: 0,
    feastUntil: 0,
    taxRate: TAX.normal,
    trade: {
      routes: {},
      policy: Object.fromEntries(TRADE_GOODS.map((g) => [g, { mode: 'none', limit: 0 }])) as TradeState['policy'],
    },
    encounter: null,
    nextEncounter: START_TICK + EVENTS.firstAfterDays * TICKS_PER_DAY,
    recentEncounters: [],
    masterUntil: 0,
    arrivals: MIGRATION.firstWave * 100,
    laborOrder: [...LABOR_GROUPS],
    ledger: { year: emptyLedger(), last: emptyLedger() },
    stats: { population: 0, workers: 0, jobs: 0, employed: 0, lastHarvest: 0, lostHarvest: 0, peak: 0, deaths: 0 },
    log: [],
    cooldowns: {},
    giftSent: false,
    debtDays: 0,
    freed: false,
    outcome: 'playing',
    outcomeKey: '',
  };
}

/**
 * L'état de la partie, plus des index calculés à partir de lui. Les index ne sont jamais
 * enregistrés : au chargement, ils sont reconstruits à l'identique.
 */
export class World {
  readonly s: GameState;
  readonly def: ScenarioDef;
  readonly startTick = START_TICK;
  /** Identifiant du bâtiment posé sur chaque case, 0 si aucun. */
  readonly building = new Int32Array(CELLS);
  readonly search = new RoadSearch();
  readonly searchHome = new RoadSearch();
  events: GameEvent[] = [];
  /** Change à chaque modification des routes ou des bâtiments. */
  topology = 0;

  private readonly byId = new Map<number, Building>();
  private readonly crews = new Map<number, number>();
  private beside = new Map<number, number[]>();
  private near = new Map<number, number[]>();
  private served = new Map<number, Building[]>();
  private watered: Uint8Array | null = null;
  private pleasant: Int16Array | null = null;
  private reach: Uint8Array | null = null;

  constructor(state: GameState) {
    this.s = state;
    this.def = scenarioOf(state.scenario);
    for (const b of state.buildings) this.indexBuilding(b);
    for (const a of state.walkers) this.countCrew(a, 1);
  }

  // --- Bâtiments -----------------------------------------------------------------------------

  get(id: number): Building | undefined {
    return this.byId.get(id);
  }

  at(t: number): Building | undefined {
    const id = this.building[t]!;
    return id ? this.byId.get(id) : undefined;
  }

  addBuilding(type: BuildingType, x: number, y: number): Building {
    const b: Building = {
      id: this.s.nextId++, type, x, y, born: this.s.tick, active: true, workers: 0, fire: 0, burning: 0, work: 0,
    };
    if (type === 'house') b.house = newHouse();
    if (type === 'farm') b.farm = { growth: 0, drowned: false };
    if (type === 'pyramid') b.site = { stage: 0, used: 0, work: 0 };
    if (hasStock(type)) b.stock = emptyStock();
    this.s.buildings.push(b);
    this.indexBuilding(b);
    this.changed();
    return b;
  }

  removeBuilding(b: Building): void {
    const i = this.s.buildings.indexOf(b);
    if (i >= 0) this.s.buildings.splice(i, 1);
    this.byId.delete(b.id);
    eachCell(b.x, b.y, BUILDINGS[b.type].size, (t) => {
      this.building[t] = 0;
    });
    this.changed();
  }

  private indexBuilding(b: Building): void {
    this.byId.set(b.id, b);
    eachCell(b.x, b.y, BUILDINGS[b.type].size, (t) => {
      this.building[t] = b.id;
    });
  }

  /** À appeler après tout changement de route ou de bâtiment. */
  changed(): void {
    this.topology++;
    this.beside.clear();
    this.near.clear();
    this.served.clear();
    this.watered = null;
    this.pleasant = null;
    this.reach = null;
  }

  // --- Voisinage -----------------------------------------------------------------------------

  /** Cases de route collées au bâtiment. */
  roadsBeside(b: Building): readonly number[] {
    let list = this.beside.get(b.id);
    if (!list) {
      list = this.roadsWithin(b, 1).filter((t) => {
        const x = xOf(t);
        const y = yOf(t);
        const size = BUILDINGS[b.type].size;
        return (x >= b.x && x < b.x + size) || (y >= b.y && y < b.y + size);
      });
      this.beside.set(b.id, list);
    }
    return list;
  }

  /** Cases de route d'où un marcheur de service atteint le bâtiment. */
  roadsNear(b: Building): readonly number[] {
    let list = this.near.get(b.id);
    if (!list) {
      list = this.roadsWithin(b, WALKERS.reach);
      this.near.set(b.id, list);
    }
    return list;
  }

  private roadsWithin(b: Building, d: number): number[] {
    const size = BUILDINGS[b.type].size;
    const list: number[] = [];
    eachCell(b.x - d, b.y - d, size + 2 * d, (t) => {
      if (this.s.map.road[t]) list.push(t);
    });
    return list;
  }

  /** Bâtiments qu'un marcheur atteint depuis cette case de route. */
  buildingsNear(t: number): readonly Building[] {
    let list = this.served.get(t);
    if (!list) {
      const ids = new Set<number>();
      const r = WALKERS.reach;
      eachCell(xOf(t) - r, yOf(t) - r, 2 * r + 1, (c) => {
        if (this.building[c]) ids.add(this.building[c]!);
      });
      list = [...ids].sort((a, b) => a - b).map((id) => this.byId.get(id)!);
      this.served.set(t, list);
    }
    return list;
  }

  /** Vrai si un puits en service couvre au moins une case du bâtiment. */
  hasWater(b: Pick<Building, 'type' | 'x' | 'y'>): boolean {
    this.watered ??= this.waterMap();
    let wet = false;
    eachCell(b.x, b.y, BUILDINGS[b.type].size, (t) => {
      if (this.watered![t]) wet = true;
    });
    return wet;
  }

  /** Cases couvertes par les puits (1) ou non (0). */
  waterMap(): Uint8Array {
    const map = new Uint8Array(CELLS);
    const r = BUILDINGS.well.radius!;
    for (const b of this.s.buildings) {
      if (b.type !== 'well') continue;
      eachCell(b.x - r, b.y - r, 2 * r + 1, (t) => {
        map[t] = 1;
      });
    }
    return map;
  }

  /** Cadre de vie de chaque case : agréments et nuisances des bâtiments voisins. */
  beautyMap(): Int16Array {
    if (this.pleasant) return this.pleasant;
    const map = new Int16Array(CELLS);
    for (const b of this.s.buildings) {
      const { beauty, size } = BUILDINGS[b.type];
      if (!beauty) continue;
      const r = beauty.radius;
      eachCell(b.x - r, b.y - r, size + 2 * r, (t, cx, cy) => {
        const d = distToSquare(cx, cy, b.x, b.y, size);
        // L'effet s'affaiblit avec la distance.
        if (d > 0) map[t]! += Math.round((beauty.value * (r + 1 - d)) / r);
      });
    }
    this.pleasant = map;
    return map;
  }

  /** Un piéton peut passer : ni eau, ni rocher, ni roseaux, ni bâtiment. */
  readonly walkable = (t: number): boolean => {
    if (this.s.map.road[t]) return true;
    const ground = this.s.map.terrain[t];
    return (ground === DESERT || ground === PLAIN) && !this.building[t];
  };

  /** Cases où l'on se tient pour entrer dans le bâtiment. */
  isBeside(b: Building, t: number): boolean {
    return distToSquare(xOf(t), yOf(t), b.x, b.y, BUILDINGS[b.type].size) === 1;
  }

  /** Un arrivant peut-il venir à pied de la route royale jusqu'à ce bâtiment ? Faux s'il est encerclé. */
  canReach(b: Building): boolean {
    const reach = (this.reach ??= landReach(this.walkable, this.s.map.entry));
    let open = false;
    eachCell(b.x - 1, b.y - 1, BUILDINGS[b.type].size + 2, (t) => {
      if (reach[t]) open = true;
    });
    return open;
  }

  /** Nouveau chemin à travers champs vers la destination d'un marcheur. */
  landRoute(a: Walker): number[] | null {
    const target = this.byId.get(a.target);
    if (a.target && !target) return null;
    return landPath(this.walkable, this.s.map.road, a.tile, (t) => (target ? this.isBeside(target, t) : t === this.s.map.exit));
  }

  // --- Marcheurs -----------------------------------------------------------------------------

  spawn(kind: WalkerKind, path: number[], home: number, target: number, extra?: Partial<Walker>): Walker {
    const a: Walker = {
      id: this.s.nextId++, kind, tile: path[0]!, next: path[0]!, step: 0, path: path.slice(1),
      home, target, phase: 'out', amount: 0, walked: 0, since: this.s.tick, ...extra,
    };
    this.s.walkers.push(a);
    this.countCrew(a, 1);
    return a;
  }

  /** Retire un marcheur. La liste est nettoyée à la fin du tick. */
  dismiss(a: Walker): void {
    if (a.id < 0) return;
    this.countCrew(a, -1);
    a.id = -1;
  }

  sweepWalkers(): void {
    const list = this.s.walkers;
    let n = 0;
    for (const a of list) if (a.id >= 0) list[n++] = a;
    list.length = n;
  }

  /** Nombre de marcheurs de ce métier sortis de ce bâtiment. */
  crew(home: number, kind: WalkerKind): number {
    return this.crews.get(home * 16 + WALKER_KINDS.indexOf(kind)) ?? 0;
  }

  private countCrew(a: Walker, by: number): void {
    const key = a.home * 16 + WALKER_KINDS.indexOf(a.kind);
    this.crews.set(key, (this.crews.get(key) ?? 0) + by);
  }

  // --- Argent et journal ---------------------------------------------------------------------

  /** Mouvement d'argent. `amount` est positif pour une recette, négatif pour une dépense. */
  pay(key: LedgerKey, amount: number): void {
    this.s.money += amount;
    this.s.ledger.year[key] += amount;
  }

  log(kind: LogKind, key: string, params: Record<string, string | number> = {}, tile = -1): void {
    const { log } = this.s;
    log.push({ id: this.s.nextId++, tick: this.s.tick, kind, key, params, tile });
    if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT);
    if (kind !== 'info') this.emit(kind, tile);
  }

  /** Comme `log`, mais au plus une fois par période de `days` jours pour cette clé. */
  logEvery(days: number, kind: LogKind, key: string, params: Record<string, string | number> = {}, tile = -1): void {
    const until = this.s.cooldowns[key];
    if (until !== undefined && this.s.tick < until) return;
    this.s.cooldowns[key] = this.s.tick + days * TICKS_PER_DAY;
    this.log(kind, key, params, tile);
  }

  emit(type: GameEvent['type'], tile = -1): void {
    this.events.push({ type, tile });
  }
}

export function newHouse(): HouseState {
  return {
    level: 0, pop: 0, incoming: 0, grain: 0, fish: 0, pottery: 0, papyrus: 0,
    useFood: 0, usePottery: 0, usePapyrus: 0, up: 0, down: 0,
    seller: -1, priest: -1, healer: -1, scribe: -1, illness: 0, sick: 0,
  };
}
