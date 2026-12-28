import { RES, makeCanvas, shade, type Art } from './iso';

export const LABOR_FRAMES = 4;
export const JOBS = ['hoe', 'sickle', 'hammer', 'pull', 'idle'] as const;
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

/** Ouvrier au travail, tourné vers la droite. Les pieds sont en (0, 0). */
export function laborerArt(job: Job, frame: number): Art {
  const [canvas, ctx] = makeCanvas(40 * RES, 36 * RES);
  ctx.scale(RES, RES);
  ctx.translate(18, 30);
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
