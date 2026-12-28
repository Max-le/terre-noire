import type { Good } from '../../data/goods';
import { RES, makeCanvas, shade, type Art } from './iso';
import { C } from './palette';

/** Images par cycle de marche. */
export const WALK_FRAMES = 6;
const W = 46;
const H = 44;
const FOOT_X = W / 2;
const FOOT_Y = H - 9;

type Ctx = CanvasRenderingContext2D;

interface Look {
  skin: string;
  hair: string | null;
  /** Vêtement : pagne court ou robe longue. */
  robe: 'kilt' | 'long';
  cloth: string;
  sash?: string;
  /** Objet porté, dessiné avant (derrière le corps) ou après. */
  behind?: (c: Ctx, back: boolean, swing: number) => void;
  front?: (c: Ctx, back: boolean, swing: number) => void;
  /** Bras levés pour tenir une charge. */
  armsUp?: boolean;
  /** Longue perruque jusqu'aux épaules. */
  tresses?: boolean;
  /** Taille : 1 pour un adulte. */
  size?: number;
}

const SKINS = ['#a9683f', '#8f5532', '#bb7a4c'];

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

function limb(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

/** Personnage tourné vers la droite. Les pieds sont en (0, 0). */
function person(c: Ctx, look: Look, back: boolean, phase: number): void {
  const swing = Math.sin(phase * Math.PI * 2);
  const bob = Math.abs(Math.cos(phase * Math.PI * 2)) * 0.8;
  const slope = back ? -0.5 : 0.5;
  ellipse(c, 1.2, 0.2, 5.4, 2.2, 'rgba(38,24,30,.28)');
  look.behind?.(c, back, swing);

  const hip = -9 - bob;
  const step = swing * 2.8;
  const legs = look.skin;
  const legsBack = shade(look.skin, -0.25);
  limb(c, -0.9, hip, -0.9 - step, -0.4 - step * slope, 2, legsBack);
  limb(c, 0.9, hip, 0.9 + step, -0.4 + step * slope, 2, legs);

  const shoulder = hip - 7.4;
  if (!look.armsUp) limb(c, back ? 2.6 : -2.6, shoulder + 1, (back ? 2.6 : -2.6) + swing * 2.2, hip + 0.6, 1.6, shade(look.skin, -0.18));

  // Torse et vêtement.
  c.fillStyle = look.robe === 'long' ? look.cloth : look.skin;
  c.beginPath();
  c.moveTo(-3.2, shoulder);
  c.quadraticCurveTo(0, shoulder - 1.4, 3.2, shoulder);
  c.lineTo(2.4, hip + 0.6);
  c.lineTo(-2.4, hip + 0.6);
  c.closePath();
  c.fill();
  c.fillStyle = look.cloth;
  c.beginPath();
  const hem = look.robe === 'long' ? 6.6 : 4;
  c.moveTo(-2.7, hip - 1.4);
  c.lineTo(2.7, hip - 1.4);
  c.lineTo(3.5 + step * 0.18, hip + hem);
  c.lineTo(-3.5 + step * 0.18, hip + hem);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(38,24,40,.16)';
  c.fillRect(0.7, shoulder, 2.4, hip + hem - shoulder - 0.6);
  if (look.sash) {
    c.fillStyle = look.sash;
    c.fillRect(-2.8, hip - 2, 5.6, 1.7);
    if (look.robe === 'long') limb(c, -2.4, shoulder + 0.4, 2.4, hip - 1.4, 1.5, look.sash);
  }

  // Tête : perruque noire, ou crâne rasé.
  const hy = shoulder - 3.8;
  if (look.tresses && look.hair) {
    c.fillStyle = look.hair;
    c.beginPath();
    c.moveTo(-3.7, hy - 0.6);
    c.quadraticCurveTo(-4.4, hy + 3.4, -3.8, hy + 6.4);
    c.lineTo(back ? 3.4 : -0.6, hy + 6.4);
    c.lineTo(back ? 3.7 : 0.2, hy - 0.6);
    c.closePath();
    c.fill();
  }
  ellipse(c, 0.3, hy, 2.9, 3.2, look.skin);
  if (look.hair) {
    c.fillStyle = look.hair;
    c.beginPath();
    if (back) c.ellipse(0.3, hy - 0.1, 3.3, 3.5, 0, 0, Math.PI * 2);
    else {
      c.ellipse(-0.3, hy - 0.8, 3.4, 3, -0.15, Math.PI * 0.86, Math.PI * 2.02);
      c.lineTo(-1.6, hy + 2.2);
      c.lineTo(-3.4, hy + 2.4);
      c.closePath();
    }
    c.fill();
  } else ellipse(c, -0.4, hy - 1.3, 1.6, 1.1, 'rgba(255,235,205,.35)');
  if (!back) {
    c.fillStyle = '#2a1a16';
    c.fillRect(1.5, hy - 0.4, 0.9, 0.9);
  }

  if (look.armsUp) {
    limb(c, -2.8, shoulder + 0.8, -3.4, hy - 4, 1.6, shade(look.skin, -0.1));
    limb(c, 2.8, shoulder + 0.8, 3.6, hy - 4, 1.6, look.skin);
  } else limb(c, back ? -2.6 : 2.6, shoulder + 1, (back ? -2.6 : 2.6) - swing * 2.2, hip + 0.6, 1.6, look.skin);
  look.front?.(c, back, swing);
}

// --- Objets portés -------------------------------------------------------------------------------

const HEAD = -24;

function basket(c: Ctx, x: number, y: number, w: number, fill: string | null): void {
  c.fillStyle = '#a5743f';
  c.beginPath();
  c.moveTo(x - w, y - w * 0.7);
  c.lineTo(x + w, y - w * 0.7);
  c.lineTo(x + w * 0.7, y);
  c.lineTo(x - w * 0.7, y);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(70,44,24,.6)';
  c.lineWidth = 0.6;
  c.stroke();
  ellipse(c, x, y - w * 0.7, w, w * 0.34, fill ?? '#6e4a28');
  if (fill) ellipse(c, x - w * 0.1, y - w * 0.95, w * 0.62, w * 0.36, shade(fill, 0.25));
}

const CARGO: Record<Good, string> = {
  grain: C.wheat,
  fish: '#9fb4bd',
  clay: '#8d5a3c',
  pottery: C.clay,
  stone: '#d9cdb2',
  papyrus: '#cdd59a',
};

function donkey(c: Ctx, back: boolean, swing: number): void {
  const y = back ? 4 : -6;
  const x = -13;
  c.save();
  c.translate(x, y);
  ellipse(c, 1, 1, 8.5, 2.6, 'rgba(38,24,30,.25)');
  const coat = '#8b7a68';
  for (const [lx, s] of [[-4.4, 1], [-2.4, -1], [3.2, -1], [5, 1]] as const) limb(c, lx, -5, lx + swing * s * 1.8, 0, 1.7, shade(coat, -0.25));
  ellipse(c, 0, -8, 7.4, 4, coat);
  limb(c, 6, -9.6, 9, -14, 3, coat);
  ellipse(c, 10.6, -14.4, 3.2, 2, shade(coat, 0.08), 0.5);
  limb(c, 8.6, -15.6, 7.8, -19, 1.3, shade(coat, -0.1));
  limb(c, 9.6, -15.8, 9.6, -19, 1.3, coat);
  limb(c, -7, -8.6, -8.8, -4.4, 1, shade(coat, -0.4));
  ellipse(c, -1, -10.4, 5.4, 4.2, '#c9a566');
  ellipse(c, -0.6, -8, 4.6, 3.4, '#b5523a');
  limb(c, -1, -13.6, -1, -5.2, 0.8, '#5c3b22');
  c.restore();
}

function sledge(c: Ctx, back: boolean): void {
  const dir = back ? 1 : -1;
  c.save();
  c.translate(-15, dir * 7.5);
  ellipse(c, 1.5, 1, 9, 3.2, 'rgba(38,24,30,.25)');
  limb(c, -8, back ? 3 : -4, 8, back ? -5 : 4, 1.8, C.woodDark);
  c.fillStyle = '#efe4c8';
  c.beginPath();
  c.moveTo(-7, -7);
  c.lineTo(0, -10.5);
  c.lineTo(7, -7);
  c.lineTo(0, -3.5);
  c.closePath();
  c.fill();
  c.fillStyle = '#d6c7a2';
  c.fillRect(-7, -7, 7, 6.6);
  c.beginPath();
  c.moveTo(-7, -7);
  c.lineTo(0, -3.5);
  c.lineTo(0, 3.4);
  c.lineTo(-7, 0);
  c.closePath();
  c.fill();
  c.fillStyle = '#ac9a78';
  c.beginPath();
  c.moveTo(7, -7);
  c.lineTo(0, -3.5);
  c.lineTo(0, 3.4);
  c.lineTo(7, 0);
  c.closePath();
  c.fill();
  c.restore();
  limb(c, -8, dir * 4 - 4, 0, -12, 0.8, '#d9c08c');
}

// --- Métiers -------------------------------------------------------------------------------------

const HAIR = '#241a18';
const LINEN = '#f3ead6';

export const PEOPLE = {
  settler: {
    skin: SKINS[0]!, hair: HAIR, robe: 'kilt', cloth: '#d8c19a', armsUp: true,
    front: (c) => {
      ellipse(c, 0.3, HEAD - 2.5, 6, 3.6, '#b98d57');
      limb(c, -4, HEAD - 3.6, 4.6, HEAD - 1.4, 0.8, '#7a4f2b');
      ellipse(c, 0.8, HEAD - 5.6, 3.6, 2, '#a8553a');
    },
  },
  leaver: {
    skin: SKINS[1]!, hair: '#4a403c', robe: 'long', cloth: '#a69a88',
    behind: (c) => ellipse(c, -4.4, -13, 4, 4.8, '#8b7455'),
  },
  porter: {
    skin: SKINS[1]!, hair: HAIR, robe: 'kilt', cloth: LINEN,
    front: (c) => basket(c, -4.6, -9, 3.2, null),
  },
  buyer: {
    skin: SKINS[2]!, hair: HAIR, robe: 'long', cloth: '#e9d9b8', sash: C.teal,
    front: (c) => basket(c, 4.4, -8, 3.2, null),
  },
  seller: {
    skin: SKINS[0]!, hair: HAIR, robe: 'long', cloth: LINEN, sash: C.red, armsUp: false,
    front: (c, _b, s) => {
      limb(c, -10, -17.5 + s * 0.5, 10, -17.5 - s * 0.5, 1.4, C.wood);
      for (const [x, g] of [[-10, C.wheat], [10, C.clay]] as const) {
        limb(c, x, -17.5, x, -9.6, 0.6, '#5c3b22');
        basket(c, x, -5.2 + s * 0.4 * Math.sign(x), 4, g);
      }
    },
  },
  priest: {
    skin: SKINS[2]!, hair: null, robe: 'long', cloth: '#fbf6ea', sash: '#d9a441',
    front: (c, _b, s) => {
      limb(c, 5, 0, 5.4, -23, 1.2, C.gold);
      ellipse(c, 5.4, -24.4, 2, 2, C.gold);
      ellipse(c, 7 + s * 0.6, -28.6, 1.8, 2.6, 'rgba(255,255,255,.4)');
    },
  },
  healer: {
    skin: SKINS[1]!, hair: HAIR, robe: 'long', cloth: '#4f8fae', sash: '#f3ead6',
    front: (c) => {
      ellipse(c, -3.8, -9, 2.7, 3, '#7a4f2b');
      c.fillStyle = '#f3ead6';
      c.fillRect(-4.8, -9.6, 2, 1);
    },
  },
  scribe: {
    skin: SKINS[0]!, hair: HAIR, robe: 'long', cloth: '#f3ead6', sash: C.blue,
    front: (c) => {
      c.fillStyle = '#e8d6a0';
      c.fillRect(1.4, -14.4, 5.4, 4);
      c.fillStyle = '#7a4f2b';
      c.fillRect(0.8, -14.8, 1, 4.8);
      c.fillRect(6.4, -14.8, 1, 4.8);
    },
  },
  warden: {
    skin: SKINS[1]!, hair: HAIR, robe: 'kilt', cloth: C.red, sash: '#f3ead6', armsUp: true,
    front: (c) => {
      ellipse(c, 0.3, HEAD - 3.4, 3.7, 4, C.clay);
      c.fillStyle = shade(C.clay, -0.4);
      c.fillRect(-1.2, HEAD - 8.6, 3, 1.6);
    },
  },
  merchant: {
    skin: SKINS[2]!, hair: null, robe: 'long', cloth: '#9c3f5e', sash: C.gold,
    behind: donkey,
    front: (c) => ellipse(c, 0.2, -21.6, 3.6, 2.2, '#efe2bf'),
  },
  strollerA: { skin: SKINS[0]!, hair: HAIR, robe: 'kilt', cloth: LINEN, sash: C.ochre },
  strollerB: { skin: SKINS[2]!, hair: HAIR, robe: 'long', cloth: '#dccba6', sash: C.blue },
  strollerC: { skin: SKINS[1]!, hair: '#3a2a22', robe: 'long', cloth: '#c98f5a' },
  strollerD: { skin: SKINS[1]!, hair: null, robe: 'kilt', cloth: '#b9c4a0' },
  /** Elle rapporte l'eau du puits. */
  strollerE: {
    skin: SKINS[2]!, hair: HAIR, robe: 'long', cloth: '#f7f0e0', armsUp: true, tresses: true,
    front: (c) => {
      ellipse(c, 0.3, HEAD - 3.2, 3.3, 3.8, '#a8553a');
      ellipse(c, -0.6, HEAD - 4.4, 1.1, 1.8, '#c4714f');
      c.fillStyle = '#7d3a26';
      c.fillRect(-1.1, HEAD - 8.2, 2.8, 1.5);
    },
  },
  strollerF: { skin: SKINS[0]!, hair: HAIR, robe: 'long', cloth: '#5f9a86', sash: C.gold, tresses: true },
  strollerG: { skin: SKINS[1]!, hair: HAIR, robe: 'kilt', cloth: LINEN, size: 0.66 },
  strollerH: {
    skin: SKINS[1]!, hair: '#cfc6b6', robe: 'long', cloth: '#cbb491',
    front: (c, _b, s) => limb(c, 5 + s * 0.9, 0, 4.2, -15, 1.2, C.wood),
  },
} as const satisfies Record<string, Look>;

const loadedPorter = (good: Good): Look =>
  good === 'stone'
    ? { ...PEOPLE.porter, front: undefined, behind: (c, back) => sledge(c, back) }
    : { ...PEOPLE.porter, armsUp: true, front: (c) => basket(c, 0.3, HEAD + 1, 5, CARGO[good]) };

export type PersonLook = keyof typeof PEOPLE | `load-${Good}`;

/** Une image du cycle de marche, tournée vers la droite. */
export function personArt(name: PersonLook, back: boolean, frame: number): Art {
  const [canvas, ctx] = makeCanvas(W * RES, H * RES);
  ctx.scale(RES, RES);
  ctx.translate(FOOT_X, FOOT_Y);
  const look: Look = name.startsWith('load-') ? loadedPorter(name.slice(5) as Good) : PEOPLE[name as keyof typeof PEOPLE];
  ctx.scale(look.size ?? 1, look.size ?? 1);
  person(ctx, look, back, frame / WALK_FRAMES);
  return { canvas, ax: FOOT_X, ay: FOOT_Y };
}

export const PERSON_LOOKS: readonly PersonLook[] = [
  ...(Object.keys(PEOPLE) as (keyof typeof PEOPLE)[]),
  ...(Object.keys(CARGO) as Good[]).map((g) => `load-${g}` as const),
];
