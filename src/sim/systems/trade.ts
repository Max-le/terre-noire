import { PARTNERS, PRICES, TRADE_GOODS, type PartnerDef, type PartnerId, type TradeGood } from '../../data/trade';
import { MONTHS_PER_YEAR } from '../../data/time';
import { dateOf } from '../calendar';
import { landPath } from '../path';
import type { Building, Walker } from '../types';
import type { World } from '../world';
import { bayRoom, isOpen } from './logistics';

/** Total d'un bien dans tous les entrepôts ouverts. */
export function warehouseStock(w: World, good: TradeGood): number {
  let sum = 0;
  for (const b of w.s.buildings) if (b.type === 'warehouse') sum += b.stock![good];
  return sum;
}

export type RouteRefusal = 'money' | 'open' | 'locked';

export function routeRefusal(w: World, id: PartnerId): RouteRefusal | null {
  if (!w.def.partners.includes(id)) return 'locked';
  if (w.s.trade.routes[id]) return 'open';
  return w.s.money < PARTNERS[id].cost ? 'money' : null;
}

export function openRoute(w: World, id: PartnerId): void {
  w.pay('building', -PARTNERS[id].cost);
  w.s.trade.routes[id] = true;
  w.log('good', 'trade.open', { partner: id });
}

/** Envoie les caravanes du mois. Chaque partenaire a son propre calendrier. */
export function tradeMonth(w: World): void {
  const { year, month } = dateOf(w.s.tick);
  const now = year * MONTHS_PER_YEAR + month;
  w.def.partners.forEach((id, i) => {
    const partner: PartnerDef = PARTNERS[id];
    if (!w.s.trade.routes[id] || (now + i) % partner.every !== 0) return;
    if (!wantsDeal(w, partner)) return;
    const target = w.s.buildings.find((b) => b.type === 'warehouse' && isOpen(b));
    if (!target) {
      w.logEvery(180, 'warn', 'trade.noWarehouse', { partner: id });
      return;
    }
    const path = landPath(w.walkable, w.s.map.road, w.s.map.entry, (t) => w.isBeside(target, t));
    if (path) w.spawn('merchant', path, 0, target.id, { deal: 'trade', partner: id });
  });
}

const wantsDeal = (w: World, p: PartnerDef): boolean =>
  TRADE_GOODS.some((g) => (p.buys[g] && w.s.trade.policy[g].mode === 'export') || (p.sells[g] && w.s.trade.policy[g].mode === 'import'));

/** La caravane achète et vend selon les consignes du joueur, puis le marchand repart. */
export function tradeAt(w: World, a: Walker, target: Building): void {
  const partner: PartnerDef = PARTNERS[a.partner!];
  let earned = 0;
  let spent = 0;
  for (const good of TRADE_GOODS) {
    const rule = w.s.trade.policy[good];
    const most = rule.mode === 'export' ? partner.buys[good] : rule.mode === 'import' ? partner.sells[good] : 0;
    if (!most) continue;
    if (rule.mode === 'export') {
      const amount = Math.max(0, Math.min(most, target.stock![good], warehouseStock(w, good) - rule.limit));
      target.stock![good] -= amount;
      earned += amount * PRICES[good].export;
    } else {
      const unit = PRICES[good].import;
      const wish = Math.min(most, rule.limit - warehouseStock(w, good), bayRoom(w, target, good));
      const amount = Math.max(0, Math.min(wish, Math.floor(Math.max(0, w.s.money - spent) / unit)));
      target.stock![good] += amount;
      spent += amount * unit;
    }
  }
  earned = Math.round(earned);
  spent = Math.round(spent);
  if (earned) w.pay('exports', earned);
  if (spent) w.pay('imports', -spent);
  if (earned || spent) {
    w.log('good', 'trade.done', { partner: a.partner!, earned, spent }, a.tile);
    w.emit('coin', a.tile);
  } else w.logEvery(120, 'info', 'trade.nothing', { partner: a.partner! }, a.tile);
}
