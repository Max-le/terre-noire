import { RES, makeCanvas, shade, type Art } from './iso';

type Ctx = CanvasRenderingContext2D;

/** Feuille vierge dont le point (0, 0) est au sol, entre les pattes. L'animal regarde vers la droite. */
function sheet(w: number, h: number, x: number, y: number, draw: (c: Ctx) => void): Art {
  const [canvas, ctx] = makeCanvas(w * RES, h * RES);
  ctx.scale(RES, RES);
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  return { canvas, ax: x, ay: y };
}

const oval = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string, turn = 0): void => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fill();
};
/** Trait courbe passant près du point `mx`, `my`. */
const curve = (c: Ctx, x0: number, y0: number, mx: number, my: number, x1: number, y1: number, w: number, color: string): void => {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx, my, x1, y1);
  c.stroke();
};
const shape = (c: Ctx, color: string, points: readonly (readonly [number, number])[]): void => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};
const SHADOW = 'rgba(38,24,30,.26)';

// --- Chats ---------------------------------------------------------------------------------------

export const CAT_FRAMES = 4;
export const CAT_COATS = 3;
const COATS = ['#231c20', '#bd8745', '#94795a'] as const;

/** Chat assis qui balance la queue. Les gardiens des greniers. */
export const catArt = (coat: number, frame: number): Art =>
  sheet(24, 18, 12, 15, (c) => {
    const fur = COATS[coat]!;
    const lift = [0, 1.1, 2, 1.1][frame]!;
    oval(c, 0.2, 0.1, 5, 1.6, SHADOW);
    curve(c, -2.4, -0.9, -7, -0.4, -6.6, -3.2 - lift, 1.4, fur);
    oval(c, -0.9, -2.3, 3, 2.5, fur);
    shape(c, fur, [[-1.6, -4.2], [0.1, -7], [2.3, -6.4], [2.7, -0.2], [0.8, -0.2]]);
    shape(c, shade(fur, 0.16), [[1.5, -6], [2.3, -6.2], [2.7, -0.2], [1.9, -0.2]]);
    oval(c, 1.5, -7.9, 2.2, 1.9, fur);
    shape(c, fur, [[-0.4, -8.4], [0, -11], [1.3, -9.4]]);
    shape(c, fur, [[1.9, -9.5], [3, -11], [3.4, -8.3]]);
    c.fillStyle = '#f0c85a';
    c.fillRect(2.3, -8.5, 0.9, 0.7);
    // Le chat noir porte le collier du temple.
    if (coat === 0) curve(c, -0.1, -5.9, 1.1, -5.1, 2.4, -5.8, 0.9, '#e3b44a');
  });

// --- Gazelles ------------------------------------------------------------------------------------

/** Images : 0 debout, 1 et 2 en train de brouter, 3 à 6 en marche. */
export const GAZELLE_FRAMES = 7;

export const gazelleArt = (frame: number): Art =>
  sheet(38, 32, 17, 28, (c) => {
    const coat = '#c78c50';
    const dark = shade(coat, -0.32);
    const belly = '#f3e7cf';
    const grazing = frame === 1 || frame === 2;
    const step = frame >= 3 ? Math.sin(((frame - 3) / 4) * Math.PI * 2) * 2.6 : 0;
    oval(c, 0.5, 0.2, 8.6, 2.3, SHADOW);
    for (const [x, s, color] of [[-4.2, -step, dark], [3.6, step, dark], [-5.6, step, coat], [4.8, -step, coat]] as const) {
      curve(c, x, -7.6, x + s * 0.2 + 0.5, -4, x + s, -0.1, 1.15, color);
    }
    oval(c, -0.4, -9.2, 7, 3.2, coat);
    oval(c, -0.2, -7.5, 5.4, 1.5, belly);
    curve(c, -5, -8.2, 0, -7.3, 4.8, -8.8, 0.9, '#6b4326');
    oval(c, -6.6, -9.4, 1.5, 2, belly);
    curve(c, -7, -10.6, -8.8, -9.8, -8.2, -8, 1, '#3a2618');
    // Encolure et tête : levées, ou au ras du sol.
    const [hx, hy] = grazing ? [11.6, frame === 1 ? -2.6 : -3.3] : [9.4, -17.4];
    curve(c, 4.6, -10.2, grazing ? 9.4 : 7, grazing ? -9 : -12, hx - 0.8, hy + 0.4, 3, coat);
    oval(c, hx + 0.5, hy, 2.5, 1.5, coat, grazing ? 1.1 : 0.32);
    oval(c, hx + (grazing ? 1.4 : 2.3), hy + (grazing ? 1.5 : 0.8), 1, 0.8, belly);
    const back = grazing ? 1 : -1;
    curve(c, hx - 0.6, hy - 1.2, hx - 2 * (grazing ? 0.2 : 1), hy - 4.6, hx + (grazing ? 2.2 : 0.3), hy - 7, 0.95, '#2c2020');
    curve(c, hx + 0.3, hy - 1.2, hx - 0.8 * (grazing ? 0.2 : 1), hy - 4.4, hx + (grazing ? 3.2 : 1.5), hy - 6.6, 0.8, '#43302a');
    curve(c, hx - 1.4, hy - 0.8, hx - 2.8, hy - 1.4 * -back, hx - 3.4, hy - 1.9 * -back, 1.1, dark);
    c.fillStyle = '#1d1418';
    c.fillRect(hx + 0.6, hy - 0.8, 0.9, 0.9);
  });

// --- Ibis au sol ---------------------------------------------------------------------------------

export const WADER_FRAMES = 4;

/** Ibis sacré qui fouille la vase : corps blanc, tête et plumes noires. */
export const waderArt = (frame: number): Art =>
  sheet(26, 22, 11, 19, (c) => {
    const dip = [0, 0.25, 1, 0.6][frame]!;
    const ink = '#221a1c';
    oval(c, 0.4, 0.1, 5, 1.5, SHADOW);
    curve(c, -0.8, -5.4, -0.2, -2.6, -1, 0, 0.8, ink);
    curve(c, 1, -5.4, 1.6, -2.6, 1.2, 0, 0.8, ink);
    oval(c, -0.2, -7.4 + dip * 0.5, 4.9, 2.5, '#fbf7ee', 0.12 + dip * 0.22);
    oval(c, -4.6, -6.9 + dip * 0.2, 2, 1.2, ink, 0.3);
    oval(c, -1, -6.6 + dip * 0.5, 3.4, 1.4, '#ddd5c6', 0.1);
    const hx = 5.4 + dip * 1.8;
    const hy = -12.4 + dip * 8.6;
    curve(c, 3.6, -8 + dip, 5.4 + dip * 2.2, -9.2 + dip * 2.4, hx, hy, 1.4, ink);
    oval(c, hx, hy, 1.4, 1.2, ink);
    curve(c, hx + 0.8, hy, hx + 3.6 - dip * 1.4, hy + 0.2 + dip * 1.4, hx + 4 - dip * 2, hy + 2.6 + dip * 0.6, 0.9, ink);
  });

// --- Crocodile -----------------------------------------------------------------------------------

/** Crocodile à fleur d'eau : on ne voit que le museau, les yeux et la crête du dos. */
export const crocArt = (): Art =>
  sheet(52, 22, 25, 14, (c) => {
    const hide = '#5b6440';
    oval(c, 0, 0.6, 22, 4, 'rgba(207,230,220,.42)');
    c.fillStyle = shade(hide, -0.18);
    c.beginPath();
    c.moveTo(-21, 0.6);
    c.quadraticCurveTo(-12, -2.6, -2, -3);
    c.quadraticCurveTo(6, -3, 9, -1.6);
    c.lineTo(9, 1);
    c.closePath();
    c.fill();
    for (let i = 0; i < 9; i++) {
      const x = -17 + i * 2.7;
      const h = 1.1 + Math.sin((i / 8) * Math.PI) * 1.3;
      shape(c, shade(hide, 0.12), [[x - 1.1, -1.4 - h * 0.7], [x + 0.2, -2 - h * 1.25], [x + 1.3, -1.4 - h * 0.7]]);
    }
    oval(c, 11.4, -0.7, 3.4, 2.4, hide);
    shape(c, hide, [[12, -2.4], [21, -1.1], [21.6, 0.4], [12, 1]]);
    oval(c, 10.8, -3.1, 1.3, 1.1, shade(hide, 0.18));
    oval(c, 20.6, -1.1, 1, 0.8, shade(hide, 0.1));
    c.fillStyle = '#e6c24d';
    c.fillRect(10.9, -3.5, 0.9, 0.8);
    c.strokeStyle = 'rgba(232,244,236,.6)';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-23, 1.6);
    c.quadraticCurveTo(0, 4.4, 23, 1.2);
    c.stroke();
  });

// --- Images des rencontres -----------------------------------------------------------------------

/** Veau tacheté, une lune blanche au front. */
export const calfArt = (): Art =>
  sheet(48, 40, 22, 36, (c) => {
    const coat = '#8a5436';
    const dark = shade(coat, -0.3);
    const patch = '#f4ead6';
    oval(c, 0.6, 0.2, 13, 3, SHADOW);
    for (const [x, color] of [[-7.4, dark], [5.6, dark], [-9, coat], [7.2, coat]] as const) {
      curve(c, x, -10, x + 0.6, -5, x, -0.6, 2.5, color);
      curve(c, x, -0.9, x + 0.4, -0.7, x + 0.7, -0.5, 2.6, '#2b1d1a');
    }
    oval(c, -0.6, -14.2, 11, 5.8, coat);
    oval(c, -4.6, -15.4, 4.4, 3.4, patch, 0.2);
    oval(c, 4.6, -12.4, 3, 2.3, patch, -0.3);
    curve(c, -11, -16.4, -14.8, -12, -13, -6.6, 1.3, dark);
    oval(c, -12.9, -5.9, 1.2, 1.9, '#2b1d1a');
    curve(c, 7.6, -16.4, 11, -20, 12.6, -22.4, 6.4, coat);
    oval(c, 14.6, -24.2, 5.2, 4, coat, 0.42);
    oval(c, 18.2, -22.4, 2.7, 2.2, shade(patch, -0.1), 0.42);
    oval(c, 9.4, -27, 3.4, 1.5, dark, -0.5);
    oval(c, 14.6, -29, 1.3, 2.8, dark, -0.2);
    curve(c, 11.6, -28, 11.2, -30, 12.4, -31, 1.4, '#e6d6b0');
    // La lune : un croissant clair, creusé par la couleur du front.
    oval(c, 14, -25.8, 1.9, 1.9, '#fffaf0');
    oval(c, 14.9, -26.3, 1.5, 1.6, coat);
    oval(c, 16.4, -24.8, 0.8, 0.9, '#1d1418');
    // Guirlande de fête au cou.
    curve(c, 6.4, -19.6, 9.4, -13.4, 13.6, -19.4, 1.8, '#b0432c');
    for (const [x, y] of [[7.4, -17.2], [9.6, -15.8], [12, -17]] as const) oval(c, x, y, 1, 1, '#e8bd4c');
  });

/** Nuée de sauterelles au-dessus des épis. */
export const swarmArt = (): Art =>
  sheet(96, 78, 48, 72, (c) => {
    for (let i = 0; i < 26; i++) {
      const x = -42 + i * 3.4;
      const h = 17 + ((i * 7) % 5) * 1.6;
      curve(c, x, 0, x + 0.6, -h * 0.5, x + 1.6, -h, 1, '#a88a34');
      for (let k = 0; k < 4; k++) oval(c, x + 1.6 + (k % 2 ? 0.9 : -0.7), -h - k * 1.9, 1, 1.7, k % 2 ? '#e2bb4e' : '#cfa23c', 0.3);
    }
    let seed = 41;
    const next = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 74; i++) {
      // Plus dense au cœur du nuage, qui penche vers la droite.
      const a = next() * Math.PI * 2;
      const r = Math.sqrt(next());
      const x = Math.cos(a) * r * 40;
      const y = -46 + Math.sin(a) * r * 17 - x * 0.12;
      const size = 0.8 + next() * 0.9;
      const lean = -0.5 + next() * 0.5;
      c.save();
      c.translate(x, y);
      c.rotate(lean);
      oval(c, 0, 0, 2.7 * size, 0.8 * size, next() < 0.5 ? '#5d4a22' : '#74602c');
      oval(c, 0.4 * size, -1.3 * size, 2 * size, 0.6 * size, 'rgba(236,222,170,.75)', -0.5);
      oval(c, 2.5 * size, -0.1, 0.8 * size, 0.8 * size, '#3a2c18');
      c.restore();
    }
  });
