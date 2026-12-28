import { SCALE } from './cues';
import { drum, playBuffer, reed, type Out } from './synth';

/** Durée d'un temps, en secondes. */
export const BEAT = 0.46;
/** Temps par partie, et ce que joue chacune : harpe seule, avec tambour, avec flûte, puis silence. */
const SECTION = 64;
const PARTS = [
  { root: 0, drums: false, reed: false },
  { root: 3, drums: true, reed: false },
  { root: 0, drums: true, reed: true },
  null,
] as const;

/**
 * Musique sans fin : une basse tenue, une harpe qui se promène sur la gamme, un tambour discret et une
 * flûte de temps en temps. De vrais silences entre les parties, pour ne pas lasser.
 */
export class Composer {
  private count = 0;
  private note = 5;
  private rest = 0;

  constructor(
    private readonly noise: AudioBuffer,
    private readonly strings: readonly AudioBuffer[],
  ) {}

  /** Joue le temps suivant à l'instant `at`. */
  beat(o: Out, at: number): void {
    const bar = this.count % 8;
    const part = PARTS[Math.floor(this.count / SECTION) % PARTS.length];
    if (part) {
      if (bar === 0) playBuffer(o, this.strings[part.root]!, at, 0.2, 0.5);
      if (bar === 4) playBuffer(o, this.strings[4]!, at, 0.13, 0.5);
      if (part.drums) {
        if (bar === 0) drum(o, this.noise, at, 0.13);
        if (bar === 3 || bar === 6) drum(o, this.noise, at, 0.09, true);
        if (bar === 5) drum(o, this.noise, at, 0.08);
      }
      this.harp(o, at, bar);
      if (part.reed && this.count % 16 === 0) this.flute(o, at);
    }
    this.count++;
  }

  /** Marche au hasard sur la gamme, par petits pas, avec des respirations. */
  private harp(o: Out, at: number, bar: number): void {
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (Math.random() < (bar === 0 ? 0.1 : 0.36)) return;
    this.note = Math.max(2, Math.min(SCALE.length - 1, this.note + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]!));
    playBuffer(o, this.strings[this.note]!, at, 0.2);
    // Parfois une petite note de passage.
    if (Math.random() < 0.28) playBuffer(o, this.strings[Math.max(2, this.note - 1)]!, at + BEAT / 2, 0.13);
    if (bar === 7 && Math.random() < 0.5) this.rest = 3 + Math.floor(Math.random() * 5);
  }

  private flute(o: Out, at: number): void {
    let i = 7 + Math.floor(Math.random() * 3);
    let t = at;
    for (let k = 0; k < 4; k++) {
      const length = BEAT * (k === 3 ? 4 : 1 + Math.floor(Math.random() * 2));
      reed(o, this.noise, SCALE[i]!, t, length * 0.96, 0.075);
      t += length;
      i = Math.max(4, Math.min(SCALE.length - 1, i + [-2, -1, 1][Math.floor(Math.random() * 3)]!));
    }
  }
}
