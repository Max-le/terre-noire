import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import type { World } from '../sim/world';

export const GameContext = createContext<Game | null>(null);

/** Donne la partie et redessine le composant à chaque rafraîchissement de l'interface. */
export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('GameContext absent');
  const [, bump] = useState(0);
  useEffect(() => game.subscribe(() => bump((v) => (v + 1) % 1_000_000)), [game]);
  return game;
}

/** Même chose, pour les composants affichés seulement pendant une partie. */
export function useWorld(): { game: Game; w: World } {
  const game = useGame();
  if (!game.world) throw new Error('Aucune partie en cours');
  return { game, w: game.world };
}
