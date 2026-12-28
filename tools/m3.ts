/** Partie simulée de la mission 3 : route royale en x = 31 pour y de 18 à 44, falaise à l'est. */
import { apply, type Command } from '../src/sim/commands';
import { siteProgress } from '../src/sim/systems/monument';
import { Player } from './lib';

const p = new Player('eternity');
const { s } = p.w;
const quiet = (c: Command): void => void apply(p.w, c);
interface Step { name: string; when: () => boolean; act: () => void }
const steps: Step[] = [
  { name: 'premier quartier', when: () => true, act: () => {
    p.put('house', [29, 20], [29, 22], [29, 24], [32, 20], [32, 22], [32, 24], [32, 26]);
    p.put('well', [34, 23]);
    p.road(22, 28, 30, 28);
    p.put('farm', [25, 25], [25, 29]);
    p.put('granary', [28, 29]);
    p.put('market', [32, 28]);
  } },
  { name: 'maisons', when: () => s.stats.population >= 20, act: () => { p.put('house', [35, 20], [35, 22], [35, 24], [35, 26]); p.road(34, 19, 37, 19); p.road(32, 19, 33, 19); p.road(37, 20, 37, 27); p.put('well', [38, 23]); } },
  { name: 'garde', when: () => p.idle >= 4, act: () => { p.put('firehouse', [32, 30]); p.put('farm', [22, 25]); } },
  { name: 'maisons 2', when: () => s.stats.population >= 110, act: () => { p.put('house', [29, 33], [29, 35], [29, 37], [32, 33], [32, 35], [32, 37]); p.put('well', [34, 35]); p.put('farm', [22, 29]); } },
  { name: 'temple', when: () => s.stats.lastHarvest > 0 && s.money > 600, act: () => { p.put('temple', [38, 24]); p.put('clinic', [38, 20]); } },
  { name: 'fermes sud', when: () => s.money > 450, act: () => { p.road(22, 35, 28, 35); p.put('farm', [25, 32], [25, 36]); } },
  { name: 'pierre', when: () => s.money > 600, act: () => { p.road(33, 31, 46, 31); p.put('warehouse', [34, 32]); p.put('quarry', [46, 32]); } },
  { name: 'poterie', when: () => s.money > 500, act: () => { p.put('claypit', [22, 33]); p.put('potter', [38, 29]); p.put('taxoffice', [40, 29]); } },
  { name: 'pyramide', when: () => s.money > 900, act: () => { p.put('pyramid', [38, 32]); p.put('granary', [28, 39]); } },
  { name: 'maisons 3', when: () => s.money > 500, act: () => { p.put('house', [29, 42], [32, 39], [32, 41], [29, 44]); p.put('well', [34, 41]); p.put('farm', [22, 36]); p.put('market', [32, 43]); } },
  { name: 'abou', when: () => s.money > 500, act: () => { quiet({ type: 'route', partner: 'abou' }); quiet({ type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 60 } }); quiet({ type: 'trade', good: 'stone', rule: { mode: 'import', limit: 40 } }); } },
  { name: 'pêcherie', when: () => s.money > 500, act: () => { p.put('fishery', [21, 32]); p.road(23, 32, 24, 32); } },
  { name: 'poterie 2', when: () => s.money > 500, act: () => { p.put('claypit', [22, 39]); p.road(24, 39, 27, 39); p.put('potter', [42, 29]); p.put('quarry', [45, 28]); } },
];
let next = 0;
p.months(12 * 16, () => {
  if (next < steps.length && steps[next]!.when()) {
    console.log(`  > ${steps[next]!.name}`);
    steps[next++]!.act();
  }
});
const site = s.buildings.find((b) => b.site);
p.messages();
console.log(s.outcome, s.outcomeKey, 'faveur', Math.round(s.favor), 'pyramide', site ? `${site.site!.stage} étages, ${Math.round(siteProgress(site) * 100)} %` : 'aucune');
