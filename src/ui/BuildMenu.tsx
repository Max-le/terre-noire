import { useMemo, useState } from 'preact/hooks';
import { MONEY } from '../data/balance';
import { BUILDINGS, BUILDING_TYPES, MENU_GROUPS, type BuildingType, type MenuGroup } from '../data/buildings';
import { BUILDING_TEXT, MENU_TEXT, n } from '../text/fr';
import { Icon, type IconName } from './icons';
import { useWorld } from './hooks';

const GROUP_ICON: Record<MenuGroup, IconName> = { housing: 'home', food: 'basket', crafts: 'jar', services: 'temple', works: 'pyramid' };

export function BuildMenu() {
  const { game, w } = useWorld();
  const groups = MENU_GROUPS.filter((g) => w.def.unlocked.some((t) => BUILDINGS[t].menu === g));
  const [open, setOpen] = useState<MenuGroup>('housing');
  const group = groups.includes(open) ? open : groups[0]!;
  const list = BUILDING_TYPES.filter((t) => BUILDINGS[t].menu === group && w.def.unlocked.includes(t));
  const thumbs = useMemo(
    () => new Map(BUILDING_TYPES.filter((t) => BUILDINGS[t].menu).map((t) => [t, safeThumb(game.view.thumbnail.bind(game.view), t)])),
    [game],
  );
  const tool = game.tool;
  const budget = w.s.money - MONEY.creditLimit;

  return (
    <nav class="build sheet" aria-label="Construction">
      <div class="tools">
        <button type="button" class={tool?.kind === 'road' ? 'on' : ''} aria-pressed={tool?.kind === 'road'} data-testid="tool-road" title="Tracer une route (R)"
          onClick={() => game.setTool(tool?.kind === 'road' ? null : { kind: 'road' })}><Icon.road />Route</button>
        <button type="button" class={tool?.kind === 'demolish' ? 'on danger' : ''} aria-pressed={tool?.kind === 'demolish'} data-testid="tool-demolish" title="Démolir (X)"
          onClick={() => game.setTool(tool?.kind === 'demolish' ? null : { kind: 'demolish' })}><Icon.demolish />Démolir</button>
      </div>
      <div class="tabs" role="tablist">
        {groups.map((g) => {
          const I = Icon[GROUP_ICON[g]];
          return (
            <button key={g} type="button" role="tab" aria-selected={g === group} data-testid={`tab-${g}`} title={MENU_TEXT[g]} aria-label={MENU_TEXT[g]} onClick={() => setOpen(g)}><I /></button>
          );
        })}
      </div>
      <h2>{MENU_TEXT[group]}</h2>
      <ul>
        {list.map((t) => {
          const def = BUILDINGS[t];
          const on = tool?.kind === 'build' && tool.type === t;
          const poor = budget < def.cost;
          return (
            <li key={t}>
              <button type="button" class={`card ${on ? 'on' : ''}`} aria-pressed={on} data-testid={`build-${t}`} title={BUILDING_TEXT[t].hint ?? BUILDING_TEXT[t].role}
                onClick={() => game.setTool(on ? null : { kind: 'build', type: t })}>
                <img src={thumbs.get(t)} alt="" width="62" height="50" />
                <span class="card-text">
                  <span class="card-head"><strong>{BUILDING_TEXT[t].name}</strong><em class={poor ? 'poor' : ''}>{n(def.cost)}</em></span>
                  <span class="card-role">{BUILDING_TEXT[t].role}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Un bâtiment dont le dessin n'existe pas encore n'empêche pas le menu de s'afficher. */
function safeThumb(make: (t: BuildingType, w: number, h: number) => string, t: BuildingType): string {
  try {
    return make(t, 62, 50);
  } catch {
    return '';
  }
}
