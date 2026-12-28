import { SCALE, playCue, type Cue } from './cues';
import { drum, noiseBuffer, playBuffer, pluckBuffer, reed, tone, type Out } from './synth';

export type { Cue } from './cues';

/** Écart minimal entre deux sons du même type, en secondes. */
const THROTTLE: Partial<Record<Cue, number>> = { upgrade: 0.5, decay: 1.2, built: 0.05, demolished: 0.1, bad: 1.5, warn: 0.8, good: 0.6, coin: 0.4 };

const BEAT = 0.46;

/** Effets, ambiance et musique. Rien ne joue avant le premier geste du joueur : c'est la règle des navigateurs. */
export class Sound {
  private ctx: AudioContext | null = null;
  private effects!: GainNode;
  private score!: GainNode;
  private air!: GainNode;
  private river!: GainNode;
  private noise!: AudioBuffer;
  private strings: AudioBuffer[] = [];
  private readonly last = new Map<Cue, number>();
  private timer = 0;
  private nextBeat = 0;
  private beat = 0;
  private note = 5;
  private rest = 0;
  private birdAt = 0;
  private levels = { sound: 0.7, music: 0.4 };
  private near = 0;

  /** À appeler lors d'un clic ou d'une touche. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      return; // Pas de son sur cette machine : le jeu se joue très bien sans.
    }
    this.ctx = ctx;
    this.noise = noiseBuffer(ctx);
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
    const bus = (): GainNode => {
      const g = ctx.createGain();
      g.connect(master);
      return g;
    };
    this.effects = bus();
    this.score = bus();
    this.air = bus();
    // Écho court, pour poser la musique dans un lieu.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.31;
    const back = ctx.createGain();
    back.gain.value = 0.28;
    this.score.connect(delay).connect(back).connect(delay);
    back.connect(master);
    this.strings = SCALE.map((f) => pluckBuffer(ctx, f));
    this.breeze();
    this.setLevels(this.levels.sound, this.levels.music);
    this.nextBeat = ctx.currentTime + 1.2;
    this.birdAt = ctx.currentTime + 6;
    this.timer = window.setInterval(() => this.compose(), 180);
    document.addEventListener('visibilitychange', () => void (document.hidden ? ctx.suspend() : ctx.resume()));
  }

  setLevels(sound: number, music: number): void {
    this.levels = { sound, music };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.effects.gain.setTargetAtTime(sound, now, 0.05);
    this.air.gain.setTargetAtTime(sound * 0.5, now, 0.2);
    this.score.gain.setTargetAtTime(music * 0.75, now, 0.2);
  }

  /** Proximité du fleuve au centre de l'écran, de 0 à 1. */
  setWater(near: number): void {
    if (!this.ctx || Math.abs(near - this.near) < 0.03) return;
    this.near = near;
    this.river.gain.setTargetAtTime(0.02 + near * 0.2, this.ctx.currentTime, 0.6);
  }

  stop(): void {
    clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  // --- Effets ------------------------------------------------------------------------------------

  play(cue: Cue): void {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running' || this.levels.sound <= 0) return;
    const now = ctx.currentTime;
    if (now - (this.last.get(cue) ?? -9) < (THROTTLE[cue] ?? 0.03)) return;
    this.last.set(cue, now);
    playCue({ ctx, dest: this.effects }, this.noise, this.strings, cue, now);
  }

  // --- Ambiance ----------------------------------------------------------------------------------

  /** Vent du désert et eau du fleuve, en continu. */
  private breeze(): void {
    const ctx = this.ctx!;
    const layer = (type: BiquadFilterType, frequency: number, q: number, gain: number, wobble: number, speed: number): GainNode => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = speed;
      const depth = ctx.createGain();
      depth.gain.value = wobble;
      lfo.connect(depth).connect(f.frequency);
      s.connect(f).connect(g).connect(this.air);
      s.start();
      lfo.start();
      return g;
    };
    layer('lowpass', 330, 0.6, 0.1, 150, 0.07);
    this.river = layer('bandpass', 820, 0.7, 0.03, 260, 0.23);
  }

  private chirp(at: number): void {
    const o: Out = { ctx: this.ctx!, dest: this.air };
    const base = 2300 + Math.random() * 1500;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) tone(o, 'sine', base * (1 + Math.random() * 0.12), at + i * 0.12, 0.08, 0.05, base * (0.8 + Math.random() * 0.5), 0.015);
  }

  // --- Musique -----------------------------------------------------------------------------------

  /** Écrit la musique au fur et à mesure : une marche au hasard sur la gamme, avec des silences. */
  private compose(): void {
    const ctx = this.ctx!;
    if (ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 0.5;
    if (this.nextBeat < ctx.currentTime - 1) this.nextBeat = ctx.currentTime + 0.1;
    if (this.birdAt < horizon) {
      this.chirp(this.birdAt);
      this.birdAt += 5 + Math.random() * 14;
    }
    const o: Out = { ctx, dest: this.score };
    while (this.nextBeat < horizon) {
      const at = this.nextBeat;
      const bar = this.beat % 8;
      const section = Math.floor(this.beat / 64) % 4;
      if (this.levels.music > 0 && section !== 3) {
        if (bar === 0) playBuffer(o, this.strings[section === 1 ? 3 : 0]!, at, 0.2, 0.5);
        if (bar === 4) playBuffer(o, this.strings[4]!, at, 0.13, 0.5);
        if (section > 0) {
          if (bar === 0) drum(o, this.noise, at, 0.13);
          if (bar === 3 || bar === 6) drum(o, this.noise, at, 0.09, true);
          if (bar === 5) drum(o, this.noise, at, 0.08);
        }
        this.pluckMelody(o, at, bar);
        if (section === 2 && this.beat % 16 === 0) this.reedPhrase(o, at);
      }
      this.nextBeat += BEAT;
      this.beat++;
    }
  }

  private pluckMelody(o: Out, at: number, bar: number): void {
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

  private reedPhrase(o: Out, at: number): void {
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
