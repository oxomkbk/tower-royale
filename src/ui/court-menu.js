// Hand-drawn linework for the hall and the hero pavilion.
const glyphs={
  classic:'M4 3l5 2 17 18-3 3L5 8Zm16 21 5-5M9 20l-6 6 2 2 6-6M19 11l6-6 4-2-2 5-6 6M7 18l6 6',
  quick:'M4 13 18 3l-4 9h13L11 29l4-11H4l5-5M2 22h7M22 7h7',
  training:'M28 16a12 12 0 1 1-12-12M22.5 16A6.5 6.5 0 1 1 16 9.5M16 16 27 5M20 12l1-5 6-5v4h4l-6 5Z',
  spectate:'M1 16Q16-3 31 16 16 35 1 16ZM16 10a6 6 0 1 0 .1 0M16 13v3h3M16 2v2M16 28v2',
  custom:'M5 6h11m6 0h5M5 16h3m6 0h13M5 26h11m6 0h5M19 2l4 4-4 4-4-4ZM11 12l4 4-4 4-4-4ZM19 22l4 4-4 4-4-4Z',
  people:'M16 3a4 4 0 1 0 .01 0M7 27c0-17 18-17 18 0ZM8 10a3 3 0 1 0-2 5M5 19q-3 1-3 6h3M24 10a3 3 0 1 1 2 5M27 19q3 1 3 6h-3',
  i_sword:'M9 20 22 5l6-2-2 7-14 13ZM6 16l10 10M4 28l6-6M2 25l5 5M6 6h6M9 3v6M22 22h7m-3-3v6',
  target:'M16 1v5M16 26v5M1 16h5m20 0h5M16 4a12 12 0 1 0 .01 0ZM16 9l5 7-5 7-5-7Z',
  chart:'M3 28h26M6 23v-7h4v7M14 23V9h4v14M22 23V4h4v19M3 10l6-5',
  hand:'M12 17V7a2 2 0 0 1 4 0v8-11a2 2 0 0 1 4 0v11-9a2 2 0 0 1 4 0v11-6a2 2 0 0 1 4 0v8c0 6-4 10-10 10q-5 0-8-4l-7-9c-1-3 2-5 4-3l5 6m4 1q3-3 7-1',
  sound:'M4 13v6m6-10v14M16 3v26m6-18v10m6-7v4',
  screen:'M3 5h26v18H3zM9 28h14M16 23v5M7 18l6-7 4 5 3-3 5 5',
  gear:'M12 3h8l1 4 4 1 2 4 3 1v6l-4 2-1 4-4 1-2 3h-6l-2-4-4-1-1-4-4-1v-6l4-2 1-4 4-1ZM16 10a6 6 0 1 0 .01 0',
  left:'M21 5 10 16l11 11M12 11l-5 5 5 5',
  right:'M11 5l11 11-11 11M20 11l5 5-5 5',
  view:'M15 2 3 9v14l12 7 13-7V9ZM3 9l12 7 13-7M15 16v14M9 6l12 7',
  tune:'M4 23Q15 3 28 23M2 29h28M13 10l3-7 3 7M7 14 3 9m22 5 4-5M16 19l4 4-4 4-4-4Z',
  lineup:'M3 5h8v22H3zM21 5h8v22h-8ZM16 13l2 3-2 3-2-3Z',
  play:'M9 5 26 16 9 27Z',stop:'M7 7h18v18H7Z'
};
export const sign=k=>`<svg class="cmSign" viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`;
export function navigate(row, buttons, select){
  row.addEventListener('keydown',e=>{
    const items=buttons.filter(b=>b.getClientRects().length&& !b.disabled);
    const start=items.indexOf(e.target);
    if(start<0||e.ctrlKey||e.metaKey||e.altKey)return;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1,Home:-start,End:items.length-1-start}[e.key];
    if(delta==null)return;
    e.preventDefault();
    const b=items[(start+delta+items.length)%items.length];
    b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});
    select(b);
  });
}

// Each destination has a small landscape in the same hand as the lobby seal.
const crests={
  quick:'M118 63 165 22 179 19 174 30 124 69ZM126 62 171 24M111 55 131 75M121 65 106 80M99 55 121 41M94 53 130 32M146 64 180 38M127 81 157 56M151 69 168 57',
  training:'M143 15V73M134 76H152M127 80H159M118 39H168M116 45H170M126 45V64L120 72M160 45V64L166 72M131 26H155L159 35H127ZM126 49H160M135 45 156 61M152 45 130 61M129 64H157M132 31H155M99 54H116M171 54H185',
  spectate:'M101 25Q128 24 146 48 160 26 193 26L165 43 174 42 154 55Q165 56 182 47 164 63 145 64L138 67 136 81 133 68 116 72 132 59 124 54Q133 53 137 57L133 50 114 40 121 42ZM131 36 145 54M165 39 151 54M155 47 170 34M127 42 113 32',
  custom:'M145 12 153 36 178 45 153 53 145 80 137 53 112 45 137 36ZM145 29 160 45 145 60 130 45ZM118 18 137 28M154 28 171 18M118 73 137 62M171 73 154 62M145 36 154 45 145 54 136 45ZM110 45A35 35 0 1 0 180 45A35 35 0 1 0 110 45'
};
export function modeEmblem(key){
  if(key==='classic')return skyline;
  return `<svg class="cmPeaks" viewBox="0 0 216 94" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <g stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="145" cy="46" r="39" stroke-dasharray="23 5 2 4"/>
      <circle cx="145" cy="46" r="32" fill="#021925" fill-opacity=".43" stroke-opacity=".46"/>
      <path stroke-opacity=".8" d="M39 63H83Q103 63 103 56C103 49 90 49 90 55Q90 60 97 58M65 70H119M82 75H96M168 23H205M168 27H198M178 71H209"/>
      <path d="${crests[key]}" fill="#0a2033" fill-opacity=".45" stroke-width="1.5"/>
    </g>
  </svg>`;
}
export const skyline=`<svg viewBox="0 0 216 94" class="cmPeaks" preserveAspectRatio="none" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width=".7">
    <circle cx="151" cy="49" r="34"/><circle cx="151" cy="49" r="39" stroke-dasharray="1 3"/>
    <path d="M131 23q7 0 9 5 2-6 9-7M104 33q5 0 7 3 2-4 7-6M115 40q6 0 7 4 2-4 6-5"/>
    <path fill="#85d4c4" opacity=".27" d="m0 94 58-16 37-23 24 13 28-12 25-17 27 21 17-16v50Z"/>
    <path fill="#1f6767" d="M0 94l51-9 23-13 17 5 24-13 21 7 27-11 30-33 30 19v48Z"/>
    <path fill="#092d3b" d="m49 94 32-8 12-4 5-10 9 7 32-18h18l7 7 15 2 37-17v41Z"/>
    <path fill="#10434c" d="M139 63V39l17-1v26ZM129 55q13 0 19-14 7 15 19 14l-4 3h-31ZM131 45q13-1 17-12 7 11 17 12l-5 3h-25ZM134 35q10-1 14-9 4 8 14 9l-5 3h-18Z"/>
    <path d="M148 28v-8m-5 29v3m5-3v3m5-3v3M103 86q18-1 26-8 16-8 23-7M153 82q33 0 53-18M76 59l18-6"/>
  </g></svg>`;
export const edging=`<svg viewBox="0 0 360 100" preserveAspectRatio="none" class="cmEtch" aria-hidden="true" fill="none" stroke="currentColor">
 <path d="M54 1h294l11 10v78l-11 10H12L1 88V11L12 1h42Z"/>
 <path d="M1 33 8 21v-8h7l8-6h74M2 72l10 8v7h9l8 7h62M358 24l-9-6v-6h-10l-8-6h-26M355 78l-9 5v5h-9l-10 6h-38"/>
 <path d="M6 45l3 5-3 5-3-5ZM354 45l3 5-3 5-3-5Z" fill="currentColor"/>
</svg>`;
