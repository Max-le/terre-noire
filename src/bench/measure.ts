/** Durées d'images, en millisecondes, et ce qu'on en retient. */
export interface FrameReport {
  frames: number;
  seconds: number;
  average: number;
  /** Images par seconde pendant le 1 % d'images les plus lentes. */
  low1: number;
  /** Les cinq images les plus lentes, en ms. */
  slowest: number[];
  /** Part des images au-delà de 17,5 ms, c'est-à-dire sous 60 images par seconde avec une petite marge. */
  late: number;
  /** Temps de calcul moyen et maximal par image, en ms, sans l'attente de l'écran. */
  workAverage: number;
  workMax: number;
}

export function summarize(gaps: readonly number[], work: readonly number[]): FrameReport {
  const total = gaps.reduce((s, v) => s + v, 0);
  const sorted = [...gaps].sort((a, b) => b - a);
  const worst = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 100)));
  const worstMean = worst.reduce((s, v) => s + v, 0) / worst.length;
  return {
    frames: gaps.length,
    seconds: total / 1000,
    average: total > 0 ? (gaps.length * 1000) / total : 0,
    low1: worstMean > 0 ? 1000 / worstMean : 0,
    slowest: sorted.slice(0, 5),
    late: gaps.length ? gaps.filter((g) => g > 17.5).length / gaps.length : 0,
    workAverage: work.reduce((s, v) => s + v, 0) / Math.max(1, work.length),
    workMax: Math.max(0, ...work),
  };
}
