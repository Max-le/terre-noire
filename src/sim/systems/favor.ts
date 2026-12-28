import { FAVOR } from '../../data/balance';
import { SERVICE_DAYS } from '../../data/housing';
import { TICKS_PER_DAY } from '../../data/time';
import type { World } from '../world';

/** Part des habitants qu'un prêtre a vus récemment, de 0 à 1. */
export function piety(w: World): number {
  let people = 0;
  let seen = 0;
  for (const b of w.s.buildings) {
    const h = b.house;
    if (!h || h.pop <= 0) continue;
    people += h.pop;
    if (h.priest >= 0 && w.s.tick - h.priest <= SERVICE_DAYS.priest * TICKS_PER_DAY) seen += h.pop;
  }
  return people ? seen / people : 0;
}

/** Faveur vers laquelle les dieux penchent, sans compter les fêtes. */
export const favorGoal = (w: World): number => FAVOR.neglected + Math.round((FAVOR.devoted - FAVOR.neglected) * piety(w));

/** La faveur ne bouge que si la mission connaît les temples. */
export function favorDay(w: World): void {
  if (!w.def.unlocked.includes('temple')) return;
  const { s } = w;
  if (s.stats.population < FAVOR.noticed) return;
  const goal = favorGoal(w);
  if (s.favor < goal) s.favor = Math.min(goal, s.favor + FAVOR.rise);
  else if (s.favor > goal) s.favor = Math.max(goal, s.favor - FAVOR.fall);
  if (s.favor < FAVOR.angry) w.logEvery(180, 'warn', 'favor.low');
}

export const feastCost = (w: World): number => FAVOR.feastBase + Math.round(w.s.stats.population * FAVOR.feastPerPerson);

export type FeastRefusal = 'locked' | 'wait' | 'money';

export function feastRefusal(w: World): FeastRefusal | null {
  if (!w.def.unlocked.includes('temple')) return 'locked';
  if (w.s.tick < w.s.feastReady) return 'wait';
  return w.s.money < feastCost(w) ? 'money' : null;
}

/** Une fête plaît aux dieux tout de suite, et aux habitants pendant une saison. */
export function holdFeast(w: World): void {
  const { s } = w;
  w.pay('feasts', -feastCost(w));
  s.favor = Math.min(100, s.favor + FAVOR.feastGain);
  s.feastReady = s.tick + FAVOR.feastWaitDays * TICKS_PER_DAY;
  s.feastUntil = s.tick + FAVOR.feastJoyDays * TICKS_PER_DAY;
  w.log('good', 'favor.feast', { gain: FAVOR.feastGain });
  w.emit('feast');
}
