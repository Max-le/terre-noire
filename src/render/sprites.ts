import type { Good } from '../data/goods';
import { FLOOD } from '../data/balance';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { MONTH_HARVEST, MONTH_SOWING } from '../data/time';
import { dateOf } from '../sim/calendar';
import { SIZE, eachCell } from '../sim/grid';
import { DESERT, PLAIN, REEDS, ROCK, type Building, type MapState, type Walker } from '../sim/types';
import type { World } from '../sim/world';
import { Atlas, type Stamp } from './atlas';
import * as B from './art/buildings';
import * as W from './art/works';
import { palmArt, reedsArt, roadArt, rockArt, shrubArt } from './art/land';
import { PERSON_LOOKS, WALK_FRAMES, personArt, type PersonLook } from './art/people';
import { SIGNS, cellArt, sparkArt, type SignName } from './art/signs';

/** Dessine tout ce que le jeu affiche et le range dans l'atlas. */
export function buildAtlas(): Atlas {
  const atlas = new Atlas();
  for (let l = 0; l <= 7; l++) atlas.add(`house-${l}`, B.houseArt(l));
  for (let s = 0; s <= 6; s++) atlas.add(`farm-${s}`, B.farmArt(s));
  atlas.add('well', B.wellArt());
  atlas.add('granary', B.granaryArt());
  atlas.add('market', B.marketArt());
  atlas.add('fishery', W.fisheryArt());
  atlas.add('claypit', W.claypitArt());
  atlas.add('potter', W.potterArt());
  atlas.add('papermaker', W.papermakerArt());
  atlas.add('quarry', W.quarryArt());
  atlas.add('warehouse', W.warehouseArt());
  atlas.add('temple', W.templeArt());
  atlas.add('taxoffice', W.taxofficeArt());
  atlas.add('firehouse', W.firehouseArt());
  atlas.add('clinic', W.clinicArt());
  atlas.add('statue', W.statueArt());
  for (let v = 0; v < 3; v++) {
    atlas.add(`garden-${v}`, W.gardenArt(v));
    atlas.add(`ruin-${v}`, W.ruinArt(v));
  }
  for (let s = 0; s <= 6; s++) atlas.add(`pyramid-${s}`, W.pyramidArt(s));
  for (let f = 0; f < W.FLAME_FRAMES; f++) atlas.add(`flame-${f}`, W.flameArt(f));
  atlas.add('smoke', W.smokeArt());
  for (let m = 0; m < 16; m++) {
    atlas.add(`road-${m}`, roadArt(m, false));
    atlas.add(`royal-${m}`, roadArt(m, true));
  }
  for (let h = 0; h < 3; h++) for (let v = 0; v < 3; v++) atlas.add(`rock-${h}-${v}`, rockArt([13, 27, 42][h]!, 5 + h * 7 + v * 3));
  for (let v = 0; v < 4; v++) {
    atlas.add(`reeds-${v}`, reedsArt(v + 1));
    atlas.add(`palm-${v}`, palmArt(v));
    atlas.add(`shrub-${v}`, shrubArt(v));
  }
  for (const look of PERSON_LOOKS) {
    for (let f = 0; f < WALK_FRAMES; f++) {
      atlas.add(`${look}-f${f}`, personArt(look, false, f));
      atlas.add(`${look}-b${f}`, personArt(look, true, f));
    }
  }
  for (const s of Object.keys(SIGNS) as SignName[]) atlas.add(`sign-${s}`, SIGNS[s]());
  atlas.add('cell', cellArt());
  atlas.add('spark', sparkArt());
  atlas.pack();
  return atlas;
}

const waterLine = (level: number): number => level / 10;

/** Dessin qui représente l'état actuel d'un bâtiment. */
export function buildingKey(w: World, b: Building): string {
  if (b.house) return `house-${b.house.level}`;
  if (b.farm) return `farm-${farmStage(w, b)}`;
  if (b.site) return `pyramid-${b.site.stage}`;
  if (b.type === 'garden' || b.type === 'ruin') return `${b.type}-${scatter(b.y * 64 + b.x) % 3}`;
  return b.type;
}

function farmStage(w: World, b: Building): number {
  let low = 99;
  eachCell(b.x, b.y, BUILDINGS.farm.size, (t) => {
    low = Math.min(low, w.s.map.height[t]!);
  });
  if (w.s.flood.level > FLOOD.low && waterLine(w.s.flood.level) >= low) return B.FARM_FLOODED;
  const { month } = dateOf(w.s.tick);
  if (month < MONTH_SOWING || month >= MONTH_HARVEST) return B.FARM_BARE;
  const g = b.farm!.growth;
  return g < 300 ? 0 : g < 2600 ? 1 : g < 5600 ? 2 : g < 8600 ? 3 : 4;
}

/** Dessin montré pendant le placement. */
export const previewKey = (type: BuildingType): string =>
  type === 'house' ? 'house-0' : type === 'farm' ? 'farm-2' : type === 'pyramid' ? 'pyramid-0' : type === 'garden' || type === 'ruin' ? `${type}-0` : type;

/** Dessin montré dans le menu. */
export const menuKey = (type: BuildingType): string =>
  type === 'house' ? 'house-3' : type === 'farm' ? 'farm-4' : type === 'pyramid' ? 'pyramid-6' : previewKey(type);

/** Relief naturel posé sur une case, ou null. */
export function sceneryKey(map: MapState, t: number): string | null {
  const g = map.terrain[t];
  const roll = scatter(t);
  if (g === ROCK) return `rock-${Math.min(2, rockDepth(map, t) - 1)}-${roll % 3}`;
  if (g === REEDS) return `reeds-${roll % 4}`;
  if (map.road[t]) return null;
  if (g === DESERT) {
    if (roll % 97 < 2) return `palm-${roll % 4}`;
    if (roll % 97 < 9) return `shrub-${roll % 4}`;
  }
  if (g === PLAIN && map.height[t]! >= 15 && roll % 97 < 7) return `palm-${roll % 4}`;
  return null;
}

export const scatter = (t: number): number => {
  let h = Math.imul(t + 11, 0x27d4eb2d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

/** Distance au bord du massif rocheux, de 1 à 3. */
function rockDepth(map: MapState, t: number): number {
  const x = t % SIZE;
  const y = (t - x) / SIZE;
  for (let r = 1; r < 3; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        if (map.terrain[ny * SIZE + nx] !== ROCK) return r;
      }
    }
  }
  return 3;
}

const STROLLERS: PersonLook[] = ['strollerA', 'strollerB', 'strollerC', 'strollerD'];

/** Images de marche de chaque apparence, prêtes à l'emploi : [face, dos]. */
export class PeopleSheet {
  private readonly sheets = new Map<PersonLook, { front: Stamp[]; back: Stamp[] }>();
  constructor(atlas: Atlas) {
    for (const look of PERSON_LOOKS) {
      const frames = (side: string): Stamp[] => Array.from({ length: WALK_FRAMES }, (_, f) => atlas.get(`${look}-${side}${f}`));
      this.sheets.set(look, { front: frames('f'), back: frames('b') });
    }
  }

  frame(a: Walker, back: boolean, f: number): Stamp {
    const sheet = this.sheets.get(lookOf(a))!;
    return (back ? sheet.back : sheet.front)[f]!;
  }
}

function lookOf(a: Walker): PersonLook {
  if (a.kind === 'stroller') return STROLLERS[a.id % 4]!;
  if ((a.kind === 'porter' || a.kind === 'buyer') && a.amount > 0 && a.good) return LOADED[a.good];
  return a.kind;
}

const LOADED: Record<Good, PersonLook> = {
  grain: 'load-grain', fish: 'load-fish', clay: 'load-clay', pottery: 'load-pottery', stone: 'load-stone', papyrus: 'load-papyrus',
};
