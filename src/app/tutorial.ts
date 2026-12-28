import { LESSONS, type LessonId } from '../data/tutorial';
import { PLAIN } from '../sim/types';
import type { World } from '../sim/world';
import type { Game } from './game';

/** Suit la progression du tutoriel. Observe la partie, ne la modifie pas. */
export class Tutorial {
  index = 0;
  private startX: number;
  private startY: number;
  private startZoom: number;
  private inspected = false;
  private advised = false;

  constructor(private readonly game: Game) {
    const { x, y, zoom } = game.view.camera;
    this.startX = x;
    this.startY = y;
    this.startZoom = zoom;
  }

  get lesson(): LessonId {
    return LESSONS[this.index]!;
  }

  get finished(): boolean {
    return this.lesson === 'done';
  }

  /** Le conseil des vivres a été ouvert. */
  sawAdvice(): void {
    this.advised = true;
  }

  skip(): void {
    if (!this.finished) this.index++;
  }

  /** Avance d'autant de leçons que la ville en a déjà réussi. Renvoie vrai si quelque chose a changé. */
  update(w: World): boolean {
    const s = this.game.selection;
    if (s?.kind === 'building' && w.get(s.id)?.house) this.inspected = true;
    const before = this.index;
    while (!this.finished && this.passed(w)) this.index++;
    return this.index !== before;
  }

  private passed(w: World): boolean {
    const { camera } = this.game.view;
    const list = w.s.buildings;
    const working = (type: string): boolean => list.some((b) => b.type === type && w.roadsBeside(b).length > 0);
    switch (this.lesson) {
      case 'look':
        return Math.hypot(camera.x - this.startX, camera.y - this.startY) > 120 && Math.abs(camera.zoom - this.startZoom) > 0.05;
      case 'houses':
        return list.filter((b) => b.house && w.roadsNear(b).length > 0).length >= 6;
      case 'well':
        return list.filter((b) => b.house && w.hasWater(b)).length >= 4;
      case 'time':
        return w.s.stats.population >= 20;
      case 'road':
        return plainRoads(w) >= 5;
      case 'farm':
        return working('farm');
      case 'granary':
        return working('granary');
      case 'market':
        return working('market');
      case 'inspect':
        return this.inspected;
      case 'grow':
        return list.filter((b) => b.house && b.house.level >= 3).length >= 3;
      case 'advice':
        return this.advised;
      case 'harvest':
        return w.s.stats.lastHarvest > 0;
      case 'done':
        return false;
    }
  }
}

/** Cases de route posées par le joueur sur la plaine et reliées à la route royale. */
function plainRoads(w: World): number {
  const { road, terrain } = w.s.map;
  const royal: number[] = [];
  road.forEach((r, t) => r === 2 && royal.push(t));
  w.search.run(road, royal);
  let n = 0;
  road.forEach((r, t) => {
    if (r === 1 && terrain[t] === PLAIN && w.search.reached(t)) n++;
  });
  return n;
}
