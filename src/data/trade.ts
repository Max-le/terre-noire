import type { Good } from './goods';

/** Biens que les caravanes échangent. Le grain passe par le palais. */
export const TRADE_GOODS = ['pottery', 'papyrus', 'stone', 'clay'] as const satisfies readonly Good[];
export type TradeGood = (typeof TRADE_GOODS)[number];

/** Prix par unité, en debens : ce que la ville reçoit, et ce qu'elle paie. */
export const PRICES: Record<TradeGood, { export: number; import: number }> = {
  clay: { export: 0.4, import: 0.8 },
  pottery: { export: 2, import: 3 },
  papyrus: { export: 4, import: 6 },
  stone: { export: 3, import: 5 },
};

export interface PartnerDef {
  /** Prix de l'ouverture de la route. */
  cost: number;
  /** Mois entre deux caravanes. */
  every: number;
  /** Quantité maximale par visite que la cité partenaire achète ou vend. */
  buys: Partial<Record<TradeGood, number>>;
  sells: Partial<Record<TradeGood, number>>;
}

export const PARTNERS = {
  /** Port de la côte, amateur de papyrus. */
  gebal: { cost: 300, every: 3, buys: { papyrus: 40 }, sells: { clay: 100 } },
  /** Ville des cataractes, riche en granit. */
  abou: { cost: 250, every: 3, buys: { pottery: 60 }, sells: { stone: 40 } },
  /** Marché du désert. */
  oasis: { cost: 180, every: 4, buys: { pottery: 40, stone: 20 }, sells: { papyrus: 20 } },
} as const satisfies Record<string, PartnerDef>;
export type PartnerId = keyof typeof PARTNERS;
export const PARTNER_IDS = Object.keys(PARTNERS) as PartnerId[];
