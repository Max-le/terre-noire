import { useEffect, useRef } from 'preact/hooks';
import type { Goal } from '../data/scenarios';
import type { Game } from '../app/game';
import { CELLS, SIZE } from '../sim/grid';
import { goalProgress } from '../sim/systems/goals';
import { PLAIN, REEDS, RIVER, ROCK } from '../sim/types';
import { OVERLAYS, type OverlayId } from '../render/overlays';
import { HOUSE_NAMES, OVERLAY_TEXT, n, plural } from '../text/fr';
import { dateOf } from '../sim/calendar';
import { Icon } from './icons';
import { useWorld } from './hooks';

export function goalText(g: Goal): string {
  switch (g.type) {
    case 'population':
      return `${n(g.value)} habitants`;
    case 'houses':
      return `${plural(g.value, 'maison', 'maisons')} au niveau « ${HOUSE_NAMES[g.level]!.toLowerCase()} »`;
    case 'reserve':
      return `${n(g.value)} de nourriture en réserve`;
    case 'money':
      return `${n(g.value)} debens au trésor`;
    case 'favor':
      return `Faveur des dieux à ${n(g.value)}`;
    case 'pyramid':
      return `Pyramide : ${plural(g.value, 'étage', 'étages')}`;
  }
}

export function Goals() {
  const { w } = useWorld();
  if (!w.def.goals.length || w.s.freed) return null;
  const left = w.def.years > 0 ? w.def.years - dateOf(w.s.tick).year + 1 : 0;
  return (
    <section class="goals sheet" aria-label="Objectifs">
      <h2>Demandes du palais</h2>
      <ul>
        {w.def.goals.map((g) => {
          const p = goalProgress(w, g);
          return (
            <li key={`${g.type}${g.value}`} class={p.done ? 'good' : ''} data-testid={`goal-${g.type}`} data-done={p.done}>
              {p.done ? <Icon.check /> : <Icon.target />}
              <div>
                <span>{goalText(g)}</span>
                <span class="meter"><i style={{ width: `${Math.min(100, (p.now / p.target) * 100)}%` }} /></span>
              </div>
              <em>{n(Math.max(0, p.now))}</em>
            </li>
          );
        })}
      </ul>
      {left > 0 && <p class="note">Toutes en même temps, avant la fin de l’an {w.def.years}.</p>}
    </section>
  );
}

const MAP_COLORS = { sand: [222, 192, 138], plain: [122, 105, 70], river: [47, 127, 142], rock: [140, 116, 92], reeds: [112, 134, 62], road: [250, 238, 208], royal: [255, 250, 232] } as const;

/** Choix du calque et sa légende. */
export function OverlayPicker() {
  const { game, w } = useWorld();
  const now = game.view.currentOverlay;
  const known = (id: OverlayId): boolean =>
    id === 'none' || id === 'water' || id === 'food' || id === 'fertility' ||
    ((id === 'fire' || id === 'health') && w.def.hazards) || (id === 'religion' && w.def.unlocked.includes('temple')) ||
    (id === 'tax' && w.def.unlocked.includes('taxoffice')) || (id === 'beauty' && w.def.unlocked.includes('garden'));
  const text = OVERLAY_TEXT[now];
  return (
    <section class={`overlay sheet ${now !== 'none' ? 'on' : ''}`}>
      <label for="overlay"><Icon.eye />Calque</label>
      <select id="overlay" data-testid="overlay" value={now} onChange={(e) => { game.view.setOverlay(e.currentTarget.value as OverlayId); game.notify(); }}>
        {OVERLAYS.filter(known).map((id) => <option key={id} value={id}>{OVERLAY_TEXT[id].name}</option>)}
      </select>
      {now !== 'none' && <p class="ramp"><span>{text.low}</span><i aria-hidden="true" /><span>{text.high}</span></p>}
    </section>
  );
}

/** Carte réduite, orientée comme la vue. Un clic y déplace la caméra. */
export function MiniMap() {
  const { game, w } = useWorld();
  const ref = useRef<HTMLCanvasElement>(null);
  const seen = useRef(-1);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const stamp = w.topology * 100_000 + Math.floor(w.s.tick / 40);
    if (seen.current === stamp) return;
    seen.current = stamp;
    const image = ctx.createImageData(SIZE, SIZE);
    const level = w.s.flood.level / 10;
    for (let t = 0; t < CELLS; t++) {
      const g = w.s.map.terrain[t];
      const b = w.at(t);
      let c: readonly number[] = MAP_COLORS.sand;
      if (b) c = b.house ? [178, 74, 46] : b.farm ? [214, 176, 70] : [39, 84, 143];
      else if (w.s.map.road[t]) c = w.s.map.road[t] === 2 ? MAP_COLORS.royal : MAP_COLORS.road;
      else if (g === RIVER || (level > 8 && w.s.map.height[t]! > 0 && w.s.map.height[t]! <= level)) c = MAP_COLORS.river;
      else if (g === PLAIN) c = MAP_COLORS.plain;
      else if (g === ROCK) c = MAP_COLORS.rock;
      else if (g === REEDS) c = MAP_COLORS.reeds;
      image.data.set([c[0]!, c[1]!, c[2]!, 255], t * 4);
    }
    ctx.putImageData(image, 0, 0);
  });
  const go = (e: PointerEvent): void => {
    if (e.type === 'pointermove' && !(e.buttons & 1)) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    moveCamera(game, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  };
  return (
    <section class="minimap sheet" aria-label="Carte réduite">
      <div class="map-window" onPointerDown={go} onPointerMove={go}>
        <canvas ref={ref} width={SIZE} height={SIZE} />
        <Frame game={game} />
      </div>
    </section>
  );
}

function moveCamera(game: Game, px: number, py: number): void {
  // Le losange de la carte occupe tout le cadre, comme dans la vue principale.
  const a = px * 2 - 1;
  const b = py * 2;
  game.view.camera.centerOn(((b + a) / 2) * SIZE, ((b - a) / 2) * SIZE);
  game.notify();
}

/** Cadre de la zone visible. */
function Frame({ game }: { game: Game }) {
  const c = game.view.camera;
  const w = c.width / c.zoom / (SIZE * 64);
  const h = c.height / c.zoom / (SIZE * 32);
  const x = c.x / (SIZE * 64) + 0.5 - w / 2;
  const y = c.y / (SIZE * 32) - h / 2;
  return <i class="frame" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />;
}
