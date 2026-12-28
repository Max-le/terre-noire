import { MONEY, TAX } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { HOUSE_LEVELS } from '../../data/housing';
import { TICKS_PER_DAY } from '../../data/time';
import { DAYS_PER_YEAR } from '../calendar';
import type { World } from '../world';
import { emptyLedger } from '../world';

export const monthlyGrant = (w: World): number =>
  Math.min(MONEY.grantMax, MONEY.grantBase + Math.floor((w.s.stats.population * MONEY.grantPer100) / 100));

/** Un bâtiment suspendu coûte moitié moins. */
export function monthlyUpkeep(w: World): number {
  let sum = 0;
  for (const b of w.s.buildings) sum += b.active ? BUILDINGS[b.type].upkeep : BUILDINGS[b.type].upkeep / 2;
  return Math.round(sum);
}

/** Impôt du mois : seules paient les maisons qu'un scribe a vues récemment. */
export function monthlyTaxes(w: World): { due: number; houses: number; missed: number } {
  let due = 0;
  let houses = 0;
  let missed = 0;
  for (const b of w.s.buildings) {
    const h = b.house;
    if (!h || h.pop <= 0) continue;
    const { tax, capacity } = HOUSE_LEVELS[h.level]!;
    if (!tax) continue;
    if (h.scribe < 0 || w.s.tick - h.scribe > TAX.validDays * TICKS_PER_DAY) {
      missed++;
      continue;
    }
    houses++;
    due += (tax * h.pop * w.s.taxRate) / (capacity * TAX.normal);
  }
  return { due: Math.round(due), houses, missed };
}

export function financeMonth(w: World): void {
  w.pay('grant', monthlyGrant(w));
  const { due } = monthlyTaxes(w);
  if (due > 0) w.pay('taxes', due);
  w.pay('upkeep', -monthlyUpkeep(w));
}

export function financeYear(w: World): void {
  w.s.ledger.last = w.s.ledger.year;
  w.s.ledger.year = emptyLedger();
}

/** Compte les jours de dette et prévient avant la défaite. */
export function debtDay(w: World): void {
  const { s } = w;
  if (s.money >= 0) {
    s.debtDays = 0;
    return;
  }
  s.debtDays++;
  if (!w.def.goals.length || s.freed) return;
  if (s.debtDays === 1) w.logEvery(30, 'warn', 'debt.start');
  if (s.debtDays === DAYS_PER_YEAR / 2) w.log('bad', 'debt.half');
}
