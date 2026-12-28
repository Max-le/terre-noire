import type { BuildingType } from './buildings';
import type { MapId } from './maps';
import type { PartnerId } from './trade';

export type Goal =
  | { type: 'population'; value: number }
  | { type: 'houses'; level: number; value: number }
  | { type: 'reserve'; value: number }
  | { type: 'money'; value: number }
  | { type: 'favor'; value: number }
  | { type: 'pyramid'; value: number };

export interface ScenarioDef {
  map: MapId;
  seed: number;
  money: number;
  /** Grain offert par le palais à l'ouverture du premier grenier. */
  gift: number;
  /** Bâtiments disponibles. La route et la démolition le sont toujours. */
  unlocked: readonly BuildingType[];
  /** Niveau de maison le plus élevé dans ce scénario. */
  maxHouse: number;
  flood: {
    /** Hauteur moyenne et écart maximal, en coudées. */
    mean: number;
    spread: number;
    /** Premières crues imposées. La première arrive au début de l'an 2. */
    fixed: readonly number[];
  };
  /** Vrai si le feu et la maladie existent dans ce scénario. */
  hazards: boolean;
  /** Vrai si des rencontres surviennent. */
  events: boolean;
  /** Cités avec lesquelles on peut commercer. */
  partners: readonly PartnerId[];
  goals: readonly Goal[];
  /** Défaite si les objectifs ne sont pas atteints avant la fin de cette année. 0 : sans limite. */
  years: number;
}

const FIRST: readonly BuildingType[] = ['house', 'well', 'farm', 'granary', 'market'];
const SECOND: readonly BuildingType[] = [
  ...FIRST, 'garden', 'statue', 'fishery', 'claypit', 'potter', 'papermaker', 'warehouse', 'temple', 'taxoffice', 'firehouse', 'clinic',
];
const ALL: readonly BuildingType[] = [...SECOND, 'quarry', 'pyramid'];

/** Bac à sable : tout est permis, rien n'est exigé. */
const free = (map: MapId, seed: number): ScenarioDef => ({
  map, seed, money: 5000, gift: 400, unlocked: ALL, maxHouse: 7, hazards: true, events: true, partners: ['gebal', 'abou', 'oasis'],
  flood: { mean: 14.5, spread: 4, fixed: [15] }, goals: [], years: 0,
});

export const SCENARIOS = {
  /** Tutoriel : la carte de la mission 1, sans objectif chiffré. */
  lesson: {
    map: 'bend',
    seed: 500,
    money: 2000,
    gift: 300,
    unlocked: FIRST,
    maxHouse: 3,
    flood: { mean: 14.5, spread: 2, fixed: [15, 14] },
    hazards: false,
    events: false,
    partners: [],
    goals: [],
    years: 0,
  },
  furrow: {
    map: 'bend',
    seed: 1001,
    money: 1400,
    gift: 300,
    unlocked: FIRST,
    maxHouse: 3,
    flood: { mean: 14.5, spread: 3, fixed: [15, 12, 14] },
    hazards: false,
    events: false,
    partners: [],
    goals: [
      { type: 'population', value: 300 },
      { type: 'houses', level: 3, value: 24 },
      { type: 'reserve', value: 1800 },
    ],
    years: 8,
  },
  reeds: {
    map: 'marsh',
    seed: 2002,
    money: 2400,
    gift: 400,
    unlocked: SECOND,
    maxHouse: 5,
    flood: { mean: 14.5, spread: 3.5, fixed: [14, 16] },
    hazards: true,
    events: true,
    partners: ['gebal', 'oasis'],
    goals: [
      { type: 'population', value: 450 },
      { type: 'houses', level: 5, value: 12 },
      { type: 'money', value: 2500 },
    ],
    years: 10,
  },
  eternity: {
    map: 'cliffs',
    seed: 3003,
    money: 2800,
    gift: 400,
    unlocked: ALL,
    maxHouse: 7,
    flood: { mean: 14, spread: 4.5, fixed: [14] },
    hazards: true,
    events: true,
    partners: ['abou', 'gebal', 'oasis'],
    goals: [
      { type: 'pyramid', value: 6 },
      { type: 'houses', level: 6, value: 10 },
      { type: 'favor', value: 60 },
    ],
    years: 14,
  },
  freeBend: free('bend', 7001),
  freeMarsh: free('marsh', 7002),
  freeCliffs: free('cliffs', 7003),
} as const satisfies Record<string, ScenarioDef>;

export type ScenarioId = keyof typeof SCENARIOS;
export const MISSIONS = ['furrow', 'reeds', 'eternity'] as const satisfies readonly ScenarioId[];
export const SANDBOXES = ['freeBend', 'freeMarsh', 'freeCliffs'] as const satisfies readonly ScenarioId[];

/** Mois et case de départ communs à tous les scénarios : début des semailles, an 1. */
export const START_MONTH = 5;
