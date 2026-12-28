import { PALACE } from '../../data/balance';
import { landPath } from '../path';
import type { Building, Deal, Walker } from '../types';
import type { World } from '../world';
import { isOpen, roomFor } from './logistics';
import { tradeAt, tradeTarget } from './trade';

/** Le palais échange du grain contre de l'argent, dans les deux sens. Une seule caravane à la fois. */
export type PalaceDeal = Extract<Deal, 'palaceSells' | 'palaceBuys'>;
export type PalaceRefusal = 'granary' | 'busy' | 'money' | 'fullLoad';

const caravanOut = (w: World): boolean => w.s.walkers.some((a) => a.kind === 'merchant' && a.deal !== 'trade' && a.id > 0);

/** Grenier ouvert où le plus de grain peut entrer, ou sortir. */
function granaryFor(w: World, deal: Deal): Building | undefined {
  let best: Building | undefined;
  let most = 0;
  for (const b of w.s.buildings) {
    if (b.type !== 'granary' || !isOpen(b)) continue;
    const v = deal === 'palaceBuys' ? b.stock!.grain : roomFor(w, b, 'grain');
    if (v > most) {
      best = b;
      most = v;
    }
  }
  return best;
}

export function palaceRefusal(w: World, deal: PalaceDeal): PalaceRefusal | null {
  if (caravanOut(w)) return 'busy';
  if (deal === 'palaceSells' && w.s.money < PALACE.sellsAt) return 'money';
  const granary = granaryFor(w, deal);
  if (!granary) return deal === 'palaceBuys' ? 'fullLoad' : 'granary';
  if (deal === 'palaceBuys' && granary.stock!.grain < PALACE.amount) return 'fullLoad';
  return null;
}

export function callCaravan(w: World, deal: Deal, amount: number): boolean {
  const target = granaryFor(w, deal);
  if (!target) return false;
  const path = landPath(w.walkable, w.s.map.road, w.s.map.entry, (t) => w.isBeside(target, t));
  if (!path) return false;
  w.spawn('merchant', path, 0, target.id, { deal, good: 'grain', amount: deal === 'palaceBuys' ? 0 : amount });
  return true;
}

export function dealWithPalace(w: World, deal: PalaceDeal): boolean {
  if (palaceRefusal(w, deal) || !callCaravan(w, deal, PALACE.amount)) return false;
  if (deal === 'palaceSells') w.pay('relief', -PALACE.sellsAt);
  w.log('info', `${deal}.sent`, { amount: PALACE.amount });
  return true;
}

/** Dès que le premier grenier ouvre, le palais y envoie de quoi tenir jusqu'à la moisson. */
export function giftDay(w: World): void {
  if (w.s.giftSent || w.def.gift <= 0) return;
  if (!callCaravan(w, 'gift', w.def.gift)) return;
  w.s.giftSent = true;
  w.log('good', 'gift.sent', { amount: w.def.gift });
}

/**
 * Le bâtiment visé n'existe plus : la caravane en cherche un autre. À défaut elle repart, et le joueur ne
 * perd ni le don du palais, qui reviendra, ni l'argent du grain déjà payé.
 */
export function divertCaravan(w: World, a: Walker): void {
  const target = a.deal === 'trade' ? tradeTarget(w, a.partner!) : granaryFor(w, a.deal!);
  const path = target && landPath(w.walkable, w.s.map.road, a.tile, (t) => w.isBeside(target, t));
  if (path) {
    a.target = target.id;
    a.path = path.slice(1);
    return;
  }
  if (a.deal === 'gift') w.s.giftSent = false;
  else if (a.deal === 'palaceSells') {
    w.pay('relief', PALACE.sellsAt);
    w.log('warn', 'palaceSells.lost', { price: PALACE.sellsAt }, a.tile);
  }
  a.amount = 0;
  leaveTown(w, a);
}

function leaveTown(w: World, a: Walker): void {
  a.phase = 'back';
  a.target = 0;
  const path = landPath(w.walkable, w.s.map.road, a.tile, (t) => t === w.s.map.exit);
  if (path) a.path = path.slice(1);
  else w.dismiss(a);
}

export function caravanArrives(w: World, a: Walker): void {
  if (a.phase === 'back') return w.dismiss(a);
  const target = w.get(a.target);
  if (!target) return divertCaravan(w, a);
  if (target.stock) {
    if (a.deal === 'trade') tradeAt(w, a, target);
    else if (a.deal === 'palaceBuys') {
      const taken = Math.min(PALACE.amount, target.stock.grain);
      target.stock.grain -= taken;
      a.amount = taken;
      const price = Math.round((taken * PALACE.buysAt) / PALACE.amount);
      w.pay('exports', price);
      w.log('good', 'palaceBuys.done', { amount: taken, price }, a.tile);
      w.emit('coin', a.tile);
    } else {
      target.stock.grain += a.amount;
      w.log('good', `${a.deal}.done`, { amount: a.amount }, a.tile);
      a.amount = 0;
    }
  }
  leaveTown(w, a);
}
