/** Leçons du tutoriel, dans l'ordre. Les textes sont dans src/text, les conditions dans src/app. */
export const LESSONS = [
  'look', 'houses', 'well', 'time', 'road', 'farm', 'granary', 'market', 'inspect', 'grow', 'advice', 'harvest', 'done',
] as const;
export type LessonId = (typeof LESSONS)[number];

/** Emplacements proposés sur la carte de la leçon : coin et côté du bâtiment. */
export const LESSON_SPOTS: Partial<Record<LessonId, readonly { x: number; y: number; size: number }[]>> = {
  houses: [
    { x: 29, y: 26, size: 2 }, { x: 29, y: 28, size: 2 }, { x: 32, y: 26, size: 2 },
    { x: 32, y: 28, size: 2 }, { x: 29, y: 30, size: 2 }, { x: 32, y: 30, size: 2 },
  ],
  well: [{ x: 28, y: 29, size: 1 }],
  road: Array.from({ length: 11 }, (_, i) => ({ x: 20 + i, y: 38, size: 1 })),
  farm: [{ x: 23, y: 35, size: 3 }],
  granary: [{ x: 28, y: 34, size: 3 }],
  market: [{ x: 32, y: 34, size: 2 }],
};
