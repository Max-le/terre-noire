import { render } from 'preact';
import { Game } from './app/game';
import { bindInput } from './app/input';
import { readPrefs } from './persistence/store';
import { WorldView } from './render/view';
import { App } from './ui/App';
import './ui/styles.css';

async function boot(): Promise<void> {
  const host = document.getElementById('world')!;
  const view = await WorldView.create(host);
  const game = new Game(view);
  new ResizeObserver(() => view.resize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight))).observe(host);
  bindInput(game, {
    onEscape: () => window.dispatchEvent(new Event('terre-noire:escape')),
    onCouncil: () => window.dispatchEvent(new Event('terre-noire:council')),
    blocked: () => game.held,
  });
  const bench = new URLSearchParams(location.search).has('bench');
  if (bench) {
    const { Bench } = await import('./bench/Bench');
    render(<Bench game={game} />, document.getElementById('ui')!);
  } else render(<App game={game} />, document.getElementById('ui')!);
  game.prefs = await readPrefs().catch(() => game.prefs);
  document.addEventListener('visibilitychange', () => document.hidden && game.autosave());
  game.run();
  // Accès de mise au point. Absent de la version construite, donc des tests Playwright.
  if (import.meta.env.DEV) Object.assign(window, { __game: game });
  document.body.dataset.ready = '1';
}

boot().catch((error: unknown) => {
  console.error(error);
  document.getElementById('ui')!.innerHTML =
    '<main class="title"><h1>Terre Noire</h1><p>Le jeu n’a pas pu démarrer : ce navigateur ne propose pas WebGL. Activez l’accélération graphique ou essayez un autre navigateur.</p></main>';
});
