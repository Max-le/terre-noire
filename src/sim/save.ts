import { TAX } from '../data/balance';
import { BUILDING_TYPES, BUILDINGS, LABOR_GROUPS, type BuildingType } from '../data/buildings';
import { EVENT_IDS } from '../data/events';
import { GOODS } from '../data/goods';
import { MAX_HOUSE_LEVEL } from '../data/housing';
import { PYRAMID_STAGES } from '../data/monument';
import { SCENARIOS } from '../data/scenarios';
import { PARTNERS, TRADE_GOODS } from '../data/trade';
import { CELLS, inMap } from './grid';
import { hashText } from './hash';
import { LEDGER_KEYS, WALKER_KINDS, type GameState, type MapState } from './types';
import { hasStock } from './world';

/** Reconnaît un fichier du jeu. */
// Ancien nom du jeu, gardé pour que les sauvegardes existantes restent lisibles.
export const SAVE_FORMAT = 'terre-noire';
/** À augmenter à chaque changement de la forme de l'état. */
export const SAVE_VERSION = 1;

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  /** Date réelle de la sauvegarde, ISO 8601. */
  savedAt: string;
  /** Empreinte du champ `city`, pour repérer un fichier abîmé. */
  checksum: string;
  city: string;
}

export type LoadProblem = 'notJson' | 'notOurs' | 'tooNew' | 'tooOld' | 'damaged' | 'invalid';

export class LoadError extends Error {
  constructor(readonly problem: LoadProblem, detail = '') {
    super(`${problem}${detail ? ` : ${detail}` : ''}`);
    this.name = 'LoadError';
  }
}

const MAP_LAYERS = ['terrain', 'height', 'fertility', 'road'] as const;

function encodeBytes(bytes: Uint8Array): string {
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}

function decodeBytes(text: unknown, max: number, name: string): Uint8Array {
  if (typeof text !== 'string') throw new LoadError('invalid', name);
  let raw: string;
  try {
    raw = atob(text);
  } catch {
    throw new LoadError('invalid', name);
  }
  if (raw.length !== CELLS) throw new LoadError('invalid', name);
  const bytes = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const v = raw.charCodeAt(i);
    if (v > max) throw new LoadError('invalid', name);
    bytes[i] = v;
  }
  return bytes;
}

/** Texte canonique d'une ville. Deux villes identiques donnent le même texte. */
export function encodeCity(s: GameState): string {
  const { map, ...rest } = s;
  const layers = Object.fromEntries(MAP_LAYERS.map((k) => [k, encodeBytes(map[k])]));
  return JSON.stringify({ ...rest, map: { ...layers, entry: map.entry, exit: map.exit } });
}

/** Empreinte d'une ville, tous détails compris. */
export const fingerprint = (s: GameState): string => hashText(encodeCity(s));

export function toSaveFile(s: GameState, savedAt = new Date()): SaveFile {
  const city = encodeCity(s);
  return { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: savedAt.toISOString(), checksum: hashText(city), city };
}

export function parseSave(text: string): { state: GameState; savedAt: string } {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new LoadError('notJson');
  }
  return readSave(file);
}

/** Vérifie une sauvegarde de bout en bout avant de lui faire confiance. */
export function readSave(file: unknown): { state: GameState; savedAt: string } {
  if (!isObject(file) || file.format !== SAVE_FORMAT) throw new LoadError('notOurs');
  if (typeof file.version !== 'number' || !Number.isInteger(file.version)) throw new LoadError('invalid', 'version');
  if (file.version > SAVE_VERSION) throw new LoadError('tooNew', String(file.version));
  if (file.version < SAVE_VERSION) throw new LoadError('tooOld', String(file.version));
  if (typeof file.city !== 'string' || typeof file.checksum !== 'string') throw new LoadError('invalid', 'city');
  if (hashText(file.city) !== file.checksum) throw new LoadError('damaged');
  let raw: unknown;
  try {
    raw = JSON.parse(file.city);
  } catch {
    throw new LoadError('damaged');
  }
  return { state: checkState(raw), savedAt: typeof file.savedAt === 'string' ? file.savedAt : '' };
}

// --- Contrôles -----------------------------------------------------------------------------------

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);

function need(ok: boolean, what: string): asserts ok {
  if (!ok) throw new LoadError('invalid', what);
}

const num = (o: Loose, key: string, min = -Infinity, max = Infinity): void => {
  const v = o[key];
  need(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, key);
};
const int = (o: Loose, key: string, min = -Infinity, max = Infinity): void => {
  num(o, key, min, max);
  need(Number.isInteger(o[key]), key);
};
const bool = (o: Loose, key: string): void => need(typeof o[key] === 'boolean', key);
const oneOf = (o: Loose, key: string, list: readonly string[]): void => need(typeof o[key] === 'string' && list.includes(o[key]), key);

function checkState(v: unknown): GameState {
  need(isObject(v), 'state');
  oneOf(v, 'scenario', Object.keys(SCENARIOS));
  for (const key of ['seed', 'rng', 'tick', 'nextId']) int(v, key, 0, 2 ** 40);
  int(v, 'money', -1e9, 1e9);
  num(v, 'morale', 0, 100);
  num(v, 'arrivals', -1e6, 1e6);
  int(v, 'debtDays', 0, 1e6);
  num(v, 'favor', 0, 100);
  int(v, 'feastReady', 0);
  int(v, 'feastUntil', 0);
  int(v, 'taxRate', TAX.min, TAX.max);
  checkTrade(v.trade);
  int(v, 'nextEncounter', 0);
  int(v, 'masterUntil', 0);
  need(Array.isArray(v.recentEncounters) && v.recentEncounters.length <= 2 && v.recentEncounters.every((id) => EVENT_IDS.includes(id)), 'recentEncounters');
  if (v.encounter !== null) {
    need(isObject(v.encounter), 'encounter');
    oneOf(v.encounter, 'id', EVENT_IDS);
    int(v.encounter, 'until', 0);
  }
  bool(v, 'giftSent');
  bool(v, 'freed');
  oneOf(v, 'outcome', ['playing', 'won', 'lost']);
  need(typeof v.outcomeKey === 'string', 'outcomeKey');

  need(Array.isArray(v.laborOrder) && v.laborOrder.length === LABOR_GROUPS.length && LABOR_GROUPS.every((g) => (v.laborOrder as unknown[]).includes(g)), 'laborOrder');
  need(isObject(v.ledger) && isObject(v.ledger.year) && isObject(v.ledger.last), 'ledger');
  for (const book of [v.ledger.year, v.ledger.last]) for (const k of LEDGER_KEYS) num(book as Loose, k);
  need(isObject(v.stats), 'stats');
  for (const k of ['population', 'workers', 'jobs', 'employed', 'lastHarvest', 'lostHarvest', 'peak', 'deaths']) int(v.stats, k, 0, 1e9);
  need(isObject(v.flood) && Array.isArray(v.flood.history) && v.flood.history.every((h) => typeof h === 'number'), 'flood');
  for (const k of ['level', 'height', 'forecastMin', 'forecastMax']) int(v.flood, k, 0, 1000);
  need(isObject(v.cooldowns) && Object.values(v.cooldowns).every((t) => typeof t === 'number'), 'cooldowns');

  need(Array.isArray(v.log) && v.log.length <= 1000, 'log');
  for (const e of v.log) {
    need(isObject(e) && isObject(e.params) && typeof e.key === 'string', 'log');
    int(e, 'id', 0);
    int(e, 'tick', 0);
    int(e, 'tile', -1, CELLS - 1);
    oneOf(e, 'kind', ['info', 'good', 'warn', 'bad']);
  }

  need(isObject(v.map), 'map');
  const map: MapState = {
    terrain: decodeBytes(v.map.terrain, 4, 'terrain'),
    height: decodeBytes(v.map.height, 30, 'height'),
    fertility: decodeBytes(v.map.fertility, 100, 'fertility'),
    road: decodeBytes(v.map.road, 2, 'road'),
    entry: v.map.entry as number,
    exit: v.map.exit as number,
  };
  int(v.map, 'entry', 0, CELLS - 1);
  int(v.map, 'exit', 0, CELLS - 1);

  const ids = new Set<number>();
  const taken = new Uint8Array(CELLS);
  need(Array.isArray(v.buildings) && v.buildings.length <= CELLS, 'buildings');
  for (const b of v.buildings) {
    need(isObject(b), 'building');
    checkBuilding(b, taken);
    need(!ids.has(b.id as number), 'building.id');
    ids.add(b.id as number);
  }
  need(Array.isArray(v.walkers) && v.walkers.length <= 20_000, 'walkers');
  for (const a of v.walkers) {
    need(isObject(a), 'walker');
    checkWalker(a);
    need(!ids.has(a.id as number), 'walker.id');
    ids.add(a.id as number);
  }
  return { ...(v as unknown as GameState), map };
}

function checkTrade(v: unknown): void {
  need(isObject(v) && isObject(v.routes) && isObject(v.policy), 'trade');
  need(Object.keys(v.routes).every((k) => Object.hasOwn(PARTNERS, k)), 'trade.routes');
  for (const g of TRADE_GOODS) {
    const rule = v.policy[g];
    need(isObject(rule), 'trade.policy');
    oneOf(rule, 'mode', ['none', 'import', 'export']);
    int(rule, 'limit', 0, 1e6);
  }
}

function checkStock(v: unknown): void {
  need(isObject(v), 'stock');
  for (const g of GOODS) num(v, g, 0, 1e7);
}

function checkBuilding(b: Loose, taken: Uint8Array): void {
  int(b, 'id', 1);
  oneOf(b, 'type', BUILDING_TYPES);
  int(b, 'x', 0, 63);
  int(b, 'y', 0, 63);
  int(b, 'born', 0);
  bool(b, 'active');
  int(b, 'workers', 0, 1000);
  num(b, 'fire', 0, 100);
  int(b, 'burning', 0, 1000);
  num(b, 'work', 0, 1e6);
  const def = BUILDINGS[b.type as keyof typeof BUILDINGS];
  const x = b.x as number;
  const y = b.y as number;
  need(inMap(x + def.size - 1, y + def.size - 1), 'building.place');
  for (let cy = y; cy < y + def.size; cy++) {
    for (let cx = x; cx < x + def.size; cx++) {
      const t = cy * 64 + cx;
      need(!taken[t], 'building.overlap');
      taken[t] = 1;
    }
  }
  if (b.type === 'house') {
    const h = b.house;
    need(isObject(h), 'house');
    int(h, 'level', 0, MAX_HOUSE_LEVEL);
    for (const k of ['pop', 'incoming', 'grain', 'fish', 'pottery', 'papyrus', 'useFood', 'usePottery', 'usePapyrus', 'up', 'down', 'sick']) int(h, k, 0, 1e6);
    for (const k of ['seller', 'priest', 'healer', 'scribe']) int(h, k, -1);
    num(h, 'illness', 0, 100);
  }
  if (b.type === 'farm') {
    need(isObject(b.farm), 'farm');
    num(b.farm, 'growth', 0, 10_000);
    bool(b.farm, 'drowned');
  }
  if (b.type === 'pyramid') {
    need(isObject(b.site), 'site');
    int(b.site, 'stage', 0, PYRAMID_STAGES.length);
    int(b.site, 'used', 0, 1e6);
    num(b.site, 'work', 0, 1e6);
  }
  if (hasStock(b.type as BuildingType)) checkStock(b.stock);
}

function checkWalker(a: Loose): void {
  int(a, 'id', 1);
  oneOf(a, 'kind', WALKER_KINDS);
  int(a, 'tile', 0, CELLS - 1);
  int(a, 'next', 0, CELLS - 1);
  int(a, 'step', 0, 100);
  need(Array.isArray(a.path) && a.path.length <= CELLS && a.path.every((t) => Number.isInteger(t) && t >= 0 && t < CELLS), 'walker.path');
  int(a, 'home', 0);
  int(a, 'target', 0);
  oneOf(a, 'phase', ['out', 'back']);
  int(a, 'amount', 0, 1e6);
  int(a, 'walked', 0);
  int(a, 'since', 0);
  if (a.good !== undefined) oneOf(a, 'good', GOODS);
  if (a.deal !== undefined) oneOf(a, 'deal', ['gift', 'palaceSells', 'palaceBuys', 'trade']);
  if (a.partner !== undefined || a.deal === 'trade') oneOf(a, 'partner', Object.keys(PARTNERS));
}
