import { useEffect, useRef, useState } from 'preact/hooks';
import type { Game } from '../app/game';
import { SPEEDS, TICK_MS } from '../data/time';
import { tick } from '../sim/sim';
import type { World } from '../sim/world';
import { n } from '../text/fr';
import { summarize, type FrameReport } from './measure';
import { BENCH_WALKERS, benchStats, benchWorld } from './scene';

const WARMUP_S = 4;
const MEASURE_S = 30;

/** Trajet de caméra, toujours le même : la ville entière, puis de près, puis de loin. */
const TOUR: readonly { at: number; x: number; y: number; zoom: number }[] = [
  { at: 0, x: 34, y: 24, zoom: 1 },
  { at: 0.25, x: 42, y: 40, zoom: 1 },
  { at: 0.45, x: 36, y: 34, zoom: 0.5 },
  { at: 0.65, x: 30, y: 28, zoom: 0.5 },
  { at: 0.85, x: 38, y: 20, zoom: 1.6 },
  { at: 1, x: 34, y: 24, zoom: 1 },
];

function placeCamera(game: Game, k: number): void {
  let i = 0;
  while (i < TOUR.length - 2 && k > TOUR[i + 1]!.at) i++;
  const a = TOUR[i]!;
  const b = TOUR[i + 1]!;
  const f = Math.max(0, Math.min(1, (k - a.at) / (b.at - a.at)));
  const s = f * f * (3 - 2 * f);
  game.view.camera.zoom = a.zoom + (b.zoom - a.zoom) * s;
  game.view.camera.centerOn(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s);
}

interface Result extends FrameReport {
  walkers: number;
  buildings: number;
  hidden: boolean;
}

export function Bench({ game }: { game: Game }) {
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [mac, setMac] = useState('');
  const [copied, setCopied] = useState(false);
  const seconds = useRef(Number(new URLSearchParams(location.search).get('seconds')) || MEASURE_S);

  const start = (): void => {
    setCopied(false);
    setPhase('running');
    const w: World = benchWorld();
    game.stop();
    game.world = w;
    game.view.attach(w);
    placeCamera(game, 0);
    const gaps: number[] = [];
    const work: number[] = [];
    let hidden = document.hidden;
    const onHide = (): void => {
      hidden = true;
    };
    document.addEventListener('visibilitychange', onHide);
    let begin = 0;
    let settled = 0;
    let last = 0;
    let backlog = 0;
    let shown = -1;
    const loop = (now: number): void => {
      // Les premières images chargent les textures et compilent les shaders : on compte après elles.
      if (settled < 5) {
        settled++;
        begin = last = now;
      }
      const gap = now - last;
      last = now;
      const t = (now - begin) / 1000 - WARMUP_S;
      if (t >= seconds.current) {
        document.removeEventListener('visibilitychange', onHide);
        setResult({ ...summarize(gaps, work), ...benchStats(w), hidden });
        setPhase('done');
        game.run();
        return;
      }
      requestAnimationFrame(loop);
      const from = performance.now();
      backlog = Math.min(400, backlog + gap * SPEEDS[0]);
      while (backlog >= TICK_MS) {
        tick(w);
        backlog -= TICK_MS;
      }
      w.events = [];
      placeCamera(game, Math.max(0, t) / seconds.current);
      game.view.frame(backlog / TICK_MS, now, gap / 1000);
      if (t > 0) {
        gaps.push(gap);
        work.push(performance.now() - from);
      }
      const remaining = Math.ceil(seconds.current - Math.max(0, t));
      if (remaining !== shown) {
        shown = remaining;
        setLeft(remaining);
      }
    };
    requestAnimationFrame(loop);
  };
  useEffect(() => {
    if (new URLSearchParams(location.search).has('auto')) start();
  }, []);

  const f1 = (v: number): string => n(Math.round(v * 10) / 10);
  const screenLine = `${window.innerWidth} × ${window.innerHeight}, densité ${window.devicePixelRatio}`;
  const report = result && [
    `| Mesure | Valeur |`,
    `|---|---|`,
    `| Machine | ${mac || 'à préciser'} |`,
    `| Navigateur | ${browserName()} |`,
    `| Carte graphique | ${game.view.gpu} |`,
    `| Fenêtre | ${screenLine} |`,
    `| Scène | ${n(result.walkers)} marcheurs, ${n(result.buildings)} bâtiments, ${f1(result.seconds)} s |`,
    `| Moyenne | ${f1(result.average)} images par seconde |`,
    `| 1 % le plus lent | ${f1(result.low1)} images par seconde |`,
    `| Images les plus lentes | ${result.slowest.map((v) => `${f1(v)} ms`).join(', ')} |`,
    `| Images au-delà de 17,5 ms | ${f1(result.late * 100)} % |`,
    `| Calcul par image | ${f1(result.workAverage)} ms en moyenne, ${f1(result.workMax)} ms au plus |`,
    `| Date | ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date())} |`,
  ].join('\n');

  const copy = (): void => {
    const done = (): void => setCopied(true);
    // Le presse-papiers moderne n'existe qu'en HTTPS ou en local ; sinon on passe par la zone de texte.
    if (navigator.clipboard && window.isSecureContext) void navigator.clipboard.writeText(report!).then(done);
    else {
      const area = document.querySelector<HTMLTextAreaElement>('#bench-report')!;
      area.select();
      if (document.execCommand('copy')) done();
    }
  };

  if (phase === 'running') return <div class="bench-live sheet" data-testid="bench-live">Mesure en cours, encore {left} s. Ne touchez à rien.</div>;
  return (
    <main class="bench">
      <section class="sheet" data-testid="bench">
        <h1>Mesure de performance</h1>
        {!result && (
          <>
            <p class="prose">Une ville de {n(BENCH_WALKERS)} marcheurs, toujours la même, filmée pendant {seconds.current} secondes. Gardez cette fenêtre visible et au premier plan, branchez le secteur et fermez les autres onglets lourds.</p>
            <button type="button" class="primary" data-testid="bench-start" onClick={start}>Lancer la mesure</button>
          </>
        )}
        {result && (
          <>
            <p class={`verdict ${result.average >= 59 && !result.hidden ? 'good' : 'bad'}`} data-testid="bench-verdict">
              <span>{result.hidden ? 'La fenêtre a été cachée pendant la mesure : ce résultat ne vaut rien. Recommencez.' : result.average >= 59 ? `Objectif atteint : ${f1(result.average)} images par seconde en moyenne.` : `Objectif manqué : ${f1(result.average)} images par seconde en moyenne, pour 60 demandées.`}</span>
            </p>
            <label for="mac">Modèle de la machine <span class="note">(menu Pomme, « À propos de ce Mac »)</span></label>
            <input id="mac" type="text" value={mac} placeholder="MacBook Air 13 pouces, M2, 2022" onInput={(e) => setMac(e.currentTarget.value)} />
            <label for="bench-report">Résultat, prêt pour le README</label>
            <textarea id="bench-report" data-testid="bench-report" readOnly rows={14} value={report!} />
            <div class="save-line">
              <button type="button" class="primary" onClick={copy}>{copied ? 'Copié' : 'Copier'}</button>
              <button type="button" onClick={start}>Recommencer</button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

/** Nom et version du navigateur, sans la longue chaîne d'identification. */
function browserName(): string {
  const ua = navigator.userAgent;
  const found = /(Edg|Firefox|Chrome)\/([\d.]+)/.exec(ua);
  if (found) return `${found[1] === 'Edg' ? 'Edge' : found[1]} ${found[2]}`;
  const safari = /Version\/([\d.]+).*Safari/.exec(ua);
  return safari ? `Safari ${safari[1]}` : ua;
}
