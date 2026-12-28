/** Matières de l'interface, dessinées au démarrage : papyrus effiloché et bois sombre. */

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Petit générateur stable : la même feuille à chaque visite. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const SHEET = 360;
/** Marge pour l'ombre, puis largeur du bord effiloché. */
export const SHEET_MARGIN = 14;
const FRAY = 7;
/** Découpe en neuf, reprise par la feuille de style (border-image). */
const SLICE = 44;

/** Feuille à découper en neuf : coins, bords et fond répétés sur chaque panneau. */
function papyrus(): string {
  const [c, x] = canvasOf(SHEET, SHEET);
  const r = dice(7);
  const m = SHEET_MARGIN;
  const inner = SHEET - 2 * m;

  // Contour irrégulier : une marche au hasard le long des quatre côtés.
  const step = 4;
  const edge = (n: number): number[] => {
    const list: number[] = [];
    let v = 2;
    for (let i = 0; i <= n; i++) {
      v = Math.max(0, Math.min(FRAY, v + (r() - 0.5) * 2.6));
      list.push(r() < 0.06 ? Math.min(FRAY, v + 3) : v);
    }
    // Aux lignes de découpe, tous les bords passent par la même hauteur : coins et bords répétés se raccordent.
    const cut = (SLICE - m) / step;
    for (const at of [cut, n - cut]) {
      for (let i = 0; i <= n; i++) {
        const near = Math.max(0, 1 - Math.abs(i - at) / 5);
        list[i] = list[i]! * (1 - near) + 3 * near;
      }
    }
    return list;
  };
  const n = inner / step;
  const [top, right, bottom, left] = [edge(n), edge(n), edge(n), edge(n)];
  const outline = new Path2D();
  for (let i = 0; i <= n; i++) outline[i ? 'lineTo' : 'moveTo'](m + i * step, m + top[i]!);
  for (let i = 0; i <= n; i++) outline.lineTo(m + inner - right[i]!, m + i * step);
  for (let i = n; i >= 0; i--) outline.lineTo(m + i * step, m + inner - bottom[i]!);
  for (let i = n; i >= 0; i--) outline.lineTo(m + left[i]!, m + i * step);
  outline.closePath();

  x.save();
  x.shadowColor = 'rgba(38,22,10,.5)';
  x.shadowBlur = 10;
  x.shadowOffsetY = 4;
  x.fillStyle = '#f3e7cb';
  x.fill(outline);
  x.restore();

  x.save();
  x.clip(outline);
  x.fillStyle = '#f4e9cf';
  x.fillRect(0, 0, SHEET, SHEET);
  // Lamelles croisées, puis fibres.
  for (let i = 0; i < SHEET; i += 9) {
    x.fillStyle = `rgba(${r() < 0.5 ? '255,250,232' : '196,160,96'},${0.05 + r() * 0.1})`;
    x.fillRect(i, 0, 5 + r() * 5, SHEET);
    x.fillStyle = `rgba(${r() < 0.5 ? '255,250,232' : '188,150,88'},${0.04 + r() * 0.09})`;
    x.fillRect(0, i, SHEET, 4 + r() * 5);
  }
  for (let i = 0; i < 520; i++) {
    const flat = r() < 0.5;
    x.strokeStyle = `rgba(${r() < 0.7 ? '128,92,44' : '255,252,238'},${0.05 + r() * 0.12})`;
    x.lineWidth = 0.5 + r() * 0.6;
    const px = r() * SHEET;
    const py = r() * SHEET;
    const l = 14 + r() * 70;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(flat ? px + l : px + (r() - 0.5) * 3, flat ? py + (r() - 0.5) * 3 : py + l);
    x.stroke();
  }
  // Bord bruni.
  for (const [w, a] of [[22, 0.05], [12, 0.08], [5, 0.16], [2, 0.42]] as const) {
    x.strokeStyle = `rgba(122,78,30,${a})`;
    x.lineWidth = w;
    x.stroke(outline);
  }
  x.restore();
  return `url(${c.toDataURL()})`;
}

/** Planche d'acajou veinée, pour la barre du haut. */
function wood(): string {
  const [c, x] = canvasOf(512, 64);
  const r = dice(21);
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#3d2e23');
  g.addColorStop(1, '#251b14');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 60; i++) {
    const y = r() * 64;
    const amp = 1 + r() * 3;
    const turns = 1 + Math.floor(r() * 3);
    x.strokeStyle = `rgba(${r() < 0.5 ? '120,86,58' : '14,8,5'},${0.08 + r() * 0.16})`;
    x.lineWidth = 0.5 + r() * 1.3;
    x.beginPath();
    for (let px = 0; px <= 512; px += 8) {
      // Nombre entier d'ondes : la planche se répète sans couture.
      const py = y + Math.sin((px / 512) * Math.PI * 2 * turns + i) * amp;
      if (px) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.stroke();
  }
  return `url(${c.toDataURL()})`;
}

const cursor = (body: string, x: number, y: number): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`)}") ${x} ${y}, crosshair`;

const POINTER = '<path d="M2 2v16l4.500-3.700 2.800 6.400 3.400-1.500-2.800-6.300H16z" fill="#f6eddb" stroke="#241a13" stroke-width="1.600" stroke-linejoin="round"/>';

/** Publie les matières comme variables CSS. */
export function applyTextures(): void {
  const { style } = document.documentElement;
  style.setProperty('--sheet', papyrus());
  style.setProperty('--plank', wood());
  style.setProperty('--cursor-road', cursor(`${POINTER}<path d="M19 30 23 17h4l4 13z" fill="#c9a46c" stroke="#241a13" stroke-width="1.400"/><path d="M25 19v3M25 25v3" stroke="#f6eddb" stroke-width="1.600"/>`, 2, 2));
  style.setProperty('--cursor-build', cursor(`${POINTER}<path d="M17 30v-9l7-4 7 4v9z" fill="#d9b483" stroke="#241a13" stroke-width="1.400"/><path d="M22 30v-5h4v5" fill="#3a2417"/>`, 2, 2));
  style.setProperty('--cursor-demolish', cursor(`${POINTER}<path d="m18 31 8-10" stroke="#7a4f2b" stroke-width="3" stroke-linecap="round"/><path d="m21 17 4-4 7 6-4 5z" fill="#9a3a22" stroke="#241a13" stroke-width="1.400"/>`, 2, 2));
}
