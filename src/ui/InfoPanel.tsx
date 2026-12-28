import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { FIRE, PALACE } from '../data/balance';
import { BUILDINGS } from '../data/buildings';
import { GOODS, MARKET_FEEDS, WAREHOUSE_BAY } from '../data/goods';
import { HOUSE_LEVELS } from '../data/housing';
import { PYRAMID_STAGES } from '../data/monument';
import { TRADE_GOODS } from '../data/trade';
import { MONTH_HARVEST, MONTH_SOWING } from '../data/time';
import { demolitionLoss, refundOf } from '../sim/commands';
import { dateOf } from '../sim/calendar';
import { eachCell } from '../sim/grid';
import { deliveryState, houseReport, marketLoad, serviceReport, type NeedStatus } from '../sim/queries';
import { fertilityUnder, nextHarvest } from '../sim/systems/flood';
import { stored } from '../sim/systems/logistics';
import { STAGES, siteHands, siteProgress } from '../sim/systems/monument';
import { palaceRefusal, type PalaceDeal } from '../sim/systems/palace';
import { OUTPUT_LIMIT, monthlyOutput } from '../sim/systems/production';
import { SERVICE_OF } from '../sim/systems/services';
import type { Building, Walker } from '../sim/types';
import { BUILDING_TEXT, DELIVERY_TEXT, GOOD_TEXT, HOUSE_NAMES, NEED_TEXT, REASON_TEXT, REFUSAL_TEXT, WALKER_TEXT, lossText, n, plural } from '../text/fr';
import { Icon } from './icons';
import { useWorld } from './hooks';

export function InfoPanel() {
  const { game, w } = useWorld();
  const s = game.selection;
  if (!s) return null;
  if (s.kind === 'walker') {
    const a = w.s.walkers.find((x) => x.id === s.id);
    return a ? <WalkerCard a={a} /> : null;
  }
  const b = w.get(s.id);
  if (!b) return null;
  return b.house ? <HouseCard b={b} /> : <BuildingCard b={b} />;
}

function Sheet(props: { title: string; image: string; children: ComponentChildren; line?: string }) {
  const { game } = useWorld();
  return (
    <section class="info sheet" aria-label={props.title} data-testid="info">
      <div class="info-body">
      <header>
        <img src={props.image} alt="" width="84" height="66" />
        <div>
          <h2>{props.title}</h2>
          {props.line && <p>{props.line}</p>}
        </div>
        <button type="button" class="icon-button" aria-label="Fermer la fiche" title="Fermer (Échap)" onClick={() => game.select(null)}><Icon.close /></button>
      </header>
      {props.children}
      </div>
    </section>
  );
}

function Row(props: { label: string; children: ComponentChildren; tone?: 'bad' | 'warn' | 'good' }) {
  return (
    <div class={`row ${props.tone ?? ''}`}>
      <dt>{props.label}</dt>
      <dd>{props.children}</dd>
    </div>
  );
}

function Meter(props: { value: number; max: number; tone?: 'bad' | 'warn' | 'good' }) {
  const share = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0;
  return <span class={`meter ${props.tone ?? ''}`}><i style={{ width: `${share * 100}%` }} /></span>;
}

// --- Maison --------------------------------------------------------------------------------------

function HouseCard({ b }: { b: Building }) {
  const { game, w } = useWorld();
  const h = b.house!;
  const r = houseReport(w, b);
  const capacity = HOUSE_LEVELS[h.level]!.capacity;
  const line = h.level === 0 ? (h.incoming > 0 ? `${plural(h.incoming, 'personne arrive', 'personnes arrivent')}` : 'En attente d’habitants') : `${plural(h.pop, 'habitant', 'habitants')} sur ${capacity}`;
  return (
    <Sheet title={HOUSE_NAMES[h.level]!} image={game.view.buildingThumb(b, 84, 66)} line={line}>
      {h.sick > 0 && <p class="verdict bad"><Icon.alert /><span>Maison malade, encore {plural(h.sick, 'jour', 'jours')}. Personne n’y travaille. Un médecin la guérirait aussitôt.</span></p>}
      {b.burning > 0 && <p class="verdict bad"><Icon.alert /><span>La maison brûle !</span></p>}
      {r.downIn > 0 && r.cause && (
        <p class="verdict bad" data-testid="verdict">
          <Icon.down />
          <span>Sans <strong>{NEED_TEXT[r.cause].toLowerCase()}</strong>, elle redeviendra « {HOUSE_NAMES[h.level - 1]!.toLowerCase()} » dans {plural(r.downIn, 'jour', 'jours')}.</span>
        </p>
      )}
      {r.upIn > 0 && (
        <p class="verdict good" data-testid="verdict">
          <Icon.up />
          <span>Tout va bien : elle deviendra « {HOUSE_NAMES[h.level + 1]!.toLowerCase()} » dans {plural(r.upIn, 'jour', 'jours')}.</span>
        </p>
      )}
      {r.next.length > 0 && !r.upIn && (
        <>
          <h3>Pour devenir « {HOUSE_NAMES[h.level + 1]!.toLowerCase()} »</h3>
          <NeedList list={r.next} />
        </>
      )}
      {r.atTop && !r.downIn && <p class="note">C’est la plus belle maison possible dans cette mission.</p>}
      {r.current.length > 0 && (
        <>
          <h3>Ce qui la maintient</h3>
          <NeedList list={r.current} />
        </>
      )}
      {h.level === 0 && h.incoming === 0 && w.s.morale < 30 && <p class="note bad">Le moral est trop bas : personne ne vient.</p>}
      {!w.canReach(b) && <p class="verdict bad"><Icon.alert /><span>Personne ne peut y entrer : l’eau, la roche ou d’autres bâtiments barrent le passage.</span></p>}
      <Demolish key={b.id} b={b} />
    </Sheet>
  );
}

function NeedList({ list }: { list: NeedStatus[] }) {
  return (
    <ul class="needs">
      {list.map((s) => (
        <li key={s.need} class={s.met ? 'good' : 'bad'} data-need={s.need} data-met={s.met}>
          {s.met ? <Icon.check /> : <Icon.cross />}
          <div><strong>{NEED_TEXT[s.need]}</strong><span>{REASON_TEXT[s.reason.key]?.(s.reason.params) ?? s.reason.key}</span></div>
        </li>
      ))}
    </ul>
  );
}

// --- Autres bâtiments ----------------------------------------------------------------------------

function BuildingCard({ b }: { b: Building }) {
  const { game, w } = useWorld();
  const def = BUILDINGS[b.type];
  const text = BUILDING_TEXT[b.type];
  const noRoad = def.needsRoad && w.roadsBeside(b).length === 0;
  return (
    <Sheet title={text.name} image={game.view.buildingThumb(b, 84, 66)} line={text.role}>
      {noRoad && <p class="verdict bad"><Icon.alert /><span>Aucune route ne touche ce bâtiment. Il ne peut pas travailler.</span></p>}
      {!noRoad && b.active && def.workers > 0 && b.workers === 0 && (
        <p class="verdict bad"><Icon.alert /><span>Personne n’y travaille. Il faut plus d’habitants, ou moins de postes ailleurs.</span></p>
      )}
      {!noRoad && <DeliveryNote b={b} />}
      <dl>
        {def.workers > 0 && (
          <Row label="Travailleurs" tone={b.active && b.workers < def.workers ? 'warn' : undefined}>
            {b.active ? `${b.workers} sur ${def.workers}` : 'suspendu'} <Meter value={b.workers} max={def.workers} tone={b.workers < def.workers ? 'warn' : 'good'} />
          </Row>
        )}
        {b.farm && <FarmRows b={b} />}
        {(b.type === 'granary' || b.type === 'market') && <StockRows b={b} />}
        {b.type === 'warehouse' && TRADE_GOODS.map((g) => (
          <Row key={g} label={GOOD_TEXT[g]} tone={b.stock![g] >= WAREHOUSE_BAY ? 'warn' : undefined}>{n(b.stock![g])} sur {n(WAREHOUSE_BAY)} <Meter value={b.stock![g]} max={WAREHOUSE_BAY} tone={b.stock![g] >= WAREHOUSE_BAY ? 'warn' : 'good'} /></Row>
        ))}
        {SERVICE_OF[b.type] && <ServiceRows b={b} />}
        {b.type === 'well' && <Row label="Portée">{def.radius} cases</Row>}
        {def.makes && <MakerRows b={b} />}
        {b.site && <SiteRows b={b} />}
        {def.beauty && b.type !== 'ruin' && <Row label="Voisinage">{def.beauty.value > 0 ? 'embellit' : 'enlaidit'} à {def.beauty.radius} cases</Row>}
        {def.fire > 0 && w.def.hazards && <Row label="Risque de feu" tone={b.fire > FIRE.danger ? 'warn' : undefined}>{b.burning ? 'en flammes !' : `${Math.round(b.fire)} %`} <Meter value={b.fire} max={100} tone={b.fire > FIRE.danger ? 'bad' : 'good'} /></Row>}
        {def.upkeep > 0 && <Row label="Entretien">{plural(def.upkeep, 'deben', 'debens')} par mois</Row>}
      </dl>
      {b.type === 'granary' && <Palace />}
      <div class="actions">
        {def.workers > 0 && (
          <button type="button" onClick={() => game.command({ type: 'toggle', id: b.id })}>{b.active ? 'Suspendre' : 'Reprendre'}</button>
        )}
        <Demolish key={b.id} b={b} />
      </div>
    </Sheet>
  );
}

/** Prévient quand la production n'a nulle part où aller, avant qu'elle ne se perde. */
function DeliveryNote({ b }: { b: Building }) {
  const { w } = useWorld();
  const state = deliveryState(w, b);
  const waiting = b.stock ? stored(b) : 0;
  if (state === 'ok' || (state === 'full' && waiting <= 0)) return null;
  const food = !!b.farm || b.type === 'fishery';
  return <p class="verdict bad" data-testid="delivery"><Icon.alert /><span>{DELIVERY_TEXT[state][food ? 'food' : 'goods']}</span></p>;
}

function FarmRows({ b }: { b: Building }) {
  const { w } = useWorld();
  const { month } = dateOf(w.s.tick);
  const growing = month >= MONTH_SOWING && month < MONTH_HARVEST;
  const fertility = Math.round(fertilityUnder(w, b.x, b.y));
  let low = 99;
  let high = 0;
  eachCell(b.x, b.y, 3, (t) => {
    low = Math.min(low, w.s.map.height[t]!);
    high = Math.max(high, w.s.map.height[t]!);
  });
  const ready = Math.round(b.farm!.growth / 100);
  return (
    <>
      <Row label="Fertilité" tone={fertility < 60 ? 'warn' : undefined}>{fertility} % <Meter value={fertility} max={100} tone={fertility < 60 ? 'warn' : 'good'} /></Row>
      <Row label="Crue utile">{low === high ? `${low} coudées` : `${low} à ${high} coudées`}</Row>
      {growing ? (
        <>
          <Row label="Blé">{ready} % mûr <Meter value={ready} max={100} tone="good" /></Row>
        </>
      ) : b.stock!.grain > 0 ? (
        <Row label="Aux champs" tone="warn">{n(b.stock!.grain)} grains à rentrer</Row>
      ) : (
        <Row label="Champ">{month < MONTH_SOWING ? 'sous la crue ou au repos' : 'moissonné'}</Row>
      )}
      <Row label={growing ? 'Récolte prévue' : 'Prochaine récolte'}>environ {n(nextHarvest(w, b))} grains</Row>
      {b.farm!.drowned && <p class="note bad">Noyée par la dernière crue : elle pousse deux fois moins vite.</p>}
    </>
  );
}

function StockRows({ b }: { b: Building }) {
  const total = stored(b);
  const capacity = BUILDINGS[b.type].capacity!;
  const goods = GOODS.filter((g) => b.stock![g] > 0);
  return (
    <>
      {b.type !== 'market' && <Row label="Stock">{n(total)} sur {n(capacity)} <Meter value={total} max={capacity} tone={total >= capacity ? 'warn' : 'good'} /></Row>}
      {goods.map((g) => <Row key={g} label={GOOD_TEXT[g]}>{n(b.stock![g])}</Row>)}
      {!goods.length && <Row label="Étals" tone="warn">vides</Row>}
    </>
  );
}

function MakerRows({ b }: { b: Building }) {
  const { w } = useWorld();
  const { makes } = BUILDINGS[b.type];
  const { good, perMonth, uses } = makes!;
  return (
    <>
      <Row label="Production">{n(Math.round(monthlyOutput(w, b)))} par mois, {perMonth} au mieux</Row>
      {uses && <Row label={GOOD_TEXT[uses.good]} tone={b.stock![uses.good] < uses.perUnit ? 'warn' : undefined}>{b.stock![uses.good] < uses.perUnit ? 'en attente de livraison' : `${n(b.stock![uses.good])} en réserve`}</Row>}
      {b.stock![good] > 0 && <Row label="À livrer" tone={b.stock![good] >= OUTPUT_LIMIT ? 'warn' : undefined}>{n(b.stock![good])}{b.stock![good] >= OUTPUT_LIMIT ? ', atelier à l’arrêt' : ''}</Row>}
    </>
  );
}

function SiteRows({ b }: { b: Building }) {
  const { w } = useWorld();
  const site = b.site!;
  const stage = PYRAMID_STAGES[site.stage];
  return (
    <>
      <Row label="Étages">{site.stage} sur {STAGES} <Meter value={siteProgress(b)} max={1} tone="good" /></Row>
      {stage && <Row label="Pierre posée">{n(site.used)} sur {n(stage.stone)}</Row>}
      {stage && <Row label="Pierre sur place" tone={b.stock!.stone === 0 ? 'warn' : undefined}>{n(b.stock!.stone)}</Row>}
      {stage && <Row label="Bras aujourd’hui">{n(siteHands(w, b))}</Row>}
    </>
  );
}

function ServiceRows({ b }: { b: Building }) {
  const { w } = useWorld();
  const r = serviceReport(w, b);
  const load = b.type === 'market' ? marketLoad(w, b) : 0;
  return (
    <>
      {load > 0 && <Row label="À nourrir" tone={load > MARKET_FEEDS * 1.15 ? 'warn' : undefined}>{plural(load, 'habitant', 'habitants')}{load > MARKET_FEEDS * 1.15 ? ` : trop pour un marché, qui en nourrit ${n(MARKET_FEEDS)}` : `, sur ${n(MARKET_FEEDS)} environ`}</Row>}
      <Row label="À portée" tone={r.houses === 0 ? 'warn' : undefined}>{plural(r.houses, 'maison', 'maisons')}, {plural(r.people, 'habitant', 'habitants')}</Row>
      <Row label="Tournée">{r.away ? 'en cours' : 'en préparation'}</Row>
    </>
  );
}

/** Échanges de grain avec le palais. */
function Palace() {
  const { game, w } = useWorld();
  const button = (deal: PalaceDeal, label: string, price: string) => {
    const refusal = palaceRefusal(w, deal);
    return (
      <button type="button" disabled={!!refusal} title={refusal ? REFUSAL_TEXT[refusal] : undefined} data-testid={deal} onClick={() => game.command({ type: 'palace', deal })}>
        {label} <em>{price}</em>
      </button>
    );
  };
  return (
    <div class="palace">
      <h3>Échanger {n(PALACE.amount)} grains avec le palais</h3>
      <div>
        {button('palaceBuys', 'Vendre', `+${n(PALACE.buysAt)}`)}
        {button('palaceSells', 'Acheter', `−${n(PALACE.sellsAt)}`)}
      </div>
    </div>
  );
}

/** Un clic suffit pour une erreur de placement. S'il y a des habitants ou des réserves à perdre, il en faut deux. */
function Demolish({ b }: { b: Building }) {
  const { game, w } = useWorld();
  const [sure, setSure] = useState(false);
  const loss = lossText(demolitionLoss([b]));
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(false), 5000);
    return () => clearTimeout(timer);
  }, [sure]);
  const click = (): void => {
    if (loss.length && !sure) setSure(true);
    else game.command({ type: 'demolish', tiles: [b.y * 64 + b.x] });
  };
  return (
    <button type="button" class={`danger ${sure ? 'sure' : ''}`} data-testid="demolish-this" onClick={click}>
      {sure ? <><strong>Démolir quand même ?</strong><span>{loss.join(', ')}</span></> : `Démolir (${n(refundOf(w, b))} rendus)`}
    </button>
  );
}

// --- Marcheur ------------------------------------------------------------------------------------

function WalkerCard({ a }: { a: Walker }) {
  const { game, w } = useWorld();
  const text = WALKER_TEXT[a.kind];
  const home = w.get(a.home);
  return (
    <Sheet title={text.name} image={game.view.walkerThumb(a)} line={`« ${text.line} »`}>
      <dl>
        {a.good && a.amount > 0 && <Row label="Porte">{n(a.amount)} {GOOD_TEXT[a.good].toLowerCase()}</Row>}
        {(a.kind === 'settler' || a.kind === 'leaver') && <Row label="Groupe">{plural(a.amount, 'personne', 'personnes')}</Row>}
        {home && <Row label="Vient de">{BUILDING_TEXT[home.type].name}</Row>}
      </dl>
    </Sheet>
  );
}
