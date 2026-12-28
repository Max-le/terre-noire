import { useGame } from './hooks';

/** Volumes des effets et de la musique. */
export function SoundPanel() {
  const game = useGame();
  const { sound, music } = game.prefs;
  const slider = (id: string, label: string, value: number, set: (v: number) => void) => (
    <div>
      <label for={id}>{label}</label>
      <input id={id} type="range" min="0" max="100" value={Math.round(value * 100)} onInput={(e) => set(Number(e.currentTarget.value) / 100)} />
      <output>{value > 0 ? `${Math.round(value * 100)} %` : 'coupé'}</output>
    </div>
  );
  return (
    <div class="sound">
      {slider('sound', 'Effets', sound, (v) => game.setPrefs({ sound: v }))}
      {slider('music', 'Musique', music, (v) => game.setPrefs({ music: v }))}
    </div>
  );
}
