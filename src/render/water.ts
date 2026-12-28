import { BufferImageSource, GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js';
import { CELLS, SIZE, at } from '../sim/grid';
import { DESERT, REEDS, RIVER, ROCK, type MapState } from '../sim/types';
import { APRON } from './ground';

const VERTEX = `#version 300 es
precision highp float;
in vec2 aPosition;
in vec2 aUV;
out vec2 vCell;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vCell = aUV;
}`;

/**
 * Une case de données par case de carte : R = hauteur de crue qui la couvre (en dixièmes de
 * coudée), V = fertilité, B = plaine. La lecture lissée donne des rives courbes.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vCell;
out vec4 finalColor;
uniform sampler2D uData;
uniform sampler2D uNoise;
uniform float uLevel;
uniform float uTime;
uniform float uCalm;
uniform float uSilt;
uniform float uAcross;
uniform float uGreen;
uniform float uGold;
void main() {
  vec4 d = texture(uData, vCell / ${SIZE}.0);
  float n = texture(uNoise, vCell * 0.061).r - 0.5;
  float ground = d.r * 25.5 + n * 1.5;
  float depth = uLevel - ground;

  // Terre noire : la fertilité assombrit le sol, son absence le blanchit.
  float soil = smoothstep(0.35, 0.75, d.b);
  float rich = d.g;
  vec3 earth = mix(vec3(0.80, 0.70, 0.52), vec3(0.17, 0.11, 0.06), smoothstep(0.25, 0.75, rich));
  float ea = soil * mix(0.5, 0.42, rich);
  vec4 c = vec4(earth * ea, ea);
  // La plaine reverdit après la crue, puis jaunit à la moisson. Rien ne pousse sur une terre épuisée.
  float m = texture(uNoise, vCell * 0.21 + 0.4).r;
  float grow = soil * smoothstep(0.35, 0.85, rich) * uGreen * smoothstep(0.34, 0.60, m);
  vec3 herb = mix(vec3(0.36, 0.47, 0.17), vec3(0.72, 0.58, 0.26), uGold);
  float ga = grow * 0.62;
  c = vec4(herb * ga, ga) + c * (1.0 - ga);

  float water = smoothstep(-0.10, 0.10, depth);
  if (water > 0.001) {
    float k = clamp(depth / 4.2, 0.0, 1.0);
    vec3 clear = mix(vec3(0.40, 0.60, 0.54), vec3(0.13, 0.38, 0.47), smoothstep(0.0, 1.0, k));
    // En crue, le fleuve charrie le limon rouge des hauts plateaux.
    vec3 muddy = mix(vec3(0.70, 0.54, 0.35), vec3(0.57, 0.45, 0.29), smoothstep(0.0, 1.0, k));
    // Des traînées plus ou moins chargées, étirées par le courant.
    vec2 flow = mix(vCell, vCell.yx, uAcross);
    float plume = texture(uNoise, flow * vec2(0.075, 0.021) + vec2(0.0, uTime * 0.004)).r;
    vec3 w = mix(clear, muddy, uSilt * (0.50 + 0.42 * smoothstep(0.36, 0.64, plume)));
    if (uCalm < 0.5) {
      // Repère du courant : x en travers du fleuve, y dans son sens.
      vec2 q = mix(vCell, vCell.yx, uAcross);
      float a = texture(uNoise, q * vec2(0.17, 0.07) + vec2(uTime * 0.006, uTime * 0.021)).r;
      float b = texture(uNoise, q * vec2(0.23, 0.10) + vec2(-uTime * 0.009, uTime * 0.014)).r;
      w += ((a + b) * 0.5 - 0.5) * 0.20;
      // Reflets : de petits traits de lumière étirés par le courant.
      float s = texture(uNoise, q * vec2(0.62, 0.20) + vec2(uTime * 0.013, uTime * 0.034)).r;
      float t = texture(uNoise, q * vec2(0.85, 0.27) - vec2(uTime * 0.017, -uTime * 0.026)).r;
      w += smoothstep(0.60, 0.72, (s + t) * 0.5) * 0.20 * smoothstep(0.1, 0.7, k);
      float foam = smoothstep(0.02, 0.12, depth + (a - 0.5) * 0.4) * (1.0 - smoothstep(0.12, 0.42, depth + (b - 0.5) * 0.5));
      w = mix(w, vec3(0.86, 0.92, 0.84), foam * 0.42);
    } else {
      w += n * 0.12;
    }
    float wa = water * mix(0.62, 0.96, smoothstep(0.0, 0.55, k));
    c = vec4(w * wa, wa) + c * (1.0 - wa);
  }
  vec2 o = max(-vCell, vCell - ${SIZE}.0);
  float fade = 1.0 - smoothstep(0.0, ${APRON}.0, max(o.x, o.y));
  finalColor = c * fade;
}`;

/** Hauteurs hors plaine : le lit est sous l'eau toute l'année, le désert jamais. */
const RIVER_GROUND = 5;
const EDGE_GROUND = 19.6;
const DRY_GROUND = 25;

/** Aspect de la nature à un moment de l'année. */
export interface SeasonLook {
  silt: number;
  green: number;
  gold: number;
  /** Voile de lumière : rouge, vert, bleu et force. */
  light: readonly [number, number, number, number];
}

/** Repères au début de chaque mois ; on passe de l'un à l'autre sans à-coup. */
const YEAR: readonly SeasonLook[] = [
  { silt: 0.35, green: 0.0, gold: 1.0, light: [0.55, 0.72, 0.95, 0.03] },
  { silt: 1.0, green: 0.1, gold: 0.5, light: [0.5, 0.7, 0.95, 0.055] },
  { silt: 0.9, green: 0.2, gold: 0.0, light: [0.5, 0.7, 0.95, 0.055] },
  { silt: 0.6, green: 0.45, gold: 0.0, light: [0.6, 0.78, 0.92, 0.04] },
  { silt: 0.2, green: 0.8, gold: 0.0, light: [0.8, 0.9, 0.7, 0.02] },
  { silt: 0.05, green: 1.0, gold: 0.0, light: [0.9, 0.95, 0.7, 0.02] },
  { silt: 0.0, green: 1.0, gold: 0.05, light: [1.0, 0.95, 0.7, 0.02] },
  { silt: 0.0, green: 1.0, gold: 0.25, light: [1.0, 0.92, 0.62, 0.03] },
  { silt: 0.0, green: 0.95, gold: 0.65, light: [1.0, 0.85, 0.5, 0.045] },
  { silt: 0.0, green: 0.8, gold: 0.95, light: [1.0, 0.8, 0.42, 0.06] },
  { silt: 0.0, green: 0.55, gold: 1.0, light: [1.0, 0.76, 0.42, 0.06] },
  { silt: 0.05, green: 0.25, gold: 1.0, light: [0.95, 0.74, 0.5, 0.045] },
];

/** `month` de 1 à 12, `part` : avancement dans le mois, de 0 à 1. */
export function seasonLook(month: number, part: number): SeasonLook {
  const a = YEAR[month - 1]!;
  const b = YEAR[month % 12]!;
  const mix = (p: number, q: number): number => p + (q - p) * part;
  return {
    silt: mix(a.silt, b.silt), green: mix(a.green, b.green), gold: mix(a.gold, b.gold),
    light: [mix(a.light[0], b.light[0]), mix(a.light[1], b.light[1]), mix(a.light[2], b.light[2]), mix(a.light[3], b.light[3])],
  };
}

/** Eau et fertilité, dessinées en un seul maillage sur les cases qui peuvent être mouillées. */
export class WaterLayer {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  private readonly pixels = new Uint8Array(CELLS * 4);
  private readonly data: BufferImageSource;
  /** Partagé avec la couche du ciel. */
  readonly noise: BufferImageSource;
  private readonly uniforms: UniformGroup;

  /** `along` : axe suivi par le fleuve, pour étirer les reflets dans le sens du courant. */
  constructor(map: MapState, noise: Float32Array, calm: boolean, along: 'x' | 'y') {
    this.data = new BufferImageSource({
      resource: this.pixels, width: SIZE, height: SIZE, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'clamp-to-edge',
      alphaMode: 'no-premultiply-alpha',
    });
    const texels = new Uint8Array(256 * 256 * 4);
    // Rouge : bruit doux, pour l'eau et les nuages. Vert et bleu : grains de sable indépendants.
    noise.forEach((v, i) => texels.set([Math.round(v * 255), Math.random() * 256, Math.random() * 256, 255], i * 4));
    this.noise = new BufferImageSource({
      resource: texels, width: 256, height: 256, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'repeat',
      alphaMode: 'no-premultiply-alpha',
    });
    this.uniforms = new UniformGroup({
      uLevel: { value: 8, type: 'f32' },
      uTime: { value: 0, type: 'f32' },
      uCalm: { value: calm ? 1 : 0, type: 'f32' },
      uSilt: { value: 0, type: 'f32' },
      uAcross: { value: along === 'x' ? 1 : 0, type: 'f32' },
      uGreen: { value: 0, type: 'f32' },
      uGold: { value: 0, type: 'f32' },
    });
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'eau' }),
      resources: { uData: this.data, uNoise: this.noise, water: this.uniforms },
    });
    this.mesh = new Mesh({ geometry: waterGeometry(map), shader });
    this.mesh.label = 'eau';
    this.refresh(map);
  }

  /** À appeler quand le terrain ou la fertilité change. */
  refresh(map: MapState): void {
    const { pixels } = this;
    for (let t = 0; t < CELLS; t++) {
      const g = map.terrain[t]!;
      let ground = DRY_GROUND;
      if (g === RIVER) ground = RIVER_GROUND;
      else if (map.height[t]) ground = map.height[t]! - 0.5;
      else if (g === DESERT || g === ROCK) ground = nearPlain(map, t) ? EDGE_GROUND : DRY_GROUND;
      pixels[t * 4] = Math.round(ground * 10);
      pixels[t * 4 + 1] = g === REEDS ? 180 : Math.round(map.fertility[t]! * 2.55);
      pixels[t * 4 + 2] = map.height[t] && g !== REEDS ? 255 : 0;
      pixels[t * 4 + 3] = 255;
    }
    this.data.update();
  }

  /** Niveau en coudées, temps en secondes, couleurs de saison de 0 à 1. */
  animate(level: number, time: number, season: SeasonLook): void {
    const u = this.uniforms.uniforms as { uLevel: number; uTime: number; uSilt: number; uGreen: number; uGold: number };
    u.uLevel = level;
    u.uTime = time;
    u.uSilt = season.silt;
    u.uGreen = season.green;
    u.uGold = season.gold;
  }

  destroy(): void {
    const { geometry, shader } = this.mesh;
    this.mesh.destroy();
    shader?.destroy();
    geometry.destroy();
    this.data.destroy();
    this.noise.destroy();
  }
}

function nearPlain(map: MapState, t: number): boolean {
  const x = t % SIZE;
  const y = (t - x) / SIZE;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && map.height[at(nx, ny)]) return true;
    }
  }
  return false;
}

/** Un quadrilatère par suite de cases à couvrir, bande extérieure comprise. */
function waterGeometry(map: MapState): MeshGeometry {
  const positions: number[] = [];
  const cells: number[] = [];
  const indices: number[] = [];
  const needs = (x: number, y: number): boolean => {
    const cx = Math.max(0, Math.min(SIZE - 1, x));
    const cy = Math.max(0, Math.min(SIZE - 1, y));
    const t = at(cx, cy);
    return map.terrain[t] === RIVER || map.height[t]! > 0 || nearPlain(map, t);
  };
  for (let y = -APRON; y < SIZE + APRON; y++) {
    for (let x = -APRON; x < SIZE + APRON; x++) {
      if (!needs(x, y)) continue;
      let end = x + 1;
      while (end < SIZE + APRON && needs(end, y)) end++;
      const base = cells.length / 2;
      for (const [u, v] of [[x, y], [end, y], [end, y + 1], [x, y + 1]] as const) {
        positions.push((u - v) * 32, (u + v) * 16);
        cells.push(u, v);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      x = end;
    }
  }
  return new MeshGeometry({
    positions: new Float32Array(positions), uvs: new Float32Array(cells), indices: new Uint32Array(indices),
  });
}
