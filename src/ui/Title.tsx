import { useEffect, useState } from 'preact/hooks';
import { MISSIONS, SANDBOXES, type ScenarioId } from '../data/scenarios';
import type { GameState } from '../sim/types';
import { listCities, loadCity, type SaveSummary } from '../persistence/store';
import { SCENARIO_TEXT, SUBTITLE, duration, n } from '../text/fr';
import { Dialog } from './Dialog';
import { Logo } from './Logo';
import { Saves } from './Saves';
import { Settings } from './Settings';
import { Icon } from './icons';
import { useGame } from './hooks';

export function Title({ onStart, onLoad }: { onStart: (id: ScenarioId) => void; onLoad: (state: GameState) => void }) {
  const game = useGame();
  const [last, setLast] = useState<SaveSummary | null>(null);
  const [saves, setSaves] = useState(false);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    // Sans stockage local, l'accueil fonctionne quand même : il ne propose simplement pas de reprendre.
    listCities().then((l) => setLast(l[0] ?? null)).catch(() => setLast(null));
  }, [saves]);
  const { won, best } = game.prefs;
  const picture = (id: ScenarioId, w: number, h: number) => <img src={game.view.diorama(id, w, h)} width={w} height={h} alt="" />;
  return (
    <main class="title sheet">
      <h1><Logo /></h1>
      <p class="subtitle">{SUBTITLE}</p>
      <div class="choices">
        {last && (
          <button type="button" class="primary" data-testid="continue" onClick={() => void loadCity(last.id).then(onLoad).catch(() => setSaves(true))}>
            <strong>Continuer</strong>
            <span>{SCENARIO_TEXT[last.scenario]?.name}, an {last.year}, {n(last.population)} habitants</span>
          </button>
        )}
        <button type="button" class={last ? '' : 'primary'} data-testid="start-lesson" onClick={() => onStart('lesson')}>
          <strong>{SCENARIO_TEXT.lesson.name}</strong>
          <span>Le tutoriel, environ cinq minutes</span>
        </button>
      </div>
      <h2>Missions</h2>
      <ol class="missions">
        {MISSIONS.map((id) => (
          <li key={id}>
            <button type="button" data-testid={`start-${id}`} onClick={() => onStart(id)}>
              {picture(id, 129, 72)}
              <span>
                <strong>{SCENARIO_TEXT[id].name}</strong>
                <span>{SCENARIO_TEXT[id].place}</span>
                {won.includes(id) && <em><Icon.check />Réussie{best[id] ? ` en ${duration(best[id])}` : ''}</em>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <h2>Bac à sable</h2>
      <div class="sandboxes">
        {SANDBOXES.map((id) => (
          <button key={id} type="button" data-testid={`start-${id}`} onClick={() => onStart(id)}>{SCENARIO_TEXT[id].name}</button>
        ))}
      </div>
      <div class="foot">
        <button type="button" class="link" data-testid="open-saves" onClick={() => setSaves(true)}>Parties enregistrées et import</button>
        <button type="button" class="link" onClick={() => setSettings(true)}>Réglages</button>
      </div>
      {settings && <Dialog title="Réglages" onClose={() => setSettings(false)}><Settings /></Dialog>}
      {saves && <Dialog title="Parties enregistrées" wide onClose={() => setSaves(false)}><Saves onLoad={onLoad} /></Dialog>}
    </main>
  );
}
