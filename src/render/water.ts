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

  float water = smoothstep(-0.10, 0.10, depth);
  if (water > 0.001) {
    float k = clamp(depth / 4.2, 0.0, 1.0);
    vec3 w = mix(vec3(0.40, 0.60, 0.54), vec3(0.13, 0.38, 0.47), smoothstep(0.0, 1.0, k));
    if (uCalm < 0.5) {
      float a = texture(uNoise, vCell * vec2(0.17, 0.09) + vec2(uTime * 0.006, uTime * 0.021)).r;
      float b = texture(uNoise, vCell * vec2(0.23, 0.13) + vec2(-uTime * 0.009, uTime * 0.014)).r;
      float wave = (a + b) * 0.5;
      w += (wave - 0.5) * 0.22;
      w += smoothstep(0.60, 0.68, wave) * 0.16 * k;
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

/** Eau et fertilité, dessinées en un seul maillage sur les cases qui peuvent être mouillées. */
export class WaterLayer {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  private readonly pixels = new Uint8Array(CELLS * 4);
  private readonly data: BufferImageSource;
  private readonly noise: BufferImageSource;
  private readonly uniforms: UniformGroup;

  constructor(map: MapState, noise: Float32Array, calm: boolean) {
    this.data = new BufferImageSource({
      resource: this.pixels, width: SIZE, height: SIZE, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'clamp-to-edge',
      alphaMode: 'no-premultiply-alpha',
    });
    const texels = new Uint8Array(256 * 256 * 4);
    noise.forEach((v, i) => texels.fill(Math.round(v * 255), i * 4, i * 4 + 4));
    this.noise = new BufferImageSource({
      resource: texels, width: 256, height: 256, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'repeat',
      alphaMode: 'no-premultiply-alpha',
    });
    this.uniforms = new UniformGroup({
      uLevel: { value: 8, type: 'f32' },
      uTime: { value: 0, type: 'f32' },
      uCalm: { value: calm ? 1 : 0, type: 'f32' },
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

  /** Niveau en coudées, temps en secondes. */
  animate(level: number, time: number): void {
    const u = this.uniforms.uniforms as { uLevel: number; uTime: number };
    u.uLevel = level;
    u.uTime = time;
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
