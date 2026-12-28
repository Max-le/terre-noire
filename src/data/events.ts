/** Rencontres et imprévus. Chacun propose deux réponses, toujours chiffrées avant de choisir. */
export const EVENT_IDS = ['nomads', 'locusts', 'levy', 'master', 'bull', 'barge', 'fever'] as const;
export type EventId = (typeof EVENT_IDS)[number];

export const EVENTS = {
  /** Jours avant la première rencontre, puis entre deux (minimum et part aléatoire). */
  firstAfterDays: 300,
  everyDays: 130,
  extraDays: 110,
  /** Sans réponse dans ce délai, la seconde option s'applique. */
  answerDays: 60,
  nomads: { grain: 150, groups: 4, snubFavor: 3 },
  /** Elles arrivent vite : le délai est plus court, et finit toujours avant la moisson. */
  locusts: { cost: 90, chance: 50, loss: 40, answerDays: 30 },
  levy: { grain: 300, pay: 130, snubFavor: 8 },
  master: { cost: 120, bonus: 30, days: 360 },
  bull: { cost: 60, favor: 14, sale: 90, saleFavor: 10 },
  barge: { cost: 130, stone: 60 },
  fever: { cost: 110, relief: 45, harm: 22 },
} as const;
