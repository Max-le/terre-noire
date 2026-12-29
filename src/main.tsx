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
  // Le jeu exige WebGL 2 : sans lui, mieux vaut le dire que d'afficher un monde à moitié vide.
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 indisponible');
  const host = document.getElementById('world')!;
  // ?calm=0 force les effets complets, ?calm=1 le rendu allégé. Sinon, le jeu décide selon la machine.
  const calm = new URLSearchParams(location.search).get('calm');
  const view = await WorldView.create(host, calm === null ? {} : { calm: calm === '1' });
  const game = new Game(view);
  new ResizeObserver(() => view.resize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight))).observe(host);
  bindInput(game, {
    onEscape: () => window.dispatchEvent(new Event('terre-noire:escape')),
    onCouncil: () => window.dispatchEvent(new Event('terre-noire:council')),
    onSave: () => window.dispatchEvent(new Event('terre-noire:save')),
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
  const ui = document.getElementById('ui')!;
  ui.innerHTML = '<div class="splash"><p>Terre Noire n’a pas pu démarrer. Ce jeu a besoin de WebGL 2 : activez l’accélération graphique du navigateur, ou essayez une version récente de Chrome, Safari, Firefox ou Edge.</p></div>';
});
