import type { GameEvent } from '../sim/world';
import { drum, hiss, playBuffer, reed, sistrum, tone, type Out } from './synth';

/** Gamme de ré hijaz : seconde augmentée, couleur orientale. Fréquences en hertz. */
export const SCALE = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 369.99, 392.0, 440.0];

export type Cue = GameEvent['type'] | 'click' | 'road';

export const CUES = [
  'click', 'road', 'built', 'demolished', 'coin', 'upgrade', 'decay', 'good', 'warn', 'bad', 'flood', 'harvest', 'feast', 'event', 'stage', 'monument', 'won', 'lost',
] as const satisfies readonly Cue[];

/** Joue un effet. `n` : bruit blanc, `strings` : une corde pincée par note de la gamme. */
export function playCue(o: Out, n: AudioBuffer, strings: readonly AudioBuffer[], cue: Cue, now: number): void {
  const string = (i: number, at: number, gain: number, rate = 1): void => playBuffer(o, strings[i]!, now + at, gain, rate);
  switch (cue) {
    case 'click':
      hiss(o, n, 'bandpass', 2100, 1500, now, 0.03, 0.16, 3);
      tone(o, 'triangle', 620, now, 0.04, 0.07, 420);
      break;
    case 'road':
      for (let i = 0; i < 3; i++) hiss(o, n, 'bandpass', 1300, 700, now + i * 0.05, 0.09, 0.42, 1.2);
      break;
    case 'built':
      tone(o, 'sine', 150, now, 0.16, 0.42, 62);
      hiss(o, n, 'lowpass', 1500, 300, now, 0.12, 0.22);
      hiss(o, n, 'bandpass', 2400, 1800, now + 0.07, 0.04, 0.12, 3);
      break;
    case 'demolished':
      hiss(o, n, 'lowpass', 1300, 180, now, 0.5, 0.42);
      for (let i = 0; i < 6; i++) tone(o, 'triangle', 110 + Math.random() * 130, now + 0.04 + Math.random() * 0.3, 0.07, 0.13, 60);
      break;
    case 'coin':
      for (const [f, t] of [[1318, 0], [1760, 0.07], [2217, 0.13]] as const) {
        tone(o, 'sine', f, now + t, 0.3, 0.12);
        tone(o, 'sine', f * 2.76, now + t, 0.12, 0.025);
      }
      break;
    case 'upgrade':
      [4, 7, 9].forEach((i, k) => string(i, k * 0.075, 0.2));
      break;
    case 'decay':
      [5, 3].forEach((i, k) => string(i, k * 0.13, 0.17));
      break;
    case 'good':
      sistrum(o, n, now, 0.16);
      string(7, 0.05, 0.22);
      string(9, 0.17, 0.2);
      break;
    case 'warn':
      drum(o, n, now, 0.3, true);
      drum(o, n, now + 0.16, 0.3, true);
      reed(o, n, 220, now + 0.02, 0.5, 0.1);
      break;
    case 'bad':
      drum(o, n, now, 0.5);
      drum(o, n, now + 0.2, 0.55);
      reed(o, n, 196, now, 0.9, 0.11);
      reed(o, n, 207.6, now + 0.05, 0.85, 0.09);
      break;
    case 'flood':
      hiss(o, n, 'bandpass', 260, 900, now, 3.4, 0.3, 0.8, 1.6);
      hiss(o, n, 'lowpass', 300, 160, now + 0.6, 3.6, 0.28, 0.6, 1.4);
      reed(o, n, 146.8, now + 0.4, 2.4, 0.08);
      break;
    case 'event':
      sistrum(o, n, now, 0.12);
      reed(o, n, SCALE[7]!, now + 0.05, 0.42, 0.1);
      reed(o, n, SCALE[9]!, now + 0.45, 0.7, 0.11);
      break;
    case 'harvest':
      for (let i = 0; i < 8; i++) hiss(o, n, 'highpass', 5200, 4600, now + i * 0.11, 0.07, i % 2 ? 0.07 : 0.13);
      [2, 4, 7, 9].forEach((i, k) => string(i, 0.1 + k * 0.16, 0.22));
      break;
    case 'feast':
      for (let i = 0; i < 12; i++) {
        drum(o, n, now + i * 0.19, 0.3, i % 3 !== 0);
        if (i % 2) sistrum(o, n, now + i * 0.19, 0.12);
      }
      [7, 9, 10, 11, 10, 9, 7].forEach((i, k) => reed(o, n, SCALE[i]!, now + 0.2 + k * 0.28, 0.34, 0.1));
      break;
    case 'stage':
      tone(o, 'sine', 92, now, 0.8, 0.5, 38);
      hiss(o, n, 'lowpass', 700, 120, now, 0.7, 0.4);
      [0, 4, 7].forEach((i, k) => string(i, 0.25 + k * 0.1, 0.26));
      break;
    case 'monument':
    case 'won':
      for (let i = 0; i < 4; i++) drum(o, n, now + i * 0.42, 0.42, i % 2 === 1);
      [0, 4, 7, 9, 11].forEach((i, k) => string(i, k * 0.13, 0.28));
      [[7, 0.7, 0.6], [9, 1.3, 0.6], [10, 1.9, 0.5], [11, 2.4, 1.6]].forEach(([i, t, l]) => reed(o, n, SCALE[i!]!, now + t!, l!, 0.13));
      for (const f of [146.8, 220, 293.7]) tone(o, 'triangle', f, now + 2.4, 2.2, 0.06, f, 0.3);
      break;
    case 'lost':
      for (let i = 0; i < 3; i++) drum(o, n, now + i * 0.75, 0.46);
      [[8, 0.1, 0.8], [7, 0.9, 0.8], [5, 1.7, 0.8], [4, 2.5, 1.8]].forEach(([i, t, l]) => reed(o, n, SCALE[i!]!, now + t!, l!, 0.11));
      break;
  }
}
