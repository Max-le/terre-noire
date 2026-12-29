import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  autosaveId, deleteCity, exportCity, exportText, fileNameFor, importCity, listCities, loadCity, readPrefs, saveCity, writePrefs, DEFAULT_PREFS,
} from '../src/persistence/store';
import { LoadError, fingerprint } from '../src/sim/save';
import { World } from '../src/sim/world';
import { months, village, world } from './helpers';

const city = (m = 5): World => {
  const w = world();
  village(w);
  months(w, m);
  return w;
};

describe('IndexedDB', () => {
  it('rend une ville identique après enregistrement et chargement', async () => {
    const w = city();
    const id = await saveCity('Essai', w.s);
    const back = await loadCity(id);
    expect(back).toEqual(w.s);
    expect(fingerprint(back)).toBe(fingerprint(w.s));
    // Et les deux villes continuent de vivre exactement de la même façon.
    const copy = new World(back);
    months(w, 8);
    months(copy, 8);
    expect(fingerprint(copy.s)).toBe(fingerprint(w.s));
  });

  it('rend une ville identique après export et import', async () => {
    const w = city(7);
    const id = await saveCity('Pour export', w.s);
    const { text, fileName } = await exportCity(id);
    expect(fileName).toBe('terre-noire-pour-export.json');
    const { id: imported, state } = await importCity(text, 'Revenue');
    expect(fingerprint(state)).toBe(fingerprint(w.s));
    expect(fingerprint(await loadCity(imported))).toBe(fingerprint(w.s));
    expect(fingerprint((await importCity(exportText(w.s), 'Directe')).state)).toBe(fingerprint(w.s));
  });

  it('n’enregistre rien quand le fichier est refusé', async () => {
    const before = (await listCities()).length;
    await expect(importCity('pas du JSON', 'Raté')).rejects.toBeInstanceOf(LoadError);
    await expect(importCity('{"format":"autre"}', 'Raté')).rejects.toBeInstanceOf(LoadError);
    expect(await listCities()).toHaveLength(before);
  });

  it('remplace la sauvegarde automatique, et supprime à la demande', async () => {
    const w = city(1);
    const id = autosaveId(w.s.scenario);
    await saveCity('Automatique', w.s, { id, auto: true });
    months(w, 1);
    await saveCity('Automatique', w.s, { id, auto: true });
    const autos = (await listCities()).filter((s) => s.auto);
    expect(autos).toHaveLength(1);
    expect(autos[0]).toMatchObject({ month: 7, scenario: 'furrow' });
    await deleteCity(id);
    expect((await listCities()).some((s) => s.auto)).toBe(false);
  });

  it('garde les préférences et complète celles qui manquent', async () => {
    expect(await readPrefs()).toEqual(DEFAULT_PREFS);
    await writePrefs({ ...DEFAULT_PREFS, won: ['furrow'] });
    expect((await readPrefs()).won).toEqual(['furrow']);
  });
});

it('le nom du fichier exporté est sans accent ni espace', () => {
  expect(fileNameFor('Le début, an 3 !')).toBe('terre-noire-le-debut-an-3.json');
  expect(fileNameFor('***')).toBe('terre-noire-ville.json');
});
