/** Affiche une carte en texte : ~ fleuve, " roseaux, chiffres de plaine (hauteur - 10), ^ rocher, = route royale. */
import { MAPS, type MapId } from '../src/data/maps';
import { SIZE, at } from '../src/sim/grid';
import { generateMap } from '../src/sim/mapgen';

const id = (process.argv[2] ?? 'bend') as MapId;
const map = generateMap(MAPS[id]);
const header = Array.from({ length: SIZE }, (_, x) => (x % 10 === 0 ? String(x / 10) : ' ')).join('');
console.log(`    ${header}`);
for (let y = 0; y < SIZE; y++) {
  let line = '';
  for (let x = 0; x < SIZE; x++) {
    const t = at(x, y);
    const ground = map.terrain[t]!;
    line += map.road[t] ? '=' : ground === 0 ? '.' : ground === 1 ? String(map.height[t]! - 10) : ground === 2 ? '~' : ground === 3 ? '^' : '"';
  }
  console.log(`${String(y).padStart(3)} ${line}`);
}
