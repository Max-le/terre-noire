/** Recettes des cartes. Chaque carte est originale et entièrement calculée à partir de ces valeurs. */
export interface MapDef {
  seed: number;
  river: {
    /** Axe suivi par le fleuve. */
    along: 'x' | 'y';
    /** Position moyenne du lit sur l'autre axe. */
    center: number;
    width: number;
    /** Écart maximal des méandres, et leur longueur. */
    bend: number;
    bendLength: number;
  };
  /** Largeur de la plaine sur la rive des petites, puis des grandes coordonnées. */
  plain: readonly [number, number];
  /** Densité des roseaux au bord de l'eau, en centièmes. */
  reeds: number;
  rocks: readonly { x: number; y: number; r: number }[];
  /** Points de passage de la route royale. Les segments suivent les axes. */
  road: readonly (readonly [number, number])[];
  /** Case au centre de l'écran au début de la partie. */
  start: readonly [number, number];
}

export const MAPS = {
  /** Mission 1 : une plaine large et sûre. */
  bend: {
    seed: 4127,
    river: { along: 'y', center: 13, width: 5, bend: 4, bendLength: 17 },
    plain: [5, 9],
    reeds: 45,
    rocks: [
      { x: 52, y: 12, r: 7 },
      { x: 58, y: 34, r: 6 },
      { x: 47, y: 55, r: 6 },
      { x: 3, y: 50, r: 4 },
    ],
    road: [[33, 0], [33, 22], [31, 22], [31, 45], [35, 45], [35, 63]],
    start: [28, 32],
  },
} as const satisfies Record<string, MapDef>;

export type MapId = keyof typeof MAPS;
