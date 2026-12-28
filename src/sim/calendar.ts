import {
  DAYS_PER_MONTH, MONTHS_PER_YEAR, MONTH_FLOOD_END, MONTH_HARVEST, TICKS_PER_DAY, TICKS_PER_MONTH, TICKS_PER_YEAR,
} from '../data/time';
import { START_MONTH } from '../data/scenarios';

export type Season = 'flood' | 'sowing' | 'harvest';

export interface GameDate {
  year: number;
  /** De 1 à 12. */
  month: number;
  /** De 1 à 30. */
  day: number;
  season: Season;
}

/** Le compteur de ticks démarre au milieu de l'an 1, au début des semailles. */
export const START_TICK = (START_MONTH - 1) * TICKS_PER_MONTH;

export function dateOf(tick: number): GameDate {
  const year = Math.floor(tick / TICKS_PER_YEAR) + 1;
  const inYear = tick % TICKS_PER_YEAR;
  const month = Math.floor(inYear / TICKS_PER_MONTH) + 1;
  const day = Math.floor((inYear % TICKS_PER_MONTH) / TICKS_PER_DAY) + 1;
  const season: Season = month <= MONTH_FLOOD_END ? 'flood' : month < MONTH_HARVEST - 1 ? 'sowing' : 'harvest';
  return { year, month, day, season };
}

export const daysBetween = (from: number, to: number): number => Math.floor((to - from) / TICKS_PER_DAY);

/** Jours écoulés depuis le début de l'année, de 0 à 359. */
export const dayOfYear = (d: GameDate): number => (d.month - 1) * DAYS_PER_MONTH + d.day - 1;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
