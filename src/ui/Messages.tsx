import { useState } from 'preact/hooks';
import { xOf, yOf } from '../sim/grid';
import { dateOf } from '../sim/calendar';
import type { LogEntry } from '../sim/types';
import { LOG_TEXT } from '../text/fr';
import { Icon } from './icons';
import { useWorld } from './hooks';

/** Durée d'affichage d'une annonce, en ticks. */
const SHOWN_TICKS = 260;

const textOf = (e: LogEntry): string => LOG_TEXT[e.key]?.(e.params) ?? e.key;

function Line({ e }: { e: LogEntry }) {
  const { game } = useWorld();
  const d = dateOf(e.tick);
  const I = e.kind === 'info' ? Icon.scroll : e.kind === 'good' ? Icon.check : Icon.alert;
  const body = (
    <>
      <I />
      <span>{textOf(e)}</span>
      <time>an {d.year}, mois {d.month}</time>
    </>
  );
  if (e.tile < 0) return <li class={`message ${e.kind}`}>{body}</li>;
  return (
    <li class={`message ${e.kind}`}>
      <button type="button" title="Voir l’endroit" onClick={() => game.view.camera.glideTo(xOf(e.tile) + 1, yOf(e.tile) + 1)}>{body}</button>
    </li>
  );
}

export function Messages() {
  const { w } = useWorld();
  const [open, setOpen] = useState(false);
  const recent = w.s.log.filter((e) => w.s.tick - e.tick < SHOWN_TICKS).slice(-3);
  const list = open ? [...w.s.log].reverse() : recent;
  return (
    <section class={`messages ${open ? 'open' : ''}`} aria-label="Annonces" aria-live="polite">
      <ul data-testid="messages">
        {list.map((e) => <Line key={e.id} e={e} />)}
        {open && !list.length && <li class="message info"><Icon.scroll /><span>Aucune annonce pour l’instant.</span></li>}
      </ul>
      <button type="button" class="journal" aria-expanded={open} onClick={() => setOpen(!open)}><Icon.scroll />{open ? 'Fermer le journal' : 'Journal'}</button>
    </section>
  );
}
