import type { Good } from './goods';

export const BUILDING_TYPES = [
  'house', 'well', 'farm', 'fishery', 'granary', 'market',
  'claypit', 'potter', 'papermaker', 'quarry', 'warehouse',
  'temple', 'taxoffice', 'firehouse', 'clinic',
  'garden', 'statue', 'pyramid', 'ruin',
] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];

/** Familles de métiers, pour les priorités d'embauche. */
export const LABOR_GROUPS = ['food', 'services', 'crafts', 'works'] as const;
export type LaborGroup = (typeof LABOR_GROUPS)[number];

/** Rubriques du menu de construction. */
export const MENU_GROUPS = ['housing', 'food', 'crafts', 'services', 'works'] as const;
export type MenuGroup = (typeof MENU_GROUPS)[number];

/** Terrain exigé sous le bâtiment. */
export type Ground = 'dry' | 'plain' | 'any';

/** Terrain exigé contre le bâtiment, ou à portée. */
export interface NearRule {
  terrain: 'river' | 'rock' | 'reeds' | 'plain';
  distance: number;
}

export interface BuildingDef {
  size: number;
  cost: number;
  /** Entretien par mois, en debens. */
  upkeep: number;
  workers: number;
  labor?: LaborGroup;
  menu?: MenuGroup;
  ground: Ground;
  near?: NearRule;
  needsRoad: boolean;
  /** Points de risque de feu par mois, sur 100. */
  fire: number;
  /** Portée des marcheurs de service, en pas de route. */
  range?: number;
  /** Rayon d'effet direct, en cases. */
  radius?: number;
  /** Capacité de stockage, tous biens confondus. */
  capacity?: number;
  /** Effet sur le cadre de vie des cases voisines. */
  beauty?: { value: number; radius: number };
  /** Production mensuelle à plein effectif. */
  makes?: { good: Good; perMonth: number; uses?: { good: Good; perUnit: number } };
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  house: { size: 2, cost: 20, upkeep: 0, workers: 0, menu: 'housing', ground: 'dry', needsRoad: false, fire: 4 },
  well: { size: 1, cost: 30, upkeep: 1, workers: 0, menu: 'housing', ground: 'dry', needsRoad: false, fire: 0, radius: 4 },

  farm: { size: 3, cost: 120, upkeep: 2, workers: 10, labor: 'food', menu: 'food', ground: 'plain', needsRoad: true, fire: 0 },
  fishery: {
    size: 2, cost: 150, upkeep: 4, workers: 8, labor: 'food', menu: 'food', ground: 'any', needsRoad: true, fire: 2,
    near: { terrain: 'river', distance: 1 }, makes: { good: 'fish', perMonth: 40 }, beauty: { value: -2, radius: 2 },
  },
  granary: { size: 3, cost: 150, upkeep: 3, workers: 6, labor: 'food', menu: 'food', ground: 'dry', needsRoad: true, fire: 4, capacity: 2400 },
  market: { size: 2, cost: 90, upkeep: 2, workers: 4, labor: 'food', menu: 'food', ground: 'dry', needsRoad: true, fire: 4, range: 24, capacity: 400 },

  claypit: {
    size: 2, cost: 80, upkeep: 2, workers: 8, labor: 'crafts', menu: 'crafts', ground: 'any', needsRoad: true, fire: 0,
    near: { terrain: 'river', distance: 3 }, makes: { good: 'clay', perMonth: 60 }, beauty: { value: -4, radius: 3 },
  },
  potter: {
    size: 2, cost: 120, upkeep: 3, workers: 8, labor: 'crafts', menu: 'crafts', ground: 'dry', needsRoad: true, fire: 8,
    makes: { good: 'pottery', perMonth: 30, uses: { good: 'clay', perUnit: 2 } }, beauty: { value: -3, radius: 2 },
  },
  papermaker: {
    size: 2, cost: 160, upkeep: 3, workers: 8, labor: 'crafts', menu: 'crafts', ground: 'any', needsRoad: true, fire: 6,
    near: { terrain: 'reeds', distance: 2 }, makes: { good: 'papyrus', perMonth: 16 },
  },
  quarry: {
    size: 2, cost: 180, upkeep: 4, workers: 12, labor: 'works', menu: 'works', ground: 'dry', needsRoad: true, fire: 0,
    near: { terrain: 'rock', distance: 1 }, makes: { good: 'stone', perMonth: 20 }, beauty: { value: -5, radius: 3 },
  },
  warehouse: { size: 3, cost: 130, upkeep: 3, workers: 6, labor: 'crafts', menu: 'crafts', ground: 'dry', needsRoad: true, fire: 4, capacity: 800, beauty: { value: -2, radius: 2 } },

  temple: { size: 3, cost: 260, upkeep: 6, workers: 8, labor: 'services', menu: 'services', ground: 'dry', needsRoad: true, fire: 3, range: 30, beauty: { value: 5, radius: 4 } },
  taxoffice: { size: 2, cost: 120, upkeep: 3, workers: 5, labor: 'services', menu: 'services', ground: 'dry', needsRoad: true, fire: 3, range: 30 },
  firehouse: { size: 1, cost: 50, upkeep: 2, workers: 4, labor: 'services', menu: 'services', ground: 'dry', needsRoad: true, fire: 0, range: 28 },
  clinic: { size: 2, cost: 130, upkeep: 4, workers: 5, labor: 'services', menu: 'services', ground: 'dry', needsRoad: true, fire: 3, range: 26 },

  garden: { size: 1, cost: 12, upkeep: 0, workers: 0, menu: 'housing', ground: 'dry', needsRoad: false, fire: 0, beauty: { value: 2, radius: 2 } },
  statue: { size: 1, cost: 60, upkeep: 0, workers: 0, menu: 'housing', ground: 'dry', needsRoad: false, fire: 0, beauty: { value: 5, radius: 3 } },

  pyramid: { size: 7, cost: 600, upkeep: 0, workers: 20, labor: 'works', menu: 'works', ground: 'dry', needsRoad: true, fire: 0, beauty: { value: 6, radius: 5 } },
  ruin: { size: 1, cost: 0, upkeep: 0, workers: 0, ground: 'any', needsRoad: false, fire: 0, beauty: { value: -3, radius: 2 } },
};
