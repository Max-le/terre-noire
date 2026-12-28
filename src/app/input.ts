import type { Game } from './game';

/** Déplacement en pixels au-delà duquel un clic devient un glissement. */
const DRAG_SLOP = 6;
/** Vitesse de la caméra au clavier, en pixels par seconde. */
const KEY_PAN = 900;

const PAN_KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  // Codes physiques : ZQSD sur un clavier français, WASD sur un clavier américain.
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

export interface Shortcuts {
  onEscape: () => void;
  onCouncil: () => void;
  onSave: () => void;
  /** Vrai quand une fenêtre a le clavier. */
  blocked: () => boolean;
}

/** Branche la souris et le clavier sur la partie. Renvoie de quoi tout débrancher. */
export function bindInput(game: Game, shortcuts: Shortcuts): () => void {
  const { canvas } = game.view;
  const off = new AbortController();
  const opt = { signal: off.signal };
  const held = new Set<string>();
  let mode: 'none' | 'tool' | 'pan' | 'maybe' = 'none';
  let button = 0;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;

  const local = (e: MouseEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!game.world || mode !== 'none') return;
    canvas.setPointerCapture(e.pointerId);
    [startX, startY] = [lastX, lastY] = local(e);
    button = e.button;
    game.pointTo(lastX, lastY);
    if (e.button === 0 && game.tool && game.hover >= 0) {
      mode = 'tool';
      game.beginDrag();
    } else mode = 'maybe';
  }, opt);

  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (mode === 'maybe' && Math.hypot(x - startX, y - startY) > DRAG_SLOP) {
      mode = 'pan';
      canvas.classList.add('panning');
    }
    if (mode === 'pan') game.view.camera.pan(lastX - x, lastY - y);
    lastX = x;
    lastY = y;
    if (mode !== 'pan' || game.bare) game.pointTo(x, y);
  }, opt);

  const finish = (e: PointerEvent, cancelled: boolean): void => {
    const was = mode;
    mode = 'none';
    canvas.classList.remove('panning');
    if (was === 'tool') {
      if (cancelled) game.cancelDrag();
      else game.endDrag();
      return;
    }
    if (was !== 'maybe' || cancelled) return;
    if (button === 0) {
      const [x, y] = local(e);
      if (!game.tool) game.clickAt(x, y);
    } else if (button === 2) {
      if (game.tool) game.setTool(null);
      else game.select(null);
    }
  };
  canvas.addEventListener('pointerup', (e) => finish(e, false), opt);
  canvas.addEventListener('pointercancel', (e) => finish(e, true), opt);
  const showTool = (): void => {
    canvas.dataset.tool = game.tool?.kind ?? 'none';
  };
  const unsubscribe = game.subscribe(showTool);
  canvas.addEventListener('pointerleave', () => mode === 'none' && game.leave(), opt);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!game.world) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    // Le pincement d'un pavé tactile arrive avec ctrlKey et de petits deltas.
    const [x, y] = local(e);
    if (game.prefs.wheel === 'pan' && !e.ctrlKey) game.view.camera.pan(e.deltaX * unit, e.deltaY * unit);
    else {
      const delta = Math.max(-240, Math.min(240, e.deltaY * unit)) * (e.ctrlKey ? 6 : 1);
      game.view.camera.zoomAt(Math.exp(-delta * 0.0014), x, y);
    }
    game.pointTo(x, y);
  }, { ...opt, passive: false });

  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (e.key === 'Escape') return shortcuts.onEscape();
    if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey) && game.world) {
      e.preventDefault();
      return shortcuts.onSave();
    }
    if (e.code === 'KeyC' && game.world && !game.bare && !e.ctrlKey && !e.metaKey && !e.altKey) return shortcuts.onCouncil();
    if (!game.world || shortcuts.blocked() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (PAN_KEYS[e.code]) {
      held.add(e.code);
      e.preventDefault();
      return;
    }
    if (e.key === '+' || e.key === '=' || e.key === '-') {
      const { camera } = game.view;
      camera.zoomAt(e.key === '-' ? 0.8 : 1.25, camera.width / 2, camera.height / 2);
      return;
    }
    if (e.repeat) return;
    if (game.bare && !/^(Space|Digit[123]|Numpad[123]|KeyH)$/.test(e.code)) return;
    switch (e.code) {
      case 'Space':
        e.preventDefault();
        // La barre d'espace active aussi le bouton qui a le focus : on l'en empêche.
        if (target instanceof HTMLButtonElement) target.blur();
        return game.togglePause();
      case 'Digit1':
      case 'Numpad1':
        return game.setSpeed(1);
      case 'Digit2':
      case 'Numpad2':
        return game.setSpeed(2);
      case 'Digit3':
      case 'Numpad3':
        return game.setSpeed(3);
      case 'KeyH':
        return game.setBare(!game.bare);
      case 'KeyR':
        return game.setTool({ kind: 'road' });
      case 'KeyX':
      case 'Delete':
        return game.setTool({ kind: 'demolish' });
      default:
    }
  }, opt);
  window.addEventListener('keyup', (e) => held.delete(e.code), opt);
  window.addEventListener('blur', () => held.clear(), opt);

  let last = performance.now();
  let raf = 0;
  const pan = (now: number): void => {
    raf = requestAnimationFrame(pan);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!held.size || !game.world) return;
    let dx = 0;
    let dy = 0;
    for (const code of held) {
      dx += PAN_KEYS[code]![0];
      dy += PAN_KEYS[code]![1];
    }
    game.view.camera.pan(dx * KEY_PAN * dt, dy * KEY_PAN * dt);
    if (game.tool || game.bare) game.pointTo(lastX, lastY);
  };
  raf = requestAnimationFrame(pan);

  return () => {
    off.abort();
    unsubscribe();
    cancelAnimationFrame(raf);
  };
}
