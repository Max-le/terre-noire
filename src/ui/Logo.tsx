/** Lettrage original : traits évasés comme au ciseau. Le O est un soleil, le I un obélisque. */
const T = 'M0 0H64L61 15H40L43 100H21L24 15H3z';
const E = 'M6 0H58L55 15H24V42H48L46 56H24V85H56L60 100H6L8 50z';
const R = 'M6 0H36C56 0 63 12 63 28C63 42 56 51 44 54L66 100H46L28 57H24L26 100H6L8 50zM24 14V44H34C42 44 46 38 46 29C46 19 42 14 34 14z';
const N = 'M5 0H24L46 58L44 0H62L60 50L62 100H45L21 40L23 100H5L7 50z';

function Letter({ d, x, y }: { d: string; x: number; y: number }) {
  return <path d={d} transform={`translate(${x} ${y})`} fill-rule="evenodd" />;
}

export function Logo() {
  const at = (i: number): number => i * 78;
  return (
    <svg class="logo" viewBox="-6 -6 392 262" role="img" aria-label="Terre Noire">
      <g fill="#a02c17">
        <Letter d={T} x={at(0)} y={0} /><Letter d={E} x={at(1)} y={0} /><Letter d={R} x={at(2)} y={0} /><Letter d={R} x={at(3)} y={0} /><Letter d={E} x={at(4)} y={0} />
      </g>
      <g fill="#241a13">
        <Letter d={N} x={at(0)} y={126} />
        <Letter d={R} x={at(3)} y={126} /><Letter d={E} x={at(4)} y={126} />
        <path d="M174 226 180 150 188 126 196 150 202 226z" transform="translate(6 0)" />
      </g>
      <path d="M186 150 194 126 202 150z" fill="#d3942c" />
      <circle cx="113" cy="176" r="42" fill="#c8452b" />
      <circle cx="113" cy="176" r="42" fill="none" stroke="#241a13" stroke-width="7" />
      <path d="M71 184c10-7 17 5 28-1s16-5 28 1 18 6 28-1" fill="none" stroke="#f4e9cf" stroke-width="5" stroke-linecap="round" />
      <path d="M-2 244c13-8 24 7 40 0s25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0" fill="none" stroke="#2f7f8e" stroke-width="5" stroke-linecap="round" />
    </svg>
  );
}
