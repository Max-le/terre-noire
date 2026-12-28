import { FARM_YIELD, FLOOD } from '../../data/balance';
import { BUILDINGS } from '../../data/buildings';
import {
  DAYS_PER_MONTH, GROWTH_DAYS, MONTH_FLOOD_END, MONTH_FLOOD_START, MONTH_FORECAST, MONTH_HARVEST, MONTH_SOWING,
} from '../../data/time';
import { dateOf } from '../calendar';
import { CELLS, eachCell } from '../grid';
import { hash01 } from '../rng';
import { roomFor } from './logistics';
import type { Building } from '../types';
import type { World } from '../world';

/** Hauteur de la crue d'une année. Ne dépend que de la graine, de l'année et de la faveur. */
export function floodHeight(w: World, year: number, favor: number): number {
  const { fixed, mean, spread } = w.def.flood;
  const scripted = fixed[year - 2];
  if (scripted !== undefined) return scripted;
  const roll = hash01(w.s.seed, year, 1) + hash01(w.s.seed, year, 2) - 1;
  const natural = mean + roll * spread;
  // Faveur neutre à 50. Au-dessus, l'écart à la crue idéale se réduit ; en dessous, il grandit.
  const pull = favor >= 50 ? 1 - ((favor - 50) / 50) * 0.6 : 1 + ((50 - favor) / 50) * 0.5;
  const h = Math.round(FLOOD.ideal + (natural - FLOOD.ideal) * pull);
  return Math.max(FLOOD.min, Math.min(FLOOD.max, h));
}

export function floodDay(w: World): void {
  const { flood } = w.s;
  const { year, month, day } = dateOf(w.s.tick);

  if (month === MONTH_FORECAST && day === 1) {
    flood.height = floodHeight(w, year + 1, w.s.favor);
    const offset = Math.floor(hash01(w.s.seed, year, 7) * 3) - 1;
    flood.forecastMin = flood.height + offset - 1;
    flood.forecastMax = flood.height + offset + 1;
    w.log(flood.forecastMax < 14 ? 'warn' : 'info', 'flood.forecast', { min: flood.forecastMin, max: flood.forecastMax });
  }

  if (flood.height > 0) {
    const peak = flood.height * 10;
    if (month === MONTH_FLOOD_START) {
      flood.level = Math.round(FLOOD.low + ((peak - FLOOD.low) * day) / DAYS_PER_MONTH);
      if (day === 1) w.emit('flood');
    } else if (month < MONTH_FLOOD_END) {
      flood.level = peak;
      if (month === MONTH_FLOOD_START + 1 && day === 1) depositSilt(w);
    } else if (month === MONTH_FLOOD_END) {
      flood.level = Math.round(peak - ((peak - FLOOD.low) * day) / DAYS_PER_MONTH);
      if (day === DAYS_PER_MONTH) {
        flood.forecastMin = 0;
        flood.forecastMax = 0;
      }
    }
  }
}

/** Au plus haut de la crue, le limon fertilise les cases couvertes. Les autres s'épuisent. */
function depositSilt(w: World): void {
  const { map, flood } = w.s;
  let covered = 0;
  let total = 0;
  for (let t = 0; t < CELLS; t++) {
    const h = map.height[t]!;
    if (!h) continue;
    total++;
    if (h <= flood.height) {
      covered++;
      map.fertility[t] = 100;
    } else {
      map.fertility[t] = Math.max(FLOOD.floor, map.fertility[t]! - FLOOD.dryLoss);
    }
  }
  flood.history.push(flood.height);
  if (flood.history.length > 12) flood.history.shift();

  const destructive = flood.height >= FLOOD.destructive;
  for (const b of w.s.buildings) {
    if (b.farm) b.farm.drowned = destructive && groundHeight(w, b) <= FLOOD.lowGround;
  }
  const share = Math.round((covered / Math.max(1, total)) * 100);
  if (destructive) w.log('bad', 'flood.destructive', { height: flood.height });
  else if (flood.height <= 12) w.log('warn', 'flood.weak', { height: flood.height, share });
  else w.log('good', 'flood.good', { height: flood.height, share });
}

/** Hauteur moyenne du sol sous un bâtiment de plaine, en coudées. */
export function groundHeight(w: World, b: { type: Building['type']; x: number; y: number }): number {
  let sum = 0;
  let n = 0;
  eachCell(b.x, b.y, BUILDINGS[b.type].size, (t) => {
    sum += w.s.map.height[t]!;
    n++;
  });
  return sum / n;
}

/** Fertilité moyenne sous une ferme, de 0 à 100. */
export function fertilityUnder(w: World, x: number, y: number): number {
  let sum = 0;
  eachCell(x, y, BUILDINGS.farm.size, (t) => {
    sum += w.s.map.fertility[t]!;
  });
  return sum / (BUILDINGS.farm.size * BUILDINGS.farm.size);
}

/** Récolte si la ferme était moissonnée avec cette croissance (0 à 10 000). */
export function harvestOf(w: World, b: Building, growth: number): number {
  return Math.floor((FARM_YIELD * fertilityUnder(w, b.x, b.y) * growth) / 1_000_000);
}

/** Croissance attendue le jour de la moisson si l'effectif actuel ne change pas. */
export function projectedGrowth(w: World, b: Building): number {
  const { month, day } = dateOf(w.s.tick);
  if (month < MONTH_SOWING || month >= MONTH_HARVEST) return b.farm!.growth;
  const daysLeft = (MONTH_HARVEST - month) * DAYS_PER_MONTH - day + 1;
  return Math.min(10_000, b.farm!.growth + daysLeft * dailyGrowth(b));
}

/** Fertilité moyenne sous une ferme après une crue de cette hauteur. */
function fertilityAfter(w: World, b: Building, height: number): number {
  let sum = 0;
  eachCell(b.x, b.y, BUILDINGS.farm.size, (t) => {
    sum += w.s.map.height[t]! <= height ? 100 : Math.max(FLOOD.floor, w.s.map.fertility[t]! - FLOOD.dryLoss);
  });
  return sum / (BUILDINGS.farm.size * BUILDINGS.farm.size);
}

/**
 * Récolte à attendre à la prochaine moisson, avec les bras d'aujourd'hui. Tant que le limon de l'année
 * n'est pas déposé, on compte sur la crue annoncée, ou à défaut sur une crue ordinaire.
 */
export function nextHarvest(w: World, b: Building): number {
  const { month } = dateOf(w.s.tick);
  const { flood } = w.s;
  if (month >= MONTH_SOWING && month < MONTH_HARVEST) return harvestOf(w, b, projectedGrowth(w, b));
  const silted = month > MONTH_FLOOD_START && month < MONTH_SOWING;
  const height = flood.forecastMin > 0 ? Math.round((flood.forecastMin + flood.forecastMax) / 2) : Math.round(w.def.flood.mean);
  const fertility = silted ? fertilityUnder(w, b.x, b.y) : fertilityAfter(w, b, height);
  const drowned = silted ? b.farm!.drowned : height >= FLOOD.destructive && groundHeight(w, b) <= FLOOD.lowGround;
  const staff = b.active ? b.workers / BUILDINGS.farm.workers : 0;
  return Math.floor((FARM_YIELD * fertility * staff * (drowned ? 100 - FLOOD.drownedPenalty : 100)) / 10_000);
}

function dailyGrowth(b: Building): number {
  if (!b.active) return 0;
  const full = (10_000 / GROWTH_DAYS) * (b.workers / BUILDINGS.farm.workers);
  return b.farm!.drowned ? (full * (100 - FLOOD.drownedPenalty)) / 100 : full;
}

export function farmsDay(w: World): void {
  const { month, day } = dateOf(w.s.tick);
  if (month >= MONTH_SOWING && month < MONTH_HARVEST) {
    for (const b of w.s.buildings) {
      if (b.farm) b.farm.growth = Math.min(10_000, b.farm.growth + dailyGrowth(b));
    }
    return;
  }
  if (month === MONTH_HARVEST && day === 1) {
    let total = 0;
    let farms = 0;
    for (const b of w.s.buildings) {
      if (!b.farm) continue;
      // Le dernier jour de croissance arrondit parfois juste en dessous du maximum.
      const amount = harvestOf(w, b, Math.round(b.farm.growth));
      b.farm.growth = 0;
      b.stock!.grain += amount;
      total += amount;
      farms++;
    }
    if (farms) {
      w.s.stats.lastHarvest = total;
      w.log(total > 0 ? 'good' : 'warn', 'harvest.done', { total, farms });
      w.emit('harvest');
      let room = 0;
      for (const b of w.s.buildings) room += Math.max(0, roomFor(w, b, 'grain'));
      if (room < total) w.log('warn', 'harvest.noRoom', { room, extra: total - room });
    }
  }
  // Le grain resté aux champs est perdu quand l'eau monte.
  if (month === MONTH_FLOOD_START && day === 20) {
    let lost = 0;
    for (const b of w.s.buildings) {
      if (!b.farm) continue;
      lost += b.stock!.grain;
      b.stock!.grain = 0;
    }
    w.s.stats.lostHarvest = lost;
    if (lost > 0) w.log('bad', 'harvest.lost', { lost });
  }
}
