import { describe, expect, it } from 'vitest';
import { SCALE } from '../src/audio/cues';
import { SECTION, writeSection } from '../src/audio/music';

/** Hasard reproductible entre 0 et 1. */
const rolls = (seed: number) => () => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

describe('musique', () => {
  const songs = Array.from({ length: 200 }, (_, i) => writeSection(rolls(i * 97 + 5)));

  it('reste dans la gamme et dans la mesure, par petits pas, sans saut de plus d’une neuvième', () => {
    for (const notes of songs) {
      for (const n of notes) {
        expect(n.degree).toBeGreaterThanOrEqual(0);
        expect(n.degree).toBeLessThan(SCALE.length);
        expect(n.at + n.length).toBeLessThanOrEqual(SECTION);
      }
      const leaps = notes.slice(1).map((n, i) => Math.abs(n.degree - notes[i]!.degree));
      expect(Math.max(...leaps)).toBeLessThanOrEqual(8);
      expect(leaps.filter((l) => l <= 2).length / leaps.length).toBeGreaterThan(0.6);
    }
  });

  it('reprend son thème, laisse la première phrase en suspens et conclut la seconde sur la tonique', () => {
    for (const notes of songs) {
      const bar = (b: number) => notes.filter((n) => Math.floor(n.at / 8) === b).map((n) => `${n.at % 8}:${n.degree}`).join();
      expect(bar(4)).toBe(bar(0));
      expect(notes.filter((n) => n.at < SECTION / 2).at(-1)!.degree).toBe(4);
      expect([0, 7]).toContain(notes.at(-1)!.degree);
    }
  });
});
