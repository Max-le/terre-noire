import { MONEY } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import { DAYS_PER_YEAR } from '../calendar';
import type { World } from '../world';
import { emptyLedger } from '../world';

export const monthlyGrant = (w: World): number =>
  MONEY.grantBase + Math.floor((w.s.stats.population * MONEY.grantPer100) / 100);

/** Un bâtiment suspendu coûte moitié moins. */
export function monthlyUpkeep(w: World): number {
  let sum = 0;
  for (const b of w.s.buildings) sum += b.active ? BUILDINGS[b.type].upkeep : BUILDINGS[b.type].upkeep / 2;
  return Math.round(sum);
}

export function financeMonth(w: World): void {
  w.pay('grant', monthlyGrant(w));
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
  if (s.debtDays === 1) w.logEvery(30, 'warn', 'debt.start');
  if (s.debtDays === DAYS_PER_YEAR / 2) w.log('bad', 'debt.half');
}
