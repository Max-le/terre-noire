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
  /** Mission 2 : le fleuve traverse le sud. Berges de roseaux, plaine étroite. */
  marsh: {
    seed: 9051,
    river: { along: 'x', center: 46, width: 6, bend: 5, bendLength: 19 },
    plain: [7, 6],
    reeds: 72,
    rocks: [
      { x: 10, y: 8, r: 6 },
      { x: 40, y: 5, r: 5 },
      { x: 58, y: 18, r: 6 },
      { x: 30, y: 60, r: 3 },
    ],
    road: [[0, 28], [18, 28], [18, 25], [41, 25], [41, 29], [63, 29]],
    start: [28, 30],
  },
  /** Mission 3 : la falaise serre la plaine. La pierre est proche, la terre est rare. */
  cliffs: {
    seed: 6617,
    river: { along: 'y', center: 16, width: 5, bend: 5, bendLength: 15 },
    plain: [5, 6],
    reeds: 50,
    rocks: [
      { x: 51, y: 24, r: 8 },
      { x: 56, y: 42, r: 8 },
      { x: 45, y: 6, r: 6 },
      { x: 48, y: 60, r: 5 },
      { x: 2, y: 20, r: 5 },
    ],
    road: [[34, 63], [34, 44], [31, 44], [31, 18], [35, 18], [35, 0]],
    start: [31, 32],
  },
} as const satisfies Record<string, MapDef>;

export type MapId = keyof typeof MAPS;
