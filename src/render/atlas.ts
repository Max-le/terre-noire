import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import { RES, makeCanvas, type Art } from './art/iso';

const PAGE = 2048;

/** Texture d'un dessin, avec le point d'ancrage du coin haut de l'emprise. */
export interface Stamp {
  texture: Texture;
  anchorX: number;
  anchorY: number;
  /** Position dans la page, en pixels de texture, pour tester la transparence sous la souris. */
  page: CanvasRenderingContext2D;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Range les dessins dans quelques grandes pages, pour que la carte graphique les trace d'un seul coup. */
export class Atlas {
  private readonly items: { key: string; art: Art; crop: [number, number, number, number] }[] = [];
  private readonly stamps = new Map<string, Stamp>();

  add(key: string, art: Art): void {
    this.items.push({ key, art, crop: trim(art.canvas) });
  }

  get(key: string): Stamp {
    const s = this.stamps.get(key);
    if (!s) throw new Error(`Dessin absent de l'atlas : ${key}`);
    return s;
  }

  /** Place les dessins par rangées, du plus haut au plus bas. */
  pack(): void {
    this.items.sort((a, b) => b.crop[3] - a.crop[3]);
    let page: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;
    let pending: { key: string; art: Art; crop: [number, number, number, number]; x: number; y: number }[] = [];
    let x = 0;
    let y = 0;
    let row = 0;
    const flush = (): void => {
      if (!page) return;
      const source = new CanvasSource({
        resource: page[0], resolution: RES, scaleMode: 'linear', autoGenerateMipmaps: true, mipmapFilter: 'linear',
      });
      for (const p of pending) {
        const [cx, cy, w, h] = p.crop;
        this.stamps.set(p.key, {
          texture: new Texture({ source, frame: new Rectangle(p.x / RES, p.y / RES, w / RES, h / RES) }),
          anchorX: (p.art.ax * RES - cx) / w,
          anchorY: (p.art.ay * RES - cy) / h,
          page: page[1], x: p.x, y: p.y, w, h,
        });
      }
      pending = [];
    };
    for (const item of this.items) {
      const [cx, cy, w, h] = item.crop;
      if (!page || x + w > PAGE) {
        x = 0;
        y += row;
        row = 0;
      }
      if (!page || y + h > PAGE) {
        flush();
        page = makeCanvas(PAGE, PAGE);
        x = 0;
        y = 0;
        row = 0;
      }
      page[1].drawImage(item.art.canvas, cx, cy, w, h, x, y, w, h);
      pending.push({ ...item, x, y });
      x += w + 2;
      row = Math.max(row, h + 2);
    }
    flush();
    this.items.length = 0;
  }
}

/** Cadre du contenu non transparent, avec un pixel de marge. */
function trim(canvas: HTMLCanvasElement): [number, number, number, number] {
  const { width, height } = canvas;
  const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! > 2) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) return [0, 0, 2, 2];
  x0 = Math.max(0, x0 - 1);
  y0 = Math.max(0, y0 - 1);
  return [x0, y0, Math.min(width, x1 + 2) - x0, Math.min(height, y1 + 2) - y0];
}
