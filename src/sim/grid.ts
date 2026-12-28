/** Grille carrée de 64 cases de côté. Une case est désignée par un indice unique. */
export const SIZE = 64;
export const CELLS = SIZE * SIZE;

export const at = (x: number, y: number): number => y * SIZE + x;
export const xOf = (t: number): number => t % SIZE;
export const yOf = (t: number): number => (t / SIZE) | 0;
export const inMap = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

/** Ordre fixe des voisins : il fait partie du déterminisme. */
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** Appelle `f` pour chaque voisin orthogonal présent sur la carte. */
export function eachNeighbor(t: number, f: (n: number) => void): void {
  const x = xOf(t);
  const y = yOf(t);
  if (y > 0) f(t - SIZE);
  if (x < SIZE - 1) f(t + 1);
  if (y < SIZE - 1) f(t + SIZE);
  if (x > 0) f(t - 1);
}

/** Appelle `f` pour chaque case d'un carré de côté `size`. */
export function eachCell(x: number, y: number, size: number, f: (t: number, cx: number, cy: number) => void): void {
  for (let cy = y; cy < y + size; cy++) {
    for (let cx = x; cx < x + size; cx++) {
      if (inMap(cx, cy)) f(at(cx, cy), cx, cy);
    }
  }
}

/** Distance (de Tchebychev) entre une case et un carré. 0 si la case est dedans. */
export function distToSquare(cx: number, cy: number, x: number, y: number, size: number): number {
  const dx = cx < x ? x - cx : cx > x + size - 1 ? cx - (x + size - 1) : 0;
  const dy = cy < y ? y - cy : cy > y + size - 1 ? cy - (y + size - 1) : 0;
  return Math.max(dx, dy);
}
