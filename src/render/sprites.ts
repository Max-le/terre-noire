import type { Good } from '../data/goods';
import { FLOOD } from '../data/balance';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { MONTH_HARVEST, MONTH_SOWING } from '../data/time';
import { dateOf } from '../sim/calendar';
import { eachCell } from '../sim/grid';
import { TRADE_GOODS } from '../data/trade';
import type { Building, Walker } from '../sim/types';
import type { World } from '../sim/world';
import { Atlas, type Stamp } from './atlas';
import { CLIFFS, CRACKS, LILIES, TUFTS, scatter } from './scenery';
import * as B from './art/buildings';
import * as W from './art/works';
import { JOBS, LABOR_FRAMES, laborerArt } from './art/laborers';
import { palmArt, reedsArt, roadArt, shrubArt } from './art/land';
import * as F from './art/fauna';
import * as N from './art/nature';
import { C } from './art/palette';
import { PERSON_LOOKS, WALK_FRAMES, personArt, type PersonLook } from './art/people';
import { SIGNS, cellArt, sparkArt, type SignName } from './art/signs';

/** Dessine tout ce que le jeu affiche et le range dans l'atlas. */
export function buildAtlas(): Atlas {
  const atlas = new Atlas();
  for (let l = 0; l <= 7; l++) for (let v = 0; v < (l ? B.HOUSE_VARIANTS : 1); v++) atlas.add(`house-${l}-${v}`, B.houseArt(l, v));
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
    atlas.add(`road-${m}`, roadArt(m, 'dirt'));
    atlas.add(`paved-${m}`, roadArt(m, 'paved'));
    atlas.add(`royal-${m}`, roadArt(m, 'royal'));
  }
  for (const size of [1, 2, 3] as const) for (let v = 0; v < CLIFFS[size]; v++) atlas.add(`cliff-${size}-${v}`, N.cliffArt(size, v));
  for (let v = 0; v < TUFTS; v++) atlas.add(`tuft-${v}`, N.tuftArt(v));
  for (let v = 0; v < CRACKS; v++) atlas.add(`crack-${v}`, N.crackArt(v));
  for (let v = 0; v < LILIES; v++) atlas.add(`lily-${v}`, N.lilyArt(v));
  for (let v = 0; v < 3; v++) {
    atlas.add(`boat-${v}-f`, N.boatArt(v, false));
    atlas.add(`boat-${v}-b`, N.boatArt(v, true));
  }
  for (let f = 0; f < N.BIRD_FRAMES; f++) atlas.add(`bird-${f}`, N.birdArt(f));
  atlas.add('hippo', N.hippoArt());
  atlas.add('croc', F.crocArt());
  atlas.add('calf', F.calfArt());
  atlas.add('swarm', F.swarmArt());
  for (let c = 0; c < F.CAT_COATS; c++) for (let f = 0; f < F.CAT_FRAMES; f++) atlas.add(`cat-${c}-${f}`, F.catArt(c, f));
  for (let f = 0; f < F.GAZELLE_FRAMES; f++) atlas.add(`gazelle-${f}`, F.gazelleArt(f));
  for (let f = 0; f < F.WADER_FRAMES; f++) atlas.add(`wader-${f}`, F.waderArt(f));
  for (const job of JOBS) for (let f = 0; f < LABOR_FRAMES; f++) atlas.add(`work-${job}-${f}`, laborerArt(job, f));
  for (let l = 1; l <= 3; l++) {
    atlas.add(`grain-pile-${l}`, B.grainPileArt(l));
    for (const g of TRADE_GOODS) atlas.add(`stack-${g}-${l}`, W.stackArt(g, l));
  }
  atlas.add('sheaf', B.sheafArt());
  for (let s = 0; s < 6; s++) for (let p = 1; p <= 2; p++) atlas.add(`course-${s}-${p}`, W.courseArt(s, p));
  for (let f = 0; f < W.FLAG_FRAMES; f++) {
    atlas.add(`flag-red-${f}`, W.flagArt(C.red, f));
    atlas.add(`flag-blue-${f}`, W.flagArt(C.blue, f));
  }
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
  if (b.house) return `house-${b.house.level}-${b.house.level ? scatter(b.y * 64 + b.x) % B.HOUSE_VARIANTS : 0}`;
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
  type === 'house' ? 'house-0-0' : type === 'farm' ? 'farm-2' : type === 'pyramid' ? 'pyramid-0' : type === 'garden' || type === 'ruin' ? `${type}-0` : type;

/** Dessin montré dans le menu. */
export const menuKey = (type: BuildingType): string =>
  type === 'house' ? 'house-3-0' : type === 'farm' ? 'farm-4' : type === 'pyramid' ? 'pyramid-6' : previewKey(type);

const STROLLERS: PersonLook[] = ['strollerA', 'strollerB', 'strollerC', 'strollerD', 'strollerE', 'strollerF', 'strollerG', 'strollerH'];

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
  if (a.kind === 'stroller') return STROLLERS[a.id % STROLLERS.length]!;
  if ((a.kind === 'porter' || a.kind === 'buyer') && a.amount > 0 && a.good) return LOADED[a.good];
  return a.kind;
}

const LOADED: Record<Good, PersonLook> = {
  grain: 'load-grain', fish: 'load-fish', clay: 'load-clay', pottery: 'load-pottery', stone: 'load-stone', papyrus: 'load-papyrus',
};
