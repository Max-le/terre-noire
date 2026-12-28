import type { ScenarioId } from '../data/scenarios';
import type { Atlas } from './atlas';

/** Petites scènes composées avec les dessins du jeu, pour les ordres de mission et les fins. */
interface Diorama {
  /** Échelle des dessins. */
  zoom: number;
  /** Case au centre de l'image. */
  look: readonly [number, number];
  /** Bord du fleuve et de la plaine, en cases le long de l'axe u. */
  river?: number;
  plain?: number;
  items: readonly (readonly [key: string, u: number, v: number])[];
}

const WORK = ['work-hoe-1', 'work-sickle-1', 'work-hammer-0', 'work-pull-1'] as const;

const FURROW: Diorama = {
  zoom: 1, look: [5, 4.6], river: -1.5, plain: 4.6,
  items: [
    ['boat-0-f', -3.4, 3], ['reeds-0', -1.3, 1], ['reeds-1', -1.3, 6.2], ['farm-4', -0.6, 0], ['farm-3', -0.6, 4], ['road-5', 2.6, 1], ['road-5', 2.6, 2], ['road-5', 2.6, 3], ['road-5', 2.6, 4], ['road-5', 2.6, 5], ['road-5', 2.6, 6],
    [WORK[1], 0.3, 1.6], [WORK[1], 1.7, 2.2], [WORK[0], 0.4, 5.9], ['granary', 5.4, 0], ['grain-pile-3', 5.4, 0], ['house-3-0', 5.6, 4], ['house-3-1', 8.2, 4.4], ['house-2-0', 5.8, 6.8], ['well', 8.2, 2.6], ['palm-0', 4.5, 3], ['palm-2', 9.8, 1.4],
    ['load-grain-f1', 3.1, 2.4], ['settler-f2', 3.4, 5.6], ['wader-0', -0.9, 3.2], ['wader-2', 0.1, 3.4], ['cat-1-1', 8.2, 3],
  ],
};

const DIORAMAS: Partial<Record<ScenarioId, Diorama>> & Record<'won' | 'lost', Diorama> = {
  furrow: FURROW,
  lesson: FURROW,
  freeBend: FURROW,
  reeds: {
    zoom: 1, look: [5, 4.4], river: -0.6, plain: 2.4,
    items: [
      ['boat-1-f', -2.6, 1.4], ['boat-2-b', -4.4, 6], ['lily-0', -1.2, 3], ['lily-2', -1.4, 5], ['reeds-0', -0.5, 0], ['reeds-1', -0.5, 1], ['reeds-2', -0.5, 2.6], ['reeds-3', -0.5, 5], ['reeds-1', -0.5, 6.2], ['claypit', 0.6, 0.2], ['papermaker', 0.7, 3.4], [WORK[0], 1.4, 1.6],
      ['potter', 4, 0], ['warehouse', 3.8, 3.4], ['stack-pottery-3', 4.92, 4.5], ['stack-papyrus-3', 5.76, 5.3], ['stack-clay-2', 5.76, 4.5], ['house-5-1', 7.6, 0.4], ['house-5-0', 7.9, 3], ['house-4-2', 7.9, 5.6], ['palm-1', 6.7, 2.4], ['merchant-f1', 7.2, 6.2], ['load-pottery-f2', 3.4, 5.4], ['wader-1', 0.1, 2.4], ['wader-2', 0.3, 6.6], ['cat-0-2', 6.6, 6.7],
    ],
  },
  eternity: {
    zoom: 0.82, look: [5.6, 5.4],
    items: [
      ['cliff-3-0', -3.6, -3.4], ['cliff-3-2', -0.4, -4.2], ['cliff-2-1', 3, -4], ['cliff-3-1', -4.6, -0.2], ['cliff-1-1', -1.6, 0.4], ['quarry', 5.4, -3], [WORK[2], 6.4, -1.6], ['pyramid-3', 1, 1.6], ['course-3-2', 1, 1.6], ['load-stone-f1', 8.7, 1.2], ['load-stone-f2', 8.7, 3.4], [WORK[3], 3.6, 8.9], [WORK[3], 5.2, 9.1],
      ['temple', 9.4, 4.6], ['house-6-0', 9.6, 0.4], ['house-6-2', 9.6, 8.4], ['palm-0', 8.6, 7.2], ['palm-2', 0, 8.8], ['cat-0-0', 12.4, 6.6], ['gazelle-0', -1.4, 5.6], ['gazelle-2', -0.4, 6.6], ['gazelle-1', -2, 7],
    ],
  },
  won: {
    zoom: 0.9, look: [5.2, 4.8], river: -2.4, plain: 0.4,
    items: [
      ['boat-0-f', -4.4, 3], ['reeds-0', -2.2, 1], ['reeds-2', -2.2, 5], ['farm-4', -2, 6.4], ['house-6-0', 1, 0], ['house-6-1', 3.4, 0], ['house-7-0', 5.8, 0], ['house-5-1', 8.2, 0], ['temple', 1, 3], ['statue-lone', 4.6, 3.4], ['garden-0', 4.6, 4.6], ['garden-2', 5.8, 4.6], ['house-7-1', 6.8, 3], ['market', 6.9, 5.8], ['garden-1', 5.8, 3.4], ['house-6-2', 1.4, 7], ['house-5-0', 4, 7.2],
      ['strollerA-f1', 4.6, 6.4], ['strollerC-f2', 5.4, 6.6], ['priest-f1', 3.8, 6.2], ['settler-f1', 6.2, 7.8], ['seller-f2', 7, 8.2], ['cat-0-1', 4.4, 5.4], ['cat-1-0', 9.2, 6.4], ['wader-0', -0.8, 3.6], ['wader-2', -0.6, 5.2],
    ],
  },
  lost: {
    zoom: 1, look: [4.6, 4.4], river: -3, plain: 1.2,
    items: [
      ['farm-5', -2, 1.6], ['crack-0', -1, 5], ['crack-1', 0, 6], ['ruin-0', 2, 1], ['ruin-1', 3, 1], ['ruin-2', 2, 2], ['ruin-0', 3, 2], ['house-2-1', 5.2, 0.6], ['house-1-0', 5.4, 3.6], ['ruin-1', 2.2, 5], ['ruin-2', 3.2, 5.2], ['palm-3', 8, 2], ['leaver-f1', 7.4, 5.2], ['leaver-f2', 8.2, 5.8], ['leaver-f0', 9, 6.4],
    ],
  },
};

const cache = new Map<string, string>();

/** Image d'une scène, en densité double. */
export function diorama(atlas: Atlas, name: ScenarioId | 'won' | 'lost', width: number, height: number): string {
  const id = `${name}/${width}/${height}`;
  const ready = cache.get(id);
  if (ready) return ready;
  const d = DIORAMAS[name] ?? (name === 'freeMarsh' ? DIORAMAS.reeds! : DIORAMAS.eternity!);
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const x = canvas.getContext('2d')!;
  x.scale(2, 2);
  x.imageSmoothingQuality = 'high';
  // Les petites vignettes montrent la scène de plus loin.
  const z = d.zoom * Math.min(1, Math.max(0.34, height / 210));
  const [lu, lv] = d.look;
  const px = (u: number, v: number): [number, number] => [width / 2 + (u - v - lu + lv) * 32 * z, height / 2 + (u + v - lu - lv) * 16 * z];

  const sand = x.createLinearGradient(0, 0, width, height);
  sand.addColorStop(0, name === 'lost' ? '#cdb48c' : '#ecd3a0');
  sand.addColorStop(1, name === 'lost' ? '#b39a74' : '#d3ae75');
  x.fillStyle = sand;
  x.fillRect(0, 0, width, height);
  const strip = (from: number, to: number, color: string | CanvasGradient): void => {
    x.fillStyle = color;
    x.beginPath();
    [px(from, -40), px(to, -40), px(to, 60), px(from, 60)].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.fill();
  };
  if (d.plain !== undefined) {
    strip(-40, d.plain + 0.25, 'rgba(110,78,48,.35)');
    strip(-40, d.plain, name === 'lost' ? '#8a7050' : '#5b4730');
  }
  if (d.river !== undefined) {
    strip(-40, d.river + 0.35, '#8fb59f');
    strip(-40, d.river, '#2f7f8e');
    strip(-40, d.river - 1.6, '#22647a');
  }
  let seed = 9;
  const rand = (): number => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < (width * height) / 260; i++) {
    x.fillStyle = rand() < 0.5 ? 'rgba(255,244,214,.2)' : 'rgba(110,74,40,.13)';
    x.fillRect(rand() * width, rand() * height, 1 + rand() * 4, 0.8);
  }

  const items = [...d.items].map(([key, u, v]) => ({ key: key === 'statue-lone' ? 'statue' : key, u, v }));
  for (const it of items) {
    const s = atlas.get(it.key);
    const person = /-(f|b)\d$/.test(it.key) || /^(work|cat|gazelle|wader)-/.test(it.key);
    // Personnages et animaux sont ancrés aux pieds, le reste au coin haut de leur emprise.
    const [a, b] = person ? px(it.u + 0.5, it.v + 0.5) : px(it.u, it.v);
    const w = (s.w / 2) * z;
    const h = (s.h / 2) * z;
    x.drawImage(s.page.canvas, s.x, s.y, s.w, s.h, a - s.anchorX * w, b - s.anchorY * h, w, h);
  }
  const url = canvas.toDataURL('image/webp', 0.92);
  cache.set(id, url);
  return url;
}
