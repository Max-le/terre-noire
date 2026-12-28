/** Partie simulée de la mission 2 : route royale en y = 25 pour x de 18 à 41, fleuve au sud. */
import { apply, type Command } from '../src/sim/commands';
import { Player } from './lib';

const p = new Player('reeds');
const { s } = p.w;
const quiet = (c: Command): void => void apply(p.w, c);
interface Step { name: string; when: () => boolean; act: () => void }
const steps: Step[] = [
  { name: 'premier quartier', when: () => true, act: () => {
    p.put('house', [20, 23], [22, 23], [24, 23], [26, 23], [20, 26], [22, 26], [24, 26]);
    p.put('well', [23, 22]);
    p.road(29, 26, 29, 33);
    p.road(16, 33, 28, 33);
    p.put('granary', [30, 26]);
    p.put('market', [27, 26]);
    p.put('farm', [25, 34]);
  } },
  { name: 'maisons', when: () => s.stats.population >= 20, act: () => { p.put('house', [28, 23], [30, 23], [32, 23], [34, 23]); p.put('well', [31, 22]); } },
  { name: 'ferme 2, garde', when: () => p.idle >= 8, act: () => { p.put('farm', [22, 34]); p.put('firehouse', [28, 29]); } },
  { name: 'rue nord', when: () => s.stats.population >= 120 && s.money > 700, act: () => { p.road(18, 20, 34, 20); p.road(18, 21, 18, 24); p.put('house', [20, 18], [22, 18], [24, 18], [26, 18], [28, 18], [30, 18]); p.put('well', [24, 17], [30, 17]); p.put('farm', [19, 34]); } },
  { name: 'temple', when: () => s.stats.lastHarvest > 0 && s.money > 600, act: () => { p.put('temple', [36, 22]); p.put('farm', [16, 34]); } },
  { name: 'marché nord et maisons', when: () => s.money > 350, act: () => { p.put('market', [32, 18]); p.put('house', [20, 21 - 6], [22, 15], [24, 15]); p.put('clinic', [34, 18]); } },
  { name: 'argile et poterie', when: () => s.money > 450, act: () => { p.road(29, 34, 29, 38); p.put('claypit', [27, 37]); p.put('warehouse', [33, 26]); p.put('potter', [36, 26]); } },
  { name: 'scribe', when: () => s.money > 250, act: () => { p.put('taxoffice', [38, 26]); } },
  { name: 'fermes est', when: () => s.money > 350, act: () => { p.road(30, 36, 43, 36); p.put('farm', [32, 37]); p.put('granary', [30, 29]); } },
  { name: 'rue ouest', when: () => s.money > 350, act: () => { p.put('house', [16, 26], [14, 26], [12, 26], [16, 29], [14, 29], [12, 29]); p.put('well', [15, 25]); p.put('farm', [35, 37]); } },
  { name: 'oasis', when: () => s.money > 400, act: () => { quiet({ type: 'route', partner: 'oasis' }); quiet({ type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 60 } }); } },
  { name: 'papier', when: () => s.money > 400, act: () => { p.put('papermaker', [30, 37]); } },
  { name: 'gebal', when: () => s.money > 500, act: () => { quiet({ type: 'route', partner: 'gebal' }); quiet({ type: 'trade', good: 'papyrus', rule: { mode: 'export', limit: 0 } }); } },
  { name: 'ouest suite', when: () => s.money > 450, act: () => { p.put('house', [10, 26], [8, 26], [10, 29], [8, 29]); p.put('well', [9, 25]); p.put('market', [6, 26]); p.put('farm', [38, 37]); } },
  { name: 'potier 2', when: () => s.money > 500 && p.idle >= 0, act: () => { p.put('potter', [36, 28]); p.put('claypit', [27, 35]); } },
  { name: 'ferme 7', when: () => s.money > 400 && p.idle >= 0, act: () => { p.put('farm', [41, 37]); } },
];
let next = 0;
p.months(12 * 10, () => {
  if (next < steps.length && steps[next]!.when()) {
    console.log(`  > ${steps[next]!.name}`);
    steps[next++]!.act();
  }
});
p.messages();
console.log(s.outcome, s.outcomeKey, 'faveur', s.favor);
