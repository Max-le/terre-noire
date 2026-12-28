import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f));

/** Code sans ses commentaires, pour ne pas confondre une explication avec un usage. */
const code = (file: string): string => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

describe('séparation des couches', () => {
  const pure = [...files('src/sim'), ...files('src/data')];

  it('la simulation ne connaît ni l’affichage, ni l’interface, ni le stockage', () => {
    expect(pure.length).toBeGreaterThan(25);
    for (const file of pure) {
      const imports = [...code(file).matchAll(/from '([^']+)'/g)].map((m) => m[1]!);
      for (const path of imports) expect(path, file).not.toMatch(/render|\/ui|\/app|audio|persistence|text\/|pixi|preact/);
    }
  });

  it('la simulation n’utilise ni hasard du navigateur, ni horloge, ni DOM', () => {
    for (const file of pure) {
      expect(code(file), file).not.toMatch(/Math\.random|performance\.|\bwindow\b|\bdocument\b|requestAnimationFrame|setTimeout|setInterval/);
      // Une seule exception : la date inscrite sur une sauvegarde, qui ne change rien à la ville.
      if (!file.endsWith('save.ts')) expect(code(file), file).not.toMatch(/\bDate\b/);
    }
  });

  it('la simulation évite les fonctions dont le résultat varie d’un navigateur à l’autre', () => {
    for (const file of pure) expect(code(file), file).not.toMatch(/Math\.(sin|cos|tan|exp|log|pow|atan2|hypot)/);
  });

  it('la vue et l’interface ne modifient la ville que par des ordres', () => {
    for (const file of [...files('src/render'), ...files('src/ui')]) {
      expect(code(file), file).not.toMatch(/(addBuilding|removeBuilding|\.pay|\.spawn|\.dismiss)\(/);
      expect(code(file), file).not.toMatch(/\bw\.s\.\w+(\.\w+)*\s*(\+\+|--|[-+*/]?=[^=])/);
    }
  });
});
