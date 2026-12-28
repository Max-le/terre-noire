import { TICKS_PER_DAY } from '../data/time';
import { dateOf } from './calendar';
import { foodForecast } from './queries';
import { encounterDay } from './systems/encounters';
import { favorDay } from './systems/favor';
import { debtDay, financeMonth, financeYear } from './systems/finance';
import { farmsDay, floodDay } from './systems/flood';
import { goalsDay } from './systems/goals';
import { fireDay } from './systems/hazards';
import { houseDay } from './systems/housing';
import { sendBuyer, sendPorters, warehouseDay } from './systems/logistics';
import { siteDay } from './systems/monument';
import { giftDay } from './systems/palace';
import { laborDay, migrationDay, moraleDay } from './systems/population';
import { makerDay } from './systems/production';
import { serviceDay } from './systems/services';
import { tradeMonth } from './systems/trade';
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

/** Prévient assez tôt pour agir : bâtir une ferme, acheter du grain, ou cesser de grandir. */
function foodWarning(w: World): void {
  if (!w.s.buildings.some((b) => b.house && b.house.level >= 3)) return;
  const forecast = foodForecast(w);
  const empty = forecast.findIndex((m) => m.missing > 0);
  const harvest = forecast.findIndex((m) => m.harvest > 0);
  if (empty >= 1 && empty <= 3 && (harvest < 0 || empty < harvest)) w.logEvery(150, 'warn', 'food.soon', { months: empty, wait: harvest });
}

function newDay(w: World): void {
  const { month, day } = dateOf(w.s.tick);
  if (day === 1) {
    if (month === 1) financeYear(w);
    financeMonth(w);
    tradeMonth(w);
    foodWarning(w);
  }
  floodDay(w);
  laborDay(w);
  farmsDay(w);
  giftDay(w);
  favorDay(w);
  moraleDay(w);
  migrationDay(w);
  encounterDay(w);
  debtDay(w);
  goalsDay(w);
}

function buildingDay(w: World, b: Building): void {
  // Le feu peut avoir détruit un bâtiment plus tôt dans ce tick.
  if (w.get(b.id) !== b) return;
  fireDay(w, b);
  if (b.burning || w.get(b.id) !== b) return;
  switch (b.type) {
    case 'house':
      return houseDay(w, b);
    case 'farm':
      return sendPorters(w, b, 'grain');
    case 'market':
      sendBuyer(w, b);
      return serviceDay(w, b);
    case 'fishery':
    case 'claypit':
    case 'potter':
    case 'papermaker':
    case 'quarry':
      return makerDay(w, b);
    case 'warehouse':
      return warehouseDay(w, b);
    case 'pyramid':
      return siteDay(w, b);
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
