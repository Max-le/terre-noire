import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import { MISSIONS, SANDBOXES, type ScenarioId } from '../data/scenarios';
import { MAPS } from '../data/maps';
import { OUTCOME_TEXT, SCENARIO_TEXT, SUBTITLE, TITLE } from '../text/fr';
import { Advisors, type AdviceId } from './Advisors';
import { BuildMenu } from './BuildMenu';
import { InfoPanel } from './InfoPanel';
import { Messages } from './Messages';
import { Goals, MiniMap, OverlayPicker } from './SidePanel';
import { TopBar } from './TopBar';
import { GameContext, useGame } from './hooks';

export function App({ game }: { game: Game }) {
  return (
    <GameContext.Provider value={game}>
      <Screen />
    </GameContext.Provider>
  );
}

function Screen() {
  const game = useGame();
  const [menu, setMenu] = useState(false);
  const [advice, setAdvice] = useState<AdviceId | null>(null);
  useEffect(() => {
    const onEscape = (): void => {
      if (advice) setAdvice(null);
      else if (game.tool) game.setTool(null);
      else if (game.selection) game.select(null);
      else if (game.view.currentOverlay !== 'none') game.view.setOverlay('none');
      else setMenu((v) => !v);
      game.notify();
    };
    const onCouncil = (): void => setAdvice((v) => (v ? null : 'city'));
    window.addEventListener('terre-noire:escape', onEscape);
    window.addEventListener('terre-noire:council', onCouncil);
    return () => {
      window.removeEventListener('terre-noire:escape', onEscape);
      window.removeEventListener('terre-noire:council', onCouncil);
    };
  }, [game, advice]);
  // Le temps s'arrête pendant la lecture d'une fenêtre.
  game.held = menu || advice !== null;
  if (!game.world) return <Title />;
  return (
    <>
      <TopBar onMenu={() => setMenu(true)} onAdvice={setAdvice} />
      <aside class="left"><BuildMenu /></aside>
      <aside class="right">
        {game.selection ? <InfoPanel /> : <Goals />}
        <div class="bottom"><OverlayPicker /><MiniMap /></div>
      </aside>
      <Messages />
      <TipBubble />
      {advice && <Advisors open={advice} onOpen={setAdvice} onClose={() => setAdvice(null)} />}
      {menu && <GameMenu onClose={() => setMenu(false)} />}
      {game.world.s.outcome !== 'playing' && <Ending />}
    </>
  );
}

export function begin(game: Game, id: ScenarioId): void {
  game.start(id);
  const [x, y] = MAPS[game.world!.def.map].start;
  game.view.camera.zoom = 1;
  game.view.camera.centerOn(x, y);
}

function Title() {
  const game = useGame();
  return (
    <main class="title">
      <h1>{TITLE}</h1>
      <p>{SUBTITLE}</p>
      {[...MISSIONS, ...SANDBOXES].map((id) => (
        <button key={id} type="button" class="primary" data-testid={`start-${id}`} onClick={() => begin(game, id)}>{SCENARIO_TEXT[id].name}</button>
      ))}
    </main>
  );
}

function Dialog(props: { title: string; onCancel?: () => void; children: preact.ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} class="sheet dialog" onCancel={(e) => { e.preventDefault(); props.onCancel?.(); }}>
      <h2>{props.title}</h2>
      {props.children}
    </dialog>
  );
}

function GameMenu({ onClose }: { onClose: () => void }) {
  const game = useGame();
  return (
    <Dialog title="Pause" onCancel={onClose}>
      <div class="stack">
        <button type="button" class="primary" onClick={onClose}>Reprendre</button>
        <button type="button" onClick={() => { onClose(); begin(game, game.world!.s.scenario as ScenarioId); }}>Recommencer</button>
        <button type="button" onClick={() => { onClose(); game.close(); }}>Quitter vers l’accueil</button>
      </div>
    </Dialog>
  );
}

function Ending() {
  const game = useGame();
  const { s } = game.world!;
  const text = OUTCOME_TEXT[s.outcomeKey] ?? OUTCOME_TEXT.won!;
  return (
    <Dialog title={text.title}>
      <p data-testid="outcome" data-outcome={s.outcome}>{text.text}</p>
      <div class="stack">
        <button type="button" class="primary" onClick={() => begin(game, s.scenario as ScenarioId)}>Rejouer</button>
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
