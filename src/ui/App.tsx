import { useContext, useEffect, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import { MISSIONS, type ScenarioId } from '../data/scenarios';
import type { GameState } from '../sim/types';
import { listCities, saveCity } from '../persistence/store';
import { EPILOGUE, OUTCOME_TEXT, SCENARIO_TEXT, SHORTCUTS, duration, n } from '../text/fr';
import { Advisors, type AdviceId } from './Advisors';
import { BuildMenu } from './BuildMenu';
import { Dialog } from './Dialog';
import { Encounter } from './Encounter';
import { InfoPanel } from './InfoPanel';
import { Lesson } from './Lesson';
import { Messages } from './Messages';
import { Nilometer } from './Nilometer';
import { Saves, defaultName, explain } from './Saves';
import { Goals, MiniMap, OverlayPicker, goalText } from './SidePanel';
import { Settings, canFullscreen, toggleFullscreen } from './Settings';
import { Title } from './Title';
import { TopBar } from './TopBar';
import { GameContext, useGame } from './hooks';
import { Icon } from './icons';

export function App({ game }: { game: Game }) {
  return (
    <GameContext.Provider value={game}>
      <Screen />
    </GameContext.Provider>
  );
}

type Window = 'none' | 'menu' | 'saves' | 'brief';

function Screen() {
  const game = useGame();
  const [open, setOpen] = useState<Window>('none');
  const [advice, setAdvice] = useState<AdviceId | null>(null);
  const [loading, setLoading] = useState(false);
  /** Peindre une carte prend un instant : on affiche un mot d'attente avant de commencer. */
  const prepare = (act: () => void): void => {
    setLoading(true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      act();
      setLoading(false);
    }));
  };
  const start = (id: ScenarioId): void => prepare(() => {
    game.start(id);
    setAdvice(null);
    setOpen(id === 'lesson' ? 'none' : 'brief');
  });
  const load = (state: GameState): void => prepare(() => {
    game.open(state);
    setAdvice(null);
    setOpen('none');
  });
  const wait = loading && <p class="loading" role="status">Le fleuve se lève…</p>;
  useEffect(() => {
    const onEscape = (): void => {
      if (game.bare) game.setBare(false);
      else if (advice) setAdvice(null);
      else if (open !== 'none') setOpen('none');
      else if (game.tool) game.setTool(null);
      else if (game.selection) game.select(null);
      else if (game.view.currentOverlay !== 'none') game.view.setOverlay('none');
      else if (game.world) setOpen('menu');
      game.notify();
    };
    const onCouncil = (): void => setAdvice((v) => (v ? null : 'city'));
    const onSave = (): void => {
      game.setBare(false);
      setAdvice(null);
      setOpen('saves');
    };
    window.addEventListener('terre-noire:escape', onEscape);
    window.addEventListener('terre-noire:council', onCouncil);
    window.addEventListener('terre-noire:save', onSave);
    return () => {
      window.removeEventListener('terre-noire:escape', onEscape);
      window.removeEventListener('terre-noire:council', onCouncil);
      window.removeEventListener('terre-noire:save', onSave);
    };
  }, [game, advice, open]);
  useEffect(() => {
    if (advice === 'food') game.tutorial?.sawAdvice();
  }, [advice]);
  // On laisse voir la fête, ou la ville qui s'éteint, avant d'ouvrir le bilan.
  const outcome = game.world?.s.outcome ?? 'playing';
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    setEnded(false);
    if (outcome === 'playing') return;
    const timer = setTimeout(() => setEnded(true), outcome === 'won' ? 3200 : 1400);
    return () => clearTimeout(timer);
  }, [outcome]);
  // Le temps s'arrête pendant la lecture d'une fenêtre.
  game.held = open !== 'none' || advice !== null;

  if (!game.world) return <><Title onStart={start} onLoad={load} />{wait}</>;
  const { s } = game.world;
  // Sans l'interface, une rencontre passerait inaperçue : le rappel revient et reste.
  if (game.bare) {
    return (
      <button type="button" class={`bare ${s.encounter ? 'calls' : ''}`} data-testid="bare" onClick={() => game.setBare(false)}>
        {s.encounter && 'Quelqu’un attend votre réponse. '}<kbd>H</kbd> pour retrouver l’interface
      </button>
    );
  }
  return (
    <>
      {wait}
      <TopBar onMenu={() => setOpen('menu')} onAdvice={setAdvice} />
      <aside class="left"><BuildMenu /></aside>
      <aside class="right">
        {game.selection ? <InfoPanel /> : game.tutorial ? null : <Goals />}
        {game.tutorial && !game.selection && <Lesson onMission={() => start('furrow')} />}
        <div class="bottom"><Nilometer /><OverlayPicker /><MiniMap /></div>
      </aside>
      <Encounter />
      <Messages />
      <TipBubble />
      {advice && <Advisors open={advice} onOpen={setAdvice} onClose={() => setAdvice(null)} />}
      {open === 'menu' && <GameMenu onClose={() => setOpen('none')} onSaves={() => setOpen('saves')} onBrief={() => setOpen('brief')} onRestart={() => start(s.scenario as ScenarioId)} />}
      {open === 'saves' && <Dialog title="Parties enregistrées" wide onClose={() => setOpen('none')}><Saves state={s} onLoad={load} /></Dialog>}
      {open === 'brief' && <Brief onClose={() => setOpen('none')} />}
      {ended && s.outcome !== 'playing' && open === 'none' && <Ending onStart={start} />}
    </>
  );
}

function GameMenu(props: { onClose: () => void; onSaves: () => void; onBrief: () => void; onRestart: () => void }) {
  const game = useGame();
  const [sure, setSure] = useState<'restart' | 'quit' | null>(null);
  const [trouble, setTrouble] = useState('');
  const w = game.world!;
  /** Une ville où rien n'a été fait se quitte sans question. */
  const untouched = w.s.tick === w.startTick && !w.s.buildings.length;
  const act = (what: 'restart' | 'quit'): void => {
    props.onClose();
    if (what === 'restart') props.onRestart();
    else game.close();
  };
  /** Enregistre sous le nom proposé d'ordinaire (mission et année), puis quitte. */
  const saveAndQuit = async (): Promise<void> => {
    try {
      const label = defaultName(w.s);
      const old = (await listCities()).find((c) => !c.auto && c.name === label);
      await saveCity(label, w.s, { id: old?.id });
      act('quit');
    } catch (error) {
      setTrouble(explain(error));
    }
  };
  return (
    <Dialog title="Pause" onClose={props.onClose} testId="menu">
      <div class="stack">
        <button type="button" class="primary" data-testid="resume" onClick={props.onClose}>Reprendre</button>
        <button type="button" data-testid="menu-saves" onClick={props.onSaves}>Enregistrer, charger, exporter</button>
        <button type="button" onClick={props.onBrief}>Revoir la mission</button>
        <button type="button" data-testid="contemplate" onClick={() => { props.onClose(); game.setBare(true); }}>Contempler la ville, sans l’interface</button>
        <Settings />
        <details class="keys">
          <summary>Raccourcis clavier</summary>
          <dl>{SHORTCUTS.map(([keys, what]) => <div key={keys}><dt><kbd>{keys}</kbd></dt><dd>{what}</dd></div>)}</dl>
        </details>
        {canFullscreen() && <button type="button" onClick={toggleFullscreen}>{document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran'}</button>}
        {sure ? (
          <div class="confirm">
            <p>{sure === 'restart' ? 'Recommencer efface la ville actuelle.' : `Enregistrer « ${defaultName(w.s)} » avant de partir ?`}</p>
            {sure === 'quit' && <button type="button" class="primary across" data-testid="save-and-quit" onClick={() => void saveAndQuit()}>Enregistrer et quitter</button>}
            {trouble && <p class="note bad" role="alert">{trouble}</p>}
            <button type="button" class="danger" data-testid="confirm-leave" onClick={() => act(sure)}>{sure === 'restart' ? 'Oui, recommencer' : 'Quitter sans enregistrer'}</button>
            <button type="button" onClick={() => setSure(null)}>Annuler</button>
          </div>
        ) : (
          <>
            <button type="button" onClick={() => (untouched ? act('restart') : setSure('restart'))}>Recommencer</button>
            <button type="button" data-testid="quit" onClick={() => (untouched ? act('quit') : setSure('quit'))}>Quitter vers l’accueil</button>
          </>
        )}
      </div>
    </Dialog>
  );
}

/** Ordre de mission : contexte, victoire et défaite, sans ambiguïté. */
function Brief({ onClose }: { onClose: () => void }) {
  const game = useGame();
  const w = game.world!;
  const text = SCENARIO_TEXT[w.s.scenario as ScenarioId];
  const { goals, years } = w.def;
  return (
    <Dialog title={text.name} wide onClose={onClose} testId="brief" banner={game.view.diorama(w.s.scenario as ScenarioId, 640, 190)}>
      {text.brief.map((p) => <p key={p} class="prose">{p}</p>)}
      {goals.length > 0 && (
        <div class="columns">
          <div>
            <h3>Vous gagnez quand tout est réuni</h3>
            <ul class="needs">{goals.map((g) => <li key={g.type} class="good"><Icon.target /><span>{goalText(g)}</span></li>)}</ul>
          </div>
          <div>
            <h3>Vous perdez si</h3>
            <ul class="needs">
              {years > 0 && <li class="bad"><Icon.cross /><span>l’an {years} se termine sans succès</span></li>}
              <li class="bad"><Icon.cross /><span>le trésor reste en dette une année entière</span></li>
              <li class="bad"><Icon.cross /><span>tous les habitants partent</span></li>
            </ul>
          </div>
        </div>
      )}
      <div class="stack"><button type="button" class="primary" data-testid="begin" onClick={onClose}>{w.s.tick === w.startTick ? 'Commencer' : 'Reprendre'}</button></div>
    </Dialog>
  );
}

function Ending({ onStart }: { onStart: (id: ScenarioId) => void }) {
  const game = useGame();
  const { s } = game.world!;
  const text = OUTCOME_TEXT[s.outcomeKey] ?? OUTCOME_TEXT.won!;
  const won = s.outcome === 'won';
  const at = MISSIONS.indexOf(s.scenario as (typeof MISSIONS)[number]);
  const next = won ? MISSIONS[at + 1] : undefined;
  return (
    <Dialog title={text.title} testId="ending" wide banner={game.view.diorama(won ? 'won' : 'lost', 640, 220)} mood={won ? 'won' : 'lost'}>
      <p class="prose" data-testid="outcome" data-outcome={s.outcome}>{won && at === MISSIONS.length - 1 ? EPILOGUE : text.text}</p>
      <dl class="tally">
        <div><dt>Durée</dt><dd>{duration(game.months)}{won && game.faster && ', votre meilleur temps'}</dd></div>
        <div><dt>Habitants au plus fort</dt><dd>{n(s.stats.peak)}</dd></div>
        <div><dt>Trésor</dt><dd>{n(s.money)} debens</dd></div>
        <div><dt>Dernière moisson</dt><dd>{n(s.stats.lastHarvest)} grains</dd></div>
      </dl>
      <div class="stack">
        {next && <button type="button" class="primary" data-testid="next-mission" onClick={() => onStart(next)}>Mission suivante : {SCENARIO_TEXT[next].name}</button>}
        {won && <button type="button" class={next ? '' : 'primary'} data-testid="keep-playing" onClick={() => game.keepPlaying()}>Continuer cette ville</button>}
        <button type="button" class={won ? '' : 'primary'} onClick={() => onStart(s.scenario as ScenarioId)}>Rejouer</button>
        <button type="button" onClick={() => game.close()}>Accueil</button>
      </div>
    </Dialog>
  );
}

function TipBubble() {
  const game = useContext(GameContext)!;
  const [, bump] = useState(0);
  useEffect(() => game.subscribeTip(() => bump((v) => v + 1)), [game]);
  if (!game.tip) return null;
  const { tip } = game;
  return (
    <div class={`tip ${tip.tone}`} style={{ transform: `translate(${Math.round(game.tipX + 18)}px, ${Math.round(game.tipY + 14)}px)` }} data-testid="tip">
      <strong>{tip.title}</strong>
      {tip.lines.map((l) => <span key={l}>{l}</span>)}
    </div>
  );
}
