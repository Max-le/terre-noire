import { CELLS, SIZE, eachNeighbor, xOf, yOf } from './grid';

/**
 * Parcours en largeur sur les routes. L'objet garde ses tableaux d'un appel à l'autre pour ne
 * rien allouer. L'ordre des voisins est fixe, donc le résultat est déterministe.
 */
export class RoadSearch {
  readonly dist = new Int16Array(CELLS);
  private readonly from = new Int16Array(CELLS);
  private readonly mark = new Int32Array(CELLS);
  private readonly queue = new Int16Array(CELLS);
  private gen = 0;

  /** Explore les routes depuis `starts`, jusqu'à `max` pas. */
  run(road: Uint8Array, starts: readonly number[], max = CELLS): void {
    const { dist, from, mark, queue } = this;
    const gen = ++this.gen;
    let head = 0;
    let tail = 0;
    for (const t of starts) {
      if (!road[t] || mark[t] === gen) continue;
      mark[t] = gen;
      dist[t] = 0;
      from[t] = -1;
      queue[tail++] = t;
    }
    while (head < tail) {
      const t = queue[head++]!;
      const d = dist[t]! + 1;
      if (d > max) continue;
      const x = xOf(t);
      for (let k = 0; k < 4; k++) {
        const n = k === 0 ? t - SIZE : k === 1 ? t + 1 : k === 2 ? t + SIZE : t - 1;
        if (n < 0 || n >= CELLS) continue;
        if ((k === 1 && x === SIZE - 1) || (k === 3 && x === 0)) continue;
        if (!road[n] || mark[n] === gen) continue;
        mark[n] = gen;
        dist[n] = d;
        from[n] = t;
        queue[tail++] = n;
      }
    }
  }

  reached(t: number): boolean {
    return this.mark[t] === this.gen;
  }

  /** Chemin du départ (compris) jusqu'à `t` (compris). */
  pathTo(t: number): number[] {
    const path: number[] = [];
    for (let c = t; c >= 0; c = this.from[c]!) path.push(c);
    return path.reverse();
  }

  /** La case atteinte la plus proche parmi `cells`, ou -1. */
  nearest(cells: readonly number[]): number {
    let best = -1;
    for (const t of cells) {
      if (this.reached(t) && (best < 0 || this.dist[t]! < this.dist[best]!)) best = t;
    }
    return best;
  }
}

/** Cases où l'on peut aller à pied depuis `start`, marquées 1. */
export function landReach(walkable: (t: number) => boolean, start: number): Uint8Array {
  const seen = new Uint8Array(CELLS);
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    eachNeighbor(stack.pop()!, (n) => {
      if (seen[n] || !walkable(n)) return;
      seen[n] = 1;
      stack.push(n);
    });
  }
  return seen;
}

/**
 * Plus court chemin à travers champs. La route coûte 2 par case, le reste 5 : les marcheurs
 * prennent la route quand elle existe. Renvoie null si aucun but n'est accessible.
 */
export function landPath(
  walkable: (t: number) => boolean,
  road: Uint8Array,
  start: number,
  isGoal: (t: number) => boolean,
): number[] | null {
  const cost = new Int32Array(CELLS).fill(-1);
  const from = new Int16Array(CELLS).fill(-1);
  const done = new Uint8Array(CELLS);
  // File à godets : les coûts d'une étape sont de petits entiers.
  const buckets: number[][] = [];
  const push = (t: number, c: number): void => {
    (buckets[c] ??= []).push(t);
  };
  cost[start] = 0;
  push(start, 0);
  for (let c = 0; c < buckets.length; c++) {
    const bucket = buckets[c];
    if (!bucket) continue;
    for (let i = 0; i < bucket.length; i++) {
      const t = bucket[i]!;
      if (done[t] || cost[t] !== c) continue;
      done[t] = 1;
      if (isGoal(t)) {
        const path: number[] = [];
        for (let p = t; p >= 0; p = from[p]!) path.push(p);
        return path.reverse();
      }
      const x = xOf(t);
      const y = yOf(t);
      for (let k = 0; k < 4; k++) {
        if ((k === 0 && y === 0) || (k === 1 && x === SIZE - 1) || (k === 2 && y === SIZE - 1) || (k === 3 && x === 0)) continue;
        const n = k === 0 ? t - SIZE : k === 1 ? t + 1 : k === 2 ? t + SIZE : t - 1;
        if (done[n] || !walkable(n)) continue;
        const nc = c + (road[n] ? 2 : 5);
        if (cost[n]! < 0 || nc < cost[n]!) {
          cost[n] = nc;
          from[n] = t;
          push(n, nc);
        }
      }
    }
  }
  return null;
}
