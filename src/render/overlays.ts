import { BUILDINGS } from '../data/buildings';
import { BEAUTY_FOR_VILLA, SERVICE_DAYS } from '../data/housing';
import { TAX } from '../data/balance';
import { TICKS_PER_DAY } from '../data/time';
import { CELLS } from '../sim/grid';
import { beautyAt } from '../sim/systems/housing';
import type { Building } from '../sim/types';
import type { World } from '../sim/world';
import type { CellMark } from './view';

export const OVERLAYS = ['none', 'water', 'food', 'fertility', 'fire', 'health', 'religion', 'tax', 'beauty'] as const;
export type OverlayId = (typeof OVERLAYS)[number];

/** Couleurs d'un calque, du pire au meilleur. Lisibles aussi sans distinguer le rouge du vert. */
const RAMP = [0xb8321c, 0xe08a3c, 0xf0d98a, 0x7fb3a6, 0x1f6f8c] as const;

export function rampColor(v: number): number {
  const k = Math.max(0, Math.min(1, v)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(k));
  const f = k - i;
  const a = RAMP[i]!;
  const b = RAMP[i + 1]!;
  const c = (s: number): number => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

/** Note d'un bâtiment pour ce calque, de 0 (mauvais) à 1 (bon). null : sans rapport. */
export function overlayScore(w: World, b: Building, id: OverlayId): number | null {
  const h = b.house;
  const fresh = (tick: number, days: number): number => (tick < 0 ? 0 : Math.max(0, 1 - (w.s.tick - tick) / (days * TICKS_PER_DAY)));
  switch (id) {
    case 'none':
    case 'fertility':
      return null;
    case 'water':
      return h ? (w.hasWater(b) ? 1 : 0) : b.type === 'well' ? 1 : null;
    case 'food':
      return h ? (h.pop > 0 ? Math.min(1, (h.grain + h.fish) / (h.pop * 1.5)) : null) : b.type === 'market' || b.type === 'granary' ? 1 : null;
    case 'fire':
      return b.burning ? 0 : BUILDINGS[b.type].fire > 0 ? 1 - b.fire / 80 : b.type === 'firehouse' ? 1 : null;
    case 'health':
      return h ? (h.pop > 0 ? (h.sick ? 0 : 1 - h.illness / 80) : null) : b.type === 'clinic' ? 1 : null;
    case 'religion':
      return h ? (h.pop > 0 ? fresh(h.priest, SERVICE_DAYS.priest) : null) : b.type === 'temple' ? 1 : null;
    case 'tax':
      return h ? (h.pop > 0 && h.level >= 2 ? fresh(h.scribe, TAX.validDays) : null) : b.type === 'taxoffice' ? 1 : null;
    case 'beauty':
      return h ? Math.max(0, Math.min(1, (beautyAt(w, b) + 4) / (BEAUTY_FOR_VILLA + 4))) : BUILDINGS[b.type].beauty ? (BUILDINGS[b.type].beauty!.value > 0 ? 1 : 0) : null;
  }
}

/** Cases teintées par le calque. */
export function overlayCells(w: World, id: OverlayId): CellMark[] {
  const marks: CellMark[] = [];
  if (id === 'water') {
    const map = w.waterMap();
    for (let t = 0; t < CELLS; t++) if (map[t] && w.s.map.terrain[t] !== 2) marks.push({ t, color: 0x5aa7d8, alpha: 0.42 });
  } else if (id === 'fertility') {
    for (let t = 0; t < CELLS; t++) {
      if (w.s.map.height[t]) marks.push({ t, color: rampColor((w.s.map.height[t]! - 16) / -5), alpha: 0.35 + w.s.map.fertility[t]! / 320 });
    }
  } else if (id === 'beauty') {
    const map = w.beautyMap();
    for (let t = 0; t < CELLS; t++) if (map[t]) marks.push({ t, color: rampColor((map[t]! + 6) / 14), alpha: 0.6 });
  }
  return marks;
}
