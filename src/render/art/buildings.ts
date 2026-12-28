import { C } from './palette';
import { drawArt, mix, shade, alpha, type Art, type Iso } from './iso';

/** Sol battu sous un bâtiment, aux bords irréguliers. */
function yard(i: Iso, size: number, color: string = C.sandDark, a = 0.55): void {
  const { ctx } = i;
  const m = 0.06;
  ctx.save();
  i.path([i.p(m, m), i.p(size - m, m), i.p(size - m, size - m), i.p(m, size - m)]);
  ctx.fillStyle = alpha(color, a);
  ctx.fill();
  ctx.clip();
  for (let k = 0; k < size * size * 14; k++) {
    const [x, y] = i.p(i.d.range(0, size), i.d.range(0, size));
    ctx.fillStyle = i.d.next() < 0.5 ? alpha(C.sandLight, 0.35) : alpha('#6b4a2c', 0.2);
    ctx.fillRect(x, y, i.d.range(1, 2.6), 0.8);
  }
  ctx.restore();
}

function steps(i: Iso, u: number, v: number, du: number, dv: number, h: number, n: number, color: string): void {
  // Escalier extérieur qui monte vers le fond (u décroissant).
  for (let k = 0; k < n; k++) {
    const part = du / n;
    i.box(u + du - part * (k + 1), v, 0, part, dv, (h * (k + 1)) / n, { wall: color, outline: false });
  }
}

// --- Maisons -------------------------------------------------------------------------------------

const HOUSE_ART: ((i: Iso) => void)[] = [
  // 0. Terrain à bâtir
  (i) => {
    yard(i, 2, C.sandDark, 0.4);
    const pegs: [number, number][] = [[0.18, 0.18], [1.82, 0.18], [1.82, 1.82], [0.18, 1.82]];
    const tops = pegs.map(([u, v]) => i.p(u, v, 7));
    i.path(tops);
    i.ctx.strokeStyle = 'rgba(247,232,196,.9)';
    i.ctx.lineWidth = 0.8;
    i.ctx.stroke();
    for (const [u, v] of pegs) i.line([i.p(u, v, 0), i.p(u, v, 9)], C.wood, 2);
    for (let k = 0; k < 3; k++) i.box(0.85 + k * 0.02, 0.8, k * 3, 0.4 - k * 0.08, 0.3, 3, { wall: C.mudbrick });
  },
  // 1. Abri de roseaux
  (i) => {
    yard(i, 2);
    i.shadow(0.45, 0.45, 1.05, 1.05, 20);
    const wall = '#b59a4e';
    i.box(0.45, 0.45, 0, 1.05, 1.05, 15, { wall, top: '#c9ad5c' });
    const { ctx } = i;
    const rods = (c: CanvasRenderingContext2D): void => {
      for (let x = 1; x < 34; x += 2.1) {
        c.strokeStyle = i.d.next() < 0.5 ? 'rgba(94,78,28,.5)' : 'rgba(240,220,150,.4)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + i.d.range(-0.4, 0.4), -15);
        c.stroke();
      }
      c.strokeStyle = 'rgba(80,60,24,.7)';
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(34, -10);
      c.stroke();
    };
    i.onLeft(0.45, 1.5, 0, rods);
    i.onRight(1.5, 1.5, 0, rods);
    // Toit de palmes en désordre.
    for (let k = 0; k < 46; k++) {
      const [x, y] = i.p(i.d.range(0.35, 1.6), i.d.range(0.35, 1.6), i.d.range(15, 20));
      ctx.strokeStyle = mix('#8a8a3c', '#d9bd6a', i.d.next());
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + i.d.range(-9, 9), y + i.d.range(-1, 4.5));
      ctx.stroke();
    }
    i.door('left', 0.45, 1.5, 0, 12, 7, 11, '#6e5a2a', '#33261a');
    i.jar(1.72, 1.35, 0, 6);
  },
  // 2. Hutte de torchis
  (i) => {
    yard(i, 2);
    i.shadow(0.35, 0.35, 1.25, 1.2, 24);
    i.box(0.35, 0.35, 0, 1.25, 1.2, 21, { wall: C.mud, top: '#b98f58', parapet: 2 });
    i.beams('left', 0.35, 1.55, 18, 4, 36);
    i.beams('right', 1.6, 1.55, 18, 4, 34);
    i.door('left', 0.35, 1.55, 0, 15, 8, 13);
    i.window('right', 1.6, 1.55, 0, 16, 9, 4, 4);
    for (let k = 0; k < 16; k++) {
      const [x, y] = i.p(i.d.range(0.5, 1.4), i.d.range(0.5, 1.4), 20);
      i.line([[x, y], [x + i.d.range(-7, 7), y + i.d.range(-1, 2)]], alpha('#dcc27a', 0.8), 1);
    }
    i.jar(0.3, 1.78, 0, 6);
    i.jar(0.5, 1.86, 0, 5, '#9c5230');
  },
  // 3. Maison de briques
  (i) => {
    yard(i, 2);
    i.shadow(0.2, 0.2, 1.55, 1.4, 30);
    i.box(0.2, 0.2, 0, 0.8, 1.4, 31, { wall: C.mudbrick, bricks: true, parapet: 3 });
    i.beams('left', 0.2, 1.6, 27, 3, 22);
    i.window('left', 0.2, 1.6, 0, 8, 17, 4, 5);
    i.box(1, 0.2, 0, 0.75, 1.4, 21, { wall: shade(C.mudbrick, 0.06), bricks: true, parapet: 3 });
    i.beams('right', 1.75, 1.6, 17, 4, 40);
    i.door('left', 1, 1.6, 0, 7, 8, 13);
    i.window('right', 1.75, 1.6, 0, 10, 9, 4, 4);
    i.window('right', 1.75, 1.6, 0, 28, 9, 4, 4);
    i.jar(0.28, 1.8, 0, 7);
    i.jar(0.5, 1.88, 0, 5.5, '#9c5230');
    i.sack(1.45, 0.9, 21, 4);
  },
  // 4. Maison blanchie
  (i) => {
    yard(i, 2, '#cdb083', 0.6);
    i.shadow(0.15, 0.15, 1.65, 1.5, 34);
    i.box(0.15, 0.15, 0, 0.9, 1.5, 36, { wall: C.plaster, top: '#e6d3ab', parapet: 3 });
    i.beams('left', 0.15, 1.65, 31, 3, 26);
    i.window('left', 0.15, 1.65, 0, 6, 20, 4, 6, C.blue);
    i.window('left', 0.15, 1.65, 0, 18, 20, 4, 6, C.blue);
    i.box(1.05, 0.15, 0, 0.75, 1.5, 23, { wall: C.plaster, top: '#e6d3ab', parapet: 3 });
    i.onLeft(1.05, 1.65, 0, (c) => {
      c.fillStyle = alpha(C.red, 0.85);
      c.fillRect(0, -5, 24, 2);
    });
    i.door('left', 1.05, 1.65, 0, 7, 8, 14, C.red, '#3a2417');
    i.window('right', 1.8, 1.65, 0, 9, 11, 4, 5, C.blue);
    i.window('right', 1.8, 1.65, 0, 29, 11, 4, 5, C.blue);
    i.awning(1.15, 0.35, 0.55, 0.75, 37, 33, C.red, 22);
    i.jar(0.3, 1.85, 0, 7, C.clay);
  },
  // 5. Maison à étage
  (i) => {
    yard(i, 2, '#cdb083', 0.65);
    i.shadow(0.12, 0.12, 1.7, 1.6, 46);
    i.box(0.12, 0.12, 0, 1.7, 1.6, 26, { wall: C.plaster, top: '#e6d3ab', parapet: 3 });
    i.box(0.12, 0.12, 26, 1.05, 1.1, 22, { wall: C.lime, top: '#ead9b4', parapet: 3 });
    i.onLeft(0.12, 1.72, 0, (c) => {
      c.fillStyle = alpha(C.ochre, 0.9);
      c.fillRect(0, -24, 54, 2);
      c.fillStyle = alpha(C.blue, 0.9);
      c.fillRect(0, -21.4, 54, 1.2);
    });
    i.onRight(1.82, 1.72, 0, (c) => {
      c.fillStyle = alpha(shade(C.ochre, -0.3), 0.9);
      c.fillRect(0, -24, 51, 2);
      c.fillStyle = alpha(shade(C.blue, -0.3), 0.9);
      c.fillRect(0, -21.4, 51, 1.2);
    });
    i.door('left', 0.12, 1.72, 0, 22, 9, 15, C.blue, '#3a2417');
    i.window('left', 0.12, 1.72, 0, 8, 9, 4, 6, C.blue);
    i.window('left', 0.12, 1.72, 0, 42, 9, 4, 6, C.blue);
    i.window('left', 0.12, 1.22, 26, 8, 8, 4, 7, C.blue);
    i.window('left', 0.12, 1.22, 26, 20, 8, 4, 7, C.blue);
    i.window('right', 1.17, 1.22, 26, 14, 8, 4, 7, C.blue);
    i.window('right', 1.82, 1.72, 0, 12, 9, 4, 6, C.blue);
    i.window('right', 1.82, 1.72, 0, 34, 9, 4, 6, C.blue);
    i.awning(1.2, 0.3, 0.5, 0.8, 42, 37, C.blue, 25);
    i.jar(0.3, 1.88, 0, 7, C.clay);
    i.jar(0.48, 1.93, 0, 5, C.teal);
  },
  // 6. Belle demeure
  (i) => {
    yard(i, 2, '#cbb98f', 0.8);
    i.shadow(0.1, 0.1, 1.75, 1.7, 54);
    i.palm(0.35, 1.72, 34, -0.1);
    i.box(0.1, 0.1, 0, 1.75, 1.45, 30, { wall: C.lime, top: '#ead9b4', parapet: 3.4 });
    i.box(0.1, 0.1, 30, 1.2, 1, 24, { wall: '#fbf4e2', top: '#eddcb8', parapet: 3.4 });
    for (const [u, v, z, w] of [[0.1, 1.55, 27, 56], [0.1, 1.1, 51, 38]] as const) {
      i.onLeft(u, v, z, (c) => {
        for (let x = 0; x < w - 3; x += 5) {
          c.fillStyle = [C.red, C.blue, C.ochre, C.teal][(x / 5) % 4]!;
          c.fillRect(x + 1, -2, 3.4, 2.8);
        }
      });
    }
    i.door('left', 0.1, 1.55, 0, 30, 10, 17, C.gold, '#3a2417');
    for (const s of [8, 18, 46]) i.window('left', 0.1, 1.55, 0, s, 11, 4, 7, C.blue);
    for (const s of [8, 22]) i.window('left', 0.1, 1.1, 30, s, 8, 5, 8, C.blue);
    for (const s of [10, 24, 38]) i.window('right', 1.85, 1.55, 0, s, 11, 4, 7, C.blue);
    i.window('right', 1.3, 1.1, 30, 13, 8, 5, 8, C.blue);
    i.awning(1.34, 0.25, 0.42, 0.85, 47, 42, C.teal, 29);
    i.jar(1.5, 1.78, 0, 7, C.teal);
    i.jar(1.68, 1.72, 0, 6, C.clay);
  },
  // 7. Villa
  (i) => {
    yard(i, 2, '#a9a765', 0.75);
    i.shadow(0.05, 0.05, 1.85, 1.35, 60);
    i.palm(0.2, 1.2, 40, -0.12);
    i.box(0.08, 0.08, 0, 1.84, 1.05, 34, { wall: '#fbf4e2', top: '#eddcb8', parapet: 3.6 });
    i.box(0.3, 0.12, 34, 1.15, 0.78, 25, { wall: '#fffaf0', top: '#f1e2c0', parapet: 3.6 });
    i.onLeft(0.08, 1.13, 0, (c) => {
      c.fillStyle = C.blue;
      c.fillRect(0, -31, 59, 3);
      for (let x = 2; x < 57; x += 6) {
        c.fillStyle = C.gold;
        c.fillRect(x, -30.4, 3, 1.8);
      }
    });
    // Portique à colonnes.
    i.box(0.4, 1.13, 25, 1.2, 0.3, 4, { wall: '#fbf4e2', top: '#eddcb8' });
    for (const u of [0.45, 0.72, 1.28, 1.55]) {
      const [x, y] = i.p(u, 1.4, 0);
      i.ctx.fillStyle = C.red;
      i.ctx.fillRect(x - 1.6, y - 25, 3.2, 25);
      i.ctx.fillStyle = 'rgba(255,240,210,.35)';
      i.ctx.fillRect(x - 1.6, y - 25, 1.1, 25);
      i.ctx.fillStyle = C.teal;
      i.ctx.fillRect(x - 2.4, y - 27, 4.8, 2.6);
    }
    i.door('left', 0.08, 1.13, 0, 25, 11, 19, C.gold, '#3a2417');
    for (const s of [10, 22]) i.window('left', 0.3, 0.9, 34, s, 9, 5, 8, C.blue);
    for (const s of [9, 21]) i.window('right', 1.92, 1.13, 0, s, 13, 4, 8, C.blue);
    i.awning(1.5, 0.2, 0.36, 0.62, 52, 47, C.red, 33);
    // Bassin et jardin.
    i.slab(0.75, 1.55, 0.6, 0.32, 0.6, '#d9cba6', alpha('#6b4a2c', 0.6));
    i.slab(0.8, 1.59, 0.5, 0.24, 0.6, C.water);
    i.line([i.p(0.88, 1.7, 0.6), i.p(1.1, 1.7, 0.6)], alpha(C.foam, 0.8), 0.8);
    for (const [u, v] of [[1.6, 1.65], [1.8, 1.5], [0.35, 1.75], [0.55, 1.85]] as const) bush(i, u, v, 5);
    i.palm(1.72, 1.8, 26, 0.16);
  },
];

function bush(i: Iso, u: number, v: number, r: number): void {
  const [x, y] = i.p(u, v);
  const { ctx, d } = i;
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
}

export const houseArt = (level: number): Art => drawArt(2, 78, HOUSE_ART[level]!, 40 + level);

// --- Eau et nourriture ---------------------------------------------------------------------------

export const wellArt = (): Art =>
  drawArt(1, 40, (i) => {
    yard(i, 1);
    const { ctx } = i;
    const [x, y] = i.p(0.5, 0.52);
    i.shadow(0.25, 0.25, 0.5, 0.5, 14);
    const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
    g.addColorStop(0, shade(C.limestone, 0.1));
    g.addColorStop(1, shade(C.limestone, -0.4));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 6.5, 0, 0, Math.PI);
    ctx.lineTo(x - 13, y - 9);
    ctx.ellipse(x, y - 9, 13, 6.5, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = alpha('#5c4632', 0.4);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y - 4.5, 13, 6.5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = shade(C.limestone, 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y - 9, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.waterDeep;
    ctx.beginPath();
    ctx.ellipse(x, y - 8.6, 9, 4.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(C.foam, 0.7);
    ctx.fillRect(x - 5, y - 9, 4, 0.9);
    // Chadouf : balancier, contrepoids et seau.
    i.line([[x - 14, y + 1], [x - 12, y - 24]], C.wood, 2.4);
    i.line([[x - 22, y - 17], [x + 3, y - 30]], C.woodDark, 1.8);
    i.line([[x + 3, y - 30], [x + 2, y - 14]], '#d9c08c', 0.7);
    ctx.fillStyle = '#8c6a44';
    ctx.beginPath();
    ctx.arc(x - 22, y - 16, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.clay;
    ctx.fillRect(x, y - 15, 4, 4);
  }, 3);

/** Étapes d'un champ : 0 à 4 pour la pousse, 5 pour la terre nue, 6 sous l'eau. */
export const FARM_BARE = 5;
export const FARM_FLOODED = 6;

export const farmArt = (stage: number): Art =>
  drawArt(3, 46, (i) => {
    const { ctx, d } = i;
    const flooded = stage === FARM_FLOODED;
    const soil = flooded ? '#4d6a63' : '#5b4631';
    i.slab(0.04, 0.04, 2.92, 2.92, 0, alpha(flooded ? '#6b6a4b' : '#7b6243', flooded ? 0.65 : 0.95));
    const plots: [number, number, number, number][] = [
      [0.12, 1.12, 1.32, 1.76], [1.56, 1.12, 1.32, 1.76], [1.2, 0.12, 1.68, 0.88],
    ];
    for (const [u, v, du, dv] of plots) {
      i.slab(u, v, du, dv, 0, alpha(soil, flooded ? 0.6 : 1), alpha('#3d2c1e', 0.35));
      const rows = Math.round(dv / 0.11);
      for (let r = 0; r < rows; r++) {
        const vv = v + 0.06 + (r * (dv - 0.1)) / rows;
        if (!flooded) i.line([i.p(u + 0.04, vv), i.p(u + du - 0.04, vv)], r % 2 ? 'rgba(35,22,14,.35)' : 'rgba(170,135,95,.28)', 1);
        if (stage >= 1 && stage <= 4) crops(i, u, vv, du, stage);
      }
      if (flooded) {
        for (let k = 0; k < 7; k++) {
          const [x, y] = i.p(d.range(u + 0.1, u + du - 0.3), d.range(v + 0.1, v + dv - 0.1));
          i.line([[x, y], [x + d.range(5, 11), y]], alpha(C.foam, 0.35), 0.8);
        }
      }
    }
    // Rigole d'irrigation.
    i.slab(1.46, 1.08, 0.08, 1.84, 0, alpha(C.water, 0.85));
    i.slab(0.1, 1.02, 2.8, 0.08, 0, alpha(C.water, 0.85));
    // Cabane des paysans.
    i.shadow(0.2, 0.2, 0.75, 0.65, 18);
    i.box(0.2, 0.2, 0, 0.75, 0.65, 18, { wall: C.mud, bricks: true, parapet: 2, top: '#c6a266' });
    i.door('left', 0.2, 0.85, 0, 8, 7, 11);
    ctx.lineWidth = 1;
    if (stage === 4) for (const [u, v] of [[1.02, 0.35], [1.06, 0.62]] as const) i.sack(u, v, 0, 6, C.straw, C.wheat);
    void ctx;
  }, 11, 8);

function crops(i: Iso, u: number, v: number, du: number, stage: number): void {
  const { ctx, d } = i;
  const height = [0, 2.5, 5, 8, 10][stage]!;
  const base = ['', '#7fa044', '#6f9a3a', '#a7a33f', C.wheat][stage]!;
  for (let k = 0; k < du * 15; k++) {
    const [x, y] = i.p(u + 0.05 + d.next() * (du - 0.1), v + d.range(-0.02, 0.02));
    const h = height * d.range(0.75, 1.15);
    ctx.strokeStyle = mix(base, stage === 4 ? '#f4d98a' : '#c5cf72', d.next() * 0.55);
    ctx.lineWidth = stage >= 3 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + d.range(-1, 1.4), y - h);
    ctx.stroke();
    if (stage >= 3) {
      ctx.fillStyle = stage === 4 ? '#f0cc6a' : '#c9bd58';
      ctx.fillRect(x - 0.4, y - h - 1.6, 1.5, 2.2);
    }
  }
}

/** Silo en pain de sucre. */
function silo(i: Iso, u: number, v: number, r: number, h: number, color: string): void {
  const [x, y] = i.p(u, v);
  const { ctx } = i;
  ctx.fillStyle = 'rgba(38,24,30,.22)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.7, y - 1, r * 1.15, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, shade(color, 0.12));
  g.addColorStop(0.35, shade(color, 0.3));
  g.addColorStop(1, shade(color, -0.38));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r, y - h * 0.62, x - r * 0.62, y - h, x, y - h);
  ctx.bezierCurveTo(x + r * 0.62, y - h, x + r, y - h * 0.62, x + r, y);
  ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(shade(color, -0.6), 0.6);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x - 3, y - h * 0.62, 6, 5.5);
  ctx.fillStyle = alpha('#fff3d6', 0.5);
  ctx.fillRect(x - 3, y - h * 0.62, 6, 0.9);
}

export const granaryArt = (): Art =>
  drawArt(3, 66, (i) => {
    yard(i, 3, '#c7a56c', 0.8);
    i.shadow(0.1, 0.1, 2.75, 2.75, 14, 0.18);
    // Mur d'enceinte bas, puis plateforme.
    i.box(0.1, 0.1, 0, 2.8, 0.16, 15, { wall: C.mudbrick, bricks: true });
    i.box(0.1, 0.26, 0, 0.16, 2.6, 15, { wall: C.mudbrick, bricks: true });
    i.box(0.4, 0.4, 0, 2.1, 2.05, 6, { wall: shade(C.mudbrick, 0.1), top: '#d3b27a', bricks: true });
    const color = '#d9bd8b';
    silo(i, 0.82, 0.72, 15, 47, color);
    silo(i, 1.62, 0.78, 15, 47, color);
    silo(i, 0.82, 1.62, 15, 47, color);
    silo(i, 1.68, 1.72, 16, 50, color);
    steps(i, 2.5, 1.15, 0.3, 0.5, 6, 3, C.mudbrick);
    for (const [u, v, s] of [[2.55, 2.1, 8], [2.72, 2.3, 7], [2.4, 2.45, 8], [2.2, 2.66, 7]] as const) i.sack(u, v, 0, s, '#dcc391', C.wheat);
    i.jar(0.6, 2.72, 0, 9);
    i.jar(0.86, 2.78, 0, 8, '#9c5230');
  }, 21);

export const marketArt = (): Art =>
  drawArt(2, 54, (i) => {
    yard(i, 2, '#cbb07c', 0.85);
    i.shadow(0.15, 0.15, 1.6, 0.6, 26);
    i.box(0.12, 0.12, 0, 1.7, 0.45, 27, { wall: C.plaster, top: '#e6d3ab', parapet: 2.6 });
    i.onLeft(0.12, 0.57, 0, (c) => {
      c.fillStyle = alpha(C.teal, 0.9);
      c.fillRect(0, -24, 54, 2.4);
    });
    // Étals : tables chargées sous des toiles rayées.
    const stall = (u: number, v: number, du: number, color: string, goods: string[]): void => {
      i.box(u + 0.04, v + 0.2, 0, du - 0.08, 0.26, 8, { wall: C.wood, top: '#a77a46' });
      goods.forEach((g, k) => {
        const [x, y] = i.p(u + 0.13 + (k * (du - 0.2)) / goods.length, v + 0.33, 8);
        for (let n = 0; n < 5; n++) {
          i.ctx.fillStyle = shade(g, i.d.range(-0.15, 0.25));
          i.ctx.beginPath();
          i.ctx.arc(x + i.d.range(-2.5, 3.5), y - i.d.range(0, 3), 2, 0, Math.PI * 2);
          i.ctx.fill();
        }
      });
      i.awning(u, v, du, 0.5, 23, 17, color);
    };
    stall(0.15, 0.68, 0.78, C.red, [C.wheat, '#7f9c3d', C.clay]);
    stall(1.05, 0.68, 0.78, C.blue, [C.straw, C.ochre, '#a8542a']);
    stall(0.55, 1.36, 0.85, C.ochre, ['#7f9c3d', C.wheat, C.red]);
    i.jar(0.25, 1.62, 0, 8);
    i.jar(0.4, 1.76, 0, 7, C.teal);
    i.sack(1.66, 1.58, 0, 6, '#dcc391', C.wheat);
    i.sack(1.8, 1.42, 0, 6, '#dcc391', C.straw);
  }, 33);
