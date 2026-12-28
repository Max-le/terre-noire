import { describe, expect, it } from 'vitest';
import { TICKS_PER_MONTH } from '../src/data/time';
import { hashText } from '../src/sim/hash';
import { LoadError, SAVE_VERSION, encodeCity, fingerprint, parseSave, toSaveFile } from '../src/sim/save';
import { run, tick } from '../src/sim/sim';
import { World } from '../src/sim/world';
import { months, put, village, world } from './helpers';

describe('déterminisme', () => {
  it('mêmes ordres aux mêmes ticks, même ville', () => {
    const play = (): string => {
      const w = world();
      village(w);
      months(w, 3);
      put(w, 'house', 32, 36);
      months(w, 14);
      return fingerprint(w.s);
    };
    expect(play()).toBe(play());
  });

  it('le découpage des ticks ne change rien', () => {
    const a = world();
    const b = world();
    village(a);
    village(b);
    run(a, 3000);
    for (let i = 0; i < 3000; i++) tick(b);
    expect(fingerprint(a.s)).toBe(fingerprint(b.s));
  });
});

describe('sauvegarde', () => {
  it('une ville rechargée est identique, et le reste ensuite', () => {
    const w = world();
    village(w);
    // Un moment chargé : moisson, porteurs et marchand en route.
    run(w, 5 * TICKS_PER_MONTH + 37);
    expect(w.s.walkers.length).toBeGreaterThan(3);
    const copy = new World(parseSave(JSON.stringify(toSaveFile(w.s))).state);
    expect(copy.s).toEqual(w.s);
    expect(encodeCity(copy.s)).toBe(encodeCity(w.s));
    for (let m = 0; m < 14; m++) {
      months(w, 1);
      months(copy, 1);
      expect(fingerprint(copy.s)).toBe(fingerprint(w.s));
    }
  });

  const good = (): string => {
    const w = world();
    village(w);
    months(w, 2);
    return JSON.stringify(toSaveFile(w.s));
  };
  const problem = (text: string): string => {
    try {
      parseSave(text);
      return 'accepté';
    } catch (e) {
      return e instanceof LoadError ? e.problem : `erreur imprévue : ${String(e)}`;
    }
  };
  /** Modifie la ville en gardant une empreinte juste : seul le contrôle du contenu peut la refuser. */
  const forged = (change: (city: Record<string, never>) => void): string => {
    const file = JSON.parse(good()) as { city: string; checksum: string };
    const city = JSON.parse(file.city) as Record<string, never>;
    change(city);
    file.city = JSON.stringify(city);
    file.checksum = hashText(file.city);
    return JSON.stringify(file);
  };

  it('refuse les fichiers étrangers, abîmés ou d’une autre version', () => {
    expect(problem(good())).toBe('accepté');
    expect(problem('bonjour')).toBe('notJson');
    expect(problem('{"nom":"photo"}')).toBe('notOurs');
    expect(problem('[]')).toBe('notOurs');
    expect(problem(good().replace(`"version":${SAVE_VERSION}`, '"version":999'))).toBe('tooNew');
    expect(problem(good().replace(`"version":${SAVE_VERSION}`, '"version":0'))).toBe('tooOld');
    expect(problem(good().replace('\\"money\\":', '\\"money\\":9'))).toBe('damaged');
  });

  it('refuse un contenu impossible même si l’empreinte est juste', () => {
    type Any = any; // eslint-disable-line
    expect(problem(forged((c: Any) => { c.money = 'beaucoup'; }))).toBe('invalid');
    expect(problem(forged((c: Any) => { c.scenario = 'inconnu'; }))).toBe('invalid');
    expect(problem(forged((c: Any) => { c.buildings[1].x = c.buildings[0].x; c.buildings[1].y = c.buildings[0].y; }))).toBe('invalid');
    expect(problem(forged((c: Any) => { c.buildings[0].type = 'château'; }))).toBe('invalid');
    expect(problem(forged((c: Any) => { c.map.terrain = 'AAAA'; }))).toBe('invalid');
    expect(problem(forged((c: Any) => { c.walkers.push({ id: 1 }); }))).toBe('invalid');
    expect(problem(forged((c: Any) => { delete c.stats; }))).toBe('invalid');
  });
});
