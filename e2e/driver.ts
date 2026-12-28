import type { Page } from '@playwright/test';

type Cell = readonly [number, number];

/** Côté de chaque bâtiment, pour viser la bonne case. Le jeu centre le bâtiment sur la case pointée. */
const SIZE: Record<string, number> = {
  house: 2, well: 1, farm: 3, fishery: 2, granary: 3, market: 2, claypit: 2, potter: 2, papermaker: 2, quarry: 2, warehouse: 3,
  temple: 3, taxoffice: 2, firehouse: 1, clinic: 2, garden: 1, statue: 1, pyramid: 7,
};
const TAB: Record<string, string> = {
  house: 'housing', well: 'housing', garden: 'housing', statue: 'housing',
  farm: 'food', fishery: 'food', granary: 'food', market: 'food',
  claypit: 'crafts', potter: 'crafts', papermaker: 'crafts', warehouse: 'crafts',
  temple: 'services', taxoffice: 'services', firehouse: 'services', clinic: 'services',
  quarry: 'works', pyramid: 'works',
};

/**
 * Joue avec les mêmes gestes qu'une personne : clics sur les boutons, clics et glissements sur la
 * carte. Lit seulement ce que la page affiche. Aucun accès à l'état du jeu.
 */
export class Driver {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Position à l'écran du centre de chaque case, d'après la caméra que le jeu publie sur le canvas.
   * `free` : la case est visible et aucun panneau ne la couvre.
   */
  async locate(cells: readonly Cell[]): Promise<{ x: number; y: number; free: boolean }[]> {
    return this.page.getByTestId('world').evaluate((el, list) => {
      const [cx, cy, zoom] = (el as HTMLElement).dataset.camera!.split(',').map(Number) as [number, number, number];
      const r = el.getBoundingClientRect();
      return list.map(([u, v]) => {
        const x = ((u! - v!) * 32 - cx) * zoom + r.width / 2;
        const y = ((u! + v! + 1) * 16 - cy) * zoom + r.height / 2;
        return { x, y, free: document.elementFromPoint(x, y) === el };
      });
    }, cells.map((c) => [...c]));
  }

  /** Amène des cases dans la partie libre de l'écran, au besoin en cliquant sur la carte réduite. */
  async show(...cells: Cell[]): Promise<{ x: number; y: number }[]> {
    let spots = await this.locate(cells);
    if (spots.every((s) => s.free)) return spots;
    const u = cells.reduce((s, c) => s + c[0], 0) / cells.length;
    const v = cells.reduce((s, c) => s + c[1], 0) / cells.length;
    const box = (await this.page.locator('.map-window').boundingBox())!;
    await this.page.mouse.click(box.x + (((u - v) / 64 + 1) / 2) * box.width, box.y + ((u + v) / 128) * box.height);
    await this.settle();
    spots = await this.locate(cells);
    const hidden = cells.find((_, i) => !spots[i]!.free);
    if (hidden) throw new Error(`Case ${hidden.join(',')} cachée, même après avoir déplacé la vue`);
    return spots;
  }

  /** Case au centre de l'écran, une fois la caméra immobile. */
  async center(): Promise<Cell> {
    const read = () => this.page.getByTestId('world').getAttribute('data-camera');
    let before = '';
    let now = await read();
    while (now !== before) {
      before = now!;
      await this.page.waitForTimeout(120);
      now = await read();
    }
    const [cx, cy] = now!.split(',').map(Number) as [number, number];
    return [Math.round(cy / 32 + cx / 64), Math.round(cy / 32 - cx / 64)];
  }

  /** Attend que le jeu ait dessiné l'effet du dernier geste. */
  async settle(): Promise<void> {
    await this.page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  }

  async drag(from: Cell, to: Cell): Promise<void> {
    const [a, b] = (await this.show(from, to)) as [{ x: number; y: number }, { x: number; y: number }];
    await this.page.mouse.move(a.x, a.y);
    await this.page.mouse.down();
    if (a.x !== b.x || a.y !== b.y) await this.page.mouse.move(b.x, b.y, { steps: 2 });
    await this.page.mouse.up();
  }

  private async arm(testId: string): Promise<void> {
    const button = this.page.getByTestId(testId);
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  }

  async road(...points: Cell[]): Promise<void> {
    await this.arm('tool-road');
    for (let i = 1; i < points.length; i++) await this.drag(points[i - 1]!, points[i]!);
  }

  /** Pose un bâtiment par clic, à partir de son coin de plus petites coordonnées. */
  async build(type: string, ...cells: Cell[]): Promise<void> {
    const tab = this.page.getByTestId(`tab-${TAB[type]}`);
    if ((await tab.count()) && (await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
    await this.arm(`build-${type}`);
    const back = (SIZE[type]! - 1) >> 1;
    for (const [x, y] of cells) await this.drag([x + back, y + back], [x + back, y + back]);
  }

  async demolish(from: Cell, to: Cell = from): Promise<void> {
    await this.arm('tool-demolish');
    await this.drag(from, to);
  }

  /** Range l'outil en cours, comme avec la touche Échap. */
  async putAway(): Promise<void> {
    if (await this.page.locator('.build button[aria-pressed=true]').count()) await this.page.keyboard.press('Escape');
  }

  async speed(s: 0 | 1 | 2 | 3): Promise<void> {
    await this.page.getByRole('button', { name: s ? `Vitesse ${s}` : 'Pause', exact: true }).click();
  }

  /** Nombre affiché dans la barre du haut. */
  async figure(id: 'money' | 'population' | 'workers' | 'food' | 'morale'): Promise<number> {
    const text = await this.page.getByTestId(id).locator('strong').innerText();
    return parseFloat(text.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.'));
  }

  /** Date affichée : année, mois, jour. */
  async date(): Promise<{ year: number; month: number; day: number }> {
    const [year, month, day] = (await this.page.getByTestId('date').getAttribute('data-date'))!.split('-').map(Number) as [number, number, number];
    return { year, month, day };
  }

  /** Sélectionne le bâtiment dont le coin est ici et renvoie le texte de sa fiche. */
  async inspect(cell: Cell): Promise<string> {
    await this.putAway();
    const [spot] = (await this.show(cell)) as [{ x: number; y: number }];
    await this.page.mouse.click(spot.x, spot.y);
    await this.settle();
    const info = this.page.getByTestId('info');
    return (await info.count()) ? info.innerText() : '';
  }
}
