import { EVENTS, type EventId } from '../data/events';
import { TICKS_PER_DAY } from '../data/time';
import { answerRefusal, type Answer } from '../sim/systems/encounters';
import { EVENT_TEXT, REFUSAL_TEXT, plural } from '../text/fr';
import { useWorld } from './hooks';

const PICTURE: Record<EventId, string> = {
  nomads: 'merchant-f1', locusts: 'farm-4', levy: 'granary', master: 'potter', bull: 'temple', barge: 'boat-0-f', fever: 'clinic',
};

/** Rencontre en attente. Le jeu continue : à défaut de réponse, la seconde option s'applique. */
export function Encounter() {
  const { game, w } = useWorld();
  const e = w.s.encounter;
  if (!e || w.s.outcome !== 'playing') return null;
  const text = EVENT_TEXT[e.id];
  const days = Math.max(0, Math.ceil((e.until - w.s.tick) / TICKS_PER_DAY));
  return (
    <section class="encounter sheet" role="dialog" aria-label={text.title} data-testid="encounter" data-event={e.id}>
      <img src={game.view.picture(PICTURE[e.id], 92, 76)} width="92" height="76" alt="" />
      <div>
        <h2>{text.title}</h2>
        <p>{text.text}</p>
      </div>
      <div class="answers">
        {text.answers.map((a, i) => {
          const refusal = answerRefusal(w, i as Answer);
          return (
            <button key={a.label} type="button" class={i === 0 ? 'primary' : ''} disabled={!!refusal} data-testid={`answer-${i}`} title={refusal ? REFUSAL_TEXT[refusal] : undefined}
              onClick={() => game.command({ type: 'answer', answer: i as Answer })}>
              <strong>{a.label}</strong>
              <span>{refusal ? REFUSAL_TEXT[refusal] : a.effect}</span>
            </button>
          );
        })}
      </div>
      <p class="note" title="Sans réponse, la seconde option s’applique.">
        <span class="meter"><i style={{ width: `${Math.min(1, days / (e.id === 'locusts' ? EVENTS.locusts.answerDays : EVENTS.answerDays)) * 100}%` }} /></span>Encore {plural(days, 'jour', 'jours')} pour répondre
      </p>
    </section>
  );
}
