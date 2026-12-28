import { RES, alpha, makeCanvas, type Art } from './iso';
import { C } from './palette';

const S = 26;

type Draw = (c: CanvasRenderingContext2D) => void;

/** Pastille au-dessus d'un bâtiment. La pointe est en (0, 0), le centre en (0, -15). */
function sign(color: string, draw: Draw): Art {
  const [canvas, ctx] = makeCanvas(S * RES, S * RES);
  ctx.scale(RES, RES);
  ctx.translate(S / 2, S - 2);
  ctx.fillStyle = 'rgba(38,24,30,.28)';
  ctx.beginPath();
  ctx.arc(1, -13, 9.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbf4e2';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -14, 8.8, Math.PI * 0.62, Math.PI * 2.38);
  ctx.lineTo(0, -0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.translate(0, -14);
  draw(ctx);
  return { canvas, ax: S / 2, ay: S - 2 };
}

const drop: Draw = (c) => {
  c.fillStyle = C.water;
  c.beginPath();
  c.moveTo(0, -5.6);
  c.bezierCurveTo(4.4, 0, 4, 4.8, 0, 4.8);
  c.bezierCurveTo(-4, 4.8, -4.4, 0, 0, -5.6);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.65)';
  c.fillRect(-2, 0.6, 1.2, 2);
};

const wheat: Draw = (c) => {
  c.strokeStyle = '#a87a1f';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(0, 5.4);
  c.lineTo(0, -4);
  c.stroke();
  c.fillStyle = '#d99f2b';
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 2, -2.6 + k * 2.5, 1.25, 2.1, s * 0.7, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.beginPath();
  c.ellipse(0, -5, 1.2, 2, 0, 0, Math.PI * 2);
  c.fill();
};

const worker: Draw = (c) => {
  c.fillStyle = '#7a4f2b';
  c.beginPath();
  c.arc(0, -2.6, 2.6, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-4.6, 5);
  c.quadraticCurveTo(-4.4, 0.6, 0, 0.6);
  c.quadraticCurveTo(4.4, 0.6, 4.6, 5);
  c.closePath();
  c.fill();
};

const road: Draw = (c) => {
  c.fillStyle = '#b08a58';
  c.beginPath();
  c.moveTo(-1.6, -5);
  c.lineTo(1.6, -5);
  c.lineTo(5, 5);
  c.lineTo(-5, 5);
  c.closePath();
  c.fill();
  c.strokeStyle = '#fbf4e2';
  c.lineWidth = 1;
  c.setLineDash([1.8, 1.4]);
  c.beginPath();
  c.moveTo(0, -4.6);
  c.lineTo(0, 5);
  c.stroke();
  c.setLineDash([]);
};

const full: Draw = (c) => {
  c.fillStyle = '#c9974a';
  c.fillRect(-4.6, -3, 9.2, 7.4);
  c.fillStyle = '#7a4f2b';
  c.fillRect(-5.2, -4.8, 10.4, 2.4);
  c.fillStyle = '#fbf4e2';
  c.fillRect(-0.8, -1.4, 1.6, 3);
  c.fillRect(-0.8, 2.2, 1.6, 1.4);
};

const sick: Draw = (c) => {
  c.fillStyle = '#5f8f3a';
  c.beginPath();
  c.arc(0, -0.6, 5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#23361a';
  c.fillRect(-2.7, -2.4, 1.6, 1.6);
  c.fillRect(1.1, -2.4, 1.6, 1.6);
  c.strokeStyle = '#23361a';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-2.4, 2.2);
  c.quadraticCurveTo(0, 0.4, 2.4, 2.2);
  c.stroke();
};

const jar: Draw = (c) => {
  c.fillStyle = C.clay;
  c.beginPath();
  c.ellipse(0, 1, 3.8, 4.2, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(-1.8, -5.4, 3.6, 2.6);
  c.fillStyle = '#7c3f22';
  c.fillRect(-2.6, -5.8, 5.2, 1.2);
};

const temple: Draw = (c) => {
  c.fillStyle = C.ochre;
  c.beginPath();
  c.moveTo(-5.4, 4.8);
  c.lineTo(-4, -4.8);
  c.lineTo(-1, -4.8);
  c.lineTo(-0.8, 4.8);
  c.moveTo(5.4, 4.8);
  c.lineTo(4, -4.8);
  c.lineTo(1, -4.8);
  c.lineTo(0.8, 4.8);
  c.fill();
  c.fillStyle = C.red;
  c.fillRect(-1, -2.4, 2, 1.6);
};

const leaf: Draw = (c) => {
  c.fillStyle = '#4d8a52';
  c.beginPath();
  c.ellipse(-2, -1.4, 2.1, 4.4, 0.6, 0, Math.PI * 2);
  c.ellipse(2, -1.4, 2.1, 4.4, -0.6, 0, Math.PI * 2);
  c.fill();
  c.fillRect(-0.6, 0, 1.2, 5.4);
};

const clay: Draw = (c) => {
  c.fillStyle = '#8d5a3c';
  c.beginPath();
  c.moveTo(-5.4, 4);
  c.quadraticCurveTo(-2.4, -5.4, 0.4, -3.6);
  c.quadraticCurveTo(4, -4, 5.4, 4);
  c.closePath();
  c.fill();
};

const paused: Draw = (c) => {
  c.fillStyle = '#5b4a3c';
  c.fillRect(-3.6, -4.4, 2.6, 8.8);
  c.fillRect(1, -4.4, 2.6, 8.8);
};

export const SIGNS = {
  water: () => sign(C.water, drop),
  food: () => sign(C.red, wheat),
  worker: () => sign('#8a5a30', worker),
  road: () => sign('#8a5a30', road),
  full: () => sign(C.ochre, full),
  paused: () => sign('#5b4a3c', paused),
  sick: () => sign('#5f8f3a', sick),
  pottery: () => sign(C.clay, jar),
  religion: () => sign(C.ochre, temple),
  health: () => sign('#4d8a52', leaf),
  clay: () => sign('#8d5a3c', clay),
} as const;
export type SignName = keyof typeof SIGNS;

/** Losange plein, teinté à l'affichage. */
export function cellArt(): Art {
  const [canvas, ctx] = makeCanvas(68 * RES, 36 * RES);
  ctx.scale(RES, RES);
  ctx.fillStyle = 'rgba(255,255,255,.62)';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(34, 2.8);
  ctx.lineTo(64.4, 18);
  ctx.lineTo(34, 33.2);
  ctx.lineTo(3.6, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return { canvas, ax: 34, ay: 2 };
}

/** Petit éclat pour les effets. */
export function sparkArt(): Art {
  const [canvas, ctx] = makeCanvas(10 * RES, 10 * RES);
  ctx.scale(RES, RES);
  const g = ctx.createRadialGradient(5, 5, 0, 5, 5, 5);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, alpha('#ffffff', 0.8));
  g.addColorStop(1, alpha('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 10, 10);
  return { canvas, ax: 5, ay: 5 };
}
