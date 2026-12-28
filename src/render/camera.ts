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
  /** Zoom demandé, et point de l'écran qui doit rester immobile pendant le mouvement. */
  private goal: { zoom: number; sx: number; sy: number } | null = null;
  /** Endroit vers lequel la caméra glisse, en pixels monde. */
  private trip: { x: number; y: number } | null = null;

  /** Place la caméra aussitôt. */
  centerOn(u: number, v: number): void {
    this.trip = null;
    this.goal = null;
    this.x = (u - v) * 32;
    this.y = (u + v) * 16;
    this.clamp();
  }

  /** Glisse vers un endroit de la carte. */
  glideTo(u: number, v: number): void {
    this.trip = { x: (u - v) * 32, y: (u + v) * 16 };
  }

  pan(dx: number, dy: number): void {
    this.trip = null;
    this.x += dx / this.zoom;
    this.y += dy / this.zoom;
    this.clamp();
  }

  /** Change le zoom en gardant le point (sx, sy) de l'écran immobile. Le mouvement est adouci. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const from = this.goal?.zoom ?? this.zoom;
    this.goal = { zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, from * factor)), sx, sy };
    this.trip = null;
  }

  /** Fait avancer les mouvements adoucis. `dt` en secondes. */
  settle(dt: number): void {
    if (this.goal) {
      const { zoom, sx, sy } = this.goal;
      const [wx, wy] = this.toWorld(sx, sy);
      const k = 1 - Math.exp(-dt * 16);
      this.zoom = Math.abs(zoom - this.zoom) < 0.002 ? zoom : this.zoom + (zoom - this.zoom) * k;
      this.x = wx - (sx - this.width / 2) / this.zoom;
      this.y = wy - (sy - this.height / 2) / this.zoom;
      this.clamp();
      if (this.zoom === zoom) this.goal = null;
    }
    if (this.trip) {
      const k = 1 - Math.exp(-dt * 7);
      this.x += (this.trip.x - this.x) * k;
      this.y += (this.trip.y - this.y) * k;
      if (Math.hypot(this.trip.x - this.x, this.trip.y - this.y) < 1) this.trip = null;
      this.clamp();
    }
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
