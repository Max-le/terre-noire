/** Rend chaque effet hors ligne et mesure niveau, durée et timbre. */
import { CUES, SCALE, playCue } from '../src/audio/cues';
import { BEAT, Composer } from '../src/audio/music';
import { MUSIC_LEVEL } from '../src/audio/sound';
import { noiseBuffer, pluckBuffer } from '../src/audio/synth';
import { DEFAULT_PREFS } from '../src/persistence/store';

const lines = ['effet        crête  moyenne  durée  passages par zéro/s'];
for (const cue of CUES) {
  const ctx = new OfflineAudioContext(1, 44100 * 6, 44100);
  const as = ctx as unknown as AudioContext;
  playCue({ ctx: as, dest: ctx.destination }, noiseBuffer(as), SCALE.map((f) => pluckBuffer(as, f)), cue, 0);
  const data = (await ctx.startRendering()).getChannelData(0);
  let peak = 0;
  let sum = 0;
  let end = 0;
  let crossings = 0;
  data.forEach((v, i) => {
    peak = Math.max(peak, Math.abs(v));
    if (Math.abs(v) > 0.004) end = i;
  });
  for (let i = 1; i < end; i++) {
    sum += data[i]! ** 2;
    if (data[i]! >= 0 !== data[i - 1]! >= 0) crossings++;
  }
  lines.push(`${cue.padEnd(12)} ${peak.toFixed(2).padStart(5)}  ${Math.sqrt(sum / Math.max(1, end)).toFixed(3).padStart(7)}  ${(end / 44100).toFixed(2).padStart(5)}  ${Math.round(crossings / (end / 44100) / 2)}`);
}
// Musique : quatre parties, mesurées par tranches de huit secondes, au volume de départ du jeu.
{
  const seconds = 120;
  const ctx = new OfflineAudioContext(1, 44100 * seconds, 44100);
  const as = ctx as unknown as AudioContext;
  const gain = ctx.createGain();
  gain.gain.value = DEFAULT_PREFS.music * MUSIC_LEVEL;
  gain.connect(ctx.destination);
  const composer = new Composer(noiseBuffer(as), SCALE.map((f) => pluckBuffer(as, f)));
  for (let t = 0; t < seconds - 3; t += BEAT) composer.beat({ ctx: as, dest: gain }, t);
  const data = (await ctx.startRendering()).getChannelData(0);
  lines.push('', 'musique, par tranche de 8 s : crête / moyenne');
  for (let from = 0; from < data.length; from += 44100 * 8) {
    const slice = data.subarray(from, from + 44100 * 8);
    let peak = 0;
    let sum = 0;
    for (const v of slice) {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
    }
    lines.push(`${String(from / 44100).padStart(4)} s  ${peak.toFixed(3)}  ${Math.sqrt(sum / slice.length).toFixed(4)}`);
  }
}
document.getElementById('o')!.textContent = lines.join('\n');
document.body.dataset.ready = '1';
