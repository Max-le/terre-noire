import { EVENTS, EVENT_IDS, type EventId } from '../../data/events';
import { DAYS_PER_MONTH, MONTH_HARVEST, MONTH_SOWING, TICKS_PER_DAY } from '../../data/time';
import { dateOf } from '../calendar';
import { chance, randInt } from '../rng';
import type { Building } from '../types';
import type { World } from '../world';
import { roomFor } from './logistics';
import { vacancies, welcome } from './population';

/** 0 : première réponse, qui demande un effort. 1 : seconde, appliquée aussi sans réponse. */
export type Answer = 0 | 1;
export type AnswerRefusal = 'money' | 'noGrain' | 'noRoom' | 'noYard' | 'nothing';

const granaries = (w: World): Building[] => w.s.buildings.filter((b) => b.type === 'granary').sort((a, b) => b.stock!.grain - a.stock!.grain);
const grainTotal = (w: World): number => granaries(w).reduce((sum, b) => sum + b.stock!.grain, 0);

function takeGrain(w: World, amount: number): void {
  let left = amount;
  for (const b of granaries(w)) {
    const taken = Math.min(left, b.stock!.grain);
    b.stock!.grain -= taken;
    left -= taken;
  }
}

/** Entrepôt ou chantier qui peut recevoir toute la pierre de la barge. */
const stoneYard = (w: World): Building | undefined => w.s.buildings.find((b) => b.type === 'warehouse' && roomFor(w, b, 'stone') >= EVENTS.barge.stone);

/** Une rencontre n'arrive que si elle a un sens dans la ville du moment. */
function suits(w: World, id: EventId): boolean {
  const { s } = w;
  const { month } = dateOf(s.tick);
  if (s.stats.population < 80) return false;
  switch (id) {
    case 'nomads':
      return vacancies(w) >= 10 && grainTotal(w) >= EVENTS.nomads.grain;
    case 'locusts':
      return month > MONTH_SOWING && month < MONTH_HARVEST - 1 && s.buildings.filter((b) => b.farm && b.farm.growth > 2000).length >= 3;
    case 'levy':
      return grainTotal(w) >= EVENTS.levy.grain;
    case 'master':
      return s.tick >= s.masterUntil && s.buildings.some((b) => (b.type === 'potter' || b.type === 'papermaker') && b.workers > 0);
    case 'bull':
      return s.buildings.some((b) => b.type === 'temple' && b.workers > 0);
    case 'barge':
      return s.buildings.some((b) => b.site && b.site.stage < 6) && !!stoneYard(w);
    case 'fever':
      return w.def.hazards && month >= 2 && month <= 6;
  }
}

/** Les sauterelles n'attendent pas la moisson : sinon, il suffirait de laisser traîner. */
function daysToAnswer(w: World, id: EventId): number {
  if (id !== 'locusts') return EVENTS.answerDays;
  const { month, day } = dateOf(w.s.tick);
  return Math.max(1, Math.min(EVENTS.locusts.answerDays, (MONTH_HARVEST - month) * DAYS_PER_MONTH - day - 1));
}

export function encounterDay(w: World): void {
  const { s } = w;
  if (!w.def.events) return;
  if (s.encounter) {
    if (s.tick >= s.encounter.until) resolve(w, 1);
    return;
  }
  if (s.tick < s.nextEncounter) return;
  const list = EVENT_IDS.filter((id) => !s.recentEncounters.includes(id) && suits(w, id));
  if (!list.length) {
    s.nextEncounter = s.tick + 15 * TICKS_PER_DAY;
    return;
  }
  const id = list[randInt(s, list.length)]!;
  s.encounter = { id, until: s.tick + daysToAnswer(w, id) * TICKS_PER_DAY };
  w.log('info', `event.${id}`);
  w.emit('event');
}

export function answerRefusal(w: World, answer: Answer): AnswerRefusal | null {
  const e = w.s.encounter;
  if (!e) return 'nothing';
  if (answer === 1) return null;
  switch (e.id) {
    case 'nomads':
      return grainTotal(w) < EVENTS.nomads.grain ? 'noGrain' : vacancies(w) <= 0 ? 'noRoom' : null;
    case 'levy':
      return grainTotal(w) < EVENTS.levy.grain ? 'noGrain' : null;
    case 'barge':
      return !stoneYard(w) ? 'noYard' : w.s.money < EVENTS.barge.cost ? 'money' : null;
    default:
      return w.s.money < EVENTS[e.id].cost ? 'money' : null;
  }
}

/** Applique la réponse du joueur, ou la seconde option quand le délai est passé. */
export function resolve(w: World, answer: Answer): void {
  const { s } = w;
  const { id } = s.encounter!;
  s.encounter = null;
  s.recentEncounters = [id, ...s.recentEncounters].slice(0, 2);
  s.nextEncounter = s.tick + (EVENTS.everyDays + randInt(s, EVENTS.extraDays)) * TICKS_PER_DAY;
  const yes = answer === 0;
  const please = (points: number): void => {
    s.favor = Math.max(0, Math.min(100, s.favor + points));
  };
  switch (id) {
    case 'nomads':
      if (yes) {
        takeGrain(w, EVENTS.nomads.grain);
        const people = welcome(w, EVENTS.nomads.groups);
        s.morale = Math.min(100, s.morale + 4);
        w.log('good', 'event.nomads.yes', { people });
      } else please(-EVENTS.nomads.snubFavor);
      break;
    case 'locusts':
      if (yes) {
        w.pay('feasts', -EVENTS.locusts.cost);
        w.log('good', 'event.locusts.yes');
      } else if (chance(s, EVENTS.locusts.chance, 100)) {
        for (const b of s.buildings) if (b.farm) b.farm.growth = (b.farm.growth * (100 - EVENTS.locusts.loss)) / 100;
        w.log('bad', 'event.locusts.hit', { loss: EVENTS.locusts.loss });
      } else w.log('good', 'event.locusts.miss');
      break;
    case 'levy':
      if (yes) {
        takeGrain(w, EVENTS.levy.grain);
        w.pay('exports', EVENTS.levy.pay);
        w.log('good', 'event.levy.yes', { pay: EVENTS.levy.pay });
      } else {
        please(-EVENTS.levy.snubFavor);
        w.log('warn', 'event.levy.no');
      }
      break;
    case 'master':
      if (yes) {
        w.pay('building', -EVENTS.master.cost);
        s.masterUntil = s.tick + EVENTS.master.days * TICKS_PER_DAY;
        w.log('good', 'event.master.yes', { bonus: EVENTS.master.bonus });
      }
      break;
    case 'bull':
      if (yes) {
        w.pay('feasts', -EVENTS.bull.cost);
        please(EVENTS.bull.favor);
        w.log('good', 'event.bull.yes', { favor: EVENTS.bull.favor });
      } else {
        w.pay('exports', EVENTS.bull.sale);
        please(-EVENTS.bull.saleFavor);
        w.log('warn', 'event.bull.no', { sale: EVENTS.bull.sale });
      }
      break;
    case 'barge':
      if (yes) {
        w.pay('imports', -EVENTS.barge.cost);
        stoneYard(w)!.stock!.stone += EVENTS.barge.stone;
        w.log('good', 'event.barge.yes', { stone: EVENTS.barge.stone });
      }
      break;
    case 'fever': {
      const change = yes ? -EVENTS.fever.relief : EVENTS.fever.harm;
      if (yes) w.pay('feasts', -EVENTS.fever.cost);
      for (const b of s.buildings) if (b.house) b.house.illness = Math.max(0, Math.min(100, b.house.illness + change));
      w.log(yes ? 'good' : 'warn', yes ? 'event.fever.yes' : 'event.fever.no');
      break;
    }
  }
}
