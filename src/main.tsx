import { render } from 'preact';
import { Game } from './app/game';
import { bindInput } from './app/input';
import { Sound } from './audio/sound';
import { readPrefs } from './persistence/store';
import { WorldView } from './render/view';
import { App } from './ui/App';
import { applyTextures } from './ui/textures';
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
  applyTextures();
  const ui = document.getElementById('ui')!;
  // Preact ajoute son contenu sans vider l'hôte : on retire le message d'attente.
  ui.textContent = '';
  const bench = new URLSearchParams(location.search).has('bench');
  if (bench) {
    const { Bench } = await import('./bench/Bench');
    render(<Bench game={game} />, ui);
  } else {
    game.showTitleScene();
    render(<App game={game} />, ui);
  }
  game.prefs = await readPrefs().catch(() => game.prefs);
  document.addEventListener('visibilitychange', () => document.hidden && game.autosave());
  const sound = new Sound();
  sound.setLevels(game.prefs.sound, game.prefs.music);
  game.onEvent = (e) => sound.play(e.type);
  game.onPrefs = (p) => sound.setLevels(p.sound, p.music);
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => sound.unlock(), { capture: true });
  document.addEventListener('click', (e) => (e.target as Element).closest?.('button, select') && sound.play('click'));
  setInterval(() => sound.setWater(view.waterNearness()), 400);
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
