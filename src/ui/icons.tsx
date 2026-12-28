import type { ComponentChildren, SVGAttributes } from 'preact';

/** Icônes originales, au trait, sur une grille de 20. */
const svg = (children: ComponentChildren) => (props: SVGAttributes<SVGSVGElement>) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {...props}>
    {children}
  </svg>
);

export const Icon = {
  coin: svg(<><ellipse cx="10" cy="6" rx="6.5" ry="3" /><path d="M3.500 6v4c0 1.700 2.900 3 6.500 3s6.500-1.300 6.500-3V6" /><path d="M3.500 10v4c0 1.700 2.900 3 6.500 3s6.500-1.300 6.500-3v-4" /></>),
  people: svg(<><circle cx="7" cy="6.500" r="2.700" /><path d="M2 16.500c0-3.300 2-5.200 5-5.200s5 1.900 5 5.200" /><path d="M12.600 4.200a2.500 2.500 0 0 1 0 4.700M14.500 11.700c2.100.5 3.500 2.200 3.500 4.800" /></>),
  work: svg(<><path d="M4 16.500 11.500 9" /><path d="m9 5 3-2 5 5-2 3-2-.5L9.500 7z" /></>),
  grain: svg(<><path d="M10 18V7" /><path d="M10 7c-1.600-1-1.600-3.400 0-5 1.600 1.600 1.600 4 0 5zM10 11.500C8 12 6 10.500 6 8.200c2.300-.3 4 1.200 4 3.300zM10 11.500c2 .5 4-1 4-3.300-2.300-.3-4 1.200-4 3.300zM10 16c-2 .5-4-1-4-3.300 2.300-.3 4 1.200 4 3.300zM10 16c2 .5 4-1 4-3.300-2.300-.3-4 1.200-4 3.300z" /></>),
  mood: svg(<><circle cx="10" cy="10" r="7.200" /><path d="M7.200 8h.1M12.700 8h.1" stroke-width="2.200" /><path d="M6.800 12.200c1.800 2 4.600 2 6.400 0" /></>),
  moodLow: svg(<><circle cx="10" cy="10" r="7.200" /><path d="M7.200 8h.1M12.700 8h.1" stroke-width="2.200" /><path d="M6.800 13.600c1.800-2 4.600-2 6.400 0" /></>),
  pause: svg(<path d="M6.800 4.500v11M13.200 4.500v11" stroke-width="2.600" />),
  play1: svg(<path d="M7 4.500 14.500 10 7 15.500z" fill="currentColor" />),
  play2: svg(<path d="M4 5l6 5-6 5zM10.500 5l6 5-6 5z" fill="currentColor" />),
  play3: svg(<path d="M1.800 5.500 6.900 10l-5.100 4.500zM7.400 5.500l5.100 4.500-5.100 4.500zM13 5.500l5.100 4.500-5.100 4.500z" fill="currentColor" />),
  menu: svg(<path d="M3.500 5.500h13M3.500 10h13M3.500 14.500h13" />),
  road: svg(<><path d="M7 3 3 17M13 3l4 14" /><path d="M10 4v2M10 9v2.200M10 14.200V17" /></>),
  demolish: svg(<><path d="M3 17h14M5 17v-6l3-2 2 2 2-3 3 2v7" /><path d="m12.500 2.500-2 3M16 4l-2.500 1.500" /></>),
  home: svg(<><path d="M3 17V8.500h8V17zM11 17v-5h6v5z" /><path d="M6 17v-4h2v4M5.500 5.500h3" /></>),
  basket: svg(<><path d="M3 8.500h14l-1.800 8H4.800z" /><path d="M6 8.500C6 5 8 3 10 3s4 2 4 5.500M7.500 11.500v2.500M10 11.500v2.500M12.500 11.500v2.500" /></>),
  jar: svg(<><path d="M7 3h6M8 3v2.500C5.500 7 4.500 9 4.500 11.200c0 3 2 5.800 5.500 5.800s5.500-2.800 5.500-5.800C15.500 9 14.500 7 12 5.500V3" /><path d="M5 10h10" /></>),
  temple: svg(<><path d="M2.500 17 4.500 5h4l.8 12M17.500 17l-2-12h-4l-.8 12M9 9h2" /><path d="M1.500 17h17" /></>),
  pyramid: svg(<><path d="M2 16.500h16M4 16.500v-3.500h12v3.500M6.200 13V9.500h7.600V13M8.300 9.500V6h3.400v3.500" /></>),
  check: svg(<path d="m4.500 10.500 3.800 3.800 7.200-8.300" stroke-width="2.200" />),
  cross: svg(<path d="m5.500 5.500 9 9M14.500 5.500l-9 9" stroke-width="2.200" />),
  close: svg(<path d="m5 5 10 10M15 5 5 15" />),
  up: svg(<path d="M10 16V4.500M5 9.200l5-4.900 5 4.900" stroke-width="2" />),
  down: svg(<path d="M10 4v11.500M5 10.800l5 4.900 5-4.900" stroke-width="2" />),
  flood: svg(<><path d="M2.500 13c1.300 1.200 2.500 1.200 3.800 0s2.500-1.200 3.700 0 2.500 1.200 3.800 0 2.500-1.200 3.700 0M2.500 16.500c1.300 1.200 2.500 1.200 3.800 0s2.500-1.200 3.700 0 2.500 1.200 3.800 0 2.500-1.200 3.700 0" /><path d="M10 9.500V2.500M7.500 5 10 2.500 12.500 5" /></>),
  alert: svg(<><path d="M10 3 2.500 16.500h15z" /><path d="M10 8v4M10 14.300v.1" stroke-width="1.900" /></>),
  scroll: svg(<><path d="M5 3.500h9.500v11a2 2 0 0 0 2 2H7a2 2 0 0 1-2-2z" /><path d="M7.800 7h4M7.800 10h4" /></>),
  target: svg(<><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="2.500" /></>),
  eye: svg(<><path d="M2 10c2.200-3.700 4.900-5.500 8-5.500s5.800 1.800 8 5.500c-2.200 3.700-4.900 5.500-8 5.500S4.200 13.700 2 10z" /><circle cx="10" cy="10" r="2.500" /></>),
  scales: svg(<><path d="M10 3v14M6 17h8M3.500 5.500h13" /><path d="M3.500 5.500 1.500 11h4zM16.500 5.500l-2 5.500h4z" /></>),
  sun: svg(<><circle cx="10" cy="11" r="4" /><path d="M10 2.500V5M3.500 5l1.800 1.800M16.500 5l-1.800 1.800M1.500 11H4M16 11h2.500M4 17h12" /></>),
  drop: svg(<path d="M10 2.500c3 3.800 5 6.300 5 9a5 5 0 0 1-10 0c0-2.700 2-5.200 5-9z" />),
} as const;
export type IconName = keyof typeof Icon;
