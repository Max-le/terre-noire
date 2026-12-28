import { FLOOD_HANDS, PYRAMID_STAGES, SITE_BUFFER } from '../../data/monument';
import { dateOf } from '../calendar';
import type { Building } from '../types';
import type { World } from '../world';
import { inbound } from './logistics';

export const STAGES = PYRAMID_STAGES.length;

/** Pierre que le chantier peut encore recevoir, livraisons en route comprises. */
export function siteRoom(w: World, b: Building): number {
  const site = b.site!;
  if (site.stage >= STAGES) return 0;
  const ahead = site.stage + 1 < STAGES ? SITE_BUFFER : 0;
  return Math.max(0, PYRAMID_STAGES[site.stage]!.stone + ahead - site.used - b.stock!.stone - inbound(w, b.id));
}

/** Paysans libres pendant la crue, prêtés au chantier. */
export function floodHands(w: World): number {
  if (dateOf(w.s.tick).season !== 'flood') return 0;
  let hands = 0;
  for (const b of w.s.buildings) if (b.type === 'farm') hands += b.workers;
  return Math.floor((hands * FLOOD_HANDS) / 100);
}

/** Bras sur le chantier aujourd'hui. */
export function siteHands(w: World, b: Building): number {
  if (!b.active) return 0;
  const sites = w.s.buildings.filter((c) => c.site && c.site.stage < STAGES && c.active).length;
  return b.workers + Math.floor(floodHands(w) / Math.max(1, sites));
}

/** Chaque journée de travail use un peu de pierre. Sans pierre, le chantier s'arrête. */
export function siteDay(w: World, b: Building): void {
  const site = b.site!;
  if (site.stage >= STAGES) return;
  const stage = PYRAMID_STAGES[site.stage]!;
  const hands = siteHands(w, b);
  if (hands <= 0) return;
  // On ne peut pas dépasser la part d'ouvrage permise par la pierre déjà livrée.
  const allowed = ((site.used + b.stock!.stone) / stage.stone) * stage.work;
  site.work = Math.min(stage.work, allowed, site.work + hands);
  const due = Math.min(stage.stone, Math.ceil((site.work / stage.work) * stage.stone));
  const take = Math.min(b.stock!.stone, Math.max(0, due - site.used));
  b.stock!.stone -= take;
  site.used += take;
  if (site.work < stage.work || site.used < stage.stone) return;
  site.stage++;
  site.work = 0;
  site.used = 0;
  const done = site.stage >= STAGES;
  w.log('good', done ? 'site.done' : 'site.stage', { stage: site.stage, stages: STAGES }, (b.y + 3) * 64 + b.x + 3);
  w.emit(done ? 'monument' : 'stage', (b.y + 3) * 64 + b.x + 3);
}

/** Avancement total de la pyramide, de 0 à 1. */
export function siteProgress(b: Building): number {
  const site = b.site!;
  const total = PYRAMID_STAGES.reduce((sum, s) => sum + s.work, 0);
  let done = 0;
  for (let i = 0; i < site.stage; i++) done += PYRAMID_STAGES[i]!.work;
  return Math.min(1, (done + site.work) / total);
}
