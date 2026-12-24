/** Deterministic strength checks. Run separately from the short smoke suite.
 * The 20-way mode uses normal game rules. The duel removes player bonuses
 * and tests only the combat policy with both sides already locked on. */
import assert from 'node:assert/strict';
import {Arena,styles} from '../src/wild/arena.js';
import {Hunters} from '../src/wild/bots.js';
import {AutoPilot} from '../src/wild/auto.js';
import {PERCHES} from '../src/wild/realm.js';
import {lineClear} from '../src/sim/nav.js';
import {createServer} from 'vite';

// The renderer imports asset URLs. Vite can load the exact gameplay height
// sampler in a Node test without creating a canvas or opening a port.
async function terrain(){
  const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
  try{return (await vite.ssrLoadModule('/src/render/terrain.js')).unitY}
  finally{await vite.close()}
}
const floor=process.argv.includes('--flat')?undefined:await terrain();

function mirror(hero,i,seat){
  const s=new Arena({hero,seed:77+i,free:true,difficulty:'legend'});
  const half=[2.6,5.7,8.4,2.9,6.8,10.6][i%6]/2;
  Object.assign(s.me,{x:0,z:-half,y:0,yaw:0});
  const rival=s.spawn(hero,0,half);
  Object.assign(rival,{x:0,z:half,y:0,yaw:Math.PI});
  s.braceDamage=n=>n;
  s.recoverPlayer=()=>{};
  s.free=false;s.loot=[];s.delivery=null;
  const ai=s.units.map((u,j)=>{
    Object.assign(u,{maxHp:500,hp:500,energy:i%2?100:35,flasks:0});
    const opponent=s.units[1-j];
    const view=Object.create(s);
    view.me=u;
    const h=new Hunters(view);
    let seed=i+51;
    h.rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    if(j===seat)return ()=>h.assist(opponent);
    // Same target and same sight checks as assist, legend temperament.
    const b=h.init(u);
    b.scan=0;b.target=opponent;
    return ()=>{
      if(s.time>=b.scan){
        b.scan=s.time+.14;
        b.canClose=lineClear(u.x,u.z,opponent.x,opponent.z);
      }
      return h.controls(u,b,s.time,Infinity,false);
    };
  });
  s.bot.think=ai[1];
  for(let n=0;n<1500&&!s.over;n++)s.step(ai[0]());
  const ours=s.units[seat],theirs=s.units[1-seat];
  return [Number(ours.hp>theirs.hp),Number(theirs.dead&&!ours.dead)];
}

function survival(hero,seed){
  const s=new Arena({hero,difficulty:'hard',seed,perches:PERCHES,floor});
  assert.equal(s.alive,20);
  const auto=new AutoPilot(s);
  for(let i=0;i<14400&&!s.over;i++)s.step(auto.next());
  assert.ok(s.over,`${hero} seed ${seed} did not finish`);
  return Number(s.over.win);
}

const rows=[];
for(const hero in styles){
  let duels=0,knockouts=0,wins=0;
  for(let i=0;i<12;i++){
    for(let seat=0;seat<2;seat++){
      const [win,ko]=mirror(hero,i,seat);
      duels+=win;knockouts+=ko;
    }
    wins+=survival(hero,i);
  }
  rows.push({hero,duels,knockouts,wins});
}
console.table(rows);
const total=k=>rows.reduce((n,row)=>n+row[k],0);
console.log(`Equal HP, 25s: ${total('duels')}/144 ahead, ${total('knockouts')} KOs. Hard solo: ${total('wins')}/72 victories.`);
assert.ok(total('duels')>108&&total('wins')>50,'overall strength regression');
for(const row of rows)assert.ok(row.duels>12&&row.wins>=6,row.hero+' combat regression');
