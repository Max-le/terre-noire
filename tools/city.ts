/** Enregistre une ville jouée automatiquement : sh tools/run.sh tools/city.ts eternity 5 7 ville.json (mission, an, mois, fichier) */
import { writeFileSync } from 'node:fs';
import type { MISSIONS } from '../src/data/scenarios';
import { dateOf } from '../src/sim/calendar';
import { toSaveFile } from '../src/sim/save';
import { AutoPlayer, PLANS } from '../tests/plans';

const [mission = 'reeds', year = '4', month = '8', file = 'ville.json'] = process.argv.slice(2);
const p = new AutoPlayer(mission as (typeof MISSIONS)[number]);
let saved = false;
p.play(PLANS[mission as (typeof MISSIONS)[number]](p), () => {
  const d = dateOf(p.s.tick);
  if (!saved && (d.year > +year || (d.year === +year && d.month >= +month))) {
    writeFileSync(file, JSON.stringify(toSaveFile(p.s)));
    saved = true;
    console.log(p.line());
  }
});
if (!saved) console.log('La mission s’est terminée avant cette date.');
