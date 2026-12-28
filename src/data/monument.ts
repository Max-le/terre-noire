/** Étages de la pyramide, du premier au dernier : pierre à livrer et journées de travail. */
export const PYRAMID_STAGES = [
  { stone: 40, work: 1200 },
  { stone: 60, work: 2200 },
  { stone: 50, work: 2000 },
  { stone: 40, work: 1600 },
  { stone: 30, work: 1200 },
  { stone: 20, work: 900 },
] as const;

/** Pierre que le chantier accepte d'avance, en plus de l'étage en cours. */
export const SITE_BUFFER = 20;

/** Part des paysans qui rejoignent le chantier pendant la crue, en centièmes. */
export const FLOOD_HANDS = 60;
