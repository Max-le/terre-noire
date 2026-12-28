/**
 * Parties simulées, sans interface. Un joueur automatique suit un plan par mission et rebâtit ce qui
 * brûle. Sert aux tests (chaque mission doit rester gagnable) et à l'équilibrage (tools/play-plan.ts).
 */
import { BUILDINGS, type BuildingType } from '../src/data/buildings';
import type { ScenarioId } from '../src/data/scenarios';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../src/data/time';
import { dateOf } from '../src/sim/calendar';
import { apply, rectTiles, type Command } from '../src/sim/commands';
import { at } from '../src/sim/grid';
import { tick } from '../src/sim/sim';
import { foodReserve } from '../src/sim/systems/goals';
import type { GameState } from '../src/sim/types';
import { World, newGame } from '../src/sim/world';

export interface Step {
  name: string;
  when: () => boolean;
  act: () => void;
}

/** Ce dont un plan a besoin : lire quelques chiffres et donner des ordres. Le test par l'interface
 *  fournit la même chose en lisant l'écran et en cliquant (voir e2e/screenPlayer.ts). */
export interface Planner {
  readonly s: { readonly money: number; readonly stats: { readonly population: number; readonly lastHarvest: number; readonly workers: number; readonly jobs: number } };
  readonly idle: number;
  put(building: BuildingType, ...cells: [number, number][]): void;
  road(x0: number, y0: number, x1: number, y1: number): void;
  do(c: Command): void;
}

export class AutoPlayer implements Planner {
  readonly w: World;
  readonly s: GameState;
  /** Ordres refusés : un plan juste n'en a aucun. */
  readonly refusals: string[] = [];
  private readonly wanted: { building: BuildingType; x: number; y: number }[] = [];

  constructor(scenario: ScenarioId, private readonly repairs = true) {
    this.w = new World(newGame(scenario));
    this.s = this.w.s;
  }

  do(c: Command): boolean {
    const r = apply(this.w, c);
    if (!r.ok) this.refusals.push(`${JSON.stringify(c).slice(0, 90)} : ${r.reason}`);
    return r.ok;
  }

  road(x0: number, y0: number, x1: number, y1: number): void {
    this.do({ type: 'road', tiles: rectTiles(at(x0, y0), at(x1, y1)) });
  }

  put(building: BuildingType, ...cells: [number, number][]): void {
    for (const [x, y] of cells) if (this.do({ type: 'build', building, x, y })) this.wanted.push({ building, x, y });
  }

  /** Bras sans travail (négatif : il en manque). */
  get idle(): number {
    return this.s.stats.workers - this.s.stats.jobs;
  }

  /** Rebâtit ce qui a brûlé, comme le ferait un joueur attentif. */
  private repair(): void {
    for (const p of this.wanted) {
      const b = this.w.at(at(p.x, p.y));
      if (b?.type === p.building || this.s.money < BUILDINGS[p.building].cost + 50) continue;
      const size = BUILDINGS[p.building].size;
      apply(this.w, { type: 'demolish', tiles: rectTiles(at(p.x, p.y), at(p.x + size - 1, p.y + size - 1)) });
      apply(this.w, { type: 'build', building: p.building, x: p.x, y: p.y });
    }
  }

  /** Joue jusqu'à la fin de la mission. `report` reçoit une ligne par mois. */
  play(plan: Step[], report?: (line: string) => void): void {
    const steps = [...plan];
    for (let month = 0; month < 12 * 20 && this.s.outcome === 'playing'; month++) {
      for (let i = 0; i < TICKS_PER_MONTH; i++) {
        tick(this.w);
        if (i % TICKS_PER_DAY === 0 && steps[0]?.when()) {
          report?.(`  > ${steps[0].name}`);
          steps.shift()!.act();
        }
      }
      if (this.repairs) this.repair();
      // Répond toujours oui quand la ville peut se le permettre.
      if (this.s.encounter && !apply(this.w, { type: 'answer', answer: 0 }).ok) apply(this.w, { type: 'answer', answer: 1 });
      report?.(this.line());
    }
  }

  line(): string {
    const { s } = this;
    const d = dateOf(s.tick);
    const levels = Array.from({ length: this.w.def.maxHouse + 1 }, (_, l) => s.buildings.filter((b) => b.house?.level === l).length);
    const field = s.buildings.reduce((sum, b) => sum + (b.farm ? b.stock!.grain : 0), 0);
    const site = s.buildings.find((b) => b.site);
    return `an ${d.year} mois ${d.month} | pop ${s.stats.population} | bras ${s.stats.employed}/${s.stats.jobs} (${s.stats.workers}) | argent ${s.money} | réserve ${foodReserve(this.w)}, champs ${field}` +
      ` | maisons ${levels.join('/')} | moral ${s.morale} | faveur ${Math.round(s.favor)}${site ? ` | pyramide ${site.site!.stage}+${site.site!.used}` : ''}`;
  }
}

/** Route royale en x = 31 (y de 22 à 45), plaine à l'ouest. */
export const planFurrow = (p: Planner): Step[] => {
  const { s } = p;
  return [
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
    { name: 'derniers toits', when: () => s.money > 250 && s.stats.workers >= s.stats.jobs, act: () => { p.put('house', [37, 32], [34, 22], [37, 22]); } },
  ];
};

/** Route royale en y = 25 (x de 18 à 41), fleuve au sud. */
export const planReeds = (p: Planner): Step[] => {
  const { s } = p;
  return [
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
    { name: 'marché nord et maisons', when: () => s.money > 350, act: () => { p.put('market', [32, 18]); p.put('house', [20, 15], [22, 15], [24, 15]); p.put('clinic', [34, 18]); } },
    { name: 'argile et poterie', when: () => s.money > 450, act: () => { p.road(29, 34, 29, 38); p.put('claypit', [27, 37]); p.put('warehouse', [33, 26]); p.put('potter', [36, 26]); } },
    { name: 'scribe', when: () => s.money > 250, act: () => { p.put('taxoffice', [38, 26]); } },
    { name: 'fermes est', when: () => s.money > 350, act: () => { p.road(30, 36, 43, 36); p.put('farm', [32, 37]); p.put('granary', [30, 29]); } },
    { name: 'rue ouest', when: () => s.money > 350, act: () => { p.put('house', [16, 26], [14, 26], [12, 26], [16, 29], [14, 29], [12, 29]); p.put('well', [15, 25]); p.put('farm', [35, 37]); } },
    { name: 'oasis', when: () => s.money > 400, act: () => { p.do({ type: 'route', partner: 'oasis' }); p.do({ type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 60 } }); } },
    { name: 'papier', when: () => s.money > 400, act: () => { p.put('papermaker', [30, 37]); } },
    { name: 'gebal', when: () => s.money > 500, act: () => { p.do({ type: 'route', partner: 'gebal' }); p.do({ type: 'trade', good: 'papyrus', rule: { mode: 'export', limit: 0 } }); } },
    { name: 'ouest suite', when: () => s.money > 450, act: () => { p.put('house', [10, 26], [8, 26], [10, 29], [8, 29]); p.put('well', [9, 25]); p.put('market', [6, 26]); p.put('farm', [38, 37]); } },
    { name: 'potier 2', when: () => s.money > 450, act: () => { p.put('potter', [36, 28]); p.road(29, 39, 29, 39); p.do({ type: 'trade', good: 'pottery', rule: { mode: 'none', limit: 0 } }); } },
    { name: 'maisons de l’est', when: () => s.money > 500, act: () => { p.put('house', [42, 27], [42, 24], [42, 30], [44, 30], [46, 30]); p.put('well', [44, 27]); p.put('claypit', [24, 37]); } },
    { name: 'ferme 7', when: () => s.money > 400 && p.idle >= 0, act: () => { p.put('farm', [41, 37]); } },
  ];
};

/** Route royale en x = 31 (y de 18 à 44), falaise à l'est. */
export const planEternity = (p: Planner): Step[] => {
  const { s } = p;
  return [
    { name: 'premier quartier', when: () => true, act: () => {
      p.put('house', [29, 20], [29, 22], [29, 24], [32, 20], [32, 22], [32, 24], [32, 26]);
      p.put('well', [34, 23]);
      p.road(22, 28, 30, 28);
      p.put('farm', [25, 25], [25, 29]);
      p.put('granary', [28, 29]);
      p.put('market', [32, 28]);
    } },
    { name: 'maisons', when: () => s.stats.population >= 20, act: () => { p.road(32, 19, 37, 19); p.road(37, 20, 37, 27); p.put('house', [35, 20], [35, 22], [35, 24], [35, 26]); p.put('well', [38, 23]); } },
    { name: 'garde', when: () => p.idle >= 2, act: () => { p.put('firehouse', [32, 30]); p.put('farm', [22, 25]); } },
    { name: 'maisons 2', when: () => s.stats.population >= 110, act: () => { p.put('house', [29, 33], [29, 36], [32, 33], [32, 35], [32, 37]); p.put('well', [34, 35]); p.put('farm', [22, 29]); } },
    { name: 'temple', when: () => s.stats.lastHarvest > 0 && s.money > 600, act: () => { p.put('temple', [38, 24]); p.put('clinic', [38, 20]); } },
    { name: 'fermes sud', when: () => s.money > 400, act: () => { p.road(22, 35, 30, 35); p.put('farm', [25, 32]); p.put('farm', [22, 32]); } },
    { name: 'maisons 3', when: () => s.money > 350, act: () => { p.put('house', [29, 38], [29, 41], [32, 39], [32, 41]); p.put('well', [28, 40]); p.put('market', [29, 43]); } },
    { name: 'scribe', when: () => s.money > 250, act: () => { p.put('taxoffice', [38, 27]); } },
    { name: 'poterie', when: () => s.money > 500, act: () => { p.road(32, 31, 46, 31); p.put('warehouse', [34, 32]); p.put('claypit', [22, 36]); p.put('potter', [38, 29]); } },
    { name: 'pêcherie', when: () => s.money > 450, act: () => { p.road(23, 47, 33, 47); p.road(23, 48, 23, 48); p.put('fishery', [21, 48]); p.put('farm', [24, 48]); p.put('granary', [30, 48]); } },
    { name: 'maisons 4', when: () => s.money > 450, act: () => { p.put('house', [35, 45], [35, 47], [35, 49], [32, 51]); p.put('well', [37, 47]); p.put('farm', [25, 44]); p.put('clinic', [32, 45]); } },
    { name: 'abou', when: () => s.money > 500, act: () => { p.do({ type: 'route', partner: 'abou' }); p.do({ type: 'trade', good: 'pottery', rule: { mode: 'export', limit: 80 } }); } },
    { name: 'pierre', when: () => s.money > 500, act: () => { p.put('quarry', [46, 32]); } },
    { name: 'poterie 2', when: () => s.money > 500, act: () => { p.put('potter', [41, 29]); p.put('claypit', [22, 45]); p.road(22, 47, 22, 47); } },
    { name: 'pyramide', when: () => s.money > 900, act: () => { p.put('pyramid', [38, 32]); } },
    { name: 'pierre 2', when: () => s.money > 450, act: () => { p.put('quarry', [45, 29]); } },
    { name: 'quartier sud', when: () => s.money > 700, act: () => {
      p.road(35, 55, 44, 55);
      p.put('house', [35, 53], [37, 53], [39, 53], [41, 53], [43, 53], [35, 56], [37, 56], [39, 56], [41, 56]);
      p.put('well', [39, 52], [40, 58]);
      p.put('market', [32, 54]);
    } },
    { name: 'services du sud', when: () => s.money > 600, act: () => { p.put('temple', [31, 56]); p.put('clinic', [32, 59]); p.put('firehouse', [35, 58]); } },
    { name: 'maisons 5', when: () => s.money > 500, act: () => { p.put('house', [38, 41], [40, 41], [42, 41], [44, 41]); p.road(35, 44, 35, 44); p.road(35, 43, 46, 43); p.put('well', [41, 40]); } },
  ];
};

export const PLANS = { furrow: planFurrow, reeds: planReeds, eternity: planEternity } as const;
