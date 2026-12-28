import type { BuildingType, LaborGroup } from '../data/buildings';
import type { EventId } from '../data/events';
import type { Good } from '../data/goods';
import type { PartnerId, TradeGood } from '../data/trade';

export const DESERT = 0;
export const PLAIN = 1;
export const RIVER = 2;
export const ROCK = 3;
export const REEDS = 4;
export type Terrain = typeof DESERT | typeof PLAIN | typeof RIVER | typeof ROCK | typeof REEDS;

export const NO_ROAD = 0;
export const ROAD = 1;
/** La route royale traverse la carte. On ne peut pas la démolir. */
export const ROYAL_ROAD = 2;

export interface MapState {
  terrain: Uint8Array;
  /** Hauteur de crue nécessaire pour couvrir la case, en coudées. 0 hors de la plaine. */
  height: Uint8Array;
  /** Fertilité de 0 à 100. 0 hors de la plaine. */
  fertility: Uint8Array;
  road: Uint8Array;
  /** Cases où la route royale entre et sort. */
  entry: number;
  exit: number;
}

export type Stock = Record<Good, number>;

export interface HouseState {
  /** 0 : terrain vide. */
  level: number;
  pop: number;
  /** Habitants en chemin vers cette maison. */
  incoming: number;
  grain: number;
  fish: number;
  pottery: number;
  papyrus: number;
  /** Consommations en cours, en centièmes d'unité × jours. */
  useFood: number;
  usePottery: number;
  usePapyrus: number;
  /** Jours consécutifs où les besoins du niveau supérieur sont satisfaits. */
  up: number;
  /** Jours consécutifs où un besoin du niveau actuel manque. */
  down: number;
  /** Tick du dernier passage de chaque service. -1 : jamais. */
  seller: number;
  priest: number;
  healer: number;
  scribe: number;
  /** Risque de maladie, de 0 à 100. */
  illness: number;
  /** Jours de maladie restants. 0 : maison saine. */
  sick: number;
}

export interface FarmState {
  /** Croissance de 0 à 10 000. */
  growth: number;
  /** Vrai si la dernière crue a noyé la ferme. */
  drowned: boolean;
}

/** Chantier de la pyramide. */
export interface SiteState {
  /** Étages terminés. */
  stage: number;
  /** Pierre posée et journées faites dans l'étage en cours. */
  used: number;
  work: number;
}

export interface Building {
  id: number;
  type: BuildingType;
  /** Coin de plus petites coordonnées. */
  x: number;
  y: number;
  /** Tick de construction. */
  born: number;
  /** Faux si le joueur a suspendu l'activité. */
  active: boolean;
  /** Bras affectés aujourd'hui. */
  workers: number;
  /** Risque de feu, de 0 à 100. */
  fire: number;
  /** Jours de feu restants. 0 : ne brûle pas. */
  burning: number;
  /** Avancement de la production, ou repos avant la prochaine tournée. */
  work: number;
  stock?: Stock;
  house?: HouseState;
  farm?: FarmState;
  site?: SiteState;
}

export const WALKER_KINDS = [
  'settler', 'leaver', 'porter', 'buyer', 'seller', 'priest', 'healer', 'scribe', 'warden', 'merchant', 'stroller',
] as const;
export type WalkerKind = (typeof WALKER_KINDS)[number];

/** Marcheurs qui font des tournées de service. */
export type ServiceKind = 'seller' | 'priest' | 'healer' | 'scribe' | 'warden';

/** Raison du voyage d'une caravane. */
export type Deal = 'gift' | 'palaceSells' | 'palaceBuys' | 'trade';

export interface Walker {
  id: number;
  kind: WalkerKind;
  /** Case quittée et case visée. Égales à l'arrêt. */
  tile: number;
  next: number;
  /** Ticks passés entre les deux cases. */
  step: number;
  /** Cases restantes à parcourir après `next`. */
  path: number[];
  /** Bâtiment d'origine et bâtiment visé. 0 : aucun. */
  home: number;
  target: number;
  phase: 'out' | 'back';
  good?: Good;
  amount: number;
  deal?: Deal;
  partner?: PartnerId;
  /** Pas faits depuis le départ, et tick du départ. */
  walked: number;
  since: number;
}

export interface FloodState {
  /** Niveau actuel du fleuve, en dixièmes de coudée. */
  level: number;
  /** Hauteur de la crue en cours ou à venir, en coudées. Inconnue du joueur avant la crue. */
  height: number;
  /** Fourchette annoncée. 0 tant que rien n'est annoncé. */
  forecastMin: number;
  forecastMax: number;
  /** Hauteurs passées, la plus récente à la fin. */
  history: number[];
}

export const LEDGER_KEYS = ['grant', 'taxes', 'exports', 'refunds', 'building', 'upkeep', 'imports', 'relief', 'feasts'] as const;
export type LedgerKey = (typeof LEDGER_KEYS)[number];
export type Ledger = Record<LedgerKey, number>;

export type LogKind = 'info' | 'good' | 'warn' | 'bad';
export interface LogEntry {
  id: number;
  tick: number;
  kind: LogKind;
  /** Clé du texte, voir src/text. */
  key: string;
  params: Record<string, string | number>;
  /** Case concernée, -1 si aucune. */
  tile: number;
}

export interface CityStats {
  population: number;
  /** Bras disponibles, et postes ouverts. */
  workers: number;
  jobs: number;
  employed: number;
  /** Récolte précédente et grain perdu faute de place. */
  lastHarvest: number;
  lostHarvest: number;
  /** Plus haute population atteinte. */
  peak: number;
  /** Habitants morts de maladie. */
  deaths: number;
}

/** Consigne du joueur pour un bien : garder `limit` unités, ou en acheter jusqu'à `limit`. */
export interface TradeRule {
  mode: 'none' | 'import' | 'export';
  limit: number;
}

export interface TradeState {
  routes: Partial<Record<PartnerId, boolean>>;
  policy: Record<TradeGood, TradeRule>;
}

export type Outcome = 'playing' | 'won' | 'lost';

export interface GameState {
  scenario: string;
  seed: number;
  /** État du générateur aléatoire. */
  rng: number;
  tick: number;
  nextId: number;
  money: number;
  /** Moral de la ville, de 0 à 100. */
  morale: number;
  map: MapState;
  buildings: Building[];
  walkers: Walker[];
  flood: FloodState;
  /** Faveur des dieux, de 0 à 100. */
  favor: number;
  /** Prochaine fête possible, et fin de la joie de la dernière, en ticks. */
  feastReady: number;
  feastUntil: number;
  /** Taux d'impôt, en pour cent. */
  taxRate: number;
  trade: TradeState;
  /** Rencontre en attente d'une réponse, date de la prochaine, et les deux dernières vécues. */
  encounter: { id: EventId; until: number } | null;
  nextEncounter: number;
  recentEncounters: EventId[];
  /** Fin de l'effet du maître artisan, en ticks. */
  masterUntil: number;
  /** Accumulateur d'arrivées, en centièmes de groupe. */
  arrivals: number;
  /** Ordre d'embauche des familles de métiers. */
  laborOrder: LaborGroup[];
  ledger: { year: Ledger; last: Ledger };
  stats: CityStats;
  log: LogEntry[];
  /** Pour chaque message à ne pas répéter, tick à partir duquel il peut revenir. */
  cooldowns: Record<string, number>;
  /** Vrai quand le palais a envoyé son grain de bienvenue. */
  giftSent: boolean;
  /** Jours consécutifs de dette. */
  debtDays: number;
  /** Vrai si le joueur a gagné puis choisi de continuer : plus d'objectif ni de délai. */
  freed: boolean;
  outcome: Outcome;
  /** Clé de la raison de fin de partie. */
  outcomeKey: string;
}
