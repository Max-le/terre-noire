import type { Page } from '@playwright/test';
import type { BuildingType } from '../src/data/buildings';
import type { Command } from '../src/sim/commands';
import { GOOD_TEXT } from '../src/text/fr';
import type { Planner, Step } from '../tests/plans';
import type { Driver } from './driver';

/**
 * Suit un plan de mission par l'interface : lit la barre du haut, clique sur les boutons et la carte,
 * répond aux rencontres. Aucun accès à l'état du jeu.
 */
export class ScreenPlayer implements Planner {
  readonly s = { money: 0, stats: { population: 0, lastHarvest: 0, workers: 0, jobs: 0 } };
  private todo: (() => Promise<void>)[] = [];

  private readonly page: Page;
  private readonly d: Driver;

  constructor(page: Page, d: Driver) {
    this.page = page;
    this.d = d;
  }

  get idle(): number {
    return this.s.stats.workers - this.s.stats.jobs;
  }

  put(building: BuildingType, ...cells: [number, number][]): void {
    this.todo.push(() => this.d.build(building, ...cells));
  }

  road(x0: number, y0: number, x1: number, y1: number): void {
    this.todo.push(() => this.d.road([x0, y0], [x1, y1]));
  }

  do(c: Command): void {
    if (c.type === 'route') this.todo.push(() => this.trade(async () => {
      const button = this.page.getByTestId(`route-${c.partner}`);
      if ((await button.count()) && (await button.isEnabled())) await button.click();
    }));
    else if (c.type === 'trade') this.todo.push(() => this.trade(async () => {
      await this.page.getByTestId(`trade-${c.good}`).selectOption(c.rule.mode);
      if (c.rule.mode === 'none') return;
      const up = this.page.getByRole('button', { name: `Monter le seuil : ${GOOD_TEXT[c.good]}` });
      for (let i = 0; i < c.rule.limit / 20; i++) await up.click();
    }));
    else throw new Error(`Ordre sans équivalent à l'écran : ${c.type}`);
  }

  private async trade(act: () => Promise<void>): Promise<void> {
    await this.d.putAway();
    await this.page.getByTestId('council').click();
    await this.page.getByTestId('advice-trade').click();
    await act();
    await this.page.keyboard.press('Escape');
  }

  private async look(): Promise<void> {
    this.s.money = await this.d.figure('money');
    this.s.stats.population = await this.d.figure('population');
    const [employed, jobs] = (await this.page.getByTestId('workers').locator('strong').innerText()).replace(/[^\d/]/g, '').split('/').map(Number) as [number, number];
    const free = /(\d+) sans travail/.exec((await this.page.getByTestId('workers').innerText()).replace(/[\u202f\u00a0]/g, ''));
    this.s.stats.jobs = jobs;
    this.s.stats.workers = employed + Number(free?.[1] ?? 0);
    // La moisson tombe au mois 10 : ensuite, l'expérience du premier cycle est faite.
    const { year, month } = await this.d.date();
    if (year > 1 || month > 10) this.s.stats.lastHarvest = 1;
  }

  /** Joue jusqu'à la fin. Renvoie « won » ou « lost ». */
  async play(plan: Step[], log: (line: string) => void): Promise<string> {
    const steps = [...plan];
    const outcome = this.page.getByTestId('outcome');
    const meeting = this.page.getByTestId('answer-0');
    while (!(await outcome.count())) {
      await this.look();
      if (steps[0]?.when()) {
        const step = steps.shift()!;
        const { year, month } = await this.d.date();
        log(`an ${year} mois ${month}, ${this.s.stats.population} habitants : ${step.name}`);
        step.act();
        // Comme un joueur : on construit en pause, puis on relance le temps.
        await this.d.speed(0);
        while (this.todo.length) await this.todo.shift()!();
        await this.d.putAway();
        await this.d.speed(3);
      }
      if (await meeting.count()) await this.page.getByTestId((await meeting.isEnabled()) ? 'answer-0' : 'answer-1').click();
      await this.page.waitForTimeout(300);
    }
    return (await outcome.getAttribute('data-outcome')) ?? '';
  }
}
