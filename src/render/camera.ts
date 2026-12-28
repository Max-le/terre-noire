import { SIZE } from '../sim/grid';

export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 2.2;

/** Vue sur le monde. Le centre est en pixels monde. */
export class Camera {
  x = 0;
  y = SIZE * 16;
  zoom = 1;
  width = 1;
  height = 1;

  centerOn(u: number, v: number): void {
    this.x = (u - v) * 32;
    this.y = (u + v) * 16;
    this.clamp();
  }

  pan(dx: number, dy: number): void {
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
    this.clamp();
  }

  /** Change le zoom en gardant le point (sx, sy) de l'écran immobile. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const [wx, wy] = this.toWorld(sx, sy);
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
    this.x = wx - (sx - this.width / 2) / this.zoom;
    this.y = wy - (sy - this.height / 2) / this.zoom;
    this.clamp();
  }

  toWorld(sx: number, sy: number): [number, number] {
    return [this.x + (sx - this.width / 2) / this.zoom, this.y + (sy - this.height / 2) / this.zoom];
  }

  toScreen(wx: number, wy: number): [number, number] {
    return [(wx - this.x) * this.zoom + this.width / 2, (wy - this.y) * this.zoom + this.height / 2];
  }

  /** Coordonnées de case, non arrondies, sous un point de l'écran. */
  cellAt(sx: number, sy: number): [number, number] {
    const [wx, wy] = this.toWorld(sx, sy);
    return [wy / 32 + wx / 64, wy / 32 - wx / 64];
  }

  /** Le centre de l'écran reste toujours sur la carte. */
  private clamp(): void {
    let u = this.y / 32 + this.x / 64;
    let v = this.y / 32 - this.x / 64;
    u = Math.max(0, Math.min(SIZE, u));
    v = Math.max(0, Math.min(SIZE, v));
    this.x = (u - v) * 32;
    this.y = (u + v) * 16;
  }
}
