/** Étages de la pyramide, du premier au dernier : pierre à livrer et journées de travail. */
export const PYRAMID_STAGES = [
  { stone: 90, work: 2700 },
  { stone: 130, work: 4800 },
  { stone: 120, work: 4600 },
  { stone: 100, work: 3900 },
  { stone: 70, work: 3000 },
  { stone: 50, work: 2400 },
] as const;

/** Pierre que le chantier accepte d'avance, en plus de l'étage en cours. */
export const SITE_BUFFER = 40;

/** Part des paysans qui rejoignent le chantier pendant la crue, en centièmes. */
export const FLOOD_HANDS = 60;
