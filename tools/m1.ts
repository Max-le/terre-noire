/** Partie simulée de la mission 1, pour régler l'équilibrage. */
import { Player } from './lib';

const p = new Player('furrow');
const { s } = p.w;
// Premier quartier, le long de la route royale (x = 31).
for (const y of [24, 26, 28, 30, 32]) p.put('house', [29, y], [32, y]);
p.put('well', [28, 28]);
p.road(20, 38, 30, 38);
p.put('farm', [20, 35], [20, 39]);
p.put('granary', [28, 34]);
p.put('market', [32, 34]);
let second = false;
let third = false;
p.months(48, () => {
  if (!second && s.stats.population >= 90 && s.money > 400) {
    second = true;
    for (const y of [22, 20]) p.put('house', [31, y]);
    p.put('farm', [23, 39]);
    for (const y of [36, 38, 40, 42]) p.put('house', [32, y]);
    p.put('well', [34, 39]);
  }
  if (second && !third && s.stats.population >= 140 && s.money > 300) {
    third = true;
    p.put('farm', [23, 35]);
    for (const y of [40, 42]) p.put('house', [29, y]);
    p.put('house', [34, 24], [34, 26]);
  }
});
p.messages();
console.log(s.outcome, s.outcomeKey);
