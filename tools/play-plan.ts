/** Déroule le plan d'une mission mois par mois : sh tools/run.sh tools/play-plan.ts eternity */
import type { MISSIONS } from '../src/data/scenarios';
import { dateOf } from '../src/sim/calendar';
import { AutoPlayer, PLANS } from '../tests/plans';

const id = (process.argv[2] ?? 'furrow') as (typeof MISSIONS)[number];
const p = new AutoPlayer(id);
p.play(PLANS[id](p), (line) => console.log(line));
for (const e of p.s.log) {
  const d = dateOf(e.tick);
  console.log(`  [${d.year}.${d.month}.${d.day}] ${e.kind} ${e.key} ${JSON.stringify(e.params)}`);
}
for (const r of p.refusals) console.log('refus :', r);
console.log(p.s.outcome, p.s.outcomeKey);
