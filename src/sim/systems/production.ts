import { BUILDINGS } from '../../data/buildings';
import { DAYS_PER_MONTH } from '../../data/time';
import type { Building } from '../types';
import type { World } from '../world';
import { isOpen, sendPorters } from './logistics';

/** Un atelier s'arrête quand sa réserve de produits finis atteint cette quantité. */
export const OUTPUT_LIMIT = 100;
/** Réserve de matière première qu'un atelier accepte. */
export const INPUT_LIMIT = 120;
/** On n'envoie un porteur que pour une charge qui en vaut la peine. */
const MIN_LOAD = { grain: 1, fish: 20, clay: 30, pottery: 10, stone: 5, papyrus: 5 } as const;

/** Fabrique, transforme, puis fait livrer. `work` garde la fraction d'unité en cours. */
export function makerDay(w: World, b: Building): void {
  const { makes, workers } = BUILDINGS[b.type];
  if (!makes) return;
  const stock = b.stock!;
  if (isOpen(b) && stock[makes.good] < OUTPUT_LIMIT) {
    b.work += (makes.perMonth / DAYS_PER_MONTH) * (b.workers / workers);
    while (b.work >= 1) {
      if (makes.uses) {
        if (stock[makes.uses.good] < makes.uses.perUnit) {
          // Pas de matière : l'ouvrage attend, il ne s'accumule pas.
          b.work = 1;
          break;
        }
        stock[makes.uses.good] -= makes.uses.perUnit;
      }
      b.work--;
      stock[makes.good]++;
    }
  }
  if (stock[makes.good] >= MIN_LOAD[makes.good]) sendPorters(w, b, makes.good);
}

/** Production mensuelle au rythme actuel. */
export function monthlyOutput(b: Building): number {
  const { makes, workers } = BUILDINGS[b.type];
  if (!makes || !b.active) return 0;
  return (makes.perMonth * b.workers) / workers;
}
