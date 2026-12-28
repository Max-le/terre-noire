/** Découpage du temps. Un tick est le pas fixe de la simulation. */
export const TICK_MS = 80;
export const TICKS_PER_DAY = 8;
export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const TICKS_PER_MONTH = TICKS_PER_DAY * DAYS_PER_MONTH;
export const TICKS_PER_YEAR = TICKS_PER_MONTH * MONTHS_PER_YEAR;

/** Multiplicateurs des trois vitesses. */
export const SPEEDS = [1, 2, 5] as const;

/** Mois (1 à 12) qui bornent les saisons et les travaux des champs. */
export const MONTH_FLOOD_START = 1;
export const MONTH_FLOOD_END = 4;
export const MONTH_SOWING = 5;
export const MONTH_HARVEST = 10;
export const MONTH_FORECAST = 11;

/** Jours de croissance entre les semailles et la récolte. */
export const GROWTH_DAYS = (MONTH_HARVEST - MONTH_SOWING) * DAYS_PER_MONTH;
