import { TICKS_PER_DAY } from '../data/time';
import { dateOf } from './calendar';
import { debtDay, financeMonth, financeYear } from './systems/finance';
import { farmsDay, floodDay } from './systems/flood';
import { goalsDay } from './systems/goals';
import { houseDay } from './systems/housing';
import { sendBuyer, sendPorters } from './systems/logistics';
import { giftDay } from './systems/palace';
import { laborDay, migrationDay, moraleDay } from './systems/population';
import { serviceDay } from './systems/services';
import { walkersTick } from './systems/walkers';
import type { Building } from './types';
import type { World } from './world';

/** Avance la simulation d'un pas fixe. Une partie terminée ne bouge plus. */
export function tick(w: World): void {
  const { s } = w;
  if (s.outcome !== 'playing') return;
  s.tick++;
  if (s.tick % TICKS_PER_DAY === 0) newDay(w);

  // Chaque bâtiment vit sa journée à un tick différent, pour répartir le calcul.
  const slot = s.tick % TICKS_PER_DAY;
  for (const b of [...s.buildings]) {
    if (b.id % TICKS_PER_DAY === slot) buildingDay(w, b);
  }
  walkersTick(w);
}

function newDay(w: World): void {
  const { month, day } = dateOf(w.s.tick);
  if (day === 1) {
    if (month === 1) financeYear(w);
    financeMonth(w);
  }
  floodDay(w);
  laborDay(w);
  farmsDay(w);
  giftDay(w);
  moraleDay(w);
  migrationDay(w);
  debtDay(w);
  goalsDay(w);
}

function buildingDay(w: World, b: Building): void {
  switch (b.type) {
    case 'house':
      return houseDay(w, b);
    case 'farm':
      return sendPorters(w, b, 'grain');
    case 'market':
      sendBuyer(w, b);
      return serviceDay(w, b);
    case 'temple':
    case 'clinic':
    case 'taxoffice':
    case 'firehouse':
      return serviceDay(w, b);
    default:
  }
}

/** Avance de plusieurs ticks. Sert aux tests et aux outils. */
export function run(w: World, ticks: number): void {
  for (let i = 0; i < ticks; i++) tick(w);
}
