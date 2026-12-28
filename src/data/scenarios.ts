import type { BuildingType } from './buildings';
import type { MapId } from './maps';

export type Goal =
  | { type: 'population'; value: number }
  | { type: 'houses'; level: number; value: number }
  | { type: 'reserve'; value: number }
  | { type: 'money'; value: number };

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
  goals: readonly Goal[];
  /** Défaite si les objectifs ne sont pas atteints avant la fin de cette année. 0 : sans limite. */
  years: number;
}

export const SCENARIOS = {
  furrow: {
    map: 'bend',
    seed: 1001,
    money: 1400,
    gift: 300,
    unlocked: ['house', 'well', 'farm', 'granary', 'market'],
    maxHouse: 3,
    flood: { mean: 14.5, spread: 3, fixed: [15, 12, 14] },
    goals: [
      { type: 'population', value: 240 },
      { type: 'houses', level: 3, value: 16 },
      { type: 'reserve', value: 1200 },
    ],
    years: 8,
  },
} as const satisfies Record<string, ScenarioDef>;

export type ScenarioId = keyof typeof SCENARIOS;

/** Mois et case de départ communs à tous les scénarios : début des semailles, an 1. */
export const START_MONTH = 5;
