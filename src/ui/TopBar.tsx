import { HOUSE_LEVELS } from '../data/housing';
import { DAYS_PER_YEAR, dateOf, dayOfYear } from '../sim/calendar';
import { cityIssues, foodOutlook } from '../sim/queries';
import { monthlyGrant, monthlyTaxes, monthlyUpkeep } from '../sim/systems/finance';
import { SCENARIO_TEXT, SEASONS, n } from '../text/fr';
import type { ScenarioId } from '../data/scenarios';
import type { AdviceId } from './Advisors';
import { Icon, type IconName } from './icons';
import { useWorld } from './hooks';

function Figure(props: { icon: IconName; value: string; note: string; tone?: 'bad' | 'warn'; title: string; id: string; onClick: () => void }) {
  const I = Icon[props.icon];
  return (
    <button type="button" class={`figure ${props.tone ?? ''}`} title={props.title} data-testid={props.id} onClick={props.onClick}>
      <I />
      <span class="figure-text">
        <strong>{props.value}</strong>
        <span>{props.note}</span>
      </span>
    </button>
  );
}

export function TopBar(props: { onMenu: () => void; onAdvice: (id: AdviceId) => void }) {
  const { game, w } = useWorld();
  const { s } = w;
  const d = dateOf(s.tick);
  const food = foodOutlook(w);
  const flow = monthlyGrant(w) + monthlyTaxes(w).due - monthlyUpkeep(w);
  const issues = cityIssues(w);
  const urgent = issues.filter((i) => i.kind === 'bad').length;
  let room = 0;
  for (const b of s.buildings) if (b.house) room += HOUSE_LEVELS[b.house.level]!.capacity;
  const lacking = s.stats.jobs - s.stats.employed;
  const idle = s.stats.workers - s.stats.employed;
  const months = food.months;
  // Pas d'alerte tant qu'aucune maison ne dépend encore du marché.
  const relying = s.buildings.some((b) => b.house && b.house.level >= 3);
  const short = relying && months < food.monthsToHarvest;
  const text = SCENARIO_TEXT[s.scenario as ScenarioId];

  return (
    <header class="topbar">
      <div class="place">
        <strong>{text.name}</strong>
        <span>{text.place}</span>
      </div>
      <div class="figures">
        <Figure id="money" icon="coin" value={n(s.money)} note={`${flow >= 0 ? '+' : '−'}${n(Math.abs(flow))} par mois`} tone={s.money < 0 ? 'bad' : undefined} onClick={() => props.onAdvice('money')}
          title="Trésor, en debens. Cliquez pour les comptes." />
        <Figure id="population" icon="people" value={n(s.stats.population)} note={`pour ${n(room)} places`} onClick={() => props.onAdvice('city')} title="Habitants, et places dans les maisons." />
        <Figure id="workers" icon="work" onClick={() => props.onAdvice('work')} value={`${n(s.stats.employed)}/${n(s.stats.jobs)}`} note={lacking > 0 ? `il manque ${n(lacking)}` : idle > 0 ? `${n(idle)} sans travail` : 'au travail'}
          tone={lacking > 0 ? 'warn' : undefined} title="Postes occupés sur postes ouverts. Environ un habitant sur trois travaille." />
        <Figure id="food" icon="grain" onClick={() => props.onAdvice('food')} value={Number.isFinite(months) ? `${n(Math.floor(months * 10) / 10)} mois` : n(food.reserve)}
          note={d.month === 10 ? 'moisson en cours' : `moisson dans ${n(Math.ceil(food.monthsToHarvest))}`} tone={short ? (months < 1 ? 'bad' : 'warn') : undefined}
          title={`Réserve : ${n(food.reserve)}. Consommation : ${n(food.perMonth)} par mois. Prochaine récolte attendue : ${n(food.harvest)}.`} />
        <Figure id="morale" icon={s.morale < 35 ? 'moodLow' : 'mood'} onClick={() => props.onAdvice('city')} value={String(s.morale)} note="moral" tone={s.morale < 30 ? 'bad' : undefined}
          title="Le moral attire les nouveaux venus. En dessous de 30, plus personne ne vient." />
      </div>
      <button type="button" class={`council ${urgent ? 'bad' : issues.length ? 'warn' : ''}`} data-testid="council" title="Consulter les conseillers (C)" onClick={() => props.onAdvice('city')}>
        Conseil{issues.length > 0 && <em>{issues.length}</em>}
      </button>
      <Year />
      <div class="speeds" role="group" aria-label="Vitesse du jeu">
        <button type="button" class={game.speed === 0 ? 'on' : ''} aria-pressed={game.speed === 0} title="Pause (espace)" aria-label="Pause" onClick={() => game.setSpeed(0)}><Icon.pause /></button>
        <button type="button" class={game.speed === 1 ? 'on' : ''} aria-pressed={game.speed === 1}  data-testid="speed-1" title="Vitesse 1 (touche 1)" aria-label="Vitesse 1" onClick={() => game.setSpeed(1)}><Icon.play1 /></button>
        <button type="button" class={game.speed === 2 ? 'on' : ''} aria-pressed={game.speed === 2} title="Vitesse 2 (touche 2)" aria-label="Vitesse 2" onClick={() => game.setSpeed(2)}><Icon.play2 /></button>
        <button type="button" class={game.speed === 3 ? 'on' : ''} aria-pressed={game.speed === 3}  data-testid="speed-3" title="Vitesse 3 (touche 3)" aria-label="Vitesse 3" onClick={() => game.setSpeed(3)}><Icon.play3 /></button>
      </div>
      <button type="button" class="bar-button" title="Menu (Échap)" aria-label="Menu" onClick={props.onMenu}><Icon.menu /></button>
    </header>
  );
}

/** Bandeau de l'année : trois saisons et un repère sur le jour présent. */
function Year() {
  const { w } = useWorld();
  const d = dateOf(w.s.tick);
  const { flood } = w.s;
  const wet = flood.level > 80;
  const news = flood.forecastMin > 0 && d.month >= 11 ? `Crue attendue : ${flood.forecastMin} à ${flood.forecastMax} coudées`
    : wet ? `Fleuve à ${n(flood.level / 10)} coudées` : `${d.day} du mois ${d.month}`;
  return (
    <div class="year" data-testid="date" data-date={`${d.year}-${d.month}-${d.day}`} title="L’année compte trois saisons de quatre mois. Moisson au mois 10, crue au mois 1.">
      <div class="year-text"><strong>An {d.year}, {SEASONS[d.season]}</strong><span>{news}</span></div>
      <div class="year-band" aria-hidden="true">
        <i class="flood" /><i class="sowing" /><i class="harvest" />
        <b style={{ left: `${(dayOfYear(d) / DAYS_PER_YEAR) * 100}%` }} />
      </div>
    </div>
  );
}
