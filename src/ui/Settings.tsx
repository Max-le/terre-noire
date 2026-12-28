import { useGame } from './hooks';

/** Volumes, et rôle du défilement à la molette ou au pavé tactile. */
export function Settings() {
  const game = useGame();
  const { sound, music, wheel } = game.prefs;
  const slider = (id: string, label: string, value: number, set: (v: number) => void) => (
    <div>
      <label for={id}>{label}</label>
      <input id={id} type="range" min="0" max="100" value={Math.round(value * 100)} onInput={(e) => set(Number(e.currentTarget.value) / 100)} />
      <output>{value > 0 ? `${Math.round(value * 100)} %` : 'coupé'}</output>
    </div>
  );
  return (
    <div class="settings">
      {slider('sound', 'Effets', sound, (v) => game.setPrefs({ sound: v }))}
      {slider('music', 'Musique', music, (v) => game.setPrefs({ music: v }))}
      <div class="wide">
        <label for="wheel">Défilement</label>
        <select id="wheel" value={wheel} onChange={(e) => game.setPrefs({ wheel: e.currentTarget.value === 'pan' ? 'pan' : 'zoom' })}>
          <option value="zoom">change le zoom</option>
          <option value="pan">déplace la carte (pincer pour zoomer)</option>
        </select>
      </div>
    </div>
  );
}

/** Vrai si le navigateur sait passer en plein écran. */
export const canFullscreen = (): boolean => !!document.documentElement.requestFullscreen && document.fullscreenEnabled;

export function toggleFullscreen(): void {
  // Un refus du navigateur n'a rien de grave : la fenêtre reste comme elle est.
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else void document.documentElement.requestFullscreen().catch(() => {});
}
