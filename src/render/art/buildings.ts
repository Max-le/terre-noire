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

/** Dessins différents pour un même niveau, pour éviter les rues monotones. */
export const HOUSE_VARIANTS = 3;

interface Kit {
  wall: string;
  roof?: string;
  bricks?: boolean;
  /** Hauteurs du volume haut et du volume bas. */
  high: number;
  low: number;
  door: string;
  shutter?: string;
  /** Bandes peintes sous le toit. */
  bands?: readonly string[];
  awning?: string;
}

function bands(i: Iso, side: 'left' | 'right', u: number, v: number, z: number, len: number, colors: readonly string[]): void {
  const paint = (c: CanvasRenderingContext2D): void => {
    colors.forEach((color, k) => {
      c.fillStyle = alpha(side === 'left' ? color : shade(color, -0.3), 0.9);
      c.fillRect(0, -z + k * 2.6, len, 2);
    });
  };
  if (side === 'left') i.onLeft(u, v, 0, paint);
  else i.onRight(u, v, 0, paint);
}

/** Maison en deux volumes, dans l'une de trois dispositions. */
function dwelling(i: Iso, k: Kit, v: number): void {
  const wall = v === 1 ? shade(k.wall, 0.05) : v === 2 ? shade(k.wall, -0.05) : k.wall;
  const box = (u: number, w: number, z: number, du: number, dv: number, h: number): void =>
    i.box(u, w, z, du, dv, h, { wall, top: k.roof, bricks: k.bricks, parapet: 3 });
  const glass = k.shutter ?? '#38241a';
  i.shadow(0.18, 0.18, 1.6, 1.45, k.high, 0.22);
  if (v === 0) {
    box(0.18, 0.18, 0, 0.84, 1.45, k.high);
    i.beams('left', 0.18, 1.63, k.high - 4, 3, 23);
    i.window('left', 0.18, 1.63, 0, 6, k.high * 0.55, 4, 5.5, glass);
    i.window('left', 0.18, 1.63, 0, 17, k.high * 0.55, 4, 5.5, glass);
    box(1.02, 0.18, 0, 0.76, 1.45, k.low);
    i.beams('right', 1.78, 1.63, k.low - 4, 4, 42);
    i.door('left', 1.02, 1.63, 0, 7, 8, 13.5, k.door);
    i.window('right', 1.78, 1.63, 0, 9, 9.5, 4, 4.6, glass);
    i.window('right', 1.78, 1.63, 0, 29, 9.5, 4, 4.6, glass);
    if (k.bands) {
      bands(i, 'left', 0.18, 1.63, k.high - 7, 27, k.bands);
      bands(i, 'right', 1.78, 1.63, k.low - 7, 46, k.bands);
    }
    if (k.awning) i.awning(1.14, 0.34, 0.54, 0.8, k.low + 14, k.low + 10, k.awning, k.low - 1);
    else i.sack(1.45, 0.9, k.low, 4);
    i.jar(0.28, 1.82, 0, 7);
    i.jar(0.5, 1.9, 0, 5.5, '#9c5230');
  } else if (v === 1) {
    box(0.18, 0.18, 0, 1.6, 0.8, k.high);
    i.beams('right', 1.78, 0.98, k.high - 4, 3, 22);
    i.window('right', 1.78, 0.98, 0, 9, k.high * 0.5, 4, 5.5, glass);
    box(0.18, 0.98, 0, 1.6, 0.66, k.low);
    i.beams('left', 0.18, 1.64, k.low - 4, 3, 48);
    for (const s of [8, 22, 40]) i.window('left', 0.18, 0.98, k.low, s, (k.high - k.low) * 0.3, 4, Math.max(3.4, (k.high - k.low) * 0.36), glass);
    i.door('left', 0.18, 1.64, 0, 30, 8, 13.5, k.door);
    i.window('left', 0.18, 1.64, 0, 11, 9, 4, 5, glass);
    if (k.bands) {
      bands(i, 'left', 0.18, 1.64, k.low - 7, 51, k.bands);
      bands(i, 'right', 1.78, 0.98, k.high - 7, 25, k.bands);
    }
    if (k.awning) i.awning(0.26, 1.02, 0.62, 0.5, k.low + 13, k.low + 9, k.awning, k.low - 1);
    i.jar(1.5, 1.28, k.low, 5, '#9c5230');
    i.jar(1.88, 1.2, 0, 6.5);
    i.jar(1.9, 1.38, 0, 5, '#9c5230');
    i.sack(0.3, 1.86, 0, 5.5);
  } else {
    box(0.18, 0.18, 0, 1.6, 1.45, k.low);
    i.beams('left', 0.18, 1.63, k.low - 4, 3, 48);
    i.door('left', 0.18, 1.63, 0, 10, 8, 13.5, k.door);
    i.window('left', 0.18, 1.63, 0, 27, 9, 4, 5, glass);
    i.window('left', 0.18, 1.63, 0, 40, 9, 4, 5, glass);
    i.window('right', 1.78, 1.63, 0, 12, 9, 4, 5, glass);
    i.window('right', 1.78, 1.63, 0, 32, 9, 4, 5, glass);
    if (k.bands) {
      bands(i, 'left', 0.18, 1.63, k.low - 7, 51, k.bands);
      bands(i, 'right', 1.78, 1.63, k.low - 7, 46, k.bands);
    }
    box(0.88, 0.18, k.low, 0.9, 0.78, k.high - k.low + 5);
    i.window('left', 0.88, 0.96, k.low, 6, 5, 4, 5, glass);
    i.window('left', 0.88, 0.96, k.low, 18, 5, 4, 5, glass);
    i.window('right', 1.78, 0.96, k.low, 10, 5, 4, 5, glass);
    if (k.awning) i.awning(0.26, 0.9, 0.56, 0.6, k.low + 14, k.low + 10, k.awning, k.low - 1);
    else {
      // Linge au soleil.
      i.line([i.p(0.3, 1.3, k.low + 11), i.p(0.8, 0.45, k.low + 12)], '#6d4a2c', 0.8);
      for (let n = 0; n < 4; n++) {
        const [x, y] = i.p(0.36 + n * 0.11, 1.2 - n * 0.19, k.low + 11);
        i.ctx.fillStyle = ['#f3e6c8', C.red, '#e9d9b0', C.teal][n]!;
        i.ctx.fillRect(x - 2, y, 4, 6);
      }
    }
    i.jar(1.5, 1.35, k.low, 5.4);
    i.jar(0.3, 1.86, 0, 7, '#9c5230');
  }
}

type HouseArtist = (i: Iso, v: number) => void;

const HOUSE_ART: HouseArtist[] = [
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
  (i, v) => {
    yard(i, 2);
    const [u, w, du, dv] = [[0.45, 0.45, 1.05, 1.05], [0.35, 0.5, 1.25, 0.9], [0.5, 0.35, 0.95, 1.2]][v]! as [number, number, number, number];
    i.shadow(u, w, du, dv, 20);
    const wall = ['#b59a4e', '#ab9350', '#bfa257'][v]!;
    i.box(u, w, 0, du, dv, 15, { wall, top: '#c9ad5c' });
    const { ctx } = i;
    const rods = (len: number) => (c: CanvasRenderingContext2D): void => {
      for (let x = 1; x < len; x += 2.1) {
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
      c.lineTo(len, -10);
      c.stroke();
    };
    i.onLeft(u, w + dv, 0, rods(du * 32));
    i.onRight(u + du, w + dv, 0, rods(dv * 32));
    // Toit de palmes en désordre.
    for (let k = 0; k < 46; k++) {
      const [x, y] = i.p(i.d.range(u - 0.1, u + du + 0.1), i.d.range(w - 0.1, w + dv + 0.1), i.d.range(15, 20));
      ctx.strokeStyle = mix('#8a8a3c', '#d9bd6a', i.d.next());
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + i.d.range(-9, 9), y + i.d.range(-1, 4.5));
      ctx.stroke();
    }
    i.door('left', u, w + dv, 0, 10 + v * 3, 7, 11, '#6e5a2a', '#33261a');
    i.jar(1.72, 1.35, 0, 6);
    if (v === 1) i.sack(0.3, 1.7, 0, 5);
    if (v === 2) i.jar(1.6, 1.62, 0, 5, '#9c5230');
  },
  // 2. Hutte de torchis
  (i, v) => {
    yard(i, 2);
    const wall = [C.mud, '#9f7146', '#b28350'][v]!;
    const [du, dv] = [[1.25, 1.2], [1.4, 0.95], [1.05, 1.35]][v]! as [number, number];
    i.shadow(0.3, 0.3, du, dv, 24);
    i.box(0.3, 0.3, 0, du, dv, 21, { wall, top: '#b98f58', parapet: 2 });
    i.beams('left', 0.3, 0.3 + dv, 18, 4, du * 32 - 4);
    i.beams('right', 0.3 + du, 0.3 + dv, 18, 4, dv * 32 - 4);
    i.door('left', 0.3, 0.3 + dv, 0, du * 16 - 5 + v * 3, 8, 13);
    i.window('right', 0.3 + du, 0.3 + dv, 0, dv * 16, 9, 4, 4);
    for (let k = 0; k < 16; k++) {
      const [x, y] = i.p(i.d.range(0.45, 0.15 + du), i.d.range(0.45, 0.15 + dv), 20);
      i.line([[x, y], [x + i.d.range(-7, 7), y + i.d.range(-1, 2)]], alpha('#dcc27a', 0.8), 1);
    }
    if (v === 1) i.box(0.35, 1.4, 0, 0.6, 0.36, 10, { wall: '#b59a4e', top: '#c9ad5c' });
    if (v === 2) i.jar(1.5, 1.1, 0, 7, '#9c5230');
    i.jar(0.26, 1.82, 0, 6);
    i.jar(1.72, 1.62, 0, 5, '#9c5230');
  },
  // 3. Maison de briques
  (i, v) => {
    yard(i, 2);
    dwelling(i, { wall: C.mudbrick, bricks: true, high: 31, low: 21, door: C.wood }, v);
  },
  // 4. Maison blanchie
  (i, v) => {
    yard(i, 2, '#cdb083', 0.6);
    const accent = [C.red, C.blue, C.ochre][v]!;
    dwelling(i, { wall: C.plaster, roof: '#e6d3ab', high: 35, low: 23, door: accent, shutter: C.blue, awning: accent }, v);
  },
  // 5. Maison à étage
  (i, v) => {
    yard(i, 2, '#cdb083', 0.65);
    const accent = [C.blue, C.red, C.teal][v]!;
    dwelling(i, { wall: C.lime, roof: '#ead9b4', high: 46, low: 27, door: accent, shutter: C.blue, awning: accent, bands: [C.ochre, accent] }, v);
    if (v === 1) i.palm(0.12, 1.9, 24, -0.1);
  },
  // 6. Belle demeure
  (i, v) => {
    yard(i, 2, '#cbb98f', 0.8);
    i.shadow(0.1, 0.1, 1.75, 1.7, 54);
    const accent = [C.teal, C.red, C.blue][v]!;
    if (v !== 1) i.palm(0.35, 1.72, 34, -0.1);
    i.box(0.1, 0.1, 0, 1.75, 1.45, 30, { wall: C.lime, top: '#ead9b4', parapet: 3.4 });
    const tu = v === 2 ? 0.55 : 0.1;
    i.box(tu, 0.1, 30, 1.2, 1, 24, { wall: '#fbf4e2', top: '#eddcb8', parapet: 3.4 });
    for (const [u, w, z, len] of [[0.1, 1.55, 27, 56], [tu, 1.1, 51, 38]] as const) {
      i.onLeft(u, w, z, (c) => {
        for (let x = 0; x < len - 3; x += 5) {
          c.fillStyle = [C.red, C.blue, C.ochre, C.teal][((x / 5) + v) % 4]!;
          c.fillRect(x + 1, -2, 3.4, 2.8);
        }
      });
    }
    i.door('left', 0.1, 1.55, 0, 30, 10, 17, C.gold, '#3a2417');
    for (const s of [8, 18, 46]) i.window('left', 0.1, 1.55, 0, s, 11, 4, 7, C.blue);
    for (const s of [8, 22]) i.window('left', tu, 1.1, 30, s, 8, 5, 8, C.blue);
    for (const s of [10, 24, 38]) i.window('right', 1.85, 1.55, 0, s, 11, 4, 7, C.blue);
    i.window('right', tu + 1.2, 1.1, 30, 13, 8, 5, 8, C.blue);
    if (v === 2) i.awning(0.14, 0.25, 0.36, 0.8, 47, 42, accent, 29);
    else i.awning(1.34, 0.25, 0.42, 0.85, 47, 42, accent, 29);
    i.jar(1.5, 1.78, 0, 7, C.teal);
    i.jar(1.68, 1.72, 0, 6, C.clay);
    if (v === 1) {
      bush(i, 0.3, 1.78, 5);
      bush(i, 0.55, 1.86, 4.4);
      bush(i, 1.2, 1.84, 4.8);
    }
  },
  // 7. Villa
  (i, v) => {
    yard(i, 2, '#a9a765', 0.75);
    const accent = [C.blue, C.red, C.teal][v]!;
    const pillar = [C.red, C.teal, C.blue][v]!;
    i.shadow(0.05, 0.05, 1.85, 1.35, 60);
    i.palm(0.2, 1.2, 40, -0.12);
    i.box(0.08, 0.08, 0, 1.84, 1.05, 34, { wall: '#fbf4e2', top: '#eddcb8', parapet: 3.6 });
    const tu = [0.3, 0.62, 0.12][v]!;
    i.box(tu, 0.12, 34, 1.15, 0.78, 25, { wall: '#fffaf0', top: '#f1e2c0', parapet: 3.6 });
    i.onLeft(0.08, 1.13, 0, (c) => {
      c.fillStyle = accent;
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
      i.ctx.fillStyle = pillar;
      i.ctx.fillRect(x - 1.6, y - 25, 3.2, 25);
      i.ctx.fillStyle = 'rgba(255,240,210,.35)';
      i.ctx.fillRect(x - 1.6, y - 25, 1.1, 25);
      i.ctx.fillStyle = C.gold;
      i.ctx.fillRect(x - 2.4, y - 27, 4.8, 2.6);
    }
    i.door('left', 0.08, 1.13, 0, 25, 11, 19, C.gold, '#3a2417');
    for (const s of [10, 22]) i.window('left', tu, 0.9, 34, s, 9, 5, 8, C.blue);
    for (const s of [9, 21]) i.window('right', 1.92, 1.13, 0, s, 13, 4, 8, C.blue);
    if (v !== 1) i.awning(1.5, 0.2, 0.36, 0.62, 52, 47, accent, 33);
    else i.awning(0.14, 0.2, 0.36, 0.62, 52, 47, accent, 33);
    // Bassin et jardin.
    i.slab(0.75, 1.55, 0.6, 0.32, 0.6, '#d9cba6', alpha('#6b4a2c', 0.6));
    i.slab(0.8, 1.59, 0.5, 0.24, 0.6, C.water);
    i.line([i.p(0.88, 1.7, 0.6), i.p(1.1, 1.7, 0.6)], alpha(C.foam, 0.8), 0.8);
    for (const [u, w] of [[1.6, 1.65], [1.8, 1.5], [0.35, 1.75], [0.55, 1.85]] as const) bush(i, u, w, 5);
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

export const houseArt = (level: number, variant = 0): Art => drawArt(2, 78, (i) => HOUSE_ART[level]!(i, variant), 40 + level + variant * 17);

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
    i.jar(0.6, 2.72, 0, 9);
    i.jar(0.86, 2.78, 0, 8, '#9c5230');
  }, 21);

/** Sacs devant le grenier, de plus en plus nombreux (1 à 3). */
export const grainPileArt = (level: number): Art =>
  drawArt(3, 66, (i) => {
    const spots = [[2.55, 2.1, 8], [2.72, 2.3, 7], [2.4, 2.45, 8], [2.2, 2.66, 7], [2.62, 1.85, 8], [1.95, 2.72, 8], [2.74, 2.05, 7], [1.7, 2.78, 7], [2.3, 2.3, 7]] as const;
    for (const [u, v, s] of spots.slice(0, level * 3)) i.sack(u, v, 0, s, '#dcc391', C.wheat);
    if (level === 3) i.sack(2.5, 2.24, 8, 7, '#dcc391', C.wheat);
  }, 22);

/** Gerbes devant une ferme dont la récolte attend. */
export const sheafArt = (): Art =>
  drawArt(3, 40, (i) => {
    for (const [u, v, h] of [[1.05, 0.95, 13], [1.25, 0.72, 11], [0.8, 1.02, 12], [1.45, 0.98, 10]] as const) {
      const [x, y] = i.p(u, v);
      i.ctx.fillStyle = 'rgba(38,24,30,.24)';
      i.ctx.beginPath();
      i.ctx.ellipse(x + 2, y, h * 0.6, h * 0.24, 0, 0, Math.PI * 2);
      i.ctx.fill();
      for (let k = 0; k < 16; k++) {
        const t = k / 15 - 0.5;
        i.line([[x + t * h * 0.7, y], [x + t * h * 1.1 + i.d.range(-1, 1), y - h * i.d.range(0.85, 1.1)]], mix('#c9962f', '#f4d98a', i.d.next()), 1.2);
      }
      i.line([[x - h * 0.34, y - h * 0.45], [x + h * 0.34, y - h * 0.45]], '#8a5a2a', 1.4);
    }
  }, 23, 8);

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
