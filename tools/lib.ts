/** Outils communs aux parties simulées sans interface. */
import { BUILDINGS, type BuildingType } from '../src/data/buildings';
import type { ScenarioId } from '../src/data/scenarios';
import { TICKS_PER_MONTH } from '../src/data/time';
import { dateOf } from '../src/sim/calendar';
import { apply, rectTiles, type Command } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { tick } from '../src/sim/sim';
import { foodReserve } from '../src/sim/systems/goals';
import { World, newGame } from '../src/sim/world';

export class Player {
  readonly w: World;
  constructor(scenario: ScenarioId) {
    this.w = new World(newGame(scenario));
  }
  do(c: Command): boolean {
    const r = apply(this.w, c);
    if (!r.ok) console.log(`  refus ${JSON.stringify(c).slice(0, 80)} : ${r.reason}`);
    return r.ok;
  }
  road(x0: number, y0: number, x1: number, y1: number): boolean {
    return this.do({ type: 'road', tiles: rectTiles(at(x0, y0), at(x1, y1)) });
  }
  private readonly wanted: { building: BuildingType; x: number; y: number }[] = [];
  put(building: BuildingType, ...cells: [number, number][]): void {
    for (const [x, y] of cells) if (this.do({ type: 'build', building, x, y })) this.wanted.push({ building, x, y });
  }
  /** Bras sans travail (négatif : il en manque). */
  get idle(): number {
    return this.w.s.stats.workers - this.w.s.stats.jobs;
  }
  /** Rebâtit ce qui a brûlé, comme le ferait un joueur attentif. */
  repair(): void {
    for (const p of this.wanted) {
      const b = this.w.at(at(p.x, p.y));
      if (b?.type === p.building || this.w.s.money < BUILDINGS[p.building].cost + 50) continue;
      const size = BUILDINGS[p.building].size;
      apply(this.w, { type: 'demolish', tiles: rectTiles(at(p.x, p.y), at(p.x + size - 1, p.y + size - 1)) });
      apply(this.w, { type: 'build', building: p.building, x: p.x, y: p.y });
    }
  }
  months(n: number, each?: () => void): void {
    for (let m = 0; m < n && this.w.s.outcome === 'playing'; m++) {
      for (let i = 0; i < TICKS_PER_MONTH; i++) {
        tick(this.w);
        if (i % 8 === 0) each?.();
      }
      this.repair();
      this.report();
    }
  }
  report(): void {
    const { s } = this.w;
    const d = dateOf(s.tick);
    const levels = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const b of s.buildings) if (b.house) levels[b.house.level]!++;
    let field = 0;
    for (const b of s.buildings) if (b.farm) field += b.stock!.grain;
    const site = s.buildings.find((b) => b.site);
    console.log(
      `an ${d.year} mois ${String(d.month).padStart(2)} | pop ${String(s.stats.population).padStart(4)} | bras ${s.stats.employed}/${s.stats.jobs} (${s.stats.workers}) | ` +
        `argent ${String(s.money).padStart(5)} | réserve ${String(foodReserve(this.w)).padStart(5)} champs ${field} | maisons ${levels.slice(0, this.w.def.maxHouse + 1).join('/')} | moral ${s.morale} | marcheurs ${s.walkers.length}${site ? ` | pyramide ${site.site!.stage}+${site.site!.used} (${site.stock!.stone} sur place)` : ''}`,
    );
  }
  messages(): void {
    for (const e of this.w.s.log) {
      const d = dateOf(e.tick);
      console.log(`  [${d.year}.${d.month}.${d.day}] ${e.kind} ${e.key} ${JSON.stringify(e.params)}`);
    }
  }
}
