import { type BufferImageSource, GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js';
import { SIZE } from '../sim/grid';
import { APRON } from './ground';

const VERTEX = `#version 300 es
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

/** Grandes ombres molles, plus une légère lumière de saison. */
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vCell;
out vec4 finalColor;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uLight;
void main() {
  vec2 p = vCell * 0.0105 + vec2(uTime * 0.0016, -uTime * 0.0007);
  float n = texture(uNoise, p).r * 0.7 + texture(uNoise, p * 2.7 + 0.31).r * 0.3;
  float shade = smoothstep(0.53, 0.70, n) * 0.20;
  vec4 light = vec4(uLight.rgb * uLight.a, uLight.a);
  finalColor = vec4(0.10 * shade, 0.08 * shade, 0.16 * shade, shade) + light * (1.0 - shade);
}`;

/** Voile de lumière et d'ombres au-dessus de la ville. */
export class SkyLayer {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  private readonly uniforms: UniformGroup;

  constructor(noise: BufferImageSource) {
    const a = -APRON;
    const b = SIZE + APRON;
    const corners = [[a, a], [b, a], [b, b], [a, b]] as const;
    this.uniforms = new UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uLight: { value: new Float32Array([1, 0.9, 0.7, 0]), type: 'vec4<f32>' },
    });
    this.mesh = new Mesh({
      geometry: new MeshGeometry({
        positions: new Float32Array(corners.flatMap(([u, v]) => [(u - v) * 32, (u + v) * 16])),
        uvs: new Float32Array(corners.flat()),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({ glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'ciel' }), resources: { uNoise: noise, sky: this.uniforms } }),
    });
    this.mesh.label = 'ciel';
  }

  animate(time: number, light: readonly [number, number, number, number]): void {
    const u = this.uniforms.uniforms as { uTime: number; uLight: Float32Array };
    u.uTime = time;
    u.uLight.set(light);
    this.uniforms.update();
  }

  destroy(): void {
    const { geometry, shader } = this.mesh;
    this.mesh.destroy();
    shader?.destroy();
    geometry.destroy();
  }
}
