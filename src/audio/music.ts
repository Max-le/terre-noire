import { SCALE } from './cues';
import { drum, playBuffer, reed, type Out } from './synth';

/** Durée d'un temps, en secondes. */
export const BEAT = 0.46;
/** Une mesure compte huit temps, une phrase quatre mesures, une partie deux phrases. */
const BAR = 8;
export const SECTION = BAR * 8;

interface Part {
  /** Degré tenu à la basse. */
  root: number;
  drums: boolean;
  reed: boolean;
}

/** Harpe seule, puis avec tambour, puis la flûte reprend le thème, puis un vrai silence. */
const PARTS: readonly (Part | null)[] = [
  { root: 0, drums: false, reed: false },
  { root: 3, drums: true, reed: false },
  { root: 0, drums: true, reed: true },
  null,
];

/** Note écrite : temps dans la partie, degré de la gamme, force de 0 à 1, durée en temps. */
export interface Note {
  at: number;
  degree: number;
  force: number;
  length: number;
  /** Précédée d'une petite note voisine, à la manière des chants du Nil. */
  grace: boolean;
}

const _ = -1;
type Bar = readonly number[];

/** Motifs d'une mesure, en degrés de la gamme. Écrits à la main : ce sont eux que l'oreille retient. */
const MOTIFS: readonly Bar[] = [
  [11, _, 10, 9, 8, _, 7, _],
  [7, 8, 9, _, 10, _, 9, 8],
  [9, _, 9, 10, 11, 10, 9, _],
  [7, _, 4, _, 5, 4, 7, _],
  [4, 5, 6, 7, 8, _, 7, _],
  [10, 9, 8, 9, 7, _, _, _],
  [7, 6, 5, _, 4, _, 5, 6],
  [9, 8, 7, _, 8, 7, 6, _],
];
/** Fins de phrase : sur la quinte, qui laisse attendre, puis sur la tonique, qui conclut. */
const OPEN: readonly Bar[] = [[7, 6, 5, _, 4, _, _, _], [9, 8, 7, 5, 4, _, _, _], [5, _, 6, 5, 4, _, _, _]];
const CLOSE: readonly Bar[] = [[9, 8, 9, 8, 7, _, _, _], [5, 4, 3, 2, 1, _, 0, _], [10, 9, 8, _, 7, _, _, _]];

type Roll = () => number;
const pick = <T>(roll: Roll, list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;

/** Un motif qui revient sans être tout à fait le même : une note de moins, ou une note voisine à la fin. */
function vary(roll: Roll, bar: Bar): Bar {
  const next = [...bar];
  if (roll() < 0.5) next[pick(roll, [2, 3, 6])] = _;
  const last = next.findLastIndex((d) => d !== _);
  if (last > 0) next[last] = Math.max(0, Math.min(SCALE.length - 1, next[last]! + (roll() < 0.5 ? 1 : -1)));
  return next;
}

/**
 * Écrit une partie : thème, thème varié, réponse, fin suspendue ; puis thème, réponse, thème varié, fin
 * posée. `roll` renvoie un nombre dans [0, 1[.
 */
export function writeSection(roll: Roll): Note[] {
  const theme = pick(roll, MOTIFS);
  const answer = pick(roll, MOTIFS.filter((m) => m !== theme));
  const bars: Bar[] = [theme, vary(roll, theme), answer, pick(roll, OPEN), theme, vary(roll, answer), vary(roll, theme), pick(roll, CLOSE)];
  const notes: Note[] = [];
  bars.forEach((bar, b) => bar.forEach((degree, i) => {
    if (degree === _) return;
    let length = 1;
    while (i + length < BAR && bar[i + length] === _) length++;
    // La phrase monte vers son milieu, puis retombe.
    const arc = 0.82 + 0.18 * Math.sin(((b % 4) + i / BAR) / 4 * Math.PI);
    notes.push({ at: b * BAR + i, degree, force: arc * (i === 0 ? 1 : i % 2 ? 0.74 : 0.86), length, grace: length > 1 && roll() < 0.3 });
  }));
  return notes;
}

/**
 * Musique sans fin : une basse tenue, une harpe qui expose et varie un thème, un tambour discret, et une
 * flûte qui reprend ce thème plus lentement. De vrais silences entre les parties, pour ne pas lasser.
 */
export class Composer {
  private count = 0;
  private harp: Note[] = [];
  private flute: Note[] = [];

  constructor(
    private readonly noise: AudioBuffer,
    private readonly strings: readonly AudioBuffer[],
  ) {}

  /** Joue le temps suivant à l'instant `at`. */
  beat(o: Out, at: number): void {
    const step = this.count % SECTION;
    const part = PARTS[Math.floor(this.count / SECTION) % PARTS.length] ?? null;
    if (step === 0) this.write(part);
    this.count++;
    if (!part) return;
    const bar = step % BAR;
    if (bar === 0) playBuffer(o, this.strings[part.root]!, at, 0.2, 0.5);
    if (bar === 4) playBuffer(o, this.strings[4]!, at, 0.13, 0.5);
    if (part.drums) this.drums(o, at, bar, step);
    for (const n of this.harp) if (n.at === step) this.pluck(o, at, n);
    for (const n of this.flute) if (n.at === step) this.blow(o, at, n);
  }

  /** Le thème de la harpe sert aussi à la flûte, deux fois plus lent : on le reconnaît sans l'entendre deux fois pareil. */
  private write(part: Part | null): void {
    this.flute = [];
    if (!part) {
      this.harp = [];
      return;
    }
    if (!part.reed || !this.harp.length) {
      this.harp = writeSection(Math.random);
      return;
    }
    const song = this.harp.filter((n) => n.at < SECTION / 2);
    this.flute = song.map((n) => ({ ...n, at: n.at * 2, length: n.length * 2 })).filter((n) => n.at < SECTION);
    // Sous la flûte, la harpe se contente d'égrener l'accord.
    this.harp = Array.from({ length: SECTION / 2 }, (_v, i): Note => ({
      at: i * 2, degree: [0, 4, 7, 4][i % 4]!, force: i % 4 ? 0.46 : 0.6, length: 2, grace: false,
    }));
  }

  private drums(o: Out, at: number, bar: number, step: number): void {
    if (bar === 0) drum(o, this.noise, at, 0.13);
    if (bar === 3 || bar === 6) drum(o, this.noise, at, 0.09, true);
    if (bar === 5) drum(o, this.noise, at, 0.08);
    // Une petite relance avant chaque nouvelle phrase.
    if (step % (BAR * 4) === BAR * 4 - 1) for (const k of [0, 1 / 3, 2 / 3]) drum(o, this.noise, at + k * BEAT, 0.07, true);
  }

  private pluck(o: Out, at: number, n: Note): void {
    // Un doigt n'est pas une horloge : quelques millisecondes et un peu de force en plus ou en moins.
    const when = Math.max(0, at + (Math.random() - 0.4) * 0.018);
    const gain = 0.22 * n.force * (0.92 + Math.random() * 0.16);
    if (n.grace) playBuffer(o, this.strings[Math.min(SCALE.length - 1, n.degree + 1)]!, when, gain * 0.55);
    playBuffer(o, this.strings[n.degree]!, when + (n.grace ? 0.085 : 0), gain);
  }

  private blow(o: Out, at: number, n: Note): void {
    reed(o, this.noise, SCALE[n.degree]!, at, n.length * BEAT * 0.94, 0.07 * n.force);
  }
}
