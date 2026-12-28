import {
  BEAUTY_FOR_VILLA, DECAY_DAYS, HOUSE_LEVELS, HOUSE_USE_PER_MONTH, SERVICE_DAYS, UPGRADE_DAYS, type Need,
} from '../../data/housing';
import { DAYS_PER_MONTH, TICKS_PER_DAY } from '../../data/time';
import type { Building } from '../types';
import type { World } from '../world';
import { illnessDay } from './hazards';
import { leaveCity } from './population';

/** Un besoin de maison est-il satisfait en ce moment ? */
export function needMet(w: World, b: Building, need: Need): boolean {
  const h = b.house!;
  switch (need) {
    case 'water':
      return w.hasWater(b);
    case 'food':
      return h.grain + h.fish > 0;
    case 'variety':
      return h.grain > 0 && h.fish > 0;
    case 'pottery':
      return h.pottery > 0;
    case 'papyrus':
      return h.papyrus > 0;
    case 'religion':
      return recent(w, h.priest, SERVICE_DAYS.priest);
    case 'health':
      return recent(w, h.healer, SERVICE_DAYS.healer);
    case 'beauty':
      return beautyAt(w, b) >= BEAUTY_FOR_VILLA;
  }
}

const recent = (w: World, tick: number, days: number): boolean => tick >= 0 && w.s.tick - tick <= days * TICKS_PER_DAY;

/** Cadre de vie d'une maison : la meilleure de ses quatre cases. */
export function beautyAt(w: World, b: Pick<Building, 'x' | 'y'>): number {
  const map = w.beautyMap();
  const t = b.y * 64 + b.x;
  return Math.max(map[t]!, map[t + 1]!, map[t + 64]!, map[t + 65]!);
}

/** Premier besoin non satisfait pour vivre au niveau `level`, ou null. */
export function missingFor(w: World, b: Building, level: number): Need | null {
  for (let l = 1; l <= level; l++) {
    for (const need of HOUSE_LEVELS[l]!.adds) if (!needMet(w, b, need)) return need;
  }
  return null;
}

/** Plus haut niveau que la maison peut tenir aujourd'hui. */
export function supportedLevel(w: World, b: Building): number {
  let level = 1;
  while (level < w.def.maxHouse && HOUSE_LEVELS[level + 1]!.adds.every((n) => needMet(w, b, n))) level++;
  return level;
}

export function houseDay(w: World, b: Building): void {
  const h = b.house!;
  if (h.pop <= 0) {
    if (h.level > 0 && h.incoming <= 0) h.level = 0;
    return;
  }
  if (b.burning) return;
  consume(b);
  illnessDay(w, b);

  const target = supportedLevel(w, b);
  if (target > h.level) {
    h.down = 0;
    if (++h.up >= UPGRADE_DAYS) setLevel(w, b, h.level + 1);
  } else if (target < h.level) {
    h.up = 0;
    if (++h.down >= DECAY_DAYS) {
      const cause = missingFor(w, b, h.level)!;
      setLevel(w, b, h.level - 1);
      w.logEvery(20, 'bad', `house.decay.${cause}`, {}, b.y * 64 + b.x);
    }
  } else {
    h.up = 0;
    h.down = 0;
  }
}

function setLevel(w: World, b: Building, level: number): void {
  const h = b.house!;
  w.emit(level > h.level ? 'upgrade' : 'decay', b.y * 64 + b.x);
  h.level = level;
  h.up = 0;
  h.down = 0;
  const extra = h.pop - HOUSE_LEVELS[level]!.capacity;
  if (extra > 0) {
    h.pop -= extra;
    leaveCity(w, b, extra);
  }
}

/** Les accumulateurs évitent les fractions : on ne retire que des unités entières. */
function consume(b: Building): void {
  const h = b.house!;
  const unit = 100 * DAYS_PER_MONTH;
  h.useFood += h.pop * HOUSE_USE_PER_MONTH.food;
  while (h.useFood >= unit) {
    h.useFood -= unit;
    if (h.grain >= h.fish && h.grain > 0) h.grain--;
    else if (h.fish > 0) h.fish--;
  }
  if (h.pottery > 0) {
    h.usePottery += h.pop * HOUSE_USE_PER_MONTH.pottery;
    if (h.usePottery >= unit) {
      h.usePottery -= unit;
      h.pottery--;
    }
  }
  if (h.papyrus > 0) {
    h.usePapyrus += h.pop * HOUSE_USE_PER_MONTH.papyrus;
    if (h.usePapyrus >= unit) {
      h.usePapyrus -= unit;
      h.papyrus--;
    }
  }
}
