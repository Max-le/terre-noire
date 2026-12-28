import type { Goal } from '../../data/scenarios';
import { FOODS } from '../../data/goods';
import { DAYS_PER_YEAR, dateOf } from '../calendar';
import type { Outcome } from '../types';
import type { World } from '../world';

/** Nourriture dans les greniers et les marchés. */
export function foodReserve(w: World): number {
  let sum = 0;
  for (const b of w.s.buildings) {
    if (b.type === 'granary' || b.type === 'market') for (const f of FOODS) sum += b.stock![f];
  }
  return sum;
}

export interface GoalProgress {
  goal: Goal;
  now: number;
  target: number;
  done: boolean;
}

export function goalProgress(w: World, goal: Goal): GoalProgress {
  let now = 0;
  switch (goal.type) {
    case 'population':
      now = w.s.stats.population;
      break;
    case 'houses':
      now = w.s.buildings.filter((b) => b.house && b.house.level >= goal.level && b.house.pop > 0).length;
      break;
    case 'reserve':
      now = foodReserve(w);
      break;
    case 'money':
      now = w.s.money;
      break;
    case 'favor':
      now = Math.floor(w.s.favor);
      break;
    case 'pyramid':
      now = Math.max(0, ...w.s.buildings.map((b) => b.site?.stage ?? 0));
      break;
  }
  return { goal, now, target: goal.value, done: now >= goal.value };
}

export function goalsDay(w: World): void {
  const { s, def } = w;
  if (s.outcome !== 'playing') return;
  // Sans objectifs (tutoriel, bac à sable) ou après une victoire, rien ne peut mettre fin à la partie.
  if (s.freed || !def.goals.length) return;
  if (def.goals.every((g) => goalProgress(w, g).done)) return finish(w, 'won', 'won');
  if (s.debtDays >= DAYS_PER_YEAR) return finish(w, 'lost', 'lost.debt');
  if (s.stats.peak >= 30 && s.stats.population === 0 && s.walkers.every((a) => a.kind !== 'settler')) {
    return finish(w, 'lost', 'lost.empty');
  }
  if (def.years > 0 && dateOf(s.tick).year > def.years) return finish(w, 'lost', 'lost.time');
}

function finish(w: World, outcome: Outcome, key: string): void {
  w.s.outcome = outcome;
  w.s.outcomeKey = key;
  w.emit(outcome === 'won' ? 'won' : 'lost');
}
