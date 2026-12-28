/** Planche de tous les dessins, pour les juger d'un coup d'œil. */
import { RES, type Art } from '../src/render/art/iso';
import * as B from '../src/render/art/buildings';
import { palmArt, reedsArt, roadArt, rockArt, shrubArt } from '../src/render/art/land';
import { PERSON_LOOKS, personArt } from '../src/render/art/people';

const only = new URLSearchParams(location.search).get('only');
const root = document.getElementById('g')!;
const show = (name: string, art: Art): void => {
  if (only && !name.includes(only)) return;
  const f = document.createElement('figure');
  const zoom = Number(new URLSearchParams(location.search).get('zoom') ?? 1);
  art.canvas.style.width = `${(art.canvas.width / RES) * zoom}px`;
  f.append(art.canvas, document.createElement('br'), name);
  root.append(f);
};
for (let l = 0; l <= 7; l++) show(`maison ${l}`, B.houseArt(l));
show('puits', B.wellArt());
for (let s = 0; s <= 6; s++) show(`ferme ${s}`, B.farmArt(s));
show('grenier', B.granaryArt());
show('marché', B.marketArt());
for (const m of [5, 10, 15, 3, 7, 1, 0]) show(`route ${m}`, roadArt(m, false));
for (const m of [5, 10, 15]) show(`royale ${m}`, roadArt(m, true));
for (const [h, n] of [[14, 1], [14, 2], [26, 3], [26, 4], [40, 5], [40, 6]] as const) show(`rocher ${h}`, rockArt(h, n));
for (const n of [1, 2, 3]) show(`roseaux ${n}`, reedsArt(n));
for (const n of [1, 2, 3]) show(`palmier ${n}`, palmArt(n));
for (const n of [1, 2, 3, 4]) show(`buisson ${n}`, shrubArt(n));
for (const look of PERSON_LOOKS) for (const back of [false, true]) for (const f of [1, 4]) show(`gens ${look}`, personArt(look, back, f));
document.body.dataset.ready = '1';
