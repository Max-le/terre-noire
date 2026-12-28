export const GOODS = ['grain', 'fish', 'clay', 'pottery', 'stone', 'papyrus'] as const;
export type Good = (typeof GOODS)[number];

export const FOODS = ['grain', 'fish'] as const satisfies readonly Good[];
export type Food = (typeof FOODS)[number];

/** Biens que le marché distribue aux maisons. */
export const MARKET_GOODS = ['grain', 'fish', 'pottery', 'papyrus'] as const satisfies readonly Good[];
export type MarketGood = (typeof MARKET_GOODS)[number];

/** Ce qu'un marché garde de chaque bien. */
export const MARKET_STOCK: Record<MarketGood, number> = { grain: 400, fish: 200, pottery: 100, papyrus: 50 };

/** Habitants qu'un marché proche de son grenier nourrit sans peine. Vérifié par les tests. */
export const MARKET_FEEDS = 300;

/** Chaque bien a sa propre réserve dans un entrepôt : aucun ne prend la place d'un autre. */
export const WAREHOUSE_BAY = 200;

/** Quantité portée en un voyage. */
export const LOAD: Record<Good, number> = {
  grain: 200,
  fish: 100,
  clay: 100,
  pottery: 50,
  stone: 20,
  papyrus: 50,
};
