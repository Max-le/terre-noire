/** Lettrage original : traits évasés comme au ciseau. Le O est un soleil. */
const P = 'M0 0H36C56 0 64 13 64 31C64 50 53 61 33 61H25L27 100H6L8 50zM24 14V47H34C42 47 46 41 46 31C46 20 42 14 34 14z';
const H = 'M0 0H21L23 42H41L43 0H64L60 50L62 100H42L41 57H23L22 100H2L4 50z';
const A = 'M22 0H42L64 100H44L40 76H24L20 100H0zM32 28L27 61H37z';
const R = 'M6 0H36C56 0 63 12 63 28C63 42 56 51 44 54L66 100H46L28 57H24L26 100H6L8 50zM24 14V44H34C42 44 46 38 46 29C46 19 42 14 34 14z';
const S = 'M62 4L57 21C49 16 41 14 34 14C26 14 21 18 21 25C21 32 28 36 40 42C56 50 64 58 64 73C64 90 51 100 32 100C20 100 9 97 2 92L8 75C16 82 24 86 33 86C41 86 45 81 45 74C45 66 39 62 27 56C11 48 3 40 3 27C3 11 16 0 35 0C45 0 54 1 62 4z';

function Letter({ d, x, y }: { d: string; x: number; y: number }) {
  return <path d={d} transform={`translate(${x} ${y})`} fill-rule="evenodd" />;
}

export function Logo() {
  const at = (i: number): number => i * 78;
  return (
    <svg class="logo" viewBox="-6 -6 392 262" role="img" aria-label="PharaOS">
      <g fill="#a02c17">
        <Letter d={P} x={at(0)} y={0} /><Letter d={H} x={at(1)} y={0} /><Letter d={A} x={at(2)} y={0} /><Letter d={R} x={at(3)} y={0} /><Letter d={A} x={at(4)} y={0} />
      </g>
      <g fill="#241a13">
        <Letter d={S} x={215} y={126} />
      </g>
      <circle cx="151" cy="176" r="46" fill="#c8452b" />
      <circle cx="151" cy="176" r="46" fill="none" stroke="#241a13" stroke-width="8" />
      <path d="M105 184c11-7 19 5 31-1s18-5 31 1 20 6 30-1" fill="none" stroke="#f4e9cf" stroke-width="5" stroke-linecap="round" />
      <path d="M-2 244c13-8 24 7 40 0s25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0 25-7 40 0 26 7 40 0" fill="none" stroke="#2f7f8e" stroke-width="5" stroke-linecap="round" />
    </svg>
  );
}
