/** Besoins d'une maison, dans l'ordre où les niveaux les ajoutent. */
export const NEEDS = ['water', 'food', 'religion', 'pottery', 'health', 'variety', 'beauty', 'papyrus'] as const;
export type Need = (typeof NEEDS)[number];

export interface HouseLevel {
  /** Habitants au maximum. */
  capacity: number;
  /** Besoins ajoutés par ce niveau. Ceux des niveaux inférieurs restent exigés. */
  adds: readonly Need[];
  /** Impôt de base par mois pour une maison pleine, au taux normal. */
  tax: number;
}

/** L'indice 0 est le terrain à bâtir, encore vide. */
export const HOUSE_LEVELS: readonly HouseLevel[] = [
  { capacity: 5, adds: [], tax: 0 },
  { capacity: 5, adds: [], tax: 0 },
  { capacity: 8, adds: ['water'], tax: 1 },
  { capacity: 12, adds: ['food'], tax: 2 },
  { capacity: 16, adds: ['religion'], tax: 4 },
  { capacity: 20, adds: ['pottery'], tax: 6 },
  { capacity: 26, adds: ['health', 'variety'], tax: 10 },
  { capacity: 32, adds: ['beauty', 'papyrus'], tax: 16 },
];
export const MAX_HOUSE_LEVEL = HOUSE_LEVELS.length - 1;

/** Jours de besoins satisfaits avant de monter d'un niveau. */
export const UPGRADE_DAYS = 8;
/** Jours de manque avant de descendre d'un niveau. */
export const DECAY_DAYS = 30;

/** Mois de réserve que la maison garde pour chaque bien vendu par le marché. */
export const HOUSE_STOCK_MONTHS = { grain: 2, fish: 1, pottery: 4, papyrus: 6 } as const;

/** Consommation par habitant et par mois, en centièmes d'unité. */
export const HOUSE_USE_PER_MONTH = { food: 100, pottery: 12, papyrus: 5 } as const;

/** Durée d'effet d'un passage, en jours. */
export const SERVICE_DAYS = { priest: 90, healer: 90 } as const;

/** Cadre de vie exigé par le dernier niveau. */
export const BEAUTY_FOR_VILLA = 8;
