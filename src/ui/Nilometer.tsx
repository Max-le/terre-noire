import { FLOOD } from '../data/balance';
import { dateOf } from '../sim/calendar';
import { n } from '../text/fr';
import { useWorld } from './hooks';

const TOP = 19.5;
const BOTTOM = 7.5;
const H = 150;
const y = (cubits: number): number => 6 + ((TOP - Math.max(BOTTOM, Math.min(TOP, cubits))) / (TOP - BOTTOM)) * (H - 12);

/** Colonne graduée : niveau du fleuve, crue annoncée et zones de disette, d'abondance et de désastre. */
export function Nilometer() {
  const { w } = useWorld();
  const { flood } = w.s;
  const level = flood.level / 10;
  const { month } = dateOf(w.s.tick);
  const known = flood.forecastMin > 0;
  const text = known && month >= 11
    ? `Crue annoncée : ${flood.forecastMin} à ${flood.forecastMax} coudées.`
    : flood.level > FLOOD.low ? `Le fleuve est à ${n(level)} coudées.` : 'Le fleuve est bas. L’annonce de la crue vient au mois 11.';
  return (
    <section class="nilometer sheet" title={`${text} De 14 à 17 coudées, la récolte est bonne. En dessous de 13, la terre haute reste sèche. À partir de 18, les fermes basses sont noyées.`}
      aria-label={`Nilomètre. ${text}`} data-testid="nilometer">
      <svg viewBox={`0 0 58 ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id="nilo-stone" x1="0" x2="1"><stop offset="0" stop-color="#e9dab6" /><stop offset="1" stop-color="#b89f70" /></linearGradient>
          <linearGradient id="nilo-water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4fa0ad" /><stop offset="1" stop-color="#1e5a70" /></linearGradient>
          <clipPath id="nilo-shaft"><rect x="12" y="4" width="20" height={H - 8} rx="2" /></clipPath>
        </defs>
        {/* Zones utiles, à gauche de la colonne. */}
        <rect x="5" y={y(TOP)} width="4" height={y(17.5) - y(TOP) - 1} fill="#a02c17" />
        <rect x="5" y={y(17.5)} width="4" height={y(13.5) - y(17.5)} fill="#2a6e4c" />
        <rect x="5" y={y(13.5) + 1} width="4" height={y(10) - y(13.5)} fill="#c08a2a" />
        <rect x="11" y="3" width="22" height={H - 6} rx="2.500" fill="#6b5236" />
        <rect x="12" y="4" width="20" height={H - 8} rx="2" fill="url(#nilo-stone)" />
        <g clip-path="url(#nilo-shaft)">
          <g class="nilo-level" style={{ transform: `translateY(${y(level)}px)` }}>
            <rect x="10" y="2" width="24" height={H} fill="url(#nilo-water)" />
            <path class="nilo-wave" d="M0 3c3-3 5 2 8 0s5-2 8 0 5 2 8 0 5-2 8 0 5 2 8 0 5-2 8 0v5H0z" fill="#8cc6c4" />
          </g>
        </g>
        {known && (
          <g>
            <rect x="12" y={y(flood.forecastMax + 0.5)} width="20" height={y(flood.forecastMin - 0.5) - y(flood.forecastMax + 0.5)} fill="#f3c64b" opacity=".45" />
            <path d={`M34 ${y(flood.forecastMax + 0.5)}h3v${y(flood.forecastMin - 0.5) - y(flood.forecastMax + 0.5)}h-3`} fill="none" stroke="#a5700d" stroke-width="1.800" />
          </g>
        )}
        {[10, 12, 14, 16, 18].map((c) => (
          <g key={c}>
            <path d={`M12 ${y(c)}h9`} stroke="#3b2a1a" stroke-width="1.300" />
            <text x="40" y={y(c) + 4} class={flood.level > FLOOD.low && Math.round(level) === c ? 'now' : ''}>{c}</text>
          </g>
        ))}
        {[9, 11, 13, 15, 17, 19].map((c) => <path key={c} d={`M12 ${y(c)}h5`} stroke="#3b2a1a" stroke-width="1" opacity=".7" />)}
      </svg>
    </section>
  );
}
