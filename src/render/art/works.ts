import { C } from './palette';
import { RES, alpha, drawArt, makeCanvas, mix, shade, type Art, type Iso, type Point } from './iso';

/** Cour en terre battue ou dallée. */
function court(i: Iso, size: number, color: string, a = 0.75, grain = 12): void {
  const { ctx } = i;
  const m = 0.05;
  ctx.save();
  i.path([i.p(m, m), i.p(size - m, m), i.p(size - m, size - m), i.p(m, size - m)]);
  ctx.fillStyle = alpha(color, a);
  ctx.fill();
  ctx.clip();
  for (let k = 0; k < size * size * grain; k++) {
    const [x, y] = i.p(i.d.range(0, size), i.d.range(0, size));
    ctx.fillStyle = i.d.next() < 0.5 ? alpha('#fff0cc', 0.28) : alpha('#5b3d24', 0.18);
    ctx.fillRect(x, y, i.d.range(1, 2.8), 0.8);
  }
  ctx.restore();
}

function paved(i: Iso, u0: number, v0: number, du: number, dv: number, step: number, color: string): void {
  for (let v = v0; v < v0 + dv - 0.001; v += step) {
    for (let u = u0; u < u0 + du - 0.001; u += step) {
      i.slab(u, v, Math.min(step, u0 + du - u), Math.min(step, v0 + dv - v), 0, shade(color, i.d.range(-0.08, 0.12)), alpha('#6b5236', 0.28));
    }
  }
}

function heap(i: Iso, u: number, v: number, r: number, h: number, color: string): void {
  const [x, y] = i.p(u, v);
  const { ctx, d } = i;
  ctx.fillStyle = 'rgba(38,24,30,.2)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.35, y + 0.5, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, shade(color, 0.2));
  g.addColorStop(1, shade(color, -0.32));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.4, y - h * 1.5, x, y - h);
  ctx.quadraticCurveTo(x + r * 0.5, y - h * 1.2, x + r, y);
  ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI);
  ctx.fill();
  for (let k = 0; k < r * 1.4; k++) {
    ctx.fillStyle = shade(color, d.range(-0.3, 0.35));
    ctx.fillRect(x + d.range(-r * 0.7, r * 0.6), y - d.range(0, h * 0.8), d.range(1, 2.4), 1.2);
  }
}

function block(i: Iso, u: number, v: number, z: number, s: number, h: number, color: string = C.limestone): void {
  i.box(u, v, z, s, s * 0.8, h, { wall: color, top: shade(color, 0.32) });
}

/** Tour de pylône aux faces inclinées. */
function tower(i: Iso, u: number, v: number, z: number, du: number, dv: number, h: number, b: number, color: string): { top: Point[]; left: Point[]; right: Point[] } {
  const base = [i.p(u, v, z), i.p(u + du, v, z), i.p(u + du, v + dv, z), i.p(u, v + dv, z)] as const;
  const top = [i.p(u + b, v + b, z + h), i.p(u + du - b, v + b, z + h), i.p(u + du - b, v + dv - b, z + h), i.p(u + b, v + dv - b, z + h)];
  const left = [base[3], base[2], top[2]!, top[3]!];
  const right = [base[2], base[1], top[1]!, top[2]!];
  const line = alpha(shade(color, -0.6), 0.6);
  const g = i.ctx.createLinearGradient(0, top[2]![1], 0, base[2][1]);
  g.addColorStop(0, shade(color, 0.14));
  g.addColorStop(1, shade(color, -0.06));
  i.poly(left, g, line);
  const g2 = i.ctx.createLinearGradient(0, top[2]![1], 0, base[2][1]);
  g2.addColorStop(0, shade(color, -0.26));
  g2.addColorStop(1, shade(color, -0.4));
  i.poly(right, g2, line);
  i.poly(top, shade(color, 0.32), line);
  return { top, left, right };
}

const lerp = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** Bande de couleur sur une face à quatre points (bas gauche, bas droite, haut droite, haut gauche). */
function stripe(i: Iso, face: readonly Point[], from: number, to: number, color: string, a = 0, b = 1): void {
  const l0 = lerp(face[0]!, face[3]!, from);
  const r0 = lerp(face[1]!, face[2]!, from);
  const l1 = lerp(face[0]!, face[3]!, to);
  const r1 = lerp(face[1]!, face[2]!, to);
  i.poly([lerp(l0, r0, a), lerp(l0, r0, b), lerp(l1, r1, b), lerp(l1, r1, a)], color);
}

/** Mât nu : l'étoffe animée est ajoutée à l'affichage, voir MASTS. */
function mast(i: Iso, u: number, v: number, z: number, h: number): void {
  const [x, y] = i.p(u, v, z);
  i.line([[x, y], [x, y - h]], C.wood, 1.4);
}

/** Pied et hauteur des mâts de chaque bâtiment, avec la couleur de l'étoffe. */
export const MASTS: Partial<Record<string, readonly { u: number; v: number; top: number; color: 'red' | 'blue' }[]>> = {
  temple: [{ u: 0.36, v: 2.46, top: 76, color: 'red' }, { u: 0.94, v: 2.46, top: 76, color: 'red' }, { u: 2.06, v: 2.46, top: 76, color: 'blue' }, { u: 2.64, v: 2.46, top: 76, color: 'blue' }],
  firehouse: [{ u: 0.4, v: 0.4, top: 51, color: 'red' }],
};

// --- Berges --------------------------------------------------------------------------------------

export const fisheryArt = (): Art =>
  drawArt(2, 44, (i) => {
    const { ctx, d } = i;
    court(i, 2, '#a98b5e', 0.8);
    i.shadow(0.12, 0.12, 0.95, 0.85, 24);
    i.box(0.12, 0.12, 0, 0.95, 0.85, 22, { wall: '#b08f58', top: '#c5a866', parapet: 2 });
    i.beams('left', 0.12, 0.97, 19, 3, 28);
    i.door('left', 0.12, 0.97, 0, 10, 8, 14);
    i.awning(1.12, 0.12, 0.42, 0.85, 21, 17, C.teal);
    // Séchoir : filets et poissons.
    for (const u of [0.25, 1.05]) i.line([i.p(u, 1.28, 0), i.p(u, 1.28, 17)], C.wood, 1.6);
    i.line([i.p(0.2, 1.28, 16), i.p(1.1, 1.28, 16)], C.wood, 1.6);
    for (let k = 0; k < 7; k++) {
      const [x, y] = i.p(0.32 + k * 0.105, 1.28, 15);
      ctx.fillStyle = mix('#8fa7b2', '#cfdde0', d.next());
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 1.5, 4, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 1.4, y + 7.4, 2.8, 1.4);
    }
    // Barque de papyrus.
    const boat: Point[] = [i.p(0.5, 1.86, 7), i.p(0.8, 1.72, 1), i.p(1.45, 1.72, 1), i.p(1.84, 1.86, 8), i.p(1.5, 1.92, 0), i.p(0.8, 1.94, 0)];
    ctx.fillStyle = 'rgba(38,24,30,.22)';
    i.path([i.p(0.65, 1.95), i.p(1.8, 1.95), i.p(1.7, 1.7), i.p(0.75, 1.7)]);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(...boat[0]!);
    ctx.quadraticCurveTo(...boat[1]!, ...i.p(1.12, 1.74, 1));
    ctx.quadraticCurveTo(...boat[2]!, ...boat[3]!);
    ctx.quadraticCurveTo(...i.p(1.5, 1.98, -2), ...i.p(1.12, 1.98, -2));
    ctx.quadraticCurveTo(...i.p(0.72, 1.98, -2), ...boat[0]!);
    ctx.fillStyle = '#b9a052';
    ctx.fill();
    ctx.strokeStyle = '#7d682c';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    for (let k = 1; k < 6; k++) i.line([i.p(0.62 + k * 0.17, 1.76, 1.5), i.p(0.64 + k * 0.17, 1.95, -1)], '#8d7436', 0.9);
    i.jar(1.7, 1.15, 0, 6);
    i.jar(1.82, 1.3, 0, 5, '#9c5230');
  }, 61);

export const claypitArt = (): Art =>
  drawArt(2, 26, (i) => {
    const { d } = i;
    court(i, 2, '#8d6746', 0.85);
    // Fosse en gradins.
    const ring = (m: number, z: number, color: string): void => i.slab(0.35 + m, 0.35 + m, 1.25 - 2 * m, 1.25 - 2 * m, z, color, alpha('#2e1d12', 0.4));
    ring(0, 0, '#7b5336');
    ring(0.14, -4, '#694328');
    ring(0.3, -9, '#54341f');
    i.slab(0.78, 0.8, 0.4, 0.32, -9, alpha('#5f8680', 0.75));
    for (let k = 0; k < 24; k++) {
      const [x, y] = i.p(d.range(0.4, 1.55), d.range(0.4, 1.55), d.range(-6, 0));
      i.ctx.fillStyle = alpha(d.next() < 0.5 ? '#b07a54' : '#3f2718', 0.45);
      i.ctx.fillRect(x, y, d.range(2, 5), 1);
    }
    i.line([i.p(0.6, 1.62, 1), i.p(0.8, 1.3, -8)], C.wood, 1.4);
    i.line([i.p(0.7, 1.64, 1), i.p(0.9, 1.32, -8)], C.wood, 1.4);
    for (let k = 1; k < 5; k++) i.line([i.p(0.6 + k * 0.045, 1.62 - k * 0.07, 1 - k * 1.8), i.p(0.7 + k * 0.045, 1.64 - k * 0.07, 1 - k * 1.8)], C.wood, 1.1);
    heap(i, 1.72, 0.55, 9, 10, '#94623f');
    heap(i, 1.75, 1.1, 7, 7, '#a06c47');
    heap(i, 0.28, 1.78, 7, 7, '#94623f');
    i.box(0.12, 0.1, 0, 0.42, 0.34, 11, { wall: C.wood, top: '#c9ad5c' });
    i.jar(1.55, 1.82, 0, 6, '#8d5a3c');
    i.jar(1.75, 1.72, 0, 6, '#8d5a3c');
  }, 62);

export const papermakerArt = (): Art =>
  drawArt(2, 46, (i) => {
    const { ctx, d } = i;
    court(i, 2, '#b99f6a', 0.75);
    i.shadow(0.1, 0.1, 1.5, 0.95, 26);
    i.box(0.1, 0.1, 0, 1.5, 0.95, 25, { wall: C.plaster, top: '#e0cfa6', parapet: 3 });
    i.onLeft(0.1, 1.05, 0, (c) => {
      c.fillStyle = alpha('#7d9142', 0.95);
      c.fillRect(0, -22, 48, 2.6);
    });
    i.door('left', 0.1, 1.05, 0, 8, 9, 15, '#6f8a3a');
    i.window('left', 0.1, 1.05, 0, 26, 9, 5, 6);
    i.window('left', 0.1, 1.05, 0, 37, 9, 5, 6);
    // Bottes de roseaux sur le toit et au sol.
    const bundle = (u: number, v: number, z: number): void => {
      for (let k = 0; k < 9; k++) {
        const o = (k - 4) * 0.018;
        i.line([i.p(u, v + o, z + (k % 3)), i.p(u + 0.62, v + o, z + (k % 3))], mix('#6f8a35', '#c2c774', d.next()), 1.4);
      }
      i.line([i.p(u + 0.2, v - 0.1, z + 2), i.p(u + 0.2, v + 0.1, z)], '#6b4a2c', 1.2);
      i.line([i.p(u + 0.45, v - 0.1, z + 2), i.p(u + 0.45, v + 0.1, z)], '#6b4a2c', 1.2);
    };
    bundle(0.3, 0.4, 25);
    bundle(0.75, 0.68, 25);
    bundle(1.25, 1.78, 0);
    // Feuilles au séchage.
    for (let r = 0; r < 2; r++) {
      const v = 1.3 + r * 0.32;
      for (const u of [0.16, 1.02]) i.line([i.p(u, v, 0), i.p(u, v, 13)], C.wood, 1.4);
      i.line([i.p(0.12, v, 13), i.p(1.06, v, 13)], C.wood, 1.4);
      for (let k = 0; k < 4; k++) {
        const a = 0.2 + k * 0.205;
        i.poly([i.p(a, v, 13), i.p(a + 0.17, v, 13), i.p(a + 0.17, v, 3), i.p(a, v, 3)], mix('#e9dca8', '#f6eecb', d.next()), alpha('#9a854a', 0.6));
      }
    }
    ctx.lineWidth = 1;
    i.jar(1.78, 1.3, 0, 7, C.teal);
  }, 63);

// --- Artisanat -----------------------------------------------------------------------------------

export const potterArt = (): Art =>
  drawArt(2, 48, (i) => {
    const { ctx } = i;
    court(i, 2, '#c09a64', 0.8);
    i.shadow(0.1, 0.1, 1.05, 1.05, 26);
    i.box(0.1, 0.1, 0, 1.05, 1.05, 25, { wall: C.mudbrick, bricks: true, parapet: 3 });
    i.beams('left', 0.1, 1.15, 21, 3, 32);
    i.door('left', 0.1, 1.15, 0, 7, 9, 15);
    i.window('left', 0.1, 1.15, 0, 23, 9, 5, 6);
    // Four à coupole.
    const [x, y] = i.p(1.55, 0.6);
    ctx.fillStyle = 'rgba(38,24,30,.25)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 1, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    g.addColorStop(0, '#c98a5c');
    g.addColorStop(1, '#6e4028');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.bezierCurveTo(x - 14, y - 20, x - 7, y - 27, x, y - 27);
    ctx.bezierCurveTo(x + 7, y - 27, x + 14, y - 20, x + 14, y);
    ctx.ellipse(x, y, 14, 6.4, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = alpha('#3f2415', 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#4c2b1b';
    ctx.fillRect(x - 3.4, y - 31, 6.8, 5);
    ctx.fillStyle = '#2b1610';
    ctx.beginPath();
    ctx.arc(x - 5, y + 1.6, 4.6, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.arc(x - 5, y + 1.6, 3.2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x - 5, y + 1.6, 1.6, Math.PI, 0);
    ctx.fill();
    // Pots au séchage, en rangs.
    const clays = [C.clay, '#c97b4a', '#9c5230', '#d08e5c'];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - r; k++) i.jar(0.22 + k * 0.26 + r * 0.1, 1.42 + r * 0.2, 0, 5.4 + ((k + r) % 3) * 0.8, clays[(k + r) % 4]);
    i.jar(0.4, 0.45, 25, 5);
    i.jar(0.62, 0.42, 25, 6, '#9c5230');
    i.jar(0.85, 0.6, 25, 5, '#c97b4a');
  }, 64);

export const quarryArt = (): Art =>
  drawArt(2, 46, (i) => {
    const { d } = i;
    court(i, 2, '#b8a07c', 0.9);
    // Front de taille en marches.
    const face = '#d2c19a';
    i.box(0.06, 0.06, 0, 1.55, 0.42, 26, { wall: face, top: shade(face, 0.3) });
    i.box(0.06, 0.48, 0, 0.95, 0.36, 17, { wall: shade(face, 0.04), top: shade(face, 0.34) });
    i.box(0.06, 0.84, 0, 0.5, 0.36, 9, { wall: face, top: shade(face, 0.3) });
    for (let k = 0; k < 9; k++) {
      i.onLeft(0.06, 0.48, 0, (c) => {
        c.fillStyle = alpha('#6b5236', 0.35);
        c.fillRect(d.range(0, 46), -d.range(2, 25), d.range(4, 12), 0.7);
      });
    }
    block(i, 1.15, 0.72, 0, 0.36, 10);
    block(i, 1.52, 0.95, 0, 0.32, 9, '#cfbd93');
    block(i, 0.72, 1.35, 0, 0.36, 10, '#e0d3b0');
    block(i, 0.76, 1.38, 10, 0.28, 8);
    block(i, 1.2, 1.55, 0, 0.34, 9);
    // Chèvre de levage.
    const top = i.p(1.45, 1.25, 38);
    i.line([i.p(1.2, 1.3, 0), top], C.wood, 2.2);
    i.line([i.p(1.72, 1.2, 0), top], C.woodDark, 2.2);
    i.line([i.p(1.5, 1.6, 0), top], C.wood, 1.8);
    i.line([top, i.p(1.38, 1.62, 11)], '#d9c08c', 0.9);
    for (let k = 0; k < 14; k++) {
      const [x, y] = i.p(d.range(0.2, 1.9), d.range(1.2, 1.95));
      i.ctx.fillStyle = shade(C.limestone, d.range(-0.25, 0.3));
      i.ctx.fillRect(x, y, d.range(1.5, 4), 1.6);
    }
  }, 65);

export const warehouseArt = (): Art =>
  drawArt(3, 44, (i) => {
    paved(i, 0.05, 0.05, 2.9, 2.9, 0.48, '#c9ac78');
    i.shadow(0.1, 0.1, 2.75, 0.95, 28);
    // Deux ailes en équerre autour d'une cour.
    const wall = '#d9bb87';
    i.box(0.1, 0.1, 0, 0.95, 2.75, 26, { wall, parapet: 3 });
    i.box(1.05, 0.1, 0, 1.8, 0.95, 26, { wall, parapet: 3 });
    const doors = [C.clay, C.blue, '#7d9142', C.ochre];
    [0, 1].forEach((k) => {
      i.door('right', 1.05, 2.85, 0, 8 + k * 28, 13, 16, C.wood, '#2e1d14');
      i.onRight(1.05, 2.85, 0, (c) => {
        c.fillStyle = alpha(doors[k]!, 0.95);
        c.fillRect(8 + k * 28, -20.5, 13, 3);
      });
      i.door('left', 1.05, 1.05, 0, 7 + k * 28, 13, 16, C.wood, '#2e1d14');
      i.onLeft(1.05, 1.05, 0, (c) => {
        c.fillStyle = alpha(doors[k + 2]!, 0.95);
        c.fillRect(7 + k * 28, -20.5, 13, 3);
      });
    });
    i.beams('left', 0.1, 2.85, 22, 3, 26);
    i.beams('left', 1.05, 1.05, 22, 3, 54);
    i.box(2.45, 2.5, 0, 0.36, 0.3, 8, { wall: '#8a5f36', top: '#b98a52' });
  }, 66);

/** Réserve d'un bien dans la cour de l'entrepôt, de 1 (un peu) à 3 (pleine). */
export const stackArt = (good: 'clay' | 'pottery' | 'papyrus' | 'stone', level: number): Art =>
  drawArt(1, 26, (i) => {
    const n = level * 3;
    const at = (k: number): [number, number] => [0.14 + (k % 3) * 0.28, 0.2 + Math.floor((k % 6) / 3) * 0.3];
    for (let k = 0; k < n; k++) {
      const [u, v] = at(k);
      const z = k >= 6 ? 8 : 0;
      if (good === 'pottery') i.jar(u, v, z, 7, k % 2 ? '#9c5230' : C.clay);
      else if (good === 'clay') i.sack(u, v, z, 6.6, '#cdb083', '#8d5a3c');
      else if (good === 'stone') i.box(u - 0.1, v - 0.08, z, 0.25, 0.2, 7, { wall: k % 2 ? C.limestone : '#cfbd93', top: '#f0e6cd' });
      else {
        const [x, y] = i.p(u, v, z);
        i.ctx.fillStyle = 'rgba(38,24,30,.2)';
        i.ctx.fillRect(x - 5, y - 0.6, 12, 1.6);
        for (let r = 0; r < 3; r++) {
          i.line([[x - 5 + r, y - 1.6 - r * 1.8], [x + 5 + r, y + 0.6 - r * 1.8]], ['#e9dca8', '#f4ebc6', '#d9c98c'][r]!, 2.4);
        }
      }
    }
  }, 500 + level, 6);

/** Assise en cours de pose sur la pyramide : `part` tiers de l'étage `stage`. */
export const courseArt = (stage: number, part: number): Art =>
  drawArt(7, 176, (i) => {
    const m = 0.45 + stage * 0.5;
    const size = 7 - 2 * m;
    const z = stage * STEP_H;
    const h = STEP_H * (part / 3);
    const depth = size * (part === 1 ? 0.62 : 0.84);
    const t = tower(i, m, m, z, size, depth, h, 0.05, '#d5bf92');
    for (const [face, dark] of [[t.left, false], [t.right, true]] as const) {
      const rows = part + 1;
      for (let r = 1; r < rows; r++) i.line([lerp(face[0]!, face[3]!, r / rows), lerp(face[1]!, face[2]!, r / rows)], alpha('#5b442b', dark ? 0.35 : 0.28), 0.7);
      const n = Math.round(size * 3.2);
      for (let c = 1; c < n; c++) {
        const a = lerp(face[0]!, face[1]!, c / n);
        i.line([a, [a[0], a[1] - h * 0.5]], alpha('#5b442b', 0.24), 0.6);
      }
    }
    // Blocs prêts sur le bord et bois d'échafaudage.
    for (let k = 0; k < 3 + size; k++) block(i, m + 0.1 + i.d.next() * Math.max(0.1, size - 0.5), m + depth + i.d.next() * Math.max(0.05, size - depth - 0.3), z, 0.3, 7, shade('#d5bf92', i.d.range(-0.05, 0.2)));
  }, 520 + stage * 3 + part, 22);

export const FLAG_FRAMES = 4;

/** Étendard qui claque au vent. Le pied de l'étoffe est en (0, 0). */
export function flagArt(color: string, frame: number): Art {
  const [canvas, ctx] = makeCanvas(20 * RES, 14 * RES);
  ctx.scale(RES, RES);
  ctx.translate(2, 3);
  const t = (frame / FLAG_FRAMES) * Math.PI * 2;
  const wave = (x: number): number => Math.sin(t + x * 0.55) * x * 0.16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 1; x <= 13; x++) ctx.lineTo(x, wave(x) + x * 0.12);
  for (let x = 13; x >= 0; x--) ctx.lineTo(x - (x > 11 ? 3 : 0), wave(x) + 6.4 - x * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,244,214,.55)';
  ctx.fillRect(0.6, 2.4, 9, 1.2);
  return { canvas, ax: 2, ay: 3 };
}

// --- Services ------------------------------------------------------------------------------------

export const templeArt = (): Art =>
  drawArt(3, 104, (i) => {
    const stone = '#ead9b2';
    paved(i, 0.04, 0.04, 2.92, 2.92, 0.36, '#d9c596');
    i.shadow(0.15, 0.1, 2.6, 2.1, 62, 0.2);
    // Sanctuaire au fond, salle à colonnes, puis pylône.
    i.box(0.55, 0.12, 0, 1.9, 0.7, 40, { wall: stone, top: '#efe0ba', parapet: 3 });
    i.box(0.35, 0.82, 0, 2.3, 0.9, 30, { wall: stone, top: '#e6d5ab', parapet: 3 });
    i.onRight(2.65, 1.72, 0, (c) => {
      for (let k = 0; k < 4; k++) {
        c.fillStyle = alpha([C.blue, C.red, C.teal, C.ochre][k]!, 0.75);
        c.fillRect(2.5 + k * 6.6, -26, 5, 3.6);
      }
      c.fillStyle = 'rgba(56,36,26,.8)';
      for (let k = 0; k < 3; k++) c.fillRect(5 + k * 8.4, -19, 3, 8);
    });
    // Pylône : deux tours et le portail.
    const gate = 1.18;
    i.box(gate, 1.98, 0, 0.64, 0.34, 34, { wall: '#e2cfa3', top: '#f0e2bd' });
    for (const u of [0.12, 1.82]) {
      const t = tower(i, u, 1.9, 0, 1.06, 0.5, 58, 0.07, stone);
      stripe(i, t.left, 0.02, 0.08, C.red);
      stripe(i, t.left, 0.86, 0.9, C.blue);
      stripe(i, t.left, 0.9, 0.93, C.ochre);
      stripe(i, t.right, 0.86, 0.9, shade(C.blue, -0.3));
      stripe(i, t.right, 0.9, 0.93, shade(C.ochre, -0.3));
      // Grandes figures gravées.
      const mid = 0.5;
      stripe(i, t.left, 0.18, 0.62, alpha(C.red, 0.6), mid - 0.09, mid + 0.06);
      stripe(i, t.left, 0.62, 0.72, alpha('#8f5532', 0.75), mid - 0.05, mid + 0.04);
      stripe(i, t.left, 0.72, 0.8, alpha(C.blue, 0.7), mid - 0.07, mid + 0.07);
      stripe(i, t.left, 0.5, 0.54, alpha('#8f5532', 0.7), mid + 0.04, mid + 0.26);
      // Corniche à gorge.
      i.box(u + 0.03, 1.93, 58, 1, 0.44, 4, { wall: '#f3e6c4', top: '#f7eed4' });
      i.onLeft(u + 0.03, 2.37, 58, (c) => {
        for (let x = 1; x < 31; x += 3.2) {
          c.fillStyle = [C.blue, C.red, C.teal][Math.floor(x / 3.2) % 3]!;
          c.fillRect(x, -3.6, 2, 3.2);
        }
      });
    }
    // Disque solaire ailé au-dessus de la porte.
    const [gx, gy] = i.p(gate + 0.32, 2.32, 30);
    const { ctx } = i;
    ctx.fillStyle = C.teal;
    ctx.beginPath();
    ctx.ellipse(gx - 5, gy - 2.4, 5, 1.8, 0.46, 0, Math.PI * 2);
    ctx.ellipse(gx + 5, gy + 2.4, 5, 1.8, 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(gx, gy, 2.6, 0, Math.PI * 2);
    ctx.fill();
    i.door('left', gate, 2.32, 0, 5, 11, 23, C.gold, '#2e1d14');
    for (const u of [0.36, 0.94, 2.06, 2.64]) mast(i, u, 2.46, 0, 76);
    // Allée : deux petits obélisques et vasques.
    for (const u of [0.86, 2.14]) {
      const o = tower(i, u - 0.09, 2.62, 0, 0.18, 0.18, 34, 0.035, '#d8b98a');
      const tip = i.p(u, 2.71, 40);
      i.poly([o.top[3]!, o.top[2]!, tip], C.gold);
      i.poly([o.top[2]!, o.top[1]!, tip], shade(C.gold, -0.25));
    }
  }, 67, 26);

export const taxofficeArt = (): Art =>
  drawArt(2, 52, (i) => {
    court(i, 2, '#cbb07c', 0.85);
    i.shadow(0.12, 0.12, 1.6, 1.15, 34);
    i.box(0.12, 0.12, 0, 1.6, 1.15, 30, { wall: C.lime, top: '#ead9b4', parapet: 3.4 });
    i.box(0.12, 0.12, 30, 0.7, 0.75, 14, { wall: '#fbf4e2', top: '#eddcb8', parapet: 3 });
    for (const side of ['left', 'right'] as const) {
      const draw = (c: CanvasRenderingContext2D): void => {
        const w = side === 'left' ? 51 : 37;
        c.fillStyle = side === 'left' ? C.blue : shade(C.blue, -0.3);
        c.fillRect(0, -27, w, 3.4);
        c.fillStyle = side === 'left' ? C.gold : shade(C.gold, -0.25);
        for (let x = 2; x < w - 2; x += 5) c.fillRect(x, -26.2, 2.4, 1.8);
      };
      if (side === 'left') i.onLeft(0.12, 1.27, 0, draw);
      else i.onRight(1.72, 1.27, 0, draw);
    }
    i.door('left', 0.12, 1.27, 0, 20, 10, 17, C.blue, '#3a2417');
    // Balance au-dessus de la porte.
    i.onLeft(0.12, 1.27, 0, (c) => {
      c.strokeStyle = C.red;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(8, -18);
      c.lineTo(8, -9);
      c.moveTo(3, -17);
      c.lineTo(13, -17);
      c.stroke();
      c.fillStyle = C.red;
      c.fillRect(1.6, -14, 3.4, 1.4);
      c.fillRect(11.2, -14, 3.4, 1.4);
    });
    for (const s of [36, 43]) i.window('left', 0.12, 1.27, 0, s, 10, 4, 7, C.blue);
    for (const s of [8, 22]) i.window('right', 1.72, 1.27, 0, s, 10, 4, 7, C.blue);
    i.awning(0.95, 1.3, 0.8, 0.45, 20, 15, C.blue);
    i.box(1.05, 1.42, 0, 0.5, 0.22, 7, { wall: C.wood, top: '#e9dca8' });
    i.box(0.2, 1.62, 0, 0.34, 0.24, 8, { wall: '#7a4f2b', top: C.gold });
    i.box(0.6, 1.68, 0, 0.3, 0.22, 7, { wall: '#7a4f2b', top: C.gold });
  }, 68);

export const firehouseArt = (): Art =>
  drawArt(1, 54, (i) => {
    court(i, 1, '#c4a470', 0.85);
    i.shadow(0.18, 0.18, 0.62, 0.6, 40);
    i.box(0.18, 0.18, 0, 0.62, 0.6, 34, { wall: C.mudbrick, bricks: true, parapet: 3 });
    i.onLeft(0.18, 0.78, 0, (c) => {
      c.fillStyle = C.red;
      c.fillRect(0, -30, 20, 3);
    });
    i.onRight(0.8, 0.78, 0, (c) => {
      c.fillStyle = shade(C.red, -0.3);
      c.fillRect(0, -30, 19, 3);
    });
    i.door('left', 0.18, 0.78, 0, 6, 7, 13);
    i.window('left', 0.18, 0.78, 0, 8, 19, 4, 5);
    i.line([i.p(0.9, 0.72, 0), i.p(0.8, 0.5, 30)], C.wood, 1.2);
    i.line([i.p(0.97, 0.66, 0), i.p(0.8, 0.38, 30)], C.wood, 1.2);
    mast(i, 0.4, 0.4, 34, 17);
    i.jar(0.3, 0.92, 0, 7, C.teal);
    i.jar(0.5, 0.94, 0, 6, C.teal);
  }, 69, 18);

export const clinicArt = (): Art =>
  drawArt(2, 46, (i) => {
    court(i, 2, '#b9b07a', 0.8);
    i.shadow(0.12, 0.12, 1.5, 1, 30);
    i.box(0.12, 0.12, 0, 1.5, 1, 27, { wall: '#fbf6ea', top: '#efe4c6', parapet: 3.2 });
    i.onLeft(0.12, 1.12, 0, (c) => {
      c.fillStyle = C.teal;
      c.fillRect(0, -24, 48, 2.4);
      // Feuille de simple, emblème du médecin.
      c.fillStyle = '#4d8a52';
      c.beginPath();
      c.ellipse(12, -14, 2.6, 5, 0.5, 0, Math.PI * 2);
      c.ellipse(17, -14, 2.6, 5, -0.5, 0, Math.PI * 2);
      c.fill();
      c.fillRect(14, -12, 1, 6);
    });
    i.door('left', 0.12, 1.12, 0, 25, 9, 16, C.teal, '#3a2417');
    i.window('left', 0.12, 1.12, 0, 39, 9, 4, 7, C.teal);
    for (const s of [7, 20]) i.window('right', 1.62, 1.12, 0, s, 9, 4, 7, C.teal);
    i.awning(0.62, 1.12, 0.95, 0.4, 21, 16, '#4f8fae');
    // Jardin de simples.
    for (let r = 0; r < 3; r++) {
      const u = 0.15 + r * 0.32;
      i.slab(u, 1.5, 0.24, 0.42, 0, '#5b4631', alpha('#3d2c1e', 0.5));
      for (let k = 0; k < 7; k++) {
        const [x, y] = i.p(u + i.d.range(0.03, 0.21), 1.53 + k * 0.055);
        i.ctx.fillStyle = [mix('#5f8a3c', '#a3c05a', i.d.next()), '#d8a6c8', '#e7d36a'][r === 0 ? 0 : i.d.next() < 0.35 ? r : 0]!;
        i.ctx.beginPath();
        i.ctx.arc(x, y - 2.4, i.d.range(1.3, 2.3), 0, Math.PI * 2);
        i.ctx.fill();
      }
    }
    i.jar(1.45, 1.75, 0, 7, C.teal);
    i.jar(1.65, 1.65, 0, 6, '#cfd8c0');
    i.jar(1.62, 1.85, 0, 5, C.clay);
  }, 70);

// --- Agréments -----------------------------------------------------------------------------------

export const gardenArt = (v: number): Art =>
  drawArt(1, 40, (i) => {
    const { ctx, d } = i;
    i.slab(0.04, 0.04, 0.92, 0.92, 0, '#8d9a52', alpha('#5a6a30', 0.6));
    for (let k = 0; k < 36; k++) {
      const [x, y] = i.p(d.range(0.06, 0.94), d.range(0.06, 0.94));
      ctx.fillStyle = alpha(d.next() < 0.5 ? '#b5c266' : '#61783a', 0.6);
      ctx.fillRect(x, y, d.range(1, 2.6), 1);
    }
    const bush = (u: number, w: number, r: number): void => {
      const [x, y] = i.p(u, w);
      ctx.fillStyle = 'rgba(38,24,30,.22)';
      ctx.beginPath();
      ctx.ellipse(x + 1.5, y, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 9; k++) {
        ctx.fillStyle = mix(C.grassDark, '#a3b757', d.next() * 0.9);
        ctx.beginPath();
        ctx.arc(x + d.range(-r, r) * 0.7, y - r * 0.5 + d.range(-r, r) * 0.45, r * d.range(0.3, 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = ['#e0688a', '#f2c84a', '#f4f0e6'][(k + v) % 3]!;
        ctx.fillRect(x + d.range(-r, r) * 0.7, y - r * 0.6 + d.range(-r, r) * 0.4, 1.7, 1.7);
      }
    };
    if (v === 1) {
      i.slab(0.24, 0.3, 0.52, 0.42, 0.6, '#d9cba6', alpha('#6b4a2c', 0.6));
      i.slab(0.3, 0.36, 0.4, 0.3, 0.6, C.water);
      const [x, y] = i.p(0.5, 0.5);
      ctx.fillStyle = '#7fa35a';
      ctx.beginPath();
      ctx.ellipse(x - 3, y, 2.4, 1.1, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 4, y - 1, 2, 1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e9a9c2';
      ctx.fillRect(x + 3, y - 3, 2, 2);
      bush(0.15, 0.85, 4.6);
      bush(0.86, 0.2, 4.6);
      return;
    }
    if (v === 0) i.palm(0.48, 0.42, 27, 0.08);
    bush(0.24, 0.74, 5);
    bush(0.76, 0.8, 5.4);
    if (v === 2) {
      bush(0.5, 0.42, 7);
      bush(0.8, 0.3, 5);
      bush(0.2, 0.3, 4.6);
    }
  }, 80 + v * 7, 12);

/** Chat assis sur son socle, au collier d'or. */
export const statueArt = (): Art =>
  drawArt(1, 48, (i) => {
    const { ctx } = i;
    paved(i, 0.06, 0.06, 0.88, 0.88, 0.22, '#d9c596');
    i.shadow(0.28, 0.28, 0.46, 0.46, 34);
    i.box(0.24, 0.24, 0, 0.52, 0.52, 5, { wall: C.limestone });
    i.box(0.3, 0.3, 5, 0.4, 0.4, 10, { wall: C.limestone });
    i.onLeft(0.3, 0.7, 5, (c) => {
      c.fillStyle = C.blue;
      c.fillRect(1.6, -8, 9.6, 1.6);
      c.fillStyle = C.red;
      c.fillRect(1.6, -5.4, 9.6, 1);
    });
    const [x, y] = i.p(0.5, 0.52, 15);
    const g = ctx.createLinearGradient(x - 6, 0, x + 7, 0);
    g.addColorStop(0, '#4c4a52');
    g.addColorStop(1, '#17151c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 5.6, y + 1);
    ctx.bezierCurveTo(x - 6.4, y - 8, x - 4, y - 13, x - 3.4, y - 16);
    ctx.lineTo(x - 4.6, y - 25);
    ctx.lineTo(x - 1.8, y - 22);
    ctx.lineTo(x + 1.4, y - 22);
    ctx.lineTo(x + 3.6, y - 25);
    ctx.lineTo(x + 3.2, y - 16);
    ctx.bezierCurveTo(x + 5, y - 12, x + 7.4, y - 6, x + 6.4, y + 1);
    ctx.quadraticCurveTo(x, y + 4, x - 5.6, y + 1);
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x - 3.6, y - 14.6);
    ctx.quadraticCurveTo(x, y - 12.4, x + 3.4, y - 14.6);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.fillRect(x - 2.4, y - 19.4, 1.5, 1.2);
    ctx.fillRect(x + 1, y - 19.4, 1.5, 1.2);
  }, 90, 12);

// --- Pyramide ------------------------------------------------------------------------------------

const STEP_H = 23;

/** `stage` : étages terminés, de 0 à 6. Le sixième donne la pyramide achevée, revêtue de calcaire clair. */
export const pyramidArt = (stage: number): Art =>
  drawArt(7, 176, (i) => {
    const { d, ctx } = i;
    const done = stage >= 6;
    const stone = done ? '#f0e4c6' : '#d5bf92';
    court(i, 7, done ? '#e0cfa2' : '#c9ab76', 0.85, 9);
    if (done) paved(i, 0.1, 0.1, 6.8, 6.8, 0.68, '#dcc899');
    if (stage > 0) i.shadow(0.5, 0.5, 5.9, 5.9, stage * STEP_H * 0.75 + 10, 0.2);
    for (let k = 0; k < stage; k++) {
      const m = 0.45 + k * 0.5;
      const size = 7 - 2 * m;
      const z = k * STEP_H;
      const t = tower(i, m, m, z, size, size, STEP_H, 0.09, stone);
      // Assises de pierre.
      for (const [face, dark] of [[t.left, false], [t.right, true]] as const) {
        for (let r = 1; r < 4; r++) {
          const f = r / 4;
          i.line([lerp(face[0]!, face[3]!, f), lerp(face[1]!, face[2]!, f)], alpha('#5b442b', dark ? 0.35 : 0.28), 0.7);
          const n = Math.round(size * 3.2);
          for (let c = 0; c < n; c++) {
            const s = (c + (r % 2) * 0.5) / n;
            const a = lerp(lerp(face[0]!, face[3]!, f), lerp(face[1]!, face[2]!, f), s);
            const b = lerp(lerp(face[0]!, face[3]!, f - 0.25), lerp(face[1]!, face[2]!, f - 0.25), s);
            if (d.next() < 0.7) i.line([a, b], alpha('#5b442b', dark ? 0.3 : 0.22), 0.6);
          }
        }
      }
      if (done) {
        stripe(i, t.left, 0.86, 1, alpha('#ffffff', 0.35));
        stripe(i, t.right, 0.86, 1, alpha('#ffffff', 0.12));
      }
    }
    if (done) {
      const z = 6 * STEP_H;
      const m = 0.45 + 2.6;
      const cap = 7 - 2 * m;
      const tip = i.p(3.5, 3.5, z + 26);
      const base = [i.p(m, m + cap, z), i.p(m + cap, m + cap, z), i.p(m + cap, m, z)] as const;
      i.poly([base[0], base[1], tip], C.gold, alpha('#7a5a14', 0.5));
      i.poly([base[1], base[2], tip], shade(C.gold, -0.3), alpha('#7a5a14', 0.5));
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.arc(tip[0] - 2, tip[1] + 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Porte du nord et palmiers de l'enceinte.
      i.door('left', 0.45, 6.55, 0, 90, 13, 18, C.gold, '#2e1d14');
      return;
    }
    // Chantier : rampe, blocs, cordeaux et abri.
    const z = stage * STEP_H;
    if (stage > 0) {
      const m = 0.45 + (stage - 1) * 0.5;
      const foot = i.p(m + 1.1, 6.95, 0);
      const foot2 = i.p(m + 1.75, 6.95, 0);
      const head = i.p(m + 1.1, 7 - m, z);
      const head2 = i.p(m + 1.75, 7 - m, z);
      i.poly([foot, foot2, head2, head], '#c79f66', alpha('#5b3d24', 0.6));
      i.poly([foot2, i.p(m + 1.75, 7 - m, 0), head2], shade('#a77e4b', -0.2), alpha('#5b3d24', 0.6));
      for (let k = 1; k < 9; k++) i.line([lerp(foot, head, k / 9), lerp(foot2, head2, k / 9)], alpha('#6d4a2c', 0.6), 1.1);
    }
    const inner = 0.45 + stage * 0.5;
    for (let k = 0; k < 9; k++) {
      const span = 7 - 2 * inner - 0.5;
      if (span <= 0.2) break;
      block(i, inner + 0.1 + d.next() * span, inner + 0.1 + d.next() * span * 0.8, z, 0.34, 8, shade(stone, d.range(-0.05, 0.2)));
    }
    if (stage === 0) {
      const pegs: [number, number][] = [[0.5, 0.5], [6.5, 0.5], [6.5, 6.5], [0.5, 6.5]];
      i.path(pegs.map(([u, v]) => i.p(u, v, 8)));
      ctx.strokeStyle = 'rgba(250,238,205,.95)';
      ctx.lineWidth = 1;
      ctx.stroke();
      for (const [u, v] of pegs) i.line([i.p(u, v), i.p(u, v, 12)], C.wood, 2.4);
    }
    block(i, 0.1, 6.35, 0, 0.42, 10);
    block(i, 0.55, 6.45, 0, 0.42, 10, '#cfbd93');
    block(i, 0.3, 6.38, 10, 0.4, 9, '#e0d3b0');
    i.box(5.9, 6.2, 0, 0.75, 0.5, 14, { wall: '#b59a4e', top: '#c9ad5c' });
    i.jar(5.7, 6.75, 0, 8);
    i.jar(5.45, 6.8, 0, 7, C.teal);
  }, 120 + stage, 22);

// --- Désastres -----------------------------------------------------------------------------------

export const ruinArt = (v: number): Art =>
  drawArt(1, 16, (i) => {
    const { d, ctx } = i;
    i.slab(0.06, 0.06, 0.88, 0.88, 0, alpha('#4a3a30', 0.6));
    for (let k = 0; k < 16; k++) {
      const u = d.range(0.08, 0.8);
      const w = d.range(0.08, 0.8);
      if (k % 3 === 0) i.line([i.p(u, w, 2), i.p(u + d.range(-0.3, 0.3), w + d.range(-0.2, 0.3), d.range(1, 9))], '#2b1d17', 1.8);
      else i.box(u, w, 0, 0.12, 0.09, d.range(2, 6), { wall: mix('#7a5a40', '#3b2b24', d.next()), outline: false });
    }
    for (let k = 0; k < 12; k++) {
      const [x, y] = i.p(d.range(0.1, 0.9), d.range(0.1, 0.9));
      ctx.fillStyle = alpha('#cbbfb2', 0.35);
      ctx.fillRect(x, y, 2.4, 1);
    }
  }, 140 + v, 6);

export const FLAME_FRAMES = 6;

/** Flamme animée, ancrée à sa base. */
export function flameArt(frame: number): Art {
  const [canvas, ctx] = makeCanvas(34 * RES, 46 * RES);
  ctx.scale(RES, RES);
  ctx.translate(17, 42);
  const t = (frame / FLAME_FRAMES) * Math.PI * 2;
  const tongue = (x: number, w: number, h: number, phase: number, color: string): void => {
    const lean = Math.sin(t + phase) * w * 0.45;
    const tall = h * (0.86 + 0.14 * Math.sin(t * 2 + phase));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, 0);
    ctx.bezierCurveTo(x - w * 1.2, -tall * 0.45, x - w * 0.2 + lean, -tall * 0.6, x + lean, -tall);
    ctx.bezierCurveTo(x + w * 0.4 + lean, -tall * 0.55, x + w * 1.2, -tall * 0.4, x + w, 0);
    ctx.quadraticCurveTo(x, w * 0.5, x - w, 0);
    ctx.fill();
  };
  tongue(-5, 6, 26, 0.4, '#d8431f');
  tongue(6, 6, 30, 2.1, '#d8431f');
  tongue(0, 8, 37, 1.2, '#e8601f');
  tongue(-3, 4.6, 22, 0.9, '#f59a2c');
  tongue(4, 4.4, 24, 2.6, '#f59a2c');
  tongue(0, 4, 17, 1.7, '#ffe07a');
  return { canvas, ax: 17, ay: 42 };
}

export const SMOKE_FRAMES = 1;

export function smokeArt(): Art {
  const [canvas, ctx] = makeCanvas(24 * RES, 24 * RES);
  ctx.scale(RES, RES);
  const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 12);
  g.addColorStop(0, 'rgba(255,255,255,.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 24, 24);
  return { canvas, ax: 12, ay: 12 };
}
