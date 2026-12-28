import { RES, makeCanvas, shade, type Art } from './iso';

export const LABOR_FRAMES = 4;
export const JOBS = ['hoe', 'sickle', 'hammer', 'pull', 'idle', 'dance', 'whirl', 'harp'] as const;
export type Job = (typeof JOBS)[number];

type Ctx = CanvasRenderingContext2D;

const line = (c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void => {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
};

const blob = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string): void => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};

/** Danseuse : la robe et les bras balancent d'un côté puis de l'autre. */
function dancer(c: Ctx, frame: number, dress: string, sash: string): void {
  const sway = [-1, 0, 1, 0][frame]!;
  const skin = '#b5764a';
  blob(c, 0.6, 0.2, 5.6, 2, 'rgba(38,24,30,.28)');
  line(c, -1, -5, -1.6 + sway, -0.2, 1.7, shade(skin, -0.2));
  line(c, 1, -5, 1.8 + sway * 0.4, -0.2, 1.7, skin);
  c.fillStyle = dress;
  c.beginPath();
  c.moveTo(-2.2 + sway * 0.6, -17);
  c.lineTo(2.2 + sway * 0.6, -17);
  c.quadraticCurveTo(2 - sway * 1.2, -11, 4.4 + sway * 1.6, -3);
  c.lineTo(-4 + sway * 1.6, -3);
  c.quadraticCurveTo(-2 - sway * 1.2, -11, -2.2 + sway * 0.6, -17);
  c.fill();
  c.fillStyle = 'rgba(38,24,40,.14)';
  c.beginPath();
  c.moveTo(0.8 + sway * 0.6, -17);
  c.lineTo(2.2 + sway * 0.6, -17);
  c.quadraticCurveTo(2 - sway * 1.2, -11, 4.4 + sway * 1.6, -3);
  c.lineTo(1 + sway * 1.6, -3);
  c.fill();
  line(c, -2.4 - sway * 0.5, -10.4, 2.4 - sway * 0.5, -10, 1.5, sash);
  line(c, 2 - sway * 0.5, -10, 4.4 + sway * 2.4, -5, 1, sash);
  const x = sway * 0.9;
  line(c, x - 1.8, -16.4, x - 4.6 - sway, -20.5, 1.4, shade(skin, -0.12));
  line(c, x - 4.6 - sway, -20.5, x - 2.4 + sway * 1.4, -25.5, 1.3, shade(skin, -0.12));
  line(c, x + 1.8, -16.4, x + 4.8 - sway, -20, 1.4, skin);
  line(c, x + 4.8 - sway, -20, x + 3.4 + sway * 1.8, -25.2, 1.3, skin);
  c.fillStyle = '#231a18';
  c.beginPath();
  c.moveTo(x - 3, -21.4);
  c.quadraticCurveTo(x - 4 - sway * 1.4, -17, x - 3 - sway * 1.8, -14.4);
  c.lineTo(x - 0.4, -15.4);
  c.closePath();
  c.fill();
  blob(c, x + 0.2, -20.4, 2.6, 2.9, skin);
  c.fillStyle = '#231a18';
  c.beginPath();
  c.ellipse(x - 0.4, -21.2, 3, 2.7, -0.2, Math.PI * 0.86, Math.PI * 2.02);
  c.fill();
  line(c, x - 2.7, -22, x + 2.4, -22.4, 0.9, '#e6b74c');
}

/** Harpiste à genoux derrière sa grande harpe arquée. */
function harpist(c: Ctx, frame: number): void {
  const skin = '#8f5532';
  blob(c, 1.4, 0.2, 8.6, 2.4, 'rgba(38,24,30,.28)');
  blob(c, -2.6, -2.2, 4.8, 2.5, '#f3ead6');
  c.fillStyle = skin;
  c.beginPath();
  c.moveTo(-5.4, -3);
  c.lineTo(-0.6, -3);
  c.lineTo(0, -11.6);
  c.lineTo(-5, -11.6);
  c.closePath();
  c.fill();
  blob(c, -2, -14.6, 2.7, 2.9, skin);
  blob(c, -2.6, -15.5, 2.2, 1.3, 'rgba(255,235,205,.3)');
  c.strokeStyle = '#8a5a2e';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(1.6, -1);
  c.quadraticCurveTo(11.6, -3, 9.4, -19.6);
  c.stroke();
  blob(c, 2.8, -2, 3.4, 2.3, '#b0432c');
  c.strokeStyle = 'rgba(247,236,205,.9)';
  c.lineWidth = 0.5;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(1.8 + i * 0.8, -3.4);
    c.lineTo(9.4 - (i * i) * 0.02, -17.6 + i * 3);
    c.stroke();
  }
  const pluck = [0, 1.6, 0.6, 2.2][frame]!;
  line(c, -1, -10.6, 4.6, -7.4 - pluck, 1.6, skin);
  line(c, -1.6, -10.4, 5.4, -11.8 + pluck, 1.5, shade(skin, -0.14));
}

/** Ouvrier au travail ou artiste en fête, tourné vers la droite. Les pieds sont en (0, 0). */
export function laborerArt(job: Job, frame: number): Art {
  const [canvas, ctx] = makeCanvas(40 * RES, 36 * RES);
  ctx.scale(RES, RES);
  ctx.translate(18, 30);
  if (job === 'dance' || job === 'whirl' || job === 'harp') {
    if (job === 'harp') harpist(ctx, frame);
    else if (job === 'dance') dancer(ctx, frame, '#f7efdf', '#2f8a86');
    else dancer(ctx, frame, '#c9503a', '#e6b74c');
    return { canvas, ax: 18, ay: 30 };
  }
  const skin = job === 'hammer' ? '#a9683f' : job === 'idle' ? '#bb7a4c' : '#8f5532';
  const cloth = job === 'idle' ? '#dccba6' : '#f3ead6';
  const swing = [0, 0.55, 1, 0.4][frame]!;
  const lean = job === 'pull' ? 5 : job === 'idle' ? 0 : 1.5 + swing * 3.4;
  ctx.fillStyle = 'rgba(38,24,30,.28)';
  ctx.beginPath();
  ctx.ellipse(1.5, 0.2, 5.6, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  const step = job === 'pull' ? Math.sin((frame / LABOR_FRAMES) * Math.PI * 2) * 2.6 : 0;
  line(ctx, -1, -8.6, -2.6 - step, 0, 2, shade(skin, -0.25));
  line(ctx, 1, -8.6, 2.4 + step, 0, 2, skin);
  const hx = lean * 0.35;
  const sx = lean;
  const sy = -16 + lean * 0.5;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(hx - 2.6, -8);
  ctx.lineTo(hx + 2.6, -8);
  ctx.lineTo(sx + 3, sy);
  ctx.lineTo(sx - 3, sy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(hx - 2.8, -10);
  ctx.lineTo(hx + 2.8, -10);
  ctx.lineTo(3.4, -4.6);
  ctx.lineTo(-3.2, -4.6);
  ctx.closePath();
  ctx.fill();
  const headX = sx + 1;
  const headY = sy - 3.6;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 2.8, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a18';
  ctx.beginPath();
  ctx.ellipse(headX - 0.6, headY - 0.9, 3.2, 2.8, -0.2, Math.PI * 0.85, Math.PI * 2.02);
  ctx.lineTo(headX - 2, headY + 2);
  ctx.closePath();
  ctx.fill();

  if (job === 'hoe' || job === 'hammer') {
    // L'outil part de l'épaule et frappe le sol devant.
    const a = -2.2 + swing * 2.35;
    const hand: [number, number] = [sx + Math.cos(a) * 6, sy + 1 + Math.sin(a) * 6];
    const tip: [number, number] = [hand[0] + Math.cos(a + 0.25) * 9, hand[1] + Math.sin(a + 0.25) * 9];
    line(ctx, sx, sy + 1, hand[0], hand[1], 1.8, skin);
    line(ctx, hand[0] - Math.cos(a + 0.25) * 3, hand[1] - Math.sin(a + 0.25) * 3, tip[0], tip[1], 1.3, '#6d4a2c');
    if (job === 'hoe') line(ctx, tip[0], tip[1], tip[0] - Math.sin(a) * -4, tip[1] + 3, 2, '#8a8f8c');
    else {
      ctx.fillStyle = '#7a5a3a';
      ctx.beginPath();
      ctx.arc(tip[0], tip[1], 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (job === 'sickle') {
    const reach = 5 + swing * 4;
    line(ctx, sx, sy + 1, sx + reach, sy + 8, 1.8, skin);
    ctx.strokeStyle = '#8f9693';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx + reach + 2, sy + 8.5, 3, Math.PI * 0.7, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = '#e2b74e';
    ctx.fillRect(sx - 6, sy + 5, 5, 2.4);
  } else if (job === 'pull') {
    line(ctx, sx, sy + 1, sx - 5, sy + 4, 1.8, skin);
    line(ctx, sx - 5, sy + 4, -17, -3, 1, '#d9c08c');
  } else {
    line(ctx, sx - 2.4, sy + 1, sx - 3.4, sy + 7, 1.6, shade(skin, -0.15));
    line(ctx, sx + 2.4, sy + 1, sx + 4.4 + swing, sy + 4 - swing * 2, 1.6, skin);
    ctx.fillStyle = '#a5743f';
    ctx.fillRect(sx - 6.4, sy + 6, 5, 3.4);
  }
  return { canvas, ax: 18, ay: 30 };
}
