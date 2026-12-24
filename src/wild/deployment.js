/** Ground-level starting places, not the centres of the raised loot decks.
 * Each site has walking clearance, a way back to midfield and at least
 * 13 metres of separation. Slot zero is the shared exploration camp. */
import {isWalkable,lineClear} from '../sim/nav.js';

export const starts=[
  [-20,20],[4,-4],[-42,20],[24,50],[-55,-38],
  [42,-20],[1,21],[-25,-29],[35,25],[39,-45],
  [50,54],[-46,49],[-10,10],[-33,3],[-32,34],
  [-10,-11],[18,-10],[24,-26],[31,6],[0,-38]
];
export const fieldSize=starts.length;
const names=['长风','凌云','惊鸿','霜华','沉璧','听涛','折枝','流霞','照夜','闻笛',
  '云深','逐星','临川','归雁','青岚','破晓','飞雪','明烛','千山'];
const distance=(p,x,z)=>Math.hypot(p.x-x,p.z-z);

export function deploy(s,roster){
  // Rotate each six-person group independently so a restart has fresh
  // opening matchups. The seeded arena stays reproducible.
  const mix=roster.slice(0,6);
  for(let i=1;i<fieldSize;i++){
    if((i-1)%6===0){
      for(let j=mix.length-1;j>0;j--){
        const n=Math.floor(s.random()*(j+1));
        [mix[j],mix[n]]=[mix[n],mix[j]];
      }
    }
    const u=s.spawn(mix[(i-1)%6],...starts[i]);
    u.callsign=names[i-1];
  }
}

// A small cache along an inward path for contenders who cannot reach a
// ground pickup from their initial sector. Keep the old free-mode loot.
export function fieldSupplies(s){
  const supplies=['armor','charge','edge','heal'];
  for(const u of s.units){
    if(s.loot.some(l=>Math.abs(l.y-u.y)<1.5&&distance(l,u.x,u.z)<6.5&&
      lineClear(l.x,l.z,u.x,u.z)&&s.clear(u,l)))continue;
    for(let i=0;i<16;i++){
      const a=u.yaw+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/8;
      const x=u.x+Math.sin(a)*4.23,z=u.z+Math.cos(a)*4.23,y=s.floor(x,z);
      if(!isWalkable(x,z)||!lineClear(u.x,u.z,x,z)||!s.clear(u,{x,y,z})||
        Math.abs(y-u.y)>1.35||s.loot.some(l=>distance(l,x,z)<1.85)||
        s.peaks.some(p=>distance(p,x,z)<p.r+.35))continue;
      s.drop(x,z,supplies[u.id%4],y);
      break;
    }
  }
}
