export const GOODS = ['grain', 'fish', 'clay', 'pottery', 'stone', 'papyrus'] as const;
export type Good = (typeof GOODS)[number];

export const FOODS = ['grain', 'fish'] as const satisfies readonly Good[];
export type Food = (typeof FOODS)[number];

/** Biens que le marché distribue aux maisons. */
export const MARKET_GOODS = ['grain', 'fish', 'pottery', 'papyrus'] as const satisfies readonly Good[];
export type MarketGood = (typeof MARKET_GOODS)[number];

/** Quantité portée en un voyage. */
export const LOAD: Record<Good, number> = {
  grain: 200,
  fish: 100,
  clay: 100,
  pottery: 50,
  stone: 20,
  papyrus: 50,
};
