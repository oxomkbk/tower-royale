/** Exercise the actual impact, chime and trail generators across a pool
 * reuse. No renderer, DOM, combat RNG or game state mutation required. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  const {prepareContact,contact,skillContact}=await vite.ssrLoadModule('/src/wild/contact.js');
  const {prepareFracture}=await vite.ssrLoadModule('/src/render/fracture.js');
  const {volleyContact}=await vite.ssrLoadModule('/src/wild/actor-arts.js');
  const {flourish,prepareStroke}=await vite.ssrLoadModule('/src/wild/calligraphy.js');
  const {ChimeWing}=await vite.ssrLoadModule('/src/wild/chime-art.js');
  const {BladeWake,weaponSweep}=await vite.ssrLoadModule('/src/wild/blade-wake.js');
  const {drawLink}=await vite.ssrLoadModule('/src/wild/link-effects.js');
  const fx={time:0,crowd:1,q:1,flash:true,live:[],pool:{},burst(){},one(){},light(){},
    mesh(key,g,make,life,fn,opt={}){
      const heap=(this.pool[key]??=[]),m=heap.pop()||new T.Mesh(g,make());
      assert.equal(m.geometry,g,'wrong geometry reused for '+key);
      m.visible=true;m.position.setScalar(0);m.rotation.set(0,0,0);m.scale.setScalar(1);
      const e={key,m,fn,life,t:-(opt.delay||0)};
      if(!e.t)fn(0,m,0);
      this.live.push(e);
      return e;
    },
    drain(){
      for(const e of this.live){
        const {geometry:g}=e.m,n=g.attributes.position.count;
        for(const attr of Object.values(g.attributes)){
          assert.equal(attr.count,n,e.key);
          assert.ok(attr.array.every(Number.isFinite),e.key);
        }
        if(g.index)assert.ok(g.index.array.every(i=>i<n),e.key);
        for(const age of [0,.42,.99]){
          e.fn(age,e.m,e.life*age);e.m.updateMatrix();
          assert.ok(e.m.matrix.elements.every(Number.isFinite),e.key);
        }
        this.pool[e.key].push(e.m);
      }
      this.time+=.11;
      this.live.length=0;
    }};
  const chime=new ChimeWing({scene:new T.Scene(),vfx:fx});
  prepareContact(fx);prepareStroke(fx);chime.warm();fx.drain();
  const u={x:0,y:0,z:0,yaw:0,dashX:1,dashZ:0},v={x:0,y:0,z:2,yaw:Math.PI};
  const s={me:u,tick:0};
  const event={type:'hit',u,target:v,combo:3,x:0,y:1.16,z:2,heavy:true};
  const marks=()=>fx.live.filter(e=>e.key.startsWith('wild-contact-'));
  const weapons={jianchen:'jian',lingxiao:'spear',zhuguang:'bow',yueying:'daggers',zhenyue:'hammer',leisun:'crossbow'};
  const shapes=new Set(),cuts=new Set(),breaks=new Set();
  const fronts=()=>fx.live.filter(e=>e.key==='contact-fracture');
  prepareFracture(fx);fx.drain();
  for(const [hero,weapon] of Object.entries(weapons)){
    u.hero=hero;s.tick++;
    for(let i=0;i<19;i++){
      contact(fx,event,true);
      flourish(fx,s,{...event,weave:true});
    }
    assert.equal(fx.live.length,2,'one full contact spray and crest per cleave');
    cuts.add(fx.live.find(e=>e.key==='wild-contact').m.material.uniforms.weapon.value);
    const mark=marks()[0];
    assert.equal(mark.key,'wild-contact-'+hero);
    shapes.add(mark.m.geometry);
    const full=mark.m.material.uniforms.gain.value;
    fx.drain();s.tick++;
    fx.flash=false;
    flourish(fx,s,{...event,riposte:true});
    assert.ok(marks()[0].m.material.uniforms.gain.value<full*.5);
    fx.drain();fx.flash=true;
    s.tick++;
    const punish={...event,combo:1,pursuit:true};
    contact(fx,punish,true);flourish(fx,s,punish);
    assert.equal(fx.live.length,2);
    assert.equal(fx.live.find(e=>e.key==='wild-contact').m.material.uniforms.style.value,3);
    assert.ok(marks()[0].t<0&&marks()[0].m.position.z>v.z,'edge arrives ahead of the crest');
    fx.drain();
    chime.fire(s,event);
    assert.ok(marks()[0].t<-.33,'the crest waits for the flying blades');
    fx.drain();
    const motion={age:.04,hit:.12,cut:3};
    const a={motion,u,m:{L:{weapon}},swing:1,kit:{blade:new T.Object3D()},wake:new BladeWake(new T.Group())};
    weaponSweep(fx,a,event,true);
    for(let step=0;step<10;step++){
      motion.age+=.013;
      a.kit.blade.rotation.z+=.12;
      a.wake.update(a,.013);
    }
    assert.ok(a.wake.mesh.visible);
    assert.ok(a.wake.geo.attributes.position.array.every(Number.isFinite));
    a.wake.dispose();fx.drain();
    for(let i=0;i<19;i++)skillContact(fx,{...event,combo:0});
    assert.equal(fronts().length,1,'single pressure front for a crowd');
    const pulse=fronts()[0],gain=pulse.m.material.uniforms.gain.value;
    breaks.add(pulse.m.material.uniforms.form.value);
    assert.equal(pulse.m.material.uniforms.mode.value,0);
    assert.ok(pulse.m.position.z<v.z);
    fx.drain();
    fx.flash=false;
    skillContact(fx,{...event,combo:0,arrow:true});
    assert.equal(fronts()[0].m,pulse.m);
    assert.ok(pulse.m.material.uniforms.gain.value<gain*.5);
    fx.drain();fx.flash=true;
  }
  assert.equal(shapes.size,6);
  assert.equal(cuts.size,6);assert.equal(breaks.size,6);
  // A complete empowered recast uses one pooled mesh, even for all five
  // lightning branches. A cancelled wind-up is allowed no release mesh.
  const signatures=new Set(),trails=[];
  Object.assign(fx,{slash(){},disc(){},ribbon(fn){trails.push(fn)}});
  const points=Array.from({length:5},(_,i)=>({x:i+1,y:.2*i,z:i+3}));
  for(const hero in weapons){
    trails.length=0;
    u.hero=hero;
    u.flow={time:.18,duration:.36};
    const a={u,swing:0,motion:{cast(){}}};
    const e={u,type:'flow',yaw:0,side:1,start:{x:0,y:.6,z:-4},to:u,
      duration:.36,points,pitch:.32,tuned:true};
    drawLink(fx,a,e,true,false);
    assert.equal(fx.live.length,0);
    assert.ok(trails.length&&trails.every(fn=>fn().toArray().every(Number.isFinite)));
    u.flow=null;
    assert.ok(trails.every(fn=>fn()===null));
    drawLink(fx,a,{...e,type:'flowHit'},true,false);
    assert.equal(fx.live.length,1,hero);
    const {key,m}=fx.live[0],v=m.material.uniforms;
    assert.equal(key,'wild-tuned-'+hero);
    signatures.add(m.geometry);
    if(hero==='leisun'){
      assert.equal(v.count.value,5);
      assert.ok(v.way.value[5].distanceTo(new T.Vector3(5,1.84,7))<.001);
    }
    if(hero==='zhuguang')assert.equal(v.span.value.y,Math.sin(e.pitch));
    if(hero==='yueying')assert.equal(v.span.value.x,4);
    if(hero==='lingxiao')assert.ok(Math.abs(Math.max(...m.geometry.attributes.position.array)-6.2)<.001);
    fx.drain();
  }
  assert.equal(signatures.size,6);
  fx.ring=()=>{};
  u.hero='jianchen';
  const wave={...event,wave:2,last:true,type:'pulse',hits:3};
  volleyContact(fx,{...wave,hits:0},true);
  volleyContact(fx,{...wave,last:false},true);
  volleyContact(fx,wave,false);
  assert.equal(fronts().length,0,'no local finisher on misses, opening pulses or remote casts');
  volleyContact(fx,wave,true);
  assert.equal(fronts().length,1);
  assert.equal(fronts()[0].m.material.uniforms.mode.value,1);
  fx.drain();
  for(const type of ['parry','perfect','finisher']){
    s.tick++;
    flourish(fx,s,{...event,type});
    assert.equal(marks()[0].key,'wild-contact-'+(type==='finisher'?u.hero:type));
    if(type!=='finisher')assert.equal(fronts()[0].m.material.uniforms.mode.value,type==='perfect'?3:2);
    fx.drain();
  }
  s.tick++;v.guard=true;
  contact(fx,event,true);flourish(fx,s,event);
  assert.equal(fx.live.length,0,'do not paint a contact on a guarded cut');
  chime.dispose();
  console.log('Marks OK • six weapons, cleave budget, chime sync, flash, counters, tuning and reuse');
}finally{
  await vite.close();
}
