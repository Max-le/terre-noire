import { useEffect } from 'preact/hooks';
import { LESSONS, LESSON_SPOTS } from '../data/tutorial';
import { LESSON_TEXT } from '../text/fr';
import { Icon } from './icons';
import { useWorld } from './hooks';

/** Élément de l'interface à montrer pour chaque leçon. */
const POINT_AT: Partial<Record<(typeof LESSONS)[number], string>> = {
  houses: 'build-house', well: 'build-well', time: 'speed-1', road: 'tool-road', farm: 'build-farm', granary: 'build-granary', market: 'build-market', advice: 'food', harvest: 'speed-3',
};
const TAB_OF: Partial<Record<(typeof LESSONS)[number], string>> = { houses: 'tab-housing', well: 'tab-housing', farm: 'tab-food', granary: 'tab-food', market: 'tab-food' };

export function Lesson({ onMission }: { onMission: () => void }) {
  const { game } = useWorld();
  const t = game.tutorial!;
  const { lesson } = t;
  const text = LESSON_TEXT[lesson];

  // Le bouton à utiliser est entouré ; si son onglet est fermé, c'est l'onglet qui l'est.
  useEffect(() => {
    const id = POINT_AT[lesson];
    const mark = (): void => {
      document.querySelectorAll('.hint').forEach((el) => el.classList.remove('hint'));
      if (!id) return;
      const target = document.querySelector(`[data-testid="${id}"]`) ?? document.querySelector(`[data-testid="${TAB_OF[lesson]}"]`);
      if (target?.getAttribute('aria-pressed') !== 'true') target?.classList.add('hint');
    };
    mark();
    const timer = setInterval(mark, 300);
    return () => {
      clearInterval(timer);
      document.querySelectorAll('.hint').forEach((el) => el.classList.remove('hint'));
    };
  }, [lesson]);
  useEffect(() => {
    game.setGuides(LESSON_SPOTS[lesson] ?? []);
    return () => game.setGuides([]);
  }, [lesson]);

  return (
    <section class="lesson sheet" aria-label="Leçon" aria-live="polite" data-testid="lesson" data-lesson={lesson}>
      <h2>{text.title}</h2>
      <p>{text.text}</p>
      {text.tip && <p class="note">{text.tip}</p>}
      <footer>
        <span class="dots" aria-label={`Leçon ${t.index + 1} sur ${LESSONS.length}`}>
          {LESSONS.map((l, i) => <i key={l} class={i < t.index ? 'past' : i === t.index ? 'now' : ''} />)}
        </span>
        {t.finished
          ? <button type="button" class="primary" data-testid="to-mission" onClick={onMission}>Première mission</button>
          : <button type="button" class="link" data-testid="skip-lesson" onClick={() => { t.skip(); game.notify(); }}>Passer<Icon.play1 /></button>}
      </footer>
    </section>
  );
}
