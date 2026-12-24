/** Resolve actual attacks against the rendering entry points. No DOM or
 * WebGL context required. The same reusable stage serves all six heroes. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
import {Arena,styles} from '../src/wild/arena.js';
import {resolveVolleys,unleash} from '../src/wild/ultimates.js';

const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  const {skillContact,prepareContact}=await vite.ssrLoadModule('/src/wild/contact.js');
  const {volleyContact,technique}=await vite.ssrLoadModule('/src/wild/actor-arts.js');
  const fx={time:0,crowd:1,q:1,pool:{},live:[],warnings:0,ring(){},burst(){},one(){},
    light(){},bolt(){},helix(){},disc(kind){if(kind==='warn')this.warnings++},
    mesh(key,g,make,life,fn){
      const heap=this.pool[key]??=[];
      const m=heap.pop()||new T.Mesh(g,make());
      assert.equal(m.geometry,g);
      m.position.setScalar(0);m.rotation.set(0,0,0);m.scale.setScalar(1);
      const entry={key,m,fn,t:0,life};
      this.live.push(entry);fn(0,m,0);
      return entry;
    },
    frame(dt){
      this.time+=dt;
      this.live=this.live.filter(e=>{
        e.t+=dt;
        if(e.t>=e.life){this.pool[e.key].push(e.m);return false}
        e.fn(e.t/e.life,e.m,e.t);
        return true;
      });
    }};
  const batch=()=>fx.live.find(e=>e.key==='wild-impulse');
  const occupied=()=>batch().m.material.uniforms.style.value.filter(v=>v.w>0);
  prepareContact(fx);
  const mesh=batch().m;
  assert.equal(occupied().length,0,'silent prewarm');
  assert.equal(mesh.geometry.instanceCount,4);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(mesh.geometry.index.array.every(i=>i<mesh.geometry.attributes.position.count));
  fx.frame(2);
  const forms=new Set();
  for(const hero in styles){
    let last=0;
    const sim=new Arena({hero,seed:184,free:true,emit:e=>{
      if(e.type==='hit')skillContact(fx,e);
      if(e.type!=='pulse')return;
      assert.equal(batch(),undefined,'an individual victim cannot start a volley finisher');
      volleyContact(fx,e,true);
      if(e.last)last=e.hits;
      else assert.equal(batch(),undefined,'an early wave cannot produce a finisher');
    }});
    const u=sim.me;
    Object.assign(u,{x:0,y:0,z:0,yaw:0});
    const target=sim.spawn('lingxiao',0,2);
    for(let i=0;i<18;i++)sim.spawn('jianchen',i%2?-2:2,3);
    unleash(sim,u,{target});
    assert.equal(batch(),undefined,'no contact on cast');
    while(sim.volleys.length){
      fx.frame(1/60);
      sim.time+=1/60;
      resolveVolleys(sim);
    }
    assert.ok(last>0,hero);
    assert.equal(batch().m,mesh);
    assert.equal(occupied().length,3,'separate sites survive, stacked targets share a plume');
    assert.ok(occupied().every(v=>v.y===4));
    forms.add(occupied()[0].x);
    const uniforms=mesh.material.uniforms,anchor=uniforms.root.value[0].clone();
    assert.ok(anchor.toArray().every(Number.isFinite));
    assert.ok(Math.abs(anchor.z-target.z)<.6);
    target.z+=7;
    fx.frame(.15);
    assert.ok(uniforms.root.value[0].equals(anchor),'impact does not stick to a moving target');
    fx.frame(1);
    assert.equal(batch(),undefined);
  }
  assert.equal(forms.size,6);
  const u={hero:'zhenyue',x:0,y:0,z:0,yaw:0};
  const hit={u,combo:4,heavy:true,target:{x:0,y:0,z:2}};
  skillContact(fx,{...hit,blocked:true});
  assert.ok(!batch());
  for(let i=0;i<19;i++)skillContact(fx,hit);
  const entry=batch();
  assert.equal(occupied().length,1);
  const gain=occupied()[0].w;
  fx.frame(.39);
  fx.flash=false;
  skillContact(fx,{...hit,combo:1,riposte:true});
  assert.equal(batch(),entry);
  assert.deepEqual(occupied().map(v=>v.y),[1,2]);
  assert.ok(occupied()[1].w<gain*.5);
  fx.frame(.19);
  assert.equal(batch(),entry,'a late hit extends this draw');
  fx.frame(1);
  fx.flash=true;
  fx.q=.58;
  for(const x of [-2,0,2])skillContact(fx,{...hit,combo:0,volley:true,target:{x,y:0,z:2}});
  volleyContact(fx,{u,x:0,y:0,z:0,wave:1,last:true,hits:3},true);
  assert.equal(occupied().length,1,'restricted budget keeps the first local contact');
  fx.frame(1);
  fx.q=1;
  for(let i=0;i<20;i++){
    const a={u:{...u,hero:'jianchen'},motion:{cast(){}},swing:0};
    technique(fx,a,{...u,u:a.u,to:u,type:'ult'},false,null,false);
  }
  const figures=()=>fx.live.filter(e=>e.key==='wild-form-mandate').length;
  assert.equal(fx.warnings,20);
  assert.equal(figures(),3);
  technique(fx,{u:{...u,hero:'jianchen'},motion:{cast(){}},swing:0},
    {...u,to:u,type:'ult'},true,null,false);
  assert.equal(figures(),4,'local attack retains full detail');
  const actor={u:{...u,hero:'jianchen'},motion:{cast(){}},swing:0};
  let blades=0;
  const armoury={summon(kind,life,fn){
    const m=new T.Mesh();
    fn(.5,m,life/2);
    m.updateMatrix();
    assert.ok(m.matrix.elements.every(Number.isFinite));
    blades++;
  }};
  technique(fx,actor,{type:'arts',to:{x:0,y:1.15,z:7}},false,armoury);
  assert.equal(blades,1,'distant fan keeps one real trajectory when saturated');
  assert.equal(fx.warnings,21);
  console.log('Impulse OK • six live ultimates, single draw, impact timing, cleaves, pooling, twenty cast warnings');
}finally{
  await vite.close();
}
