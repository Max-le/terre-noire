/** Partie simulée de la mission 1, pour régler l'équilibrage. */
import { apply } from '../src/sim/commands';
import { Player } from './lib';

const p = new Player('furrow');
const { s } = p.w;
const steps: { when: () => boolean; act: () => void; name: string }[] = [
  { name: 'première rue', when: () => true, act: () => {
    p.put('house', [29, 24], [29, 26], [29, 28], [32, 24], [32, 26], [32, 28]);
    p.put('well', [28, 27]);
    p.road(20, 38, 30, 38);
    p.put('farm', [23, 35]);
    p.put('granary', [28, 34]);
    p.put('market', [32, 34]);
  } },
  { name: 'suite de la rue', when: () => s.stats.population >= 25, act: () => p.put('house', [29, 30], [32, 30], [29, 22], [32, 32]) },
  { name: 'seconde ferme', when: () => s.stats.population >= 60, act: () => { p.put('farm', [20, 39]); p.put('house', [32, 36], [32, 38]); p.put('well', [34, 35]); } },
  { name: 'troisième ferme', when: () => s.stats.population >= 110, act: () => { p.put('farm', [23, 39]); p.put('house', [32, 40], [32, 42]); p.put('well', [34, 41]); } },
  { name: 'après la moisson', when: () => s.stats.lastHarvest > 0, act: () => { p.put('farm', [20, 35]); p.put('granary', [28, 39]); } },
  { name: 'rue est', when: () => s.money > 420, act: () => { p.road(34, 34, 36, 34); p.road(36, 24, 36, 34); p.put('house', [34, 24], [34, 26], [34, 28], [34, 30]); } },
  { name: 'rue est, suite', when: () => s.money > 330, act: () => { p.put('house', [37, 24], [37, 26], [37, 28], [37, 30]); p.put('well', [39, 27]); } },
  { name: 'fermes nord', when: () => s.money > 300, act: () => { p.road(26, 33, 26, 37); p.put('farm', [23, 31]); } },
  { name: 'derniers toits', when: () => s.money > 250 && s.stats.workers >= s.stats.jobs, act: () => { p.put('house', [37, 32], [34, 22], [37, 22]); p.put('farm', [17, 39]); } },
];
let next = 0;
p.months(80, () => {
  if (next < steps.length && steps[next]!.when()) {
    console.log(`  > ${steps[next]!.name}`);
    steps[next++]!.act();
  }
});
void apply;
p.messages();
console.log(s.outcome, s.outcomeKey);
