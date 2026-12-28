import { type BufferImageSource, CanvasSource, Container, GlProgram, Mesh, MeshGeometry, Shader } from 'pixi.js';
import { SIZE, at } from '../sim/grid';
import { DESERT, REEDS, RIVER, ROCK, type MapState } from '../sim/types';
import { makeCanvas, rgb } from './art/iso';
import { C } from './art/palette';

/** Couleur de la brume qui entoure la carte. */
export const HAZE = '#cbb287';
/** Largeur de la bande dessinée autour de la carte, en cases. */
export const APRON = 9;

const LEFT = -(SIZE + APRON) * 32;
const WIDTH = (SIZE + APRON) * 64;
const TOP = -APRON * 32;
const HEIGHT = (SIZE + 2 * APRON) * 32;
const CHUNK = 1024;

const NOISE = 256;

/** Bruit périodique de 256 sur 256, somme de plusieurs octaves. Valeurs dans [0, 1]. */
export function makeNoise(seed: number): Float32Array {
  const out = new Float32Array(NOISE * NOISE);
  let h = seed >>> 0;
  const rand = (): number => {
    h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
  let total = 0;
  for (let cell = 64, amp = 1; cell >= 4; cell >>= 1, amp *= 0.55) {
    const n = NOISE / cell;
    const grid = Float32Array.from({ length: n * n }, rand);
    total += amp;
    for (let y = 0; y < NOISE; y++) {
      const gy = Math.floor(y / cell);
      const fy = y / cell - gy;
      const sy = fy * fy * (3 - 2 * fy);
      const r0 = gy * n;
      const r1 = ((gy + 1) % n) * n;
      for (let x = 0; x < NOISE; x++) {
        const gx = Math.floor(x / cell);
        const fx = x / cell - gx;
        const sx = fx * fx * (3 - 2 * fx);
        const gx1 = (gx + 1) % n;
        const top = grid[r0 + gx]! * (1 - sx) + grid[r0 + gx1]! * sx;
        const bottom = grid[r1 + gx]! * (1 - sx) + grid[r1 + gx1]! * sx;
        out[y * NOISE + x]! += amp * (top * (1 - sy) + bottom * sy);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

/**
 * Le sol couvre tout l'écran. Un shader qui lit une seule texture coûte bien moins cher que celui
 * des sprites, prévu pour seize textures à la fois.
 */
const VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uGround;
void main() {
  finalColor = texture(uGround, vUV);
}`;
/** Même sol, avec un grain de sable à l'échelle du pixel d'écran, utile sur les écrans très denses. */
const FINE_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uGround;
uniform sampler2D uNoise;
void main() {
  vec4 c = texture(uGround, vUV);
  float g = texture(uNoise, vUV * 6.7).g + texture(uNoise, vUV.yx * 11.3 + 0.37).b;
  finalColor = vec4(c.rgb * (0.945 + g * 0.055), c.a);
}`;

function groundMesh(canvas: HTMLCanvasElement, x: number, y: number, grain: BufferImageSource | null): Mesh<MeshGeometry, Shader> {
  const { width: w, height: h } = canvas;
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true, mipmapFilter: 'nearest' });
  // Recouvrement d'un demi-pixel : pas de couture visible entre deux morceaux.
  const geometry = new MeshGeometry({
    positions: new Float32Array([x, y, x + w + 0.5, y, x + w + 0.5, y + h + 0.5, x, y + h + 0.5]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
  const shader = grain
    ? new Shader({ glProgram: GlProgram.from({ vertex: VERTEX, fragment: FINE_FRAGMENT, name: 'sol-fin' }), resources: { uGround: source, uNoise: grain } })
    : new Shader({ glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'sol' }), resources: { uGround: source } });
  return new Mesh({ geometry, shader });
}

const smooth = (a: number, b: number, v: number): number => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};

/** Échantillons par case pour tout ce qui varie lentement : teintes, pentes, dunes. Bien moins que de pixels. */
const GRID = 8;

/** Sinus précalculé, lu une fois par pixel pour les rides du sable. */
const WAVE = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((i / 1024) * Math.PI * 2));
const WAVE_PER_RADIAN = 1024 / (Math.PI * 2);

/** Distance de chaque point de la grille au point marqué le plus proche, en cases (deux passes). */
function distanceTo(mask: Float32Array, S: number): Float32Array {
  const d = Float32Array.from(mask, (v) => (v ? 0 : 99));
  const relax = (i: number, j: number, cost: number): void => {
    if (d[j]! + cost < d[i]!) d[i] = d[j]! + cost;
  };
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    const i = y * S + x;
    relax(i, i - 1, 1); relax(i, i - S, 1); relax(i, i - S - 1, 1.41); relax(i, i - S + 1, 1.41);
  }
  for (let y = S - 2; y > 0; y--) for (let x = S - 2; x > 0; x--) {
    const i = y * S + x;
    relax(i, i + 1, 1); relax(i, i + S, 1); relax(i, i + S + 1, 1.41); relax(i, i + S - 1, 1.41);
  }
  return d;
}

/**
 * Ombrage des dunes : positif sur le flanc éclairé, négatif derrière la crête. Le vent souffle de gauche à
 * droite de l'écran, la lumière vient de la gauche. Rien près du fleuve ni au pied des falaises.
 */
function duneField(plain: Float32Array, rock: Float32Array, S: number, lookup: (u: number, v: number) => number): Float32Array {
  const G = S * GRID;
  const field = new Float32Array(G * G);
  const water = distanceTo(plain, S);
  const cliff = distanceTo(rock, S);
  for (let j = 0; j < G; j++) {
    const v = j / GRID;
    for (let i = 0; i < G; i++) {
      const u = i / GRID;
      const c = Math.min(S - 1, Math.round(v)) * S + Math.min(S - 1, Math.round(u));
      const far = smooth(2.5, 8, water[c]!) * smooth(0.8, 3, cliff[c]!);
      if (far <= 0) continue;
      const patch = smooth(0.44, 0.6, lookup(u * 3.1 + 70, v * 3.1 + 20));
      if (patch <= 0) continue;
      const wave = (u - v) * 0.17 + (lookup(u * 4.3 + 11, v * 4.3 + 47) - 0.5) * 5.2 + Math.sin((u + v) * 0.21) * 0.35;
      const s = wave - Math.floor(wave);
      // Montée longue et claire, crête, puis retombée courte et sombre.
      const crest = 0.74;
      const shade = s < crest ? smooth(0.2, crest, s) ** 1.7 : -(1 - smooth(crest + 0.03, 0.97, s)) * 0.85;
      field[j * G + i] = shade * far * patch;
    }
  }
  return field;
}

/**
 * Peint tout le sol sec : désert, plaine, lit du fleuve, pied des rochers. Les bords sont
 * mélangés pour effacer la grille. L'eau et la fertilité sont ajoutées par-dessus, voir water.ts.
 */
export function bakeGround(map: MapState, noise: Float32Array, grain: BufferImageSource | null): Container {
  const layer = new Container({ label: 'sol' });
  // Masques agrandis d'une case de chaque côté, pour prolonger la carte au-delà des bords.
  const S = SIZE + 2 * APRON + 2;
  const plain = new Float32Array(S * S);
  const wet = new Float32Array(S * S);
  const rock = new Float32Array(S * S);
  const high = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const mx = Math.max(0, Math.min(SIZE - 1, x - APRON - 1));
      const my = Math.max(0, Math.min(SIZE - 1, y - APRON - 1));
      const t = at(mx, my);
      const g = map.terrain[t]!;
      const i = y * S + x;
      if (g !== DESERT && g !== ROCK) plain[i] = 1;
      if (g === RIVER) wet[i] = 1;
      // La roche ne se prolonge pas hors de la carte : il n'y a pas de falaise pour la porter.
      const inside = x > APRON && y > APRON && x <= APRON + SIZE && y <= APRON + SIZE;
      if (g === ROCK && inside) rock[i] = 1;
      high[i] = g === RIVER ? 0 : g === REEDS ? 0.1 : g === DESERT || g === ROCK ? 1 : (map.height[t]! - 10) / 7;
    }
  }

  const sand = rgb(C.sand);
  const sandLight = rgb(C.sandLight);
  const sandDark = rgb(C.sandDark);
  const silt = rgb(C.siltLight);
  const grass = rgb(C.grass);
  const rockC = rgb(C.rockDark);
  const bed = rgb('#6d7a5e');
  const haze = rgb(HAZE);

  const lookup = (u: number, v: number): number => {
    const x = Math.floor(u);
    const y = Math.floor(v);
    const fx = u - x;
    const fy = v - y;
    const x0 = x & 255;
    const x1 = (x + 1) & 255;
    const y0 = (y & 255) << 8;
    const y1 = ((y + 1) & 255) << 8;
    return (
      (noise[y0 + x0]! * (1 - fx) + noise[y0 + x1]! * fx) * (1 - fy) + (noise[y1 + x0]! * (1 - fx) + noise[y1 + x1]! * fx) * fy
    );
  };

  // Ce qui varie lentement se calcule sur une grille lâche, puis se lit d'un coup pour chaque pixel.
  const G = S * GRID;
  const dunes = duneField(plain, rock, S, lookup);
  const tone = new Float32Array(G * G);
  const patch = new Float32Array(G * G);
  const tilt = new Float32Array(G * G);
  for (let j = 0, k = 0; j < G; j++) {
    const v = j / GRID - APRON - 0.5;
    for (let i = 0; i < G; i++, k++) {
      const u = i / GRID - APRON - 0.5;
      tone[k] = lookup(u * 5, v * 5);
      patch[k] = lookup(v * 13 + 40, u * 13 + 90);
      tilt[k] = lookup(u * 5 + 2.4, v * 5 - 2.4) - lookup(u * 5 - 2.4, v * 5 + 2.4);
    }
  }
  // Vrai si les quatre coins d'une case du masque sont du désert nu : le cas le plus courant, et le plus rapide.
  const bare = new Uint8Array(S * S);
  for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) {
    const i = y * S + x;
    bare[i] = [i, i + 1, i + S, i + S + 1].every((c) => !plain[c] && !rock[c] && !wet[c]) ? 1 : 0;
  }

  // Purement décoratif : le hasard du navigateur convient.
  const speck = Float32Array.from({ length: 65536 }, () => (Math.random() + Math.random() - 1) * 7);

  for (let cy = 0; cy < HEIGHT; cy += CHUNK) {
    for (let cx = 0; cx < WIDTH; cx += CHUNK) {
      const w = Math.min(CHUNK, WIDTH - cx);
      const h = Math.min(CHUNK, HEIGHT - cy);
      const [canvas, ctx] = makeCanvas(w, h);
      const image = ctx.createImageData(w, h);
      const px = image.data;
      let any = false;
      for (let y = 0; y < h; y++) {
        const b = (TOP + cy + y + 0.5) / 32;
        const shift = Math.floor(speck[(cy + y) & 0xffff]! * 7919 + (cy + y) * 40503) & 0xffff;
        for (let x = 0; x < w; x++) {
          const a = (LEFT + cx + x + 0.5) / 64;
          const u = b + a;
          const v = b - a;
          const out = Math.max(-u, u - SIZE, -v, v - SIZE);
          if (out > APRON) continue;
          any = true;
          const gx = (u + APRON + 0.5) * GRID;
          const gy = (v + APRON + 0.5) * GRID;
          const xi = gx <= 0 ? 0 : gx >= G - 2 ? G - 2 : gx | 0;
          const yi = gy <= 0 ? 0 : gy >= G - 2 ? G - 2 : gy | 0;
          const ax = gx - xi;
          const ay = gy - yi;
          const g00 = yi * G + xi;
          const g01 = g00 + G;
          const k00 = (1 - ax) * (1 - ay);
          const k10 = ax * (1 - ay);
          const k01 = (1 - ax) * ay;
          const k11 = ax * ay;
          const n1 = tone[g00]! * k00 + tone[g00 + 1]! * k10 + tone[g01]! * k01 + tone[g01 + 1]! * k11;
          const n2 = patch[g00]! * k00 + patch[g00 + 1]! * k10 + patch[g01]! * k01 + patch[g01 + 1]! * k11;
          const slope = tilt[g00]! * k00 + tilt[g00 + 1]! * k10 + tilt[g01]! * k01 + tilt[g01 + 1]! * k11;
          const dune = dunes[g00]! * k00 + dunes[g00 + 1]! * k10 + dunes[g01]! * k01 + dunes[g01 + 1]! * k11;
          const n3 = lookup(u * 41, v * 41);

          // Lecture lissée des masques, avec un léger décalage qui casse les lignes droites.
          const mu = u + APRON + 0.5 + (n1 - 0.5) * 1.5;
          const mv = v + APRON + 0.5 + (n2 - 0.5) * 1.1;
          const ix = Math.max(0, Math.min(S - 2, Math.floor(mu)));
          const iy = Math.max(0, Math.min(S - 2, Math.floor(mv)));
          const fx = Math.max(0, Math.min(1, mu - ix));
          const fy = Math.max(0, Math.min(1, mv - iy));
          const i0 = iy * S + ix;
          let p = 0;
          let r = 0;
          let q = 0;
          let hh = 1;
          if (!bare[i0]) {
            const w00 = (1 - fx) * (1 - fy);
            const w10 = fx * (1 - fy);
            const w01 = (1 - fx) * fy;
            const w11 = fx * fy;
            p = plain[i0]! * w00 + plain[i0 + 1]! * w10 + plain[i0 + S]! * w01 + plain[i0 + S + 1]! * w11;
            r = rock[i0]! * w00 + rock[i0 + 1]! * w10 + rock[i0 + S]! * w01 + rock[i0 + S + 1]! * w11;
            q = wet[i0]! * w00 + wet[i0 + 1]! * w10 + wet[i0 + S]! * w01 + wet[i0 + S + 1]! * w11;
            hh = high[i0]! * w00 + high[i0 + 1]! * w10 + high[i0 + S]! * w01 + high[i0 + S + 1]! * w11;
          }

          // Désert : pentes douces éclairées par la gauche, et rides de sable.
          const ripple = WAVE[(((u * 0.8 + v * 1.9) * 7 + n1 * 22) * WAVE_PER_RADIAN) & 1023]! * 0.5 + 0.5;
          let k = smooth(0.35, 0.75, n1) * 0.7 + slope * 1.6 + ripple * 0.1 + (n3 - 0.5) * 0.28;
          k = k < 0 ? 0 : k > 1 ? 1 : k;
          let cr = sandDark[0] + (sandLight[0] - sandDark[0]) * k;
          let cg = sandDark[1] + (sandLight[1] - sandDark[1]) * k;
          let cb = sandDark[2] + (sandLight[2] - sandDark[2]) * k;
          cr = cr * 0.6 + sand[0] * 0.4;
          cg = cg * 0.6 + sand[1] * 0.4;
          cb = cb * 0.6 + sand[2] * 0.4;
          if (dune > 0) {
            cr += (252 - cr) * dune * 0.42;
            cg += (233 - cg) * dune * 0.42;
            cb += (192 - cb) * dune * 0.42;
          } else if (dune < 0) {
            cr += (178 - cr) * -dune * 0.36;
            cg += (138 - cg) * -dune * 0.36;
            cb += (96 - cb) * -dune * 0.36;
          }

          if (r > 0) {
            const m = smooth(0.15, 0.75, r) * 0.55;
            cr += (rockC[0] - cr) * m;
            cg += (rockC[1] - cg) * m;
            cb += (rockC[2] - cb) * m;
          }
          if (p > 0) {
            const m = smooth(0.32, 0.68, p + (n3 - 0.5) * 0.35);
            // L'herbe pousse par plaques, plus dense près de l'eau.
            const g = smooth(0.4, 0.62, n2 + (0.5 - hh) * 0.28) * 0.75;
            const s = 0.86 + (n3 - 0.5) * 0.5 + (hh - 0.5) * 0.16;
            const pr = (silt[0] + (grass[0] - silt[0]) * g) * s;
            const pg = (silt[1] + (grass[1] - silt[1]) * g) * s;
            const pb = (silt[2] + (grass[2] - silt[2]) * g) * s;
            cr += (pr - cr) * m;
            cg += (pg - cg) * m;
            cb += (pb - cb) * m;
          }
          if (q > 0) {
            const m = smooth(0.3, 0.7, q);
            cr += (bed[0] - cr) * m;
            cg += (bed[1] - cg) * m;
            cb += (bed[2] - cb) * m;
          }
          // Grain fin : chaque ligne lit la table à un endroit différent, aucune trame n'apparaît.
          const grain = speck[(x + shift) & 0xffff]!;
          const fog = out <= 0 ? 0 : smooth(0, APRON, out + n1 * 2 - 1);
          const o = (y * w + x) * 4;
          px[o] = cr + grain + (haze[0] - cr) * fog;
          px[o + 1] = cg + grain + (haze[1] - cg) * fog;
          px[o + 2] = cb + grain + (haze[2] - cb) * fog;
          px[o + 3] = 255;
        }
      }
      if (!any) continue;
      ctx.putImageData(image, 0, 0);
      layer.addChild(groundMesh(canvas, LEFT + cx, TOP + cy, grain));
    }
  }
  return layer;
}

export function destroyGround(layer: Container): void {
  for (const child of [...layer.children]) {
    const mesh = child as Mesh<MeshGeometry, Shader>;
    const { shader, geometry } = mesh;
    const source = (shader!.resources as { uGround: CanvasSource }).uGround;
    // Dans cet ordre : une texture ne doit plus servir à aucun shader quand on la détruit.
    mesh.destroy();
    shader!.destroy();
    geometry.destroy();
    source.destroy();
  }
  layer.destroy({ children: true });
}
