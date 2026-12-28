/** Briques de synthèse. Aucun fichier sonore : tout est calculé. */

export interface Out {
  ctx: AudioContext;
  dest: AudioNode;
}

/** Bruit blanc réutilisable, de deux secondes. */
export function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Corde pincée (Karplus-Strong), calculée une fois par note. */
export function pluckBuffer(ctx: AudioContext, frequency: number, seconds = 2.4, bright = 0.5): AudioBuffer {
  const { sampleRate } = ctx;
  const buffer = ctx.createBuffer(1, Math.floor(sampleRate * seconds), sampleRate);
  const out = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(sampleRate / frequency));
  const ring = new Float32Array(period);
  let last = 0;
  for (let i = 0; i < period; i++) {
    // Un doigt, pas un plectre : l'attaque est adoucie.
    last += ((Math.random() * 2 - 1) - last) * (0.25 + bright * 0.5);
    ring[i] = last;
  }
  const loss = 0.9965 - Math.min(0.004, frequency / 400_000);
  for (let i = 0, p = 0; i < out.length; i++) {
    const next = (p + 1) % period;
    const v = ring[p]!;
    ring[p] = (v * 0.5 + ring[next]! * 0.5) * loss;
    out[i] = v * Math.min(1, (out.length - i) / 4000);
    p = next;
  }
  return buffer;
}

export function playBuffer(o: Out, buffer: AudioBuffer, at: number, gain: number, rate = 1): void {
  const s = o.ctx.createBufferSource();
  s.buffer = buffer;
  s.playbackRate.value = rate;
  const g = o.ctx.createGain();
  g.gain.value = gain;
  s.connect(g).connect(o.dest);
  s.start(at);
}

/** Note simple avec attaque et extinction. `to` : fréquence d'arrivée d'un glissement. */
export function tone(o: Out, type: OscillatorType, from: number, at: number, length: number, gain: number, to = from, attack = 0.005): void {
  const osc = o.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const g = o.ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(g).connect(o.dest);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

/** Souffle filtré, dont le filtre glisse de `from` à `to`. */
export function hiss(o: Out, noise: AudioBuffer, kind: BiquadFilterType, from: number, to: number, at: number, length: number, gain: number, q = 1, attack = 0.004): void {
  const s = o.ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = o.ctx.createBiquadFilter();
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + length);
  const g = o.ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(f).connect(g).connect(o.dest);
  s.start(at, Math.random());
  s.stop(at + length + 0.05);
}

/** Tambour sur cadre : peau grave ou bord clair. */
export function drum(o: Out, noise: AudioBuffer, at: number, gain: number, rim = false): void {
  if (rim) {
    hiss(o, noise, 'bandpass', 2300, 1700, at, 0.07, gain * 0.7, 2.5);
    tone(o, 'triangle', 420, at, 0.06, gain * 0.35, 300);
  } else {
    tone(o, 'sine', 128, at, 0.34, gain, 58);
    hiss(o, noise, 'lowpass', 500, 160, at, 0.08, gain * 0.5);
  }
}

/** Sistre : quelques grains métalliques. */
export function sistrum(o: Out, noise: AudioBuffer, at: number, gain: number): void {
  for (let i = 0; i < 4; i++) hiss(o, noise, 'bandpass', 7200, 6400, at + i * 0.028, 0.07, gain * (1 - i * 0.18), 6);
}

/** Flûte de roseau : son pur, souffle et vibrato lent. */
export function reed(o: Out, noise: AudioBuffer, frequency: number, at: number, length: number, gain: number): void {
  const { ctx } = o;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + Math.min(0.18, length * 0.3));
  g.gain.setValueAtTime(gain, at + length * 0.65);
  g.gain.linearRampToValueAtTime(0.0001, at + length);
  g.connect(o.dest);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 4.6;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, at);
  depth.gain.linearRampToValueAtTime(frequency * 0.008, at + length * 0.6);
  vibrato.connect(depth);
  for (const [partial, level] of [[1, 1], [2, 0.16], [3, 0.07]] as const) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency * partial;
    depth.connect(osc.frequency);
    const l = ctx.createGain();
    l.gain.value = level;
    osc.connect(l).connect(g);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
  vibrato.start(at);
  vibrato.stop(at + length + 0.05);
  hiss(o, noise, 'bandpass', frequency * 2.2, frequency * 2, at, length, gain * 0.12, 3, 0.09);
}
