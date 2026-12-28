import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { FAVOR, TAX } from '../data/balance';
import { BUILDINGS, type LaborGroup } from '../data/buildings';
import { HOUSE_LEVELS } from '../data/housing';
import { PYRAMID_STAGES } from '../data/monument';
import { PARTNERS, PRICES, TRADE_GOODS, type PartnerDef, type TradeGood } from '../data/trade';
import { dateOf } from '../sim/calendar';
import { xOf, yOf } from '../sim/grid';
import { cityIssues, foodForecast, foodOutlook, siteOutlook, type FoodMonth } from '../sim/queries';
import { favorGoal, feastCost, feastRefusal, piety } from '../sim/systems/favor';
import { monthlyGrant, monthlyTaxes, monthlyUpkeep } from '../sim/systems/finance';
import { STAGES, floodHands, siteHands, siteProgress } from '../sim/systems/monument';
import { moraleFactors } from '../sim/systems/population';
import { routeRefusal, warehouseStock } from '../sim/systems/trade';
import { LEDGER_KEYS, type TradeRule } from '../sim/types';
import { BRAKE_TEXT, GOOD_TEXT, HOUSE_NAMES, ISSUE_TEXT, LABOR_TEXT, LEDGER_TEXT, MORALE_TEXT, NEED_TEXT, PARTNER_TEXT, REFUSAL_TEXT, duration, n, plural } from '../text/fr';
import { Icon, type IconName } from './icons';
import { Portrait } from './Portrait';
import { useWorld } from './hooks';

export const ADVICE = ['city', 'food', 'work', 'money', 'trade', 'gods', 'site'] as const;
export type AdviceId = (typeof ADVICE)[number];

const TABS: Record<AdviceId, { name: string; icon: IconName; who: string }> = {
  city: { name: 'Ville', icon: 'people', who: 'L’intendante' },
  food: { name: 'Nourriture', icon: 'grain', who: 'La maîtresse des greniers' },
  work: { name: 'Travail', icon: 'work', who: 'Le chef d’équipe' },
  money: { name: 'Trésor', icon: 'coin', who: 'Le scribe du trésor' },
  trade: { name: 'Commerce', icon: 'scales', who: 'Le maître des caravanes' },
  gods: { name: 'Dieux', icon: 'sun', who: 'La grande prêtresse' },
  site: { name: 'Chantier', icon: 'pyramid', who: 'L’architecte' },
};

/** Conseillers utiles dans cette partie. */
export function availableAdvice(unlocked: readonly string[], partners: number): AdviceId[] {
  return ADVICE.filter((id) => (id === 'trade' ? partners > 0 : id === 'gods' ? unlocked.includes('temple') : id === 'site' ? unlocked.includes('pyramid') : true));
}

export function Advisors(props: { open: AdviceId; onOpen: (id: AdviceId) => void; onClose: () => void }) {
  const { w } = useWorld();
  const tabs = availableAdvice(w.def.unlocked, w.def.partners.length);
  const id = tabs.includes(props.open) ? props.open : 'city';
  return (
    <div class="veil" onPointerDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <section class="advisors sheet" role="dialog" aria-modal="true" aria-label="Conseillers" data-testid="advisors">
        <nav role="tablist" aria-label="Conseillers">
          {tabs.map((t) => {
            const I = Icon[TABS[t].icon];
            return (
              <button key={t} type="button" role="tab" aria-selected={t === id} data-testid={`advice-${t}`} onClick={() => props.onOpen(t)}><I />{TABS[t].name}</button>
            );
          })}
        </nav>
        <div class="advice">
          <header>
            <Portrait who={id} />
            <h2>{TABS[id].who}</h2>
            <button type="button" class="icon-button" aria-label="Fermer" title="Fermer (Échap)" onClick={props.onClose}><Icon.close /></button>
          </header>
          {id === 'city' && <City onClose={props.onClose} />}
          {id === 'food' && <Food />}
          {id === 'work' && <Work />}
          {id === 'money' && <Money />}
          {id === 'trade' && <Trade />}
          {id === 'gods' && <Gods />}
          {id === 'site' && <Site />}
        </div>
      </section>
    </div>
  );
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const signed = (v: number): string => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : '0');

function Line(props: { label: ComponentChildren; value: ComponentChildren; tone?: string }) {
  return <div class={`line ${props.tone ?? ''}`}><span>{props.label}</span><strong>{props.value}</strong></div>;
}

function City({ onClose }: { onClose: () => void }) {
  const { game, w } = useWorld();
  const issues = cityIssues(w);
  const factors = moraleFactors(w);
  const goal = Math.max(0, Math.min(100, factors.reduce((s, f) => s + f.value, 0)));
  const levels = HOUSE_LEVELS.map((_, l) => w.s.buildings.filter((b) => b.house && b.house.level === l).length);
  const most = Math.max(1, ...levels);
  return (
    <>
    <p class="saying">{issues.some((i) => i.kind === 'bad') ? '« Il y a urgence. Regardez d’abord le haut de cette liste. »' : issues.length ? '« Rien de grave, mais ces points méritent un œil. »' : '« La ville respire. Que bâtissons-nous ? »'}</p>
    <div class="columns">
      <div>
        <h3>À surveiller</h3>
        {issues.length === 0 && <p class="calm"><Icon.check />Aucun souci en cours.</p>}
        <ul class="issues">
          {issues.map((i) => {
            const body = <><Icon.alert /><span>{ISSUE_TEXT[i.key]!(i.params)}</span></>;
            return (
              <li key={i.key} class={i.kind}>
                {i.tile >= 0
                  ? <button type="button" title="Voir l’endroit" onClick={() => { game.view.camera.glideTo(xOf(i.tile) + 1, yOf(i.tile) + 1); onClose(); }}>{body}</button>
                  : <p>{body}</p>}
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <h3>Moral : {w.s.morale}{goal === w.s.morale ? '' : `, en route vers ${goal}`}</h3>
        {factors.map((f) => <Line key={f.key} label={MORALE_TEXT[f.key]} value={signed(f.value)} tone={f.value < 0 ? 'bad' : ''} />)}
        <h3>Maisons</h3>
        <div class="levels">
          {levels.map((count, l) => l <= w.def.maxHouse && (
            <div key={l}><span>{HOUSE_NAMES[l]}{HOUSE_LEVELS[l]!.adds.length > 0 && <small>demande aussi : {HOUSE_LEVELS[l]!.adds.map((a) => NEED_TEXT[a].toLowerCase()).join(', ')}</small>}</span><i style={{ width: `${(count / most) * 100}%` }} /><strong>{count}</strong></div>
          ))}
        </div>
      </div>
    </div>
    </>
  );
}

// --- Nourriture ----------------------------------------------------------------------------------

function Food() {
  const { w } = useWorld();
  const f = foodOutlook(w);
  const months = foodForecast(w);
  const empty = months.find((m) => m.missing > 0);
  const { flood } = w.s;
  return (
    <>
      <p class="saying">{verdict(months, empty, f.perMonth)}</p>
      <ReserveChart months={months} capacity={f.capacity} />
      <div class="columns">
        <div>
          <Line label="En réserve" value={`${n(f.reserve)} sur ${n(f.capacity)}`} />
          <Line label="Mangé chaque mois" value={n(f.perMonth)} />
          {f.fields > 0 && <Line label="Aux champs, à rentrer" value={n(f.fields)} />}
          <Line label="Prochaine moisson" value={`environ ${n(f.harvest)}, dans ${plural(Math.ceil(f.monthsToHarvest), 'mois', 'mois')}`} />
        </div>
        <div>
          <Line label="Crue annoncée" value={flood.forecastMin ? `${flood.forecastMin} à ${flood.forecastMax} coudées` : 'au mois 11'} />
          <Line label="Dernières crues" value={flood.history.length ? flood.history.slice(-5).join(', ') : 'aucune encore'} />
          <p class="note">12 coudées affament, 16 comblent, 18 ravagent.</p>
        </div>
      </div>
    </>
  );
}

function verdict(months: FoodMonth[], empty: FoodMonth | undefined, eaten: number): string {
  if (eaten === 0) return '« Pas encore de bouches à nourrir. Profitons-en pour labourer. »';
  if (!empty) return '« Au rythme actuel, nous tenons toute l’année. Le surplus peut se vendre. »';
  const wait = months.indexOf(empty);
  return wait === 0 ? '« Les greniers sont vides. Les maisons vivent sur leurs dernières réserves. »'
    : `« Si rien ne change, les greniers seront vides dans ${plural(wait, 'mois', 'mois')}. »`;
}

/** Réserve à la fin de chaque mois. Une seule série : le titre la nomme, pas de légende. */
function ReserveChart({ months, capacity }: { months: FoodMonth[]; capacity: number }) {
  const [over, setOver] = useState(-1);
  const W = 640;
  const H = 168;
  const base = 138;
  const top = 26;
  const most = Math.max(capacity, ...months.map((m) => m.reserve), 1);
  const step = W / months.length;
  const h = (v: number): number => ((base - top) * v) / most;
  const firstEmpty = months.findIndex((m) => m.missing > 0);
  // L'étiquette de capacité se range du côté opposé à la moisson.
  const early = months.findIndex((m) => m.reaped) < 6;
  const shown = over >= 0 ? months[over]! : null;
  return (
    <figure class="chart">
      <figcaption>Réserve à la fin de chaque mois, si rien ne change</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={months.map((m) => `mois ${m.month} : ${m.missing > 0 ? 'vide' : m.reserve}`).join(', ')} onPointerLeave={() => setOver(-1)}>
        {capacity > 0 && (
          <>
            <line x1="0" x2={W} y1={base - h(capacity)} y2={base - h(capacity)} class="limit" />
            <text x={early ? W - 2 : 2} text-anchor={early ? 'end' : 'start'} y={base - h(capacity) - 5}>place dans les greniers : {n(capacity)}</text>
          </>
        )}
        {months.map((m, i) => {
          const x = i * step + 5;
          const wide = step - 10;
          const tall = Math.max(m.reserve > 0 ? 3 : 0, h(m.reserve));
          return (
            <g key={m.month} class={over === i ? 'over' : ''} onPointerEnter={() => setOver(i)}>
              <rect x={i * step} y="0" width={step} height={H} class="hit" />
              {tall > 0 && <path class="bar" d={`M${x} ${base}V${base - tall + 4}q0-4 4-4h${wide - 8}q4 0 4 4V${base}z`} />}
              {m.missing > 0 && <path class="empty" d={`M${x + wide / 2 - 5} ${base - 13}l10 10m0-10l-10 10`} />}
              {i === firstEmpty && <text class="bad" x={x + wide / 2} y={base - 20} text-anchor="middle">vide</text>}
              {m.harvest > 0 && <text class="mark" x={i ? x + wide / 2 : 2} y={Math.max(12, base - tall - 7)} text-anchor={i ? 'middle' : 'start'}>{m.reaped ? 'moisson' : 'aux champs'} +{n(m.harvest)}</text>}
              <text x={x + wide / 2} y={H - 12} text-anchor="middle">{i === 0 ? 'ce mois' : m.month}</text>
            </g>
          );
        })}
        <line x1="0" x2={W} y1={base} y2={base} class="axis" />
      </svg>
      <p class="readout">{shown ? `Mois ${shown.month} : ${shown.missing > 0 ? `il manquerait ${n(shown.missing)}` : `${n(shown.reserve)} en réserve`}${shown.harvest ? (shown.reaped ? `, moisson de ${n(shown.harvest)}` : `, ${n(shown.harvest)} à rentrer des champs`) : ''}` : 'Les maisons gardent en plus jusqu’à deux mois de nourriture chez elles.'}</p>
    </figure>
  );
}

// --- Travail -------------------------------------------------------------------------------------

function Work() {
  const { game, w } = useWorld();
  const order = w.s.laborOrder;
  const move = (g: LaborGroup, by: number): void => {
    const i = order.indexOf(g);
    const next = [...order];
    next.splice(i, 1);
    next.splice(i + by, 0, g);
    game.command({ type: 'laborOrder', order: next });
  };
  const { workers, jobs, employed } = w.s.stats;
  return (
    <>
      <p class="saying">{jobs > employed ? '« Trop de postes pour nos bras. Je sers d’abord le haut de la liste. »' : workers > employed ? '« Des bras attendent du travail. Construisez, ils viendront. »' : '« Chacun est à son poste. »'}</p>
      <Line label="Travailleurs en bonne santé" value={n(workers)} />
      <Line label="Postes occupés" value={`${n(employed)} sur ${n(jobs)}`} tone={jobs > employed ? 'warn' : ''} />
      <h3>Ordre d’embauche</h3>
      <ol class="order">
        {order.map((g, i) => {
          const team = w.s.buildings.filter((b) => BUILDINGS[b.type].labor === g);
          const need = team.reduce((s, b) => s + (b.active ? BUILDINGS[b.type].workers : 0), 0);
          const have = team.reduce((s, b) => s + b.workers, 0);
          return (
            <li key={g}>
              <span>{LABOR_TEXT[g]}</span>
              <span class={`meter ${have < need ? 'warn' : 'good'}`}><i style={{ width: `${need ? (have / need) * 100 : 0}%` }} /></span>
              <strong>{need ? `${n(have)} sur ${n(need)}` : 'aucun poste'}</strong>
              <button type="button" aria-label={`Monter ${LABOR_TEXT[g]}`} title="Servir plus tôt" disabled={i === 0} onClick={() => move(g, -1)}><Icon.up /></button>
              <button type="button" aria-label={`Descendre ${LABOR_TEXT[g]}`} title="Servir plus tard" disabled={i === order.length - 1} onClick={() => move(g, 1)}><Icon.down /></button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

// --- Trésor --------------------------------------------------------------------------------------

function Money() {
  const { game, w } = useWorld();
  const taxes = monthlyTaxes(w);
  const hasTax = w.def.unlocked.includes('taxoffice');
  const flow = monthlyGrant(w) + taxes.due - monthlyUpkeep(w);
  const { year, last } = w.s.ledger;
  const keys = LEDGER_KEYS.filter((k) => year[k] || last[k]);
  const sum = (l: typeof year): number => LEDGER_KEYS.reduce((s, k) => s + l[k], 0);
  return (
    <>
      <p class="saying">{w.s.money < 0 ? '« Nous devons de l’argent. Au bout d’un an, le palais nous remplace. »' : flow < 0 ? '« Nous dépensons plus que nous ne gagnons. »' : '« Les comptes sont justes. »'}</p>
      <div class="columns">
        <div>
          <h3>Chaque mois</h3>
          <Line label="Dotation du palais" value={signed(monthlyGrant(w))} />
          {hasTax && <Line label={`Impôts de ${plural(taxes.houses, 'maison', 'maisons')}`} value={signed(taxes.due)} />}
          <Line label="Entretien" value={signed(-monthlyUpkeep(w))} />
          <Line label="Solde" value={signed(flow)} tone={flow < 0 ? 'bad' : 'total'} />
          {hasTax && (
            <div class="slider">
              <label for="tax">Taux d’impôt : <strong>{w.s.taxRate} %</strong></label>
              <input id="tax" type="range" min={TAX.min} max={TAX.max} value={w.s.taxRate} onInput={(e) => game.command({ type: 'tax', rate: Number(e.currentTarget.value) })} />
              <p class="note">{w.s.taxRate === TAX.normal ? 'Taux normal, sans effet sur le moral.' : `Moral : ${signed(Math.round((TAX.normal - w.s.taxRate) * TAX.moralePerPoint))}.`} {taxes.missed > 0 && `${plural(taxes.missed, 'maison échappe', 'maisons échappent')} au scribe.`}</p>
            </div>
          )}
        </div>
        <div>
          <h3>Comptes</h3>
          <table>
            <thead><tr><th scope="col">Poste</th><th scope="col">Cette année</th><th scope="col">An dernier</th></tr></thead>
            <tbody>
              {keys.map((k) => <tr key={k}><th scope="row">{LEDGER_TEXT[k]}</th><td>{signed(year[k])}</td><td>{signed(last[k])}</td></tr>)}
              <tr class="total"><th scope="row">Total</th><td>{signed(sum(year))}</td><td>{signed(sum(last))}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// --- Commerce ------------------------------------------------------------------------------------

function Trade() {
  const { game, w } = useWorld();
  const open = w.def.partners.filter((id) => w.s.trade.routes[id]);
  return (
    <>
      <p class="saying">{open.length ? '« Dites-moi quoi garder et quoi vendre. Je m’occupe des ânes. »' : '« Ouvrez une route, et les caravanes viendront jusqu’à nos entrepôts. »'}</p>
      <h3>Cités voisines</h3>
      <ul class="partners">
        {w.def.partners.map((id) => {
          const p: PartnerDef = PARTNERS[id];
          const list = (goods: Partial<Record<TradeGood, number>>): string => (Object.keys(goods) as TradeGood[]).map((g) => `${GOOD_TEXT[g].toLowerCase()} (${goods[g]})`).join(', ');
          const refusal = routeRefusal(w, id);
          return (
            <li key={id}>
              <div>
                <strong>{capital(PARTNER_TEXT[id].name)}</strong>
                <p>{PARTNER_TEXT[id].about}</p>
                <p>Achète : {list(p.buys)}. Vend : {list(p.sells)}. Une caravane tous les {p.every} mois.</p>
              </div>
              {w.s.trade.routes[id] ? <span class="tag"><Icon.check />Route ouverte</span>
                : <button type="button" class="primary" data-testid={`route-${id}`} disabled={!!refusal} title={refusal ? REFUSAL_TEXT[refusal] : undefined} onClick={() => game.command({ type: 'route', partner: id })}>Ouvrir : {n(p.cost)} debens</button>}
            </li>
          );
        })}
      </ul>
      <h3>Consignes pour les entrepôts</h3>
      <table class="orders">
        <thead><tr><th scope="col">Bien</th><th scope="col">En stock</th><th scope="col">Consigne</th><th scope="col">Seuil</th><th scope="col">Vendu</th><th scope="col">Acheté</th></tr></thead>
        <tbody>{TRADE_GOODS.map((g) => <TradeRow key={g} good={g} />)}</tbody>
      </table>
    </>
  );
}

function TradeRow({ good }: { good: TradeGood }) {
  const { game, w } = useWorld();
  const rule = w.s.trade.policy[good];
  const set = (next: Partial<TradeRule>): void => {
    game.command({ type: 'trade', good, rule: { ...rule, ...next } });
  };
  const open = w.def.partners.filter((id) => w.s.trade.routes[id]).map((id): PartnerDef => PARTNERS[id]);
  const sells = open.some((p) => p.buys[good]);
  const buys = open.some((p) => p.sells[good]);
  const name = GOOD_TEXT[good];
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{n(warehouseStock(w, good))}</td>
      <td>
        <select aria-label={`Consigne : ${name}`} data-testid={`trade-${good}`} value={rule.mode} onChange={(e) => set({ mode: e.currentTarget.value as TradeRule['mode'] })}>
          <option value="none">Ne rien échanger</option>
          <option value="export" disabled={!sells}>Vendre{sells ? '' : ' (personne n’en veut)'}</option>
          <option value="import" disabled={!buys}>Acheter{buys ? '' : ' (personne n’en vend)'}</option>
        </select>
      </td>
      <td>
        {rule.mode === 'none' ? 'sans objet' : (
          <span class="stepper">
            <button type="button" aria-label={`Baisser le seuil : ${name}`} disabled={rule.limit <= 0} onClick={() => set({ limit: Math.max(0, rule.limit - 20) })}>−</button>
            <output>{rule.mode === 'export' ? 'garder' : 'jusqu’à'} {n(rule.limit)}</output>
            <button type="button" aria-label={`Monter le seuil : ${name}`} onClick={() => set({ limit: rule.limit + 20 })}>+</button>
          </span>
        )}
      </td>
      <td title="Debens reçus par unité vendue">{n(PRICES[good].export)}</td>
      <td title="Debens payés par unité achetée">{n(PRICES[good].import)}</td>
    </tr>
  );
}

// --- Dieux ---------------------------------------------------------------------------------------

function Gods() {
  const { game, w } = useWorld();
  const favor = Math.round(w.s.favor);
  const goal = favorGoal(w);
  const refusal = feastRefusal(w);
  const wait = Math.ceil((w.s.feastReady - w.s.tick) / 8);
  const { month } = dateOf(w.s.tick);
  return (
    <>
      <p class="saying">{favor >= 65 ? '« Hâpy nous sourit. La crue viendra comme il faut. »' : favor < FAVOR.angry ? '« Les dieux sont blessés. Craignez la prochaine crue. »' : '« Les dieux nous observent. Ils n’ont pas encore choisi. »'}</p>
      <div class="columns">
        <div>
          <h3>Faveur : {favor} sur 100</h3>
          <span class={`meter tall ${favor < FAVOR.angry ? 'bad' : favor < 50 ? 'warn' : 'good'}`}><i style={{ width: `${favor}%` }} /></span>
          <Line label="Habitants vus par un prêtre" value={`${Math.round(piety(w) * 100)} %`} />
          <Line label="La faveur tend vers" value={goal} />
        </div>
        <div>
          <h3>Pourquoi c’est important</h3>
          <p class="note">Au mois 11, la faveur du moment oriente la crue suivante. Au-dessus de 50, elle la rapproche de la bonne hauteur. En dessous, elle la pousse vers les extrêmes.{month < 11 ? ` Il reste ${plural(11 - month, 'mois', 'mois')}.` : ' La crue de cette année est déjà décidée.'}</p>
          <button type="button" class="primary" data-testid="feast" disabled={!!refusal} onClick={() => game.command({ type: 'feast' })}>
            {refusal === 'wait' ? `Prochaine fête possible dans ${plural(wait, 'jour', 'jours')}` : `Donner une fête : ${n(feastCost(w))} debens`}
          </button>
          <p class="note">Une fête rapporte {FAVOR.feastGain} points de faveur et réjouit la ville trois mois.</p>
        </div>
      </div>
    </>
  );
}

// --- Chantier ------------------------------------------------------------------------------------

function Site() {
  const { game, w } = useWorld();
  const b = w.s.buildings.find((c) => c.site);
  if (!b) return <p class="saying">« Donnez-moi un terrain sec de 7 cases de côté, près d’une route et pas trop loin de la carrière. »</p>;
  const site = b.site!;
  const done = site.stage >= STAGES;
  const stage = done ? null : PYRAMID_STAGES[site.stage]!;
  const left = siteOutlook(w, b);
  return (
    <>
      <p class="saying">{done ? '« Elle est achevée. On la verra dans mille ans. »' : siteHands(w, b) === 0 ? '« Le chantier est vide. Il me faut des bras. »' : b.stock!.stone === 0 && site.work >= (site.used / stage!.stone) * stage!.work ? '« Les équipes attendent la pierre. »' : '« Nous montons, pierre après pierre. »'}</p>
      <h3>Étages terminés : {site.stage} sur {STAGES}</h3>
      <span class="meter tall good"><i style={{ width: `${siteProgress(b) * 100}%` }} /></span>
      {stage && (
        <div class="columns">
          <div>
            <Line label="Pierre posée à cet étage" value={`${n(site.used)} sur ${n(stage.stone)}`} />
            <Line label="Pierre en attente sur place" value={n(b.stock!.stone)} tone={b.stock!.stone === 0 ? 'warn' : ''} />
            <Line label="Pierre encore à trouver" value={n(left.stone)} />
            <Line label="Taillée chaque mois" value={n(left.perMonth)} tone={left.stone > 0 && left.perMonth === 0 ? 'warn' : ''} />
          </div>
          <div>
            <Line label="Bras aujourd’hui" value={n(siteHands(w, b))} />
            <Line label="Dont paysans libérés par la crue" value={n(floodHands(w))} />
            <Line label="Fin du chantier" value={Number.isFinite(left.months) ? `dans ${duration(left.months)}` : 'jamais, à ce rythme'} tone={Number.isFinite(left.months) ? '' : 'warn'} />
          </div>
        </div>
      )}
      <p class="note">{stage && `${BRAKE_TEXT[left.brake]} `}Pendant les quatre mois de crue, six paysans sur dix rejoignent le chantier.</p>
      <img class="site-view" src={game.view.buildingThumb(b, 460, 270)} width="460" height="270" alt="" />
    </>
  );
}
