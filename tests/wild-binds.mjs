/** Capture the actual arena events synchronously. A later render frame
 * can have different bone transforms, target coordinates and guard state. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
import {Arena,styles,STEP} from '../src/wild/arena.js';
import {strikeSite} from '../src/wild/weight-transfer.js';

const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  const {flourish}=await vite.ssrLoadModule('/src/wild/calligraphy.js');
  const {prepareContact,contact}=await vite.ssrLoadModule('/src/wild/contact.js');
  const {guardSite}=await vite.ssrLoadModule('/src/wild/bind-effects.js');
  const {Battlefield}=await vite.ssrLoadModule('/src/wild/battlefield.js');
  const fx={time:0,flash:true,q:1,crowd:1,pool:{},live:[],one(){},burst(){},light(){},
    mesh(key,g,make,life,fn,opt={}){
      const heap=this.pool[key]??=[];
      const m=heap.pop()||new T.Mesh(g,make());
      const entry={key,m,t:-(opt.delay||0),life,fn};
      assert.equal(m.geometry,g);
      if(!entry.t)fn(0,m,0);
      this.live.push(entry);
      return entry;
    },
    step(dt){
      this.time+=dt;
      this.live=this.live.filter(e=>{
        e.t+=dt;
        if(e.t>=e.life){this.pool[e.key].push(e.m);return false}
        if(e.t>=0)e.fn(e.t/e.life,e.m,e.t);
        return true;
      });
    }};
  const batches=()=>fx.live.filter(e=>e.key==='wild-bind');
  prepareContact(fx);
  const mesh=batches()[0].m;
  const {root,span,path,ink}=mesh.material.uniforms;
  const occupied=()=>span.value.map((v,i)=>ink.value[i].w?v.z:-1);
  assert.equal(mesh.geometry.instanceCount,4);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(mesh.geometry.index.array.every(i=>i<mesh.geometry.attributes.position.count));
  assert.deepEqual(occupied(),[-1,-1,-1,-1]);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,[a,b]);
  function duel(hero){
    fx.step(2);
    const log=[];
    const s=new Arena({hero,seed:1,free:true,emit:e=>{
      if(!['parry','guard','perfect','hit'].includes(e.type))return;
      flourish(fx,s,e);
      if(e.type==='hit'&&e.combo)contact(fx,e,e.u===s.me);
      log.push({...e,site:e.type==='hit'?strikeSite(e):guardSite(e)});
    }});
    const m=s.me,v=s.spawn('lingxiao',0,2.45);
    Object.assign(m,{x:0,y:0,z:0,yaw:0});
    v.hp=v.maxHp=1e4;
    s.bot.think=()=>({});
    const frame=a=>{s.step(a||{});fx.step(STEP)};
    return {s,m,v,frame,log};
  }
  for(const hero in styles){
    const {s,m,v,log,frame}=duel(hero);
    Object.assign(m,{guard:true,guardTime:.13});
    s.hurt(v,m,35,false,false,1);
    assert.equal(log[0].type,'parry');
    assert.equal(batches()[0].m,mesh);
    assert.deepEqual(occupied(),[1,-1,-1,-1]);
    const p=log[0].site;
    assert.ok(p.z>0&&p.z<v.z&&p.y>.9&&p.y<1.4);
    frame({attack:true,target:v,yaw:0});
    assert.ok(!occupied().includes(4),'wind-up must not draw a return');
    for(let i=0;i<17&&log.length<2;i++)frame();
    const hit=log.find(e=>e.riposte);
    assert.ok(hit,hero);
    const i=occupied().indexOf(4);
    assert.ok(i>=0);
    const a=root.value[i],delta=path.value[i];
    near(a.x,p.x);near(a.y,p.y);near(a.z,p.z);
    near(a.x+Math.sin(a.w)*delta.x,hit.site.x);
    near(a.y+delta.y,hit.site.y);
    near(a.z+Math.cos(a.w)*delta.x,hit.site.z);
    assert.equal(batches().length,1);
  }
  {
    const {s,m,v,log}=duel('yueying');
    Object.assign(m,{dash:.17,immune:.12,dashX:1,dashZ:0});
    s.hurt(v,m,21,false,false,2);
    assert.equal(log[0].type,'perfect');
    assert.equal(occupied()[0],3);
    assert.ok(root.value[0].x<0,'near miss stays behind the moving shoulder');
    const edge=log[0].site;
    m.x=1.28;
    fx.step(.21);
    const other=s.spawn('zhenyue',-.6,2.35);
    m.counter=true;
    s.hurt(m,other,35,false,false,1);
    assert.ok(!occupied().includes(5),'do not attach to a different target in the cleave');
    s.hurt(m,v,35,false,false,1);
    const index=occupied().indexOf(5);
    assert.ok(index>=0);
    near(root.value[index].x,edge.x);
  }
  {
    const {s,m,v}=duel('lingxiao');
    Object.assign(m,{guard:true,guardTime:.52,stamina:32});
    s.hurt(v,m,35,false,false,1);
    assert.deepEqual(occupied(),[0,-1,-1,-1]);
    s.hurt(v,m,35,true,false,4);
    assert.ok(m.guardBreak>0);
    assert.deepEqual(occupied(),[0,2,-1,-1],'guard break must survive ordinary block throttling');
    assert.deepEqual(fx.live.map(e=>e.key),['wild-bind'],'chip damage is not a second hit');
  }
  {
    const {s,m,v}=duel('jianchen');
    Object.assign(m,{guard:true,guardTime:.12});
    s.hurt(v,m,35,false,true);
    const gain=ink.value[0].w;
    contact(fx,{u:m,target:v,combo:1,riposte:true},true);
    assert.ok(!occupied().includes(4),'a ranged parry cannot start a melee return');
    fx.step(2);
    fx.flash=false;fx.crowd=.55;
    flourish(fx,s,{type:'parry',u:m,target:v});
    for(let i=0;i<20;i++)flourish(fx,s,{type:'guard',u:{...v,x:i*.13},target:m});
    assert.equal(batches().length,1);
    assert.deepEqual(occupied(),[1,-1,0,-1]);
    assert.ok(ink.value[0].w<gain*.5&&path.value[0].w<=10);
    assert.ok(!fx.live.some(e=>e.key==='contact-fracture'));
    fx.step(2);
    assert.equal(batches().length,0);
    assert.equal(fx.pool['wild-bind'].length,1);
  }
  {
    const {s,m,v}=duel('zhenyue');
    const field=Object.create(Battlefield.prototype);
    const lights=[],bursts=[];
    Object.assign(field,{sim:s,fx,recent:new WeakMap(),illuminate:(...args)=>lights.push(args),
      burst:(...args)=>bursts.push(args)});
    const fourth={type:'hit',u:m,target:v,x:v.x,y:v.y+1.16,z:v.z,combo:4,heavy:true};
    field.event({...fourth,blocked:true});
    assert.deepEqual([lights.length,bursts.length],[0,0],'a blocked launcher cannot shake the ground');
    for(let i=0;i<20;i++)field.event(fourth);
    const p=strikeSite(fourth);
    assert.deepEqual([lights.length,bursts.length],[1,1]);
    near(lights[0][0],p.x);near(lights[0][2],p.z);
    near(bursts[0][1],p.x);near(bursts[0][2],p.z);
    const miss={type:'perfect',u:m,target:v,x:m.x,y:m.y,z:m.z};
    m.dashX=1;m.dashZ=0;
    field.event(miss);
    near(bursts[1][1],guardSite(miss).x);
    assert.equal(bursts[1][7],false,'a near miss cannot emit a heavy contact shock');
  }
  console.log('Binds OK • six live ripostes, missed shoulder, shield break, crowded budget and pool reuse');
}finally{
  await vite.close();
}
