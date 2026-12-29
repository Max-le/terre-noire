import { useEffect, useRef, useState } from 'preact/hooks';
import { deleteCity, exportCity, fileNameFor, importCity, listCities, loadCity, saveCity, exportText, StorageError, type SaveSummary } from '../persistence/store';
import { LoadError } from '../sim/save';
import type { GameState } from '../sim/types';
import { dateOf } from '../sim/calendar';
import { PROBLEM_TEXT, SCENARIO_TEXT, n } from '../text/fr';
import type { ScenarioId } from '../data/scenarios';
import { Icon } from './icons';

/** Au-delà, ce n'est pas une de nos sauvegardes : inutile de la lire en mémoire. */
const MAX_FILE_BYTES = 20_000_000;

export function explain(error: unknown): string {
  if (error instanceof LoadError) return PROBLEM_TEXT[error.problem];
  if (error instanceof StorageError) return 'Ce navigateur refuse l’enregistrement local. Vérifiez que la navigation privée est désactivée et qu’il reste de la place, ou exportez la ville dans un fichier.';
  return 'L’opération a échoué. Réessayez, ou exportez la ville dans un fichier.';
}

/** Propose un fichier au téléchargement. */
export function download(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const defaultName = (s: GameState): string => `${SCENARIO_TEXT[s.scenario as ScenarioId].name}, an ${dateOf(s.tick).year}`;

const when = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

/** Liste des parties. `state` : ville en cours, si on peut l'enregistrer. */
export function Saves(props: { state?: GameState; onLoad: (state: GameState) => void }) {
  const { state, onLoad } = props;
  const [list, setList] = useState<SaveSummary[] | null>(null);
  const [name, setName] = useState(state ? defaultName(state) : '');
  const [notice, setNotice] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [doomed, setDoomed] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const refresh = (): Promise<void> => listCities().then(setList);
  const attempt = async (act: () => Promise<string | void>): Promise<void> => {
    try {
      const text = await act();
      setNotice(text ? { tone: 'good', text } : null);
    } catch (error) {
      setNotice({ tone: 'bad', text: explain(error) });
      setList((v) => v ?? []);
    }
  };
  useEffect(() => void attempt(refresh), []);

  const save = (e: Event): void => {
    e.preventDefault();
    if (!state) return;
    const label = name.trim() || defaultName(state);
    void attempt(async () => {
      // Le même nom remplace la partie précédente.
      const old = list?.find((s) => !s.auto && s.name === label);
      await saveCity(label, state, { id: old?.id });
      await refresh();
      return old ? `« ${label} » remplacée.` : `« ${label} » enregistrée.`;
    });
  };

  const pick = (file: File | undefined): void => {
    if (!file) return;
    void attempt(async () => {
      if (file.size > MAX_FILE_BYTES) throw new LoadError('notOurs');
      const text = await file.text();
      const { state: city } = await importCity(text, file.name.replace(/\.json$/i, '').replace(/^(pharaos|terre-noire)-/, '').replace(/-/g, ' '));
      await refresh();
      return `Ville importée : ${SCENARIO_TEXT[city.scenario as ScenarioId].name}, an ${dateOf(city.tick).year}. Elle est dans la liste.`;
    });
  };

  return (
    <div class="saves">
      {state && (
        <form onSubmit={save}>
          <label for="save-name">Nom de la partie</label>
          <div class="save-line">
            <input id="save-name" type="text" maxLength={60} value={name} onInput={(e) => setName(e.currentTarget.value)} data-testid="save-name" />
            <button type="submit" class="primary" data-testid="save">Enregistrer</button>
          </div>
        </form>
      )}
      {notice && <p class={`verdict ${notice.tone}`} role={notice.tone === 'bad' ? 'alert' : 'status'} data-testid="notice">{notice.tone === 'bad' ? <Icon.alert /> : <Icon.check />}<span>{notice.text}</span></p>}
      <ul class="save-list" data-testid="save-list">
        {list?.map((s) => (
          <li key={s.id} data-testid="save-item" data-name={s.name}>
            <div>
              <strong>{s.auto ? `Automatique : ${SCENARIO_TEXT[s.scenario]?.name ?? s.scenario}` : s.name}</strong>
              <span>an {s.year}, mois {s.month}, {n(s.population)} habitants. {when.format(new Date(s.savedAt))}</span>
            </div>
            {doomed === s.id ? (
              <>
                <button type="button" class="danger" onClick={() => void attempt(async () => { await deleteCity(s.id); setDoomed(''); await refresh(); })}>Oui, supprimer</button>
                <button type="button" onClick={() => setDoomed('')}>Garder</button>
              </>
            ) : (
              <>
                <button type="button" class="primary" data-testid="load" onClick={() => void attempt(async () => onLoad(await loadCity(s.id)))}>Charger</button>
                <button type="button" data-testid="export" onClick={() => void attempt(async () => { const f = await exportCity(s.id); download(f.text, f.fileName); })}>Exporter</button>
                <button type="button" class="danger" aria-label={`Supprimer ${s.name}`} title="Supprimer" onClick={() => setDoomed(s.id)}><Icon.close /></button>
              </>
            )}
          </li>
        ))}
        {list?.length === 0 && <li class="empty">Aucune partie enregistrée. Le jeu en enregistre une à chaque nouvel an.</li>}
      </ul>
      <div class="save-line">
        <button type="button" data-testid="import" onClick={() => picker.current?.click()}>Importer un fichier</button>
        {state && <button type="button" data-testid="export-now" onClick={() => download(exportText(state), fileNameFor(name || defaultName(state)))}>Exporter la ville actuelle</button>}
        <input ref={picker} type="file" accept=".json,application/json" hidden data-testid="import-file" onChange={(e) => { pick(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
    </div>
  );
}
