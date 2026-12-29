import type { ScenarioId } from '../data/scenarios';
import { dateOf } from '../sim/calendar';
import { parseSave, readSave, toSaveFile, type SaveFile } from '../sim/save';
import type { GameState } from '../sim/types';

// Ancien nom du jeu, gardé pour retrouver les parties déjà enregistrées.
const DB_NAME = 'terre-noire';
const DB_VERSION = 1;
const SAVES = 'saves';
const PREFS = 'prefs';

/** Ce que la liste des parties affiche, sans ouvrir la ville. */
export interface SaveSummary {
  id: string;
  name: string;
  auto: boolean;
  scenario: ScenarioId;
  year: number;
  month: number;
  population: number;
  savedAt: string;
}

interface SaveRecord extends SaveSummary {
  file: SaveFile;
}

export class StorageError extends Error {
  constructor(cause: unknown) {
    super('Enregistrement local impossible');
    this.name = 'StorageError';
    this.cause = cause;
  }
}

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SAVES)) db.createObjectStore(SAVES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(PREFS)) db.createObjectStore(PREFS);
    };
    request.onsuccess = () => {
      // Un autre onglet peut demander une mise à niveau : on lui laisse la place.
      request.result.onversionchange = () => {
        request.result.close();
        opening = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Base occupée par un autre onglet'));
  }).catch((error: unknown) => {
    opening = null;
    throw new StorageError(error);
  });
  return opening;
}

async function run<T>(store: string, mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = act(tx.objectStore(store));
    // Une écriture n'est sûre qu'une fois la transaction terminée.
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(new StorageError(tx.error));
    tx.onabort = () => reject(new StorageError(tx.error));
  });
}

function record(id: string, name: string, auto: boolean, state: GameState, file = toSaveFile(state)): SaveRecord {
  const { year, month } = dateOf(state.tick);
  return { id, name, auto, scenario: state.scenario as ScenarioId, year, month, population: state.stats.population, savedAt: file.savedAt, file };
}

/** Enregistre une ville. Le même identifiant remplace la partie précédente. */
export async function saveCity(name: string, state: GameState, options: { id?: string; auto?: boolean } = {}): Promise<string> {
  const id = options.id ?? `partie-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  await run(SAVES, 'readwrite', (s) => s.put(record(id, name, options.auto ?? false, state)));
  return id;
}

export const autosaveId = (scenario: string): string => `auto-${scenario}`;

/** Parties enregistrées, la plus récente d'abord. */
export async function listCities(): Promise<SaveSummary[]> {
  const all = await run<SaveRecord[]>(SAVES, 'readonly', (s) => s.getAll() as IDBRequest<SaveRecord[]>);
  return all.map(({ file: _file, ...summary }) => summary).sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

async function fetchRecord(id: string): Promise<SaveRecord> {
  const found = await run<SaveRecord | undefined>(SAVES, 'readonly', (s) => s.get(id) as IDBRequest<SaveRecord | undefined>);
  if (!found) throw new StorageError(new Error(`Partie absente : ${id}`));
  return found;
}

/** Relit une ville, avec les mêmes contrôles que pour un fichier importé. */
export async function loadCity(id: string): Promise<GameState> {
  return readSave((await fetchRecord(id)).file).state;
}

export async function deleteCity(id: string): Promise<void> {
  await run(SAVES, 'readwrite', (s) => s.delete(id));
}

/** Contenu du fichier d'export d'une partie enregistrée. */
export async function exportCity(id: string): Promise<{ text: string; fileName: string }> {
  const r = await fetchRecord(id);
  return { text: JSON.stringify(r.file), fileName: fileNameFor(r.name) };
}

export const exportText = (state: GameState): string => JSON.stringify(toSaveFile(state));

export function fileNameFor(name: string): string {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `pharaos-${slug || 'ville'}.json`;
}

/** Contrôle un fichier importé et le range parmi les parties. Lève une LoadError s'il est refusé. */
export async function importCity(text: string, name: string): Promise<{ id: string; state: GameState }> {
  const { state } = parseSave(text);
  return { id: await saveCity(name, state), state };
}

// --- Préférences ---------------------------------------------------------------------------------

export interface Prefs {
  /** Missions réussies, et meilleur temps de chacune, en mois de jeu. */
  won: ScenarioId[];
  best: Partial<Record<ScenarioId, number>>;
  sound: number;
  music: number;
  /** Rôle de la molette et du défilement à deux doigts. */
  wheel: 'zoom' | 'pan';
}
export const DEFAULT_PREFS: Prefs = { won: [], best: {}, sound: 0.7, music: 0.4, wheel: 'zoom' };

export async function readPrefs(): Promise<Prefs> {
  const found = await run<Partial<Prefs> | undefined>(PREFS, 'readonly', (s) => s.get('prefs') as IDBRequest<Partial<Prefs> | undefined>);
  return { ...DEFAULT_PREFS, ...found };
}

export async function writePrefs(prefs: Prefs): Promise<void> {
  await run(PREFS, 'readwrite', (s) => s.put(prefs, 'prefs'));
}
