/** Hasard déterministe. L'état tient dans un entier de 32 bits, enregistré avec la partie. */
export interface RngState {
  rng: number;
}

/** Entier de 32 bits suivant (splitmix32). */
export function nextU32(s: RngState): number {
  s.rng = (s.rng + 0x9e3779b9) >>> 0;
  return mix(s.rng);
}

function mix(z: number): number {
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
  return (z ^ (z >>> 15)) >>> 0;
}

/** Entier dans [0, n[. */
export function randInt(s: RngState, n: number): number {
  return Math.floor((nextU32(s) / 4294967296) * n);
}

/** Vrai avec une probabilité de `p` sur `q`. */
export function chance(s: RngState, p: number, q: number): boolean {
  return randInt(s, q) < p;
}

/** Valeur dans [0, 1[ qui ne dépend que de ses arguments. Sert aux cartes et aux crues. */
export function hash01(seed: number, a: number, b = 0): number {
  let h = (seed ^ Math.imul(a + 0x5bd1, 0x27d4eb2d)) >>> 0;
  h = mix((h ^ Math.imul(b + 0x3c6e, 0x165667b1)) >>> 0);
  return mix((h + 0x9e3779b9) >>> 0) / 4294967296;
}
