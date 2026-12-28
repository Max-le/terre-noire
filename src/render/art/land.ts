import { C } from './palette';
import { alpha, drawArt, mix, shade, type Art, type Iso, type Point } from './iso';

/** Côtés reliés d'une case de route : 1 = -v, 2 = +u, 4 = +v, 8 = -u. */
export function roadArt(mask: number, royal: boolean): Art {
  return drawArt(1, 0, (i) => {
    const shape = (m: number): Point[][] => {
      const a = m;
      const b = 1 - m;
      const parts: Point[][] = [[i.p(a, a), i.p(b, a), i.p(b, b), i.p(a, b)]];
      if (mask & 1) parts.push([i.p(a, -0.02), i.p(b, -0.02), i.p(b, a + 0.02), i.p(a, a + 0.02)]);
      if (mask & 2) parts.push([i.p(b - 0.02, a), i.p(1.02, a), i.p(1.02, b), i.p(b - 0.02, b)]);
      if (mask & 4) parts.push([i.p(a, b - 0.02), i.p(b, b - 0.02), i.p(b, 1.02), i.p(a, 1.02)]);
      if (mask & 8) parts.push([i.p(-0.02, a), i.p(a + 0.02, a), i.p(a + 0.02, b), i.p(-0.02, b)]);
      return parts;
    };
    const fill = (m: number, color: string): void => {
      i.ctx.fillStyle = color;
      for (const part of shape(m)) {
        i.path(part);
        i.ctx.fill();
      }
    };
    const base = royal ? '#cdbb95' : '#c8a670';
    fill(0.03, alpha('#7a5a38', 0.35));
    fill(0.07, shade(base, -0.16));
    fill(0.12, base);
    i.ctx.save();
    i.ctx.beginPath();
    for (const part of shape(0.12)) {
      part.forEach(([x, y], k) => (k ? i.ctx.lineTo(x, y) : i.ctx.moveTo(x, y)));
      i.ctx.closePath();
    }
    i.ctx.clip();
    if (royal) paving(i, mask);
    else dust(i, mask);
    i.ctx.restore();
  }, 7 + mask, 2);
}

function dust(i: Iso, mask: number): void {
  for (let k = 0; k < 34; k++) {
    const [x, y] = i.p(i.d.next(), i.d.next());
    i.ctx.fillStyle = i.d.next() < 0.55 ? alpha('#ecd2a0', 0.5) : alpha('#7d5c3a', 0.28);
    i.ctx.fillRect(x, y, i.d.range(1, 3), 0.9);
  }
  // Traces de passage dans l'axe de la route.
  const track = alpha('#8a6840', 0.3);
  if (mask & 5) for (const u of [0.36, 0.64]) i.line([i.p(u, mask & 1 ? 0 : 0.3), i.p(u, mask & 4 ? 1 : 0.7)], track, 1.3);
  if (mask & 10) for (const v of [0.36, 0.64]) i.line([i.p(mask & 8 ? 0 : 0.3, v), i.p(mask & 2 ? 1 : 0.7, v)], track, 1.3);
}

function paving(i: Iso, mask: number): void {
  const along = !(mask & 10);
  const joint = alpha('#7d6a4c', 0.55);
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 3; k++) {
      const s = (k + (r % 2) * 0.5) / 3;
      const color = mix('#c2af88', '#e2d3b0', i.d.next());
      const [u, v, du, dv] = along ? [r / 4, s, 0.25, 0.34] : [s, r / 4, 0.34, 0.25];
      i.slab(u, v, du, dv, 0, color, joint);
    }
  }
}

/** Rocher d'une case. `h` : hauteur en pixels. */
export function rockArt(h: number, seed: number): Art {
  return drawArt(1, h, (i) => {
    const { d } = i;
    const n = 8;
    const ring = (r: number, z: number, wobble: number): Point[] =>
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 + 0.2;
        const rr = r * (1 + wobble * (angles[k]! - 0.5));
        return i.p(0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr, z);
      });
    const angles = Array.from({ length: n }, () => d.next());
    i.ctx.fillStyle = 'rgba(38,24,30,.2)';
    i.path(ring(0.78, 0, 0.2).map(([x, y]) => [x + h * 0.14, y] as const));
    i.ctx.fill();
    const layers = Math.max(2, Math.round(h / 12));
    let low = ring(0.7, 0, 0.28);
    for (let l = 1; l <= layers; l++) {
      const k = l / layers;
      const high = ring(0.7 - 0.24 * k, h * k, 0.28);
      for (let s = 0; s < n; s++) {
        const e = (s + 1) % n;
        // Normale du pan : le soleil est à gauche.
        const mid = ((s + 0.5) / n) * Math.PI * 2 + 0.2;
        const light = Math.sin(mid) * 0.55 - Math.cos(mid) * 0.75;
        const tone = mix(C.rock, C.rockDark, d.next() * 0.45);
        i.poly([low[s]!, low[e]!, high[e]!, high[s]!], shade(tone, light > 0 ? light * 0.4 : light * 0.55), alpha('#4b382a', 0.25), 0.5);
      }
      const step = ring(0.7 - 0.24 * k - 0.05, h * k, 0.28);
      i.poly(high, shade(C.rock, 0.22), alpha('#4b382a', 0.25), 0.5);
      low = step;
    }
    const [x, y] = i.p(0.5, 0.5, h);
    for (let k = 0; k < 5; k++) {
      i.ctx.fillStyle = d.next() < 0.5 ? alpha('#fff0cf', 0.45) : alpha('#5b4533', 0.3);
      i.ctx.fillRect(x + d.range(-9, 7), y + d.range(-3, 3), d.range(2, 5), 0.9);
    }
  }, seed, 14);
}

/** Touffe de papyrus et de roseaux. */
export function reedsArt(seed: number): Art {
  return drawArt(1, 26, (i) => {
    const { d, ctx } = i;
    for (let k = 0; k < 30; k++) {
      const v = (k + d.next()) / 30;
      const [x, y] = i.p(d.range(0.08, 0.92), v);
      const h = d.range(11, 25);
      const lean = d.range(-3, 3);
      ctx.strokeStyle = mix('#566f2c', '#a4b356', d.next());
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x, y - h * 0.6, x + lean, y - h);
      ctx.stroke();
      if (d.next() < 0.5) {
        ctx.strokeStyle = mix('#9fb052', '#d6cf83', d.next());
        ctx.lineWidth = 0.7;
        for (let r = -3; r <= 3; r++) {
          ctx.beginPath();
          ctx.moveTo(x + lean, y - h);
          ctx.lineTo(x + lean + r * 1.3, y - h - 3.4 + Math.abs(r) * 0.7);
          ctx.stroke();
        }
      }
    }
  }, seed, 8);
}

export const palmArt = (seed: number): Art =>
  drawArt(1, 48, (i) => {
    i.palm(0.5, 0.55, 30 + (seed % 3) * 5, seed % 2 ? 0.14 : -0.1);
    if (seed % 3 === 0) i.palm(0.75, 0.35, 23, 0.2);
  }, seed, 20);

export const shrubArt = (seed: number): Art =>
  drawArt(1, 14, (i) => {
    const { ctx, d } = i;
    const [x, y] = i.p(0.5, 0.5);
    if (seed % 2) {
      for (let k = 0; k < 14; k++) {
        const a = -Math.PI * d.range(0.08, 0.92);
        const l = d.range(4, 8);
        i.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], mix('#8a8446', '#b9ad6a', d.next()), 0.9);
      }
      return;
    }
    for (let k = 0; k < 4; k++) {
      const r = d.range(2, 4.5);
      const px = x + d.range(-10, 10);
      const py = y + d.range(-4, 4);
      ctx.fillStyle = 'rgba(38,24,30,.18)';
      ctx.beginPath();
      ctx.ellipse(px + 1.4, py, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade(C.rock, d.range(-0.1, 0.2));
      ctx.beginPath();
      ctx.ellipse(px, py - r * 0.35, r, r * 0.7, d.range(-0.4, 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,210,.4)';
      ctx.fillRect(px - r * 0.5, py - r * 0.8, r * 0.7, 0.8);
    }
  }, seed, 6);
