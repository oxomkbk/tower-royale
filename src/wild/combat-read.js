/** Only react to a visible wind-up, an arrow in flight or damage already
 * taken. Never ask the AI about its intentions. */
const clamp=x=>Math.max(0,Math.min(1,x));
function kite(c,x,y,r){
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.8,y);
  c.lineTo(x,y+r);c.lineTo(x-r*.8,y);c.closePath();c.fill();
}

// A single area strike can hit all 19 opponents three times. Aggregate
// consecutive pulses per victim only when the screen is already busy.
// This list is purely for presentation. The combo counter sees every hit.
export function recordDamage(list,hit,side){
  if(list.length>=5){
    const old=list.find(e=>e.target===hit.target&&e.t<.36);
    if(old){
      old.damage+=hit.damage;
      old.heavy||=hit.heavy;old.counter||=hit.counter;
      old.x=hit.x;old.y=hit.y;old.z=hit.z;
      old.t=.06;
      return;
    }
  }
  list.push({...hit,t:0,side});
}

export function placeDamage(list,project,lock,dt,h){
  const scale=Math.max(.66,Math.min(1.6,h/830));
  let count=0;
  for(const e of list){
    e.t+=dt;
    if(e.t>.68)continue;
    list[count++]=e;
    const p=project(e,e.y+.34);
    e.show=!!p;
    if(!p){e.priority=-1;continue}
    const u=e.t/.68;
    e.px=p[0]+e.side*(26+54*u)*scale;
    e.py=p[1]-(170*u-91*u*u)*scale;
    e.priority=(e.target===lock?10:0)+(e.heavy?2:0)-e.t;
  }
  list.length=count;
  if(count>4){
    list.sort((a,b)=>b.priority-a.priority);
    let shown=0;
    for(const e of list){
      if(!e.show)continue;
      if(shown>=(h<600?4:7)){e.show=false;continue}
      for(const q of list){
        if(q===e)break;
        if(q.show&&Math.abs(e.px-q.px)<58*scale&&Math.abs(e.py-q.py)<35*scale){
          e.show=false;break;
        }
      }
      if(e.show)shown++;
    }
  }
  return scale;
}

// Keep the lock, visible attack tells and the nearest duel legible.
// Reuse the previous size near the cutoff so plates don't flicker.
export function sortPlates(plates,H){
  const scale=Math.max(.9,Math.min(1.52,H/805));
  const limit=H<600?3:5;
  for(const p of plates){
    const tell=p.v.cast||p.d<6&&p.v.windup>0;
    p.score=p.lock?-100:p.d-(tell?9:0)-(p.small===false?.85:0);
  }
  plates.sort((a,b)=>a.score-b.score);
  let count=0;
  for(const p of plates){
    p.small=!p.lock&&!p.v.cast&&(p.d>(p.small?19:21)||count>=limit);
    if(!p.small&&!p.v.cast)for(const q of plates){
      if(q===p)break;
      if(!q.small&&Math.abs(q.x-p.x)<scale*(q.lock?111:93)&&Math.abs(q.y-p.y)<scale*39){
        p.small=true;break;
      }
    }
    if(!p.small)count++;
  }
}

export function nameplate(c,x,y,v,name,lock,hit,time,H){
  const scale=Math.max(.9,Math.min(1.52,H/805));
  const width=lock?92:72,h=lock?6:5,w=width/2;
  const hp=clamp(v.hp/v.maxHp),lag=hit?clamp((time-hit.time-.117)/.27):1;
  const ghost=hit?Math.max(hp,hit.before+(hp-hit.before)*lag*lag):hp;
  const ready=v.guard&&v.guardTime<=.29&&!v.parryCD;
  const color=ready?'#adf8ff':v.guard?'#72bae4':lock?'#ffd57e':'#fe8b69';
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);
  c.shadowBlur=0;
  c.fillStyle='#061323e6';c.strokeStyle=lock?'#f4d5a7':'#492a37';c.lineWidth=.86;
  c.beginPath();c.moveTo(-w-6,1);c.lineTo(-w-1,-h+1);c.lineTo(w+1,-h+1);
  c.lineTo(w+6,1);c.lineTo(w+1,h+1);c.lineTo(-w-1,h+1);c.closePath();
  c.fill();c.stroke();
  c.fillStyle='#fff2d1';c.fillRect(-w,1-h/2,width*ghost,h);
  c.fillStyle=v.guard?'#427eaf':lock?'#d38928':'#b53536';
  c.fillRect(-w,1-h/2,width*hp,h);
  c.fillStyle=color;c.fillRect(-w,1-h/2,width*hp,h*.66);
  c.fillStyle='#2113208f';
  for(let i=1;i<5;i++)c.fillRect(-w+i*width/5,1-h/2,1,h);
  if(v.armor){c.fillStyle='#8ceaff';c.fillRect(-w,-h-2,width*clamp(v.armor/100),2)}
  if(lock){
    c.fillStyle=ready?'#b7faff':'#ffdd90';
    kite(c,-w-8,1,3.75);kite(c,w+8,1,3.75);
    c.beginPath();c.moveTo(-5,-28);c.lineTo(0,-24);c.lineTo(5,-28);
    c.strokeStyle='#20162c';c.lineWidth=3;c.stroke();c.strokeStyle=color;c.lineWidth=1.75;c.stroke();
  }
  c.font='bold '+(lock?13:12)+'px sans-serif';
  c.lineWidth=3.2;c.lineJoin='round';c.strokeStyle='#101225d1';
  const text=name+(v.guardBreak?' · 破防':v.guard?' · 守':'');
  c.strokeText(text,0,-10);c.fillStyle=v.beast?v.color:'#fff5d9';c.fillText(text,0,-10);
  if(v.windup>0&&v.prep>0&&!v.beast){
    const w2=(1-clamp(v.windup/v.prep))*w;
    c.fillStyle=v.windup<.112?'#fff7b9':'#ff6940';
    c.fillRect(-w,h+3,w2,2.5);c.fillRect(w-w2,h+3,w2,2.5);
  }
  c.restore();
}

// Draw one modest arc per direction. Critical warnings sit just outside
// the crosshair and contract inward to the contact frame.
function arc(c,bearing,remaining,range,urgent){
  const k=clamp(remaining/.33),radius=range*(1+k*.19);
  c.save();c.rotate(bearing);
  c.lineWidth=urgent?3:2;c.shadowBlur=5;
  c.shadowColor='#35051c';c.strokeStyle=k<.31?'#fff0ba':'#ff8659';
  c.beginPath();c.arc(0,0,radius,-1.82,-1.32);c.stroke();
  c.translate(0,-radius);c.beginPath();
  c.moveTo(-15,-4);c.lineTo(0,-13);c.lineTo(15,-4);c.lineTo(0,-8);c.closePath();
  c.fillStyle=k<.31?'#fff6df':'#ff6034';c.fill();
  if(urgent){c.fillStyle='#ffe4a7';kite(c,0,1,5)}
  c.restore();
}
export function incoming(c,s,yaw,H){
  const m=s.me;
  if(m.dead||m.immune>.19)return;
  const r=Math.max(61,Math.min(220,H*.166));
  for(const v of s.units){
    if(v===m||v.dead||v.windup<=0||v.windup>.33)continue;
    const x=m.x-v.x,z=m.z-v.z;
    if(Math.abs(m.y-v.y)>2.2||x*x+z*z>27||!s.clear(m,v))continue;
    const a=Math.atan2(x,z);
    if(Math.cos(v.slashYaw-a)<(v.combo>=3?-.15:.21))continue;
    const angle=yaw-a+Math.PI;
    if(Math.cos(angle)<.62)arc(c,angle,v.windup,r,v.combo>=3||v.counter);
  }
  for(const a of s.arrows){
    if(a.u===m)continue;
    const dx=m.x-a.x,dz=m.z-a.z,d=dx*a.dx+dz*a.dz;
    if(d<0||d>Math.min(16,a.range)||Math.abs(dx*a.dz-dz*a.dx)>1.07||
       Math.abs(m.y+1.1-a.y-a.dy*d)>1.44||!s.clear(m,a))continue;
    arc(c,yaw-Math.atan2(-dx,-dz),d/52,r,false);
  }
}
