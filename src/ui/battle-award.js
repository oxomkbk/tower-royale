import {el} from './dom.js';
import {settings} from '../game/settings.js';

// The central seal, sword facets and etched feathers share a single viewBox.
// Each instance owns its gradients so the banner can dissolve into the report.
export function crest(verdict, id){
  const loss=verdict==='失败';
  const glass=loss?'#86aada':'#4eeacf';
  const shades=loss?['#f8fbff','#c5dbec','#657c9f','#334766']:['#fffce7','#ffdea0','#ca8944','#764522'];
  const fill=name=>`url(#${id}-${name})`;
  const stop=(color,t)=>`<stop offset="${t}%" stop-color="${color}"/>`;
  const wing=`
    <path d="M-84 10 Q-189 5 -308 -77 Q-275 -16 -229 7 L-265 1 Q-221 46 -166 41 L-199 53 Q-122 73 -63 40Z" fill="#081824" stroke="${fill('metal')}" stroke-width="2"/>
    <path d="M-106 7 Q-212 -10 -302 -72 Q-237 9 -121 28" fill="${fill('metal')}"/>
    <path d="M-118 14 Q-221 -5 -295 -65 Q-217 16 -109 28" fill="${fill('night')}"/>
    <path d="M-103 22 C-166 9 -254 -47 -267 -88 Q-217 -32 -97 -16Z" fill="${fill('metal')}"/>
    <path d="M-110 7 Q-212 -13 -254 -72 Q-190 -22 -93 -18" fill="${fill('night')}"/>
    <path d="M-244 -59 Q-194 -16 -147 -15 L-165 -8 Q-204 -22 -244 -59" fill="${glass}" opacity=".75"/>
    <path d="M-116 0 Q-197 -34 -206 -75 Q-184 -50 -87 -39Z" fill="${fill('metal')}"/>
    <path d="M-93 -14 Q-160 -22 -191 -61 Q-156 -37 -85 -37" fill="${fill('night')}"/>
    <path d="M-246 9 Q-186 29 -99 21 Q-186 60 -246 9M-179 51 L-92 30 -78 50 Q-127 68 -179 51" fill="${fill('metal')}"/>
    <path d="M-218 22 Q-158 39 -103 23 L-166 36Z" fill="#385459"/>
    <path d="M-72 40 Q-153 93 -234 58 Q-157 101 -59 55 M-111 -38 Q-203 -60 -244 -104 Q-200 -43 -112 -25" fill="${fill('metal')}" opacity=".82"/>
    <path d="M-167 6 -186 15 -170 22 -150 15Z" fill="${glass}"/>
    <path d="M-327 -25 -289 -15 -306 -11Z M-261 48 -247 46 -241 54Z M-171 -77 -159 -69 -162 -79Z" fill="${shades[1]}"/>
  `;
  const arc=Array.from({length:60},(_,i)=>`<path transform="rotate(${i*6})" d="M0 -95v${i%5?4:10}"/>`).join('');
  return `<div class="bcSeal${verdict.length>2?' bcWatch':''}">
    <svg viewBox="-342 -140 684 280" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-metal" x2="0" y2="1">
          ${stop(shades[0],0)}${stop(shades[1],31)}${stop(shades[2],55)}${stop(shades[0],72)}${stop(shades[3],100)}
        </linearGradient>
        <linearGradient id="${id}-night" x2="0" y2="1"><stop stop-color="#25485a"/><stop offset="1" stop-color="#06161f"/></linearGradient>
        <radialGradient id="${id}-jade"><stop stop-color="#fff"/><stop offset=".48" stop-color="${glass}"/><stop offset="1" stop-color="#166080"/></radialGradient>
        <radialGradient id="${id}-aura"><stop stop-color="${glass}" stop-opacity=".43"/><stop offset="1" stop-color="${glass}" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse rx="322" ry="137" fill="${fill('aura')}"/>
      <g class="bcOrbit" fill="none" stroke="${shades[1]}"><circle r="111" opacity=".45"/><circle r="100" stroke-width="2"/><g opacity=".64" stroke-width="1.5">${arc}</g></g>
      <g class="bcPinion">${wing}</g><g transform="scale(-1 1)"><g class="bcPinion">${wing}</g></g>
      <path d="M0 -113 103 -53 125 -9 116 53 0 118 -116 53 -125 -9 -103 -53Z" fill="${fill('night')}" stroke="${fill('metal')}" stroke-width="5"/>
      <path d="M0 -100 89 -55 111 -12 103 46 0 105 -103 46 -111 -12 -89 -55Z" fill="none" stroke="${shades[1]}" opacity=".6"/>
      <path d="M0 -133 29 -90 63 -101 49 -75 0 -64 -49 -75 -63 -101 -29 -90Z M0 134 25 91 66 91 87 65 0 86 -87 65 -66 91 -25 91Z" fill="${fill('metal')}"/>
      <g class="bcGem" fill="${fill('jade')}" stroke="${shades[0]}" stroke-width="1.5">
        <path d="M0 -122 16 -88 0 -68 -16 -88Z M0 118 14 94 0 80 -14 94Z"/>
        <path d="M-134 0 -115 -13 -103 0 -115 13Z M134 0 115 -13 103 0 115 13Z"/>
      </g>
      <path d="M-314 0H-182 M182 0H314 M0 -89V-119" fill="none" stroke="${shades[0]}" stroke-width="1.6" opacity=".82"/>
    </svg><h1>${verdict}</h1>
  </div>`;
}

export function outcome(match){
  const winner=match.sim.over.winner;
  return match.team===null?(winner?'红方胜':'蓝方胜'):winner===match.team?'胜利':'失败';
}

export function battleFinale(match){
  const verdict=outcome(match);
  const [blue,red]=match.sim.teams;
  const calm=!settings.flash||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sparkles=calm?'':Array.from({length:24},(_,i)=>
    `<i style="left:${(i*13+6)%95}%;--rise:${(i%7)*.16}s;--lean:${(i%9-4)*1.7}vw"></i>`).join('');
  return el('div','bcFinal'+(verdict==='失败'?' bcLoss':'')+(calm?' bcCalm':''),
    `<div class="bcEmbers" aria-hidden="true">${sparkles}</div>
     ${crest(verdict,'bc-finish')}
     <div class="bcTally"><span>蓝方</span><b>${blue.kills}</b>
     <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M3 26 23 6 27 3 24 8 4 27ZM3 3 7 5 27 25 25 27 5 7Z" fill="currentColor"/><path d="M3 18 12 27M18 27 27 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>
     <b>${red.kills}</b><span>红方</span></div>`,{role:'status'});
}
