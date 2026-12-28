/** Outils de dessin isométrique sur canvas 2D. Unités : la case (u, v) et le pixel monde (z). */

export const TILE_W = 64;
export const TILE_H = 32;
/** Pixels de texture par pixel monde : net sur les écrans à haute densité. */
export const RES = 2;

export type Point = readonly [number, number];

/** Image dessinée, avec la position du coin haut de l'emprise (u = 0, v = 0) dans l'image. */
export interface Art {
  canvas: HTMLCanvasElement;
  /** En pixels monde. */
  ax: number;
  ay: number;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return [canvas, ctx];
}

/** Petit générateur pour les détails décoratifs. Sans rapport avec la simulation. */
export class Dice {
  constructor(private s: number) {}
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
}

// --- Couleurs ------------------------------------------------------------------------------------

type Rgb = [number, number, number];

export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, k: number): string {
  const p = rgb(a);
  const q = rgb(b);
  const c = p.map((v, i) => Math.round(v + (q[i]! - v) * k));
  return `#${c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

/** Éclaircit (k > 0) vers une lumière chaude ou assombrit (k < 0) vers une ombre bleutée. */
export const shade = (c: string, k: number): string => (k >= 0 ? mix(c, '#fff3d6', k) : mix(c, '#2a1d2e', -k));

export function alpha(c: string, a: number): string {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${a})`;
}

// --- Peintre -------------------------------------------------------------------------------------

export interface BoxStyle {
  /** Couleur des murs. Le soleil vient de la gauche. */
  wall: string;
  top?: string;
  /** Rangs de briques visibles. */
  bricks?: boolean;
  /** Rebord du toit, en pixels. 0 : toit plein. */
  parapet?: number;
  outline?: boolean;
}

export class Iso {
  readonly d: Dice;
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly ox: number,
    readonly oy: number,
    seed = 1,
  ) {
    this.d = new Dice(seed);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  p(u: number, v: number, z = 0): Point {
    return [this.ox + (u - v) * (TILE_W / 2), this.oy + (u + v) * (TILE_H / 2) - z];
  }

  path(points: readonly Point[], close = true): void {
    const { ctx } = this;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  }

  poly(points: readonly Point[], fill: string | CanvasGradient, stroke?: string, width = 0.7): void {
    this.path(points);
    this.ctx.fillStyle = fill;
    this.ctx.fill();
    if (stroke) {
      this.ctx.strokeStyle = stroke;
      this.ctx.lineWidth = width;
      this.ctx.stroke();
    }
  }

  line(points: readonly Point[], stroke: string, width = 1): void {
    this.path(points, false);
    this.ctx.strokeStyle = stroke;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }

  /** Dalle horizontale. */
  slab(u: number, v: number, du: number, dv: number, z: number, fill: string, stroke?: string): void {
    this.poly([this.p(u, v, z), this.p(u + du, v, z), this.p(u + du, v + dv, z), this.p(u, v + dv, z)], fill, stroke);
  }

  /** Ombre portée au sol, vers la droite. */
  shadow(u: number, v: number, du: number, dv: number, h: number, strength = 0.22): void {
    const s = h / 70;
    this.poly(
      [
        this.p(u + du * 0.2, v, 0), this.p(u + du, v, 0), this.p(u + du + s, v - s * 0.12, 0),
        this.p(u + du + s, v + dv - s * 0.12, 0), this.p(u + du, v + dv, 0), this.p(u, v + dv, 0),
      ],
      `rgba(38,24,30,${strength})`,
    );
  }

  /** Mur orienté vers le bas-gauche (éclairé). `draw` reçoit un repère à plat : x le long du mur, y vers le bas. */
  onLeft(u: number, v: number, z: number, draw: (c: CanvasRenderingContext2D) => void): void {
    const [x, y] = this.p(u, v, z);
    this.skew(x, y, 0.5, draw);
  }

  /** Mur orienté vers le bas-droite (à l'ombre). x part du coin avant et remonte vers le fond. */
  onRight(u: number, v: number, z: number, draw: (c: CanvasRenderingContext2D) => void): void {
    const [x, y] = this.p(u, v, z);
    this.skew(x, y, -0.5, draw);
  }

  private skew(x: number, y: number, slope: number, draw: (c: CanvasRenderingContext2D) => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.transform(1, slope, 0, 1, x, y);
    draw(ctx);
    ctx.restore();
  }

  /** Volume rectangulaire avec faces éclairées, rangs de briques et rebord de toit. */
  box(u: number, v: number, z: number, du: number, dv: number, h: number, s: BoxStyle): void {
    const { ctx } = this;
    const lit = shade(s.wall, 0.1);
    const dark = shade(s.wall, -0.3);
    const top = s.top ?? shade(s.wall, 0.28);
    const line = shade(s.wall, -0.55);
    const w1 = du * (TILE_W / 2);
    const w2 = dv * (TILE_W / 2);

    this.onLeft(u, v + dv, z, (c) => {
      const g = c.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, lit);
      g.addColorStop(1, shade(s.wall, -0.08));
      c.fillStyle = g;
      c.fillRect(0, -h, w1, h);
      if (s.bricks) this.bricks(c, w1, h, line, 0.2);
    });
    this.onRight(u + du, v + dv, z, (c) => {
      const g = c.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, dark);
      g.addColorStop(1, shade(s.wall, -0.42));
      c.fillStyle = g;
      c.fillRect(0, -h, w2, h);
      if (s.bricks) this.bricks(c, w2, h, line, 0.22);
    });
    const zt = z + h;
    const corners = [this.p(u, v, zt), this.p(u + du, v, zt), this.p(u + du, v + dv, zt), this.p(u, v + dv, zt)];
    this.poly(corners, top);
    if (s.parapet) {
      const k = s.parapet / 34;
      const floor = shade(top, -0.2);
      const drop = s.parapet * 0.7;
      const inner = [
        this.p(u + k, v + k, zt), this.p(u + du - k, v + k, zt), this.p(u + du - k, v + dv - k, zt), this.p(u + k, v + dv - k, zt),
      ];
      this.poly(inner, floor);
      // Faces intérieures du rebord, visibles au fond.
      this.poly([inner[0]!, inner[1]!, [inner[1]![0], inner[1]![1] + drop], [inner[0]![0], inner[0]![1] + drop]], shade(top, -0.34));
      this.poly([inner[0]!, inner[3]!, [inner[3]![0], inner[3]![1] + drop * 0.2], [inner[0]![0], inner[0]![1] + drop]], shade(top, -0.1));
    }
    if (s.outline !== false) {
      const edge = alpha(line, 0.65);
      const bl = this.p(u, v + dv, z);
      const bm = this.p(u + du, v + dv, z);
      const br = this.p(u + du, v, z);
      ctx.lineWidth = 0.7;
      this.path([corners[3]!, bl, bm, br, corners[1]!], false);
      ctx.strokeStyle = edge;
      ctx.stroke();
      this.path(corners);
      ctx.stroke();
      this.line([bm, corners[2]!], edge, 0.7);
      this.line([corners[3]!, corners[2]!, corners[1]!], alpha('#fff3d6', 0.4), 0.7);
    }
  }

  private bricks(c: CanvasRenderingContext2D, w: number, h: number, color: string, a: number): void {
    c.strokeStyle = alpha(color, a);
    c.lineWidth = 0.5;
    c.beginPath();
    let row = 0;
    for (let y = 3; y < h; y += 3, row++) {
      c.moveTo(0, -y);
      c.lineTo(w, -y);
      for (let x = row % 2 ? 3 : 6; x < w; x += 6) {
        if (this.d.next() < 0.35) continue;
        c.moveTo(x, -y);
        c.lineTo(x, -y + 3);
      }
    }
    c.stroke();
  }

  /** Porte sur le mur éclairé ou à l'ombre. `s` : distance le long du mur, en pixels. */
  door(side: 'left' | 'right', u: number, v: number, z: number, s: number, w: number, h: number, frame = '#7a4f2b', leaf = '#3a2417'): void {
    const draw = (c: CanvasRenderingContext2D): void => {
      c.fillStyle = frame;
      c.fillRect(s - 1, -h - 1.4, w + 2, h + 1.4);
      c.fillStyle = leaf;
      c.fillRect(s, -h, w, h);
      c.fillStyle = 'rgba(255,220,160,.16)';
      c.fillRect(s, -h, w * 0.35, h);
    };
    if (side === 'left') this.onLeft(u, v, z, draw);
    else this.onRight(u, v, z, draw);
  }

  window(side: 'left' | 'right', u: number, v: number, z: number, s: number, y: number, w: number, h: number, color = '#38241a'): void {
    const draw = (c: CanvasRenderingContext2D): void => {
      c.fillStyle = 'rgba(255,240,210,.45)';
      c.fillRect(s - 0.6, -y, w + 1.2, 1);
      c.fillStyle = color;
      c.fillRect(s, -y - h, w, h);
    };
    if (side === 'left') this.onLeft(u, v, z, draw);
    else this.onRight(u, v, z, draw);
  }

  /** Bouts de poutres sous le toit. */
  beams(side: 'left' | 'right', u: number, v: number, z: number, from: number, to: number, gap = 5): void {
    const draw = (c: CanvasRenderingContext2D): void => {
      for (let x = from; x <= to; x += gap) {
        c.fillStyle = '#5d3a20';
        c.fillRect(x, -1.6, 1.8, 1.8);
        c.fillStyle = 'rgba(30,18,20,.35)';
        c.fillRect(x + 0.4, 0.2, 1.8, 1.6);
      }
    };
    if (side === 'left') this.onLeft(u, v, z, draw);
    else this.onRight(u, v, z, draw);
  }

  // --- Accessoires -------------------------------------------------------------------------------

  jar(u: number, v: number, z: number, size: number, color = '#b5653a'): void {
    const [x, y] = this.p(u, v, z);
    const { ctx } = this;
    ctx.fillStyle = 'rgba(38,24,30,.25)';
    ctx.beginPath();
    ctx.ellipse(x + size * 0.35, y, size * 0.6, size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(x - size * 0.5, 0, x + size * 0.5, 0);
    g.addColorStop(0, shade(color, 0.25));
    g.addColorStop(1, shade(color, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.55, size * 0.46, size * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - size * 0.2, y - size * 1.3, size * 0.4, size * 0.3);
    ctx.fillStyle = shade(color, -0.45);
    ctx.beginPath();
    ctx.ellipse(x, y - size * 1.3, size * 0.24, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  sack(u: number, v: number, z: number, size: number, color = '#d8bf8c', fill?: string): void {
    const [x, y] = this.p(u, v, z);
    const { ctx } = this;
    const g = ctx.createLinearGradient(x - size, 0, x + size, 0);
    g.addColorStop(0, shade(color, 0.15));
    g.addColorStop(1, shade(color, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.7, y);
    ctx.quadraticCurveTo(x - size * 0.9, y - size, x - size * 0.4, y - size * 1.05);
    ctx.lineTo(x + size * 0.4, y - size * 1.05);
    ctx.quadraticCurveTo(x + size * 0.9, y - size, x + size * 0.7, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fill ?? shade(color, -0.4);
    ctx.beginPath();
    ctx.ellipse(x, y - size * 1.05, size * 0.42, size * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Palmier dattier. */
  palm(u: number, v: number, h: number, lean = 0.12): void {
    const [x, y] = this.p(u, v, 0);
    const { ctx, d } = this;
    ctx.fillStyle = 'rgba(38,24,30,.2)';
    ctx.beginPath();
    ctx.ellipse(x + h * 0.32, y + 2, h * 0.34, h * 0.12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const tx = x + h * lean;
    const ty = y - h;
    ctx.strokeStyle = '#6d4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - h * 0.03, y - h * 0.5, tx, ty);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(214,172,112,.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([1.2, 1.6]);
    ctx.beginPath();
    ctx.moveTo(x - 0.8, y);
    ctx.quadraticCurveTo(x - h * 0.03 - 0.8, y - h * 0.5, tx - 0.8, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a8542a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(tx + (i - 1) * 2.4, ty + 2.5, 1.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const fronds = 11;
    for (let i = 0; i < fronds; i++) {
      const a = Math.PI * (0.02 + (i / (fronds - 1)) * 0.96) + d.range(-0.08, 0.08);
      const len = h * d.range(0.38, 0.5);
      const ex = tx + Math.cos(a) * len;
      const ey = ty - Math.sin(a) * len * 0.42 + len * 0.42;
      const cx = tx + Math.cos(a) * len * 0.55;
      const cy = ty - Math.sin(a) * len * 0.75 - len * 0.16;
      const c = mix('#4d6b2c', '#8ba448', d.next() * 0.8);
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
      ctx.strokeStyle = shade(c, 0.25);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 0.6);
      ctx.quadraticCurveTo(cx, cy - 0.8, ex, ey - 0.6);
      ctx.stroke();
    }
  }

  /** Auvent de toile rayée sur piquets. `base` : hauteur du sol ou du toit qui porte les piquets. */
  awning(u: number, v: number, du: number, dv: number, zBack: number, zFront: number, color: string, base = 0): void {
    const stripe = '#f3e6c8';
    const posts = [this.p(u, v + dv, 0), this.p(u + du, v + dv, 0), this.p(u + du, v, 0)];
    for (const [x, y] of posts) this.line([[x, y - base], [x, y - zFront]], '#6d4a2c', 1.3);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = u + (du * i) / n;
      const b = u + (du * (i + 1)) / n;
      this.poly([this.p(a, v, zBack), this.p(b, v, zBack), this.p(b, v + dv, zFront), this.p(a, v + dv, zFront)], i % 2 ? stripe : color);
    }
    this.line([this.p(u, v + dv, zFront), this.p(u + du, v + dv, zFront), this.p(u + du, v, zBack)], 'rgba(40,24,30,.4)', 0.8);
  }
}

/** Crée une image assez grande pour une emprise de `size` cases et une hauteur `h`. */
export function drawArt(size: number, h: number, draw: (iso: Iso) => void, seed = 1, margin = 22): Art {
  const w = size * TILE_W + margin * 2;
  const total = size * TILE_H + h + margin * 2;
  const [canvas, ctx] = makeCanvas(w * RES, total * RES);
  ctx.scale(RES, RES);
  const ax = w / 2;
  const ay = h + margin;
  draw(new Iso(ctx, ax, ay, seed));
  return { canvas, ax, ay };
}
