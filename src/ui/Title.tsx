import { useEffect, useState } from 'preact/hooks';
import { MISSIONS, SANDBOXES, type ScenarioId } from '../data/scenarios';
import { listCities, loadCity, type SaveSummary } from '../persistence/store';
import { SCENARIO_TEXT, SUBTITLE, TITLE, n } from '../text/fr';
import { Dialog } from './Dialog';
import { Saves } from './Saves';
import { Icon } from './icons';
import { useGame } from './hooks';

export function Title({ onStart }: { onStart: (id: ScenarioId) => void }) {
  const game = useGame();
  const [last, setLast] = useState<SaveSummary | null>(null);
  const [saves, setSaves] = useState(false);
  useEffect(() => {
    // Sans stockage local, l'accueil fonctionne quand même : il ne propose simplement pas de reprendre.
    listCities().then((l) => setLast(l[0] ?? null)).catch(() => setLast(null));
  }, [saves]);
  const { won } = game.prefs;
  return (
    <main class="title">
      <h1>{TITLE}</h1>
      <p class="subtitle">{SUBTITLE}</p>
      <div class="choices">
        {last && (
          <button type="button" class="primary big" data-testid="continue" onClick={() => void loadCity(last.id).then((s) => game.open(s)).catch(() => setSaves(true))}>
            Continuer
            <span>{SCENARIO_TEXT[last.scenario]?.name}, an {last.year}, {n(last.population)} habitants</span>
          </button>
        )}
        <button type="button" class={`big ${last ? '' : 'primary'}`} data-testid="start-lesson" onClick={() => onStart('lesson')}>
          {SCENARIO_TEXT.lesson.name}
          <span>Le tutoriel, environ cinq minutes</span>
        </button>
        <h2>Missions</h2>
        {MISSIONS.map((id) => (
          <button key={id} type="button" data-testid={`start-${id}`} onClick={() => onStart(id)}>
            {SCENARIO_TEXT[id].name}
            <span>{SCENARIO_TEXT[id].place}</span>
            {won.includes(id) && <em><Icon.check />Réussie</em>}
          </button>
        ))}
        <h2>Bac à sable</h2>
        <div class="row-buttons">
          {SANDBOXES.map((id) => <button key={id} type="button" data-testid={`start-${id}`} onClick={() => onStart(id)}>{SCENARIO_TEXT[id].name}</button>)}
        </div>
        <button type="button" class="link" data-testid="open-saves" onClick={() => setSaves(true)}>Parties enregistrées et import</button>
      </div>
      {saves && <Dialog title="Parties enregistrées" wide onClose={() => setSaves(false)}><Saves onLoad={(s) => game.open(s)} /></Dialog>}
    </main>
  );
}
