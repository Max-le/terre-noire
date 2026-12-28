import { C } from './palette';
import { RES, TILE_H, TILE_W, alpha, drawArt, makeCanvas, mix, shade, type Art, type Iso, type Point } from './iso';

// --- Falaises ------------------------------------------------------------------------------------

const STRATA = ['#c08d5e', '#b07a4f', '#cfa070', '#a56d46', '#c79766', '#b98558'];

/** Contour irrégulier d'un bloc : carré arrondi, bosselé. Points dans le sens des angles croissants. */
function outline(size: number, reach: number, bumps: readonly number[], n: number): { u: number; v: number; nx: number; ny: number }[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = 3.4;
    const round = 1 / (Math.abs(c) ** p + Math.abs(s) ** p) ** (1 / p);
    const f = (k / n) * bumps.length;
    const i = Math.floor(f);
    const t = f - i;
    const bump = bumps[i % bumps.length]! * (1 - t) + bumps[(i + 1) % bumps.length]! * t;
    const r = size * 0.5 * reach * round * (1 + bump);
    return { u: size / 2 + c * r, v: size / 2 + s * r, nx: c, ny: s };
  });
}

/** Un étage de falaise : bancs de roche superposés, puis un dessus sableux. */
function tier(i: Iso, size: number, z0: number, h: number, reach: number, seed: number): void {
  const { ctx, d } = i;
  const bumps = Array.from({ length: 7 + size * 3 }, () => d.range(-0.13, 0.1));
  const n = 26 + size * 16;
  const bands = Math.max(2, Math.round(h / 6.5));
  let low = outline(size, reach, bumps, n);
  const order = Array.from({ length: n }, (_, k) => k).sort((a, b) => low[a]!.u + low[a]!.v - low[b]!.u - low[b]!.v);
  for (let b = 0; b < bands; b++) {
    const za = z0 + (h * b) / bands;
    const zb = z0 + (h * (b + 1)) / bands;
    // Les bancs durs débordent, les tendres reculent.
    const shrink = reach * (1 - 0.055 * (b + 1) - ((seed + b) % 3 === 0 ? 0.03 : 0));
    const high = outline(size, shrink, bumps, n);
    const base = STRATA[(seed + b * 5) % STRATA.length]!;
    for (const k of order) {
      const e = (k + 1) % n;
      const p = low[k]!;
      if (p.nx + p.ny < -0.35) continue;
      const light = p.ny * 0.62 - p.nx * 0.78;
      const tone = shade(mix(base, STRATA[(k * 7 + b) % STRATA.length]!, 0.25), light > 0 ? light * 0.34 : light * 0.6);
      i.poly([i.p(p.u, p.v, za), i.p(low[e]!.u, low[e]!.v, za), i.p(high[e]!.u, high[e]!.v, zb), i.p(high[k]!.u, high[k]!.v, zb)], tone, tone, 0.5);
      if (d.next() < 0.16) i.line([i.p(p.u, p.v, za + 1), i.p(high[k]!.u, high[k]!.v, zb)], alpha('#4a2f20', 0.34), 0.8);
    }
    // Ligne d'ombre sous chaque banc.
    const edge = high.filter((q) => q.nx + q.ny > -0.2);
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (const q of edge) {
      const [x, y] = i.p(q.u, q.v, zb);
      ctx.fillStyle = '#4a2f20';
      ctx.fillRect(x - 1.6, y, 3.4, 0.9);
    }
    ctx.restore();
    low = high;
  }
  const top = low.map((q) => i.p(q.u, q.v, z0 + h));
  const xs = top.map((q) => q[0]);
  const g = ctx.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
  g.addColorStop(0, '#ecd2a2');
  g.addColorStop(1, '#cda873');
  i.poly(top, g, alpha('#7b5535', 0.35), 0.7);
  ctx.save();
  i.path(top);
  ctx.clip();
  for (let k = 0; k < size * size * 20; k++) {
    const [x, y] = i.p(d.range(0, size), d.range(0, size), z0 + h);
    ctx.fillStyle = d.next() < 0.5 ? alpha('#fff0cd', 0.4) : alpha('#8a603b', 0.28);
    ctx.fillRect(x, y, d.range(1.4, 5), 0.9);
  }
  ctx.restore();
  i.line(low.filter((q) => q.ny - q.nx > 0.35).map((q) => i.p(q.u, q.v, z0 + h)), alpha('#fff3d4', 0.6), 1);
}

function boulder(i: Iso, u: number, v: number, r: number): void {
  const [x, y] = i.p(u, v);
  const { ctx, d } = i;
  ctx.fillStyle = 'rgba(38,24,30,.24)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.5, y + 0.4, r * 1.1, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const c = STRATA[Math.floor(d.next() * STRATA.length)]!;
  i.poly([[x - r, y], [x - r * 0.7, y - r * 0.9], [x + r * 0.1, y - r * 1.2], [x + r * 0.2, y + r * 0.25]], shade(c, 0.22));
  i.poly([[x + r * 0.2, y + r * 0.25], [x + r * 0.1, y - r * 1.2], [x + r * 0.8, y - r * 0.7], [x + r, y]], shade(c, -0.3));
}

/** Éboulis d'une case : blocs de tailles mêlées, ou dalle basse. */
function screeArt(seed: number): Art {
  return drawArt(1, 34, (i) => {
    const { d } = i;
    if (seed % 3 === 0) tier(i, 1, 0, 9 + (seed % 2) * 4, 1.2, seed + 1);
    const list = Array.from({ length: seed % 3 === 0 ? 4 : 7 }, () => ({ u: d.range(0.08, 0.92), v: d.range(0.08, 0.92), r: d.range(5, 12) }));
    list.sort((a, b) => a.u + a.v - b.u - b.v);
    for (const b of list) crag(i, b.u, b.v, seed % 3 === 0 ? b.r * 0.5 : b.r);
  }, 340 + seed * 7, 14);
}

/** Bloc anguleux à trois pans. */
function crag(i: Iso, u: number, v: number, r: number): void {
  const [x, y] = i.p(u, v);
  const { ctx, d } = i;
  ctx.fillStyle = 'rgba(38,24,30,.22)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.5, y + 1, r * 1.15, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const c = STRATA[Math.floor(d.next() * STRATA.length)]!;
  const h = r * d.range(0.9, 1.5);
  const top: Point = [x + d.range(-r, r) * 0.25, y - h];
  const left: Point = [x - r, y - r * d.range(0, 0.3)];
  const right: Point = [x + r, y - r * d.range(0, 0.35)];
  const front: Point = [x + d.range(-r, r) * 0.2, y + r * 0.45];
  const shoulder: Point = [x - r * 0.55, y - h * 0.8];
  const edge = alpha('#4a2f20', 0.35);
  i.poly([left, shoulder, front], shade(c, 0.2), edge, 0.6);
  i.poly([shoulder, top, front], shade(c, 0.3), edge, 0.6);
  i.poly([top, right, front], shade(c, -0.3), edge, 0.6);
  i.line([shoulder, top], alpha('#fff0cd', 0.6), 0.9);
}

/** Massif de grès sur `size` cases de côté. */
export function cliffArt(size: number, seed: number): Art {
  if (size === 1) return screeArt(seed);
  const heights = [0, 34, 50];
  const h = heights[size - 1]! + ((seed * 7) % 9);
  return drawArt(size, h + 26, (i) => {
    i.shadow(0.05, 0.05, size * 0.96, size * 0.92, h * 0.9, 0.2);
    tier(i, size, 0, h * 0.62, 1.12, seed);
    const { ctx } = i;
    ctx.save();
    const shift = [-0.05, 0.11, 0.03, -0.1][seed % 4]! * size;
    ctx.translate((shift * TILE_W) / 2, (-Math.abs(shift) * TILE_H) / 3);
    tier(i, size, h * 0.62, h * 0.38 + 6, 0.68 + (seed % 3) * 0.06, seed + 2);
    ctx.restore();
    for (let k = 0; k < 2 + size * 2; k++) {
      const along = i.d.range(0.1, size - 0.1);
      if (k % 2) boulder(i, along, size - i.d.range(-0.04, 0.12), i.d.range(2, 4.6));
      else boulder(i, size - i.d.range(-0.04, 0.12), along, i.d.range(2, 4.6));
    }
  }, 300 + seed * 13 + size, 26);
}

// --- Plaine --------------------------------------------------------------------------------------

/** Touffes d'herbe. Teintées à l'affichage selon la saison. */
export const tuftArt = (v: number): Art =>
  drawArt(1, 12, (i) => {
    const { d } = i;
    for (let t = 0; t < 3 + (v % 3); t++) {
      const [x, y] = i.p(d.range(0.15, 0.85), d.range(0.15, 0.85));
      const blades = 6 + Math.floor(d.next() * 5);
      for (let k = 0; k < blades; k++) {
        const a = -Math.PI * d.range(0.2, 0.8);
        const l = d.range(4, 9);
        i.line([[x + d.range(-2, 2), y], [x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l]], mix('#b9c777', '#f2f4c2', d.next()), 1);
      }
      if (v >= 3 && t < 2) {
        i.ctx.fillStyle = ['#fff6e0', '#f7d774', '#f1b3c4'][(v + t) % 3]!;
        for (let k = 0; k < 3; k++) i.ctx.fillRect(x + d.range(-4, 4), y - d.range(4, 8), 1.8, 1.8);
      }
    }
  }, 400 + v, 6);

/** Terre craquelée : une case que la crue n'atteint plus. */
export const crackArt = (v: number): Art =>
  drawArt(1, 0, (i) => {
    const { d } = i;
    const walk = (u: number, w: number, dir: number, left: number): void => {
      if (left <= 0) return;
      const nu = u + Math.cos(dir) * 0.13;
      const nw = w + Math.sin(dir) * 0.13;
      if (nu < 0.02 || nu > 0.98 || nw < 0.02 || nw > 0.98) return;
      i.line([i.p(u, w), i.p(nu, nw)], alpha('#5a3c22', 0.55), 0.5 + left * 0.1);
      walk(nu, nw, dir + d.range(-0.6, 0.6), left - 1);
      if (d.next() < 0.45) walk(nu, nw, dir + (d.next() < 0.5 ? 1.3 : -1.3), left - 2);
    };
    for (let k = 0; k < 4; k++) walk(d.range(0.25, 0.75), d.range(0.25, 0.75), d.range(0, 6.28), 6);
  }, 420 + v, 2);

/** Nénuphars et lotus bleus. */
export const lilyArt = (v: number): Art =>
  drawArt(1, 8, (i) => {
    const { d, ctx } = i;
    for (let k = 0; k < 4 + v; k++) {
      const [x, y] = i.p(d.range(0.15, 0.85), d.range(0.15, 0.85));
      const r = d.range(2.6, 4.8);
      ctx.fillStyle = mix('#4f7d43', '#8fae5a', d.next());
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.46, 0, 0.35, Math.PI * 2 - 0.1);
      ctx.lineTo(x, y);
      ctx.fill();
      if (k % 2 === 0) {
        ctx.fillStyle = '#e9eefb';
        for (const a of [-0.9, -0.3, 0.3, 0.9]) {
          ctx.beginPath();
          ctx.ellipse(x + a * 1.9, y - 2.6 + Math.abs(a), 0.9, 2.3, a * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7f9fe0';
        ctx.beginPath();
        ctx.ellipse(x, y - 2.8, 0.9, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 440 + v, 6);

// --- Fleuve --------------------------------------------------------------------------------------

/** Barque à voile, tournée vers le bas-droite (`back` : vers le haut-gauche). */
export const boatArt = (v: number, back: boolean): Art =>
  drawArt(1, 56, (i) => {
    const { ctx } = i;
    const s = back ? -1 : 1;
    const at = (along: number, side: number, z: number): Point => i.p(0.5 + along * s, 0.5 + side, z);
    ctx.fillStyle = 'rgba(14,42,54,.32)';
    i.path([at(-0.95, 0.12, 0), at(-0.4, 0.3, 0), at(0.6, 0.3, 0), at(1.05, 0.1, 0), at(0.6, -0.1, 0), at(-0.5, -0.1, 0)]);
    ctx.fill();
    const hull = v === 1 ? '#b89b4c' : '#8d5b34';
    const curve = (side: number, drop: number, fill: string): void => {
      ctx.beginPath();
      ctx.moveTo(...at(-1.1, 0, 17));
      ctx.quadraticCurveTo(...at(-0.75, side, 3), ...at(-0.3, side, 3 - drop * 0.2));
      ctx.lineTo(...at(0.4, side, 3 - drop * 0.2));
      ctx.quadraticCurveTo(...at(0.85, side, 4), ...at(1.15, 0, 15));
      ctx.quadraticCurveTo(...at(0.75, side * 0.7, -2 - drop), ...at(0.35, side * 0.8, -2 - drop));
      ctx.lineTo(...at(-0.35, side * 0.8, -2 - drop));
      ctx.quadraticCurveTo(...at(-0.8, side * 0.7, -1 - drop), ...at(-1.1, 0, 17));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    curve(-0.16, 0, shade(hull, -0.35));
    i.poly([at(-0.7, 0.1, 4), at(0.7, 0.1, 4), at(0.7, -0.1, 4), at(-0.7, -0.1, 4)], shade(hull, 0.18));
    curve(0.18, 1, hull);
    i.line([at(-0.72, 0.17, 3), at(0.7, 0.17, 3)], alpha('#f6dfae', 0.6), 1);
    if (v === 1) for (let k = -4; k <= 5; k++) i.line([at(k * 0.13, 0.17, 3), at(k * 0.13, 0.13, -2)], alpha('#6e5a24', 0.8), 1);
    // Cabine et chargement.
    if (v !== 1) {
      const [cx, cy] = at(-0.42, 0, 4);
      ctx.fillStyle = '#d8c08a';
      ctx.fillRect(cx - 6, cy - 8, 12, 8);
      ctx.fillStyle = C.red;
      ctx.fillRect(cx - 7, cy - 10, 14, 2.4);
    }
    // Mât et voile rectangulaire.
    const [mx, my] = at(0.12, 0, 4);
    i.line([[mx, my], [mx, my - 44]], '#5c3b22', 1.8);
    const cloth = v === 2 ? '#e9dcc0' : '#f4ead2';
    const belly = s * 5;
    ctx.beginPath();
    ctx.moveTo(mx - 15, my - 42 - s * 6);
    ctx.quadraticCurveTo(mx + belly, my - 46, mx + 15, my - 42 + s * 6);
    ctx.quadraticCurveTo(mx + 15 + belly * 1.5, my - 26 + s * 6, mx + 13, my - 13 + s * 6);
    ctx.quadraticCurveTo(mx + belly, my - 14, mx - 13, my - 13 - s * 6);
    ctx.quadraticCurveTo(mx - 15 + belly * 1.5, my - 26 - s * 6, mx - 15, my - 42 - s * 6);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = [C.red, C.blue, C.teal][v]!;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(mx - 20, my - 32 - s * 7);
    ctx.lineTo(mx + 24, my - 32 + s * 9);
    ctx.lineTo(mx + 24, my - 25 + s * 9);
    ctx.lineTo(mx - 20, my - 25 - s * 7);
    ctx.fill();
    ctx.restore();
    i.line([[mx - 16, my - 42 - s * 6], [mx + 16, my - 42 + s * 6]], '#5c3b22', 1.4);
    // Rameur debout à la poupe.
    const [rx, ry] = at(-0.82, 0, 8);
    ctx.fillStyle = '#8f5532';
    ctx.fillRect(rx - 1.6, ry - 11, 3.4, 7);
    ctx.fillStyle = '#f3ead6';
    ctx.fillRect(rx - 2, ry - 5, 4, 5);
    ctx.fillStyle = '#241a18';
    ctx.beginPath();
    ctx.arc(rx, ry - 13, 2.4, 0, Math.PI * 2);
    ctx.fill();
    i.line([[rx + 1, ry - 8], [rx - 9 * s, ry + 6]], '#5c3b22', 1.2);
  }, 460 + v, 40);

export const BIRD_FRAMES = 4;

/** Ibis en vol, tourné vers la droite. */
export function birdArt(frame: number): Art {
  const [canvas, ctx] = makeCanvas(24 * RES, 20 * RES);
  ctx.scale(RES, RES);
  ctx.translate(12, 11);
  const lift = [6.5, 2, -3.6, 1][frame]!;
  ctx.fillStyle = '#d9d2c4';
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.quadraticCurveTo(-4.4, -lift * 1.1, -8, -lift);
  ctx.quadraticCurveTo(-4, -lift * 0.3 + 1, 2, 1);
  ctx.fill();
  ctx.fillStyle = '#fbf7ee';
  ctx.beginPath();
  ctx.ellipse(0, 0.6, 5, 1.7, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(1, -lift * 1.3, 4.4, -lift * 1.25);
  ctx.quadraticCurveTo(3, -lift * 0.3 + 1, 3, 1.2);
  ctx.fill();
  ctx.strokeStyle = '#241a18';
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(8, -0.6);
  ctx.quadraticCurveTo(10, -0.2, 11, 1.4);
  ctx.moveTo(-5, 0.8);
  ctx.lineTo(-9, 1.6);
  ctx.stroke();
  return { canvas, ax: 12, ay: 11 };
}

/** Hippopotame dont seul le haut dépasse de l'eau. */
export const hippoArt = (): Art =>
  drawArt(1, 12, (i) => {
    const { ctx } = i;
    const [x, y] = i.p(0.5, 0.5);
    ctx.fillStyle = 'rgba(207,230,220,.5)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 15, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = '#7d6570';
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x - 7, y - 1.4, 7, 3.6, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 5, y - 1, 6, 5, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = shade(body, 0.18);
    ctx.beginPath();
    ctx.ellipse(x + 10, y - 0.6, 3.8, 3, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = shade(body, -0.2);
    ctx.fillRect(x + 1.4, y - 7.4, 1.9, 2.4);
    ctx.fillRect(x + 5.4, y - 7.6, 1.9, 2.4);
    ctx.fillStyle = '#1d1418';
    ctx.fillRect(x + 6.6, y - 4.4, 1.2, 1.2);
    ctx.fillRect(x + 11.4, y - 3, 1, 0.9);
  }, 470, 8);
