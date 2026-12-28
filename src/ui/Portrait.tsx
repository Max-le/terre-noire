import type { AdviceId } from './Advisors';

/** Portraits à l'égyptienne : visage de profil, œil de face, large collier. Dessins originaux. */
interface Face {
  ground: string;
  skin: string;
  wig: 'long' | 'bob' | 'crop' | 'wrap';
  hair: string;
  bands: readonly [string, string, string];
  beard?: boolean;
  attribute: preact.ComponentChildren;
}

const RED = '#b0432c';
const BLUE = '#1f5f98';
const GREEN = '#2f8a6a';
const GOLD = '#dda43a';
const INK = '#241a13';
const IVORY = '#f3e8cf';

const FACES: Record<AdviceId, Face> = {
  city: {
    ground: '#d8b36a', skin: '#a9683f', wig: 'long', hair: '#231a18', bands: [BLUE, IVORY, RED],
    attribute: (
      <g>
        <path d="M27 24c12-5 25-5 36 1l-1 5c-11-5-23-5-34-1z" fill={GOLD} />
        <circle cx="62" cy="25" r="3.400" fill={RED} />
        <path d="M84 96V38" stroke={GOLD} stroke-width="3" /><circle cx="84" cy="33" r="5" fill={BLUE} stroke={GOLD} stroke-width="2" />
      </g>
    ),
  },
  food: {
    ground: '#8fae6a', skin: '#8f5532', wig: 'bob', hair: '#2b1d18', bands: [GOLD, RED, GOLD],
    attribute: (
      <g stroke-linecap="round">
        {[0, 1, 2, 3].map((k) => <path key={k} d={`M${76 + k * 3} 96 ${74 + k * 5} 54`} stroke="#b88a26" stroke-width="1.800" />)}
        {[0, 1, 2, 3].map((k) => <path key={k} d={`M${74 + k * 5} 56v-20`} stroke="#e8bf4e" stroke-width="5" stroke-dasharray="1 4.500" />)}
        <path d="M71 74h20" stroke={RED} stroke-width="3" />
      </g>
    ),
  },
  work: {
    ground: '#c9835a', skin: '#a05f39', wig: 'crop', hair: '#1f1715', bands: [IVORY, GREEN, IVORY], beard: false,
    attribute: (
      <g>
        <path d="M76 98 88 44" stroke="#7a4f2b" stroke-width="4" stroke-linecap="round" />
        <path d="M78 34l20 5-3 13-20-5z" fill="#8f9aa0" stroke={INK} stroke-width="1.200" />
      </g>
    ),
  },
  money: {
    ground: '#7fa7bd', skin: '#b5764a', wig: 'crop', hair: '#231a18', bands: [RED, IVORY, BLUE],
    attribute: (
      <g>
        <path d="M22 40 40 30" stroke={GOLD} stroke-width="2.600" stroke-linecap="round" />
        <path d="M22 40l-4 3 5 .500z" fill={INK} />
        <rect x="72" y="60" width="20" height="34" rx="2" fill={IVORY} stroke={INK} stroke-width="1.200" />
        <path d="M76 67h12M76 73h12M76 79h8M76 85h10" stroke={RED} stroke-width="1.600" />
        <rect x="70" y="57" width="24" height="4" rx="2" fill="#7a4f2b" /><rect x="70" y="93" width="24" height="4" rx="2" fill="#7a4f2b" />
      </g>
    ),
  },
  trade: {
    ground: '#c2624b', skin: '#8a4f2f', wig: 'wrap', hair: IVORY, bands: [GREEN, GOLD, GREEN], beard: true,
    attribute: (
      <g>
        <path d="M84 50v32M72 56h24" stroke={GOLD} stroke-width="2.600" stroke-linecap="round" />
        <path d="M72 56l-5 13h10zM96 56l-5 13h10z" fill="none" stroke={GOLD} stroke-width="1.600" />
        <path d="M66 69h12c-1 4-11 4-12 0zM90 69h12c-1 4-11 4-12 0z" fill={GOLD} />
      </g>
    ),
  },
  gods: {
    ground: '#243f66', skin: '#b5764a', wig: 'long', hair: '#1b1524', bands: [GOLD, BLUE, GOLD],
    attribute: (
      <g>
        <path d="M34 16c-3-9 2-14 8-14-3 5-1 9 3 12zM62 16c3-9-2-14-8-14 3 5 1 9-3 12z" fill={GOLD} />
        <circle cx="48" cy="9" r="8" fill="#d9482a" stroke={GOLD} stroke-width="1.600" />
        <path d="M28 26c12-5 25-5 37 1l-1 5c-12-5-24-5-36-1z" fill={GOLD} />
        <path d="M84 96c-1-14 0-20 4-26" fill="none" stroke={GREEN} stroke-width="2.600" />
        <path d="M88 70c-8-3-10-10-8-16 4 2 6 5 8 9 1-5 3-9 7-12 3 6 2 14-7 19z" fill="#9db9ee" stroke={IVORY} stroke-width="1.200" />
      </g>
    ),
  },
  site: {
    ground: '#a99a7e', skin: '#9c5d3a', wig: 'bob', hair: '#2b1d18', bands: [BLUE, GOLD, BLUE], beard: true,
    attribute: (
      <g>
        <path d="M70 92 86 58l16 34z" fill="none" stroke={IVORY} stroke-width="3.200" stroke-linejoin="round" />
        <path d="M86 58v24" stroke={RED} stroke-width="1.600" /><path d="M83 82h6l-3 7z" fill={RED} />
      </g>
    ),
  },
};

const WIGS: Record<Face['wig'], string> = {
  long: 'M29 34c0-16 12-24 25-23 9 1 14 7 14 15-6-3-13-3-17 0-4 4-3 9-3 14l-2 34c-7 3-15 3-21 0-2-13 2-27 4-40z',
  bob: 'M29 33c0-15 12-23 25-22 9 1 14 7 14 15-6-3-13-3-17 0-4 4-3 9-3 14l-2 18c-7 3-14 2-20-1-1-9 2-15 3-24z',
  crop: 'M30 34c-1-15 11-23 24-22 9 1 14 7 13 15-6-4-13-4-17-1-4 4-3 8-4 13-1 5-4 8-7 9-6-2-9-8-9-14z',
  wrap: 'M28 32c-3-14 10-24 25-22 12 1 18 9 16 18-12-5-26-4-38 3 0 9 2 14 4 20-6-2-8-10-7-19z',
};

export function Portrait({ who }: { who: AdviceId }) {
  const f = FACES[who];
  return (
    <svg class="portrait" viewBox="0 0 104 104" aria-hidden="true">
      <rect x="1.500" y="1.500" width="101" height="101" rx="2" fill={f.ground} />
      <g clip-path="inset(3px round 2px)">
        <circle cx="50" cy="52" r="42" fill="#fff" opacity=".13" />
        {/* Épaules et large collier, vus de face. */}
        <path d="M8 104c2-17 14-24 32-26h16c18 2 30 9 32 26z" fill={f.skin} />
        <path d="M20 104c3-16 13-24 28-25 15 1 25 9 28 25z" fill={f.bands[0]} />
        <path d="M26 104c3-12 11-19 22-20 11 1 19 8 22 20z" fill={f.bands[1]} />
        <path d="M32 104c2-9 8-14 16-15 8 1 14 6 16 15z" fill={f.bands[2]} />
        <path d="M22 98c4-10 13-16 26-17 13 1 22 7 26 17" fill="none" stroke={INK} stroke-width="1" stroke-dasharray="2 3" opacity=".5" />
        {/* Cou, puis profil tourné vers la droite. */}
        <path d="M42 58h15l3 24c-7 5-16 5-22 0z" fill={f.skin} />
        <path d="M43 26c8-6 21-4 23 6 0 3 1 5 3 9 1 2 0 3-2 3l0 3c0 2-1 2-1 4 0 3-1 5-4 5-4 0-7 3-10 6-6 0-11-4-13-10-3-9-3-20 4-26z" fill={f.skin} />
        {/* Œil de face, sourcil et khôl. */}
        <path d="M54 35c3-3 7-3 10-1-3 3-7 3-10 1z" fill="#fff" stroke={INK} stroke-width="1.300" />
        <circle cx="59.500" cy="34.700" r="1.700" fill={INK} />
        <path d="M54 35l-6 2M53 30.500c4-3 8-3 12-1" fill="none" stroke={INK} stroke-width="1.700" stroke-linecap="round" />
        <path d="M62 48.500c2 0 3 0 4.500-.500" stroke="#7a2c20" stroke-width="1.600" stroke-linecap="round" />
        {f.beard && <path d="M58 55l5-1 1 13c-2 2-5 2-6 0z" fill={INK} />}
        <path d={WIGS[f.wig]} fill={f.hair} />
        {f.wig === 'wrap'
          ? <path d="M30 27c10-7 26-8 38-1M29 33c5-4 10-6 16-7" fill="none" stroke={RED} stroke-width="1.800" />
          : <path d="M33 34c1-9 8-16 18-17M37 46c0-10 2-18 8-23" fill="none" stroke="#fff" stroke-width="1" opacity=".2" />}
        <circle cx="46" cy="45" r="2.600" fill={GOLD} />
        {f.attribute}
      </g>
      <rect x="1.500" y="1.500" width="101" height="101" rx="2" fill="none" stroke={INK} stroke-width="2" />
      <rect x="4.500" y="4.500" width="95" height="95" rx="1" fill="none" stroke={GOLD} stroke-width="1.400" />
    </svg>
  );
}
