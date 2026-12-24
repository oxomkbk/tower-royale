/** Real FX entry points with a minimal reusable pool, no WebGL context. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
import {flight,prepareFlights} from '../src/wild/weapon-flights.js';
const fx={time:0,crowd:1,pool:{},live:[],flash:true,ring(){},burst(){},one(){},light(){},
  mesh(key,g,make,life,fn){
    const q=this.pool[key]??=[];
    const m=q.pop()||new T.Mesh(g,make());
    assert.equal(m.geometry,g);
    const e={key,m,fn,life};
    this.live.push(e);
    fn(0,m);
    return e;
  },
  drain(){
    for(const {key,m} of this.live)this.pool[key].push(m);
    this.live.length=0;
    this.time+=.09;
  }};
const names=['jianchen','lingxiao','yueying','zhenyue','leisun','zhuguang'];
const calls=[1,2,3,4,'riposte','guard','parry','perfect','break','ult','dash','shot','counter'];
const shapes=new Set(),palettes=new Set();
prepareFlights(fx);
assert.equal(fx.live.length,6);
fx.drain();
for(const hero of names){
  const actor={x:2,y:1,z:3,dash:.2};
  const modes=new Set();
  const mesh=fx.pool['flight-'+hero][0];
  const {geometry:g}=mesh;
  assert.ok(g.isInstancedBufferGeometry);
  assert.equal(g.instanceCount,12);
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  shapes.add(g);palettes.add(mesh.material.uniforms.base.value.getHex());
  for(const action of calls){
    fx.flash=action!=='shot';
    const {m,fn}=flight(fx,hero,action,2,1,3,Math.PI/2,1,.1,actor);
    assert.equal(m,mesh);
    const u=m.material.uniforms;
    assert.ok(u.count.value<=g.instanceCount);
    assert.equal(u.age.value,0);
    assert.equal(u.travel.value.length(),0);
    modes.add(u.mode.value);
    if(action==='dash'){
      actor.x+=2;
      actor.y+=.3;
      fn(.29,m);
      assert.ok(u.travel.value.distanceTo(new T.Vector3(0,.3,2))<.001);
      actor.dash=0;
      actor.x+=9;
      fn(.71,m);
      assert.equal(u.travel.value.z,2,'trail never attaches to next move');
    }
    if(action==='shot')assert.ok(u.gain.value<.5);
    fn(.9,m);
    m.updateMatrix();
    assert.ok(m.matrix.elements.every(Number.isFinite));
    fx.drain();
  }
  assert.equal(modes.size,calls.length);
}
assert.equal(shapes.size,6);
assert.equal(palettes.size,6);
const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  const {weaponContact}=await vite.ssrLoadModule('/src/wild/contact.js');
  const {volleyContact,technique}=await vite.ssrLoadModule('/src/wild/actor-arts.js');
  // SSR has a separate module cache from the node imports.
  fx.pool={};
  const u={hero:'jianchen',x:0,y:0,z:0,yaw:0},target={x:0,y:0,z:2};
  const event={u,target,combo:2,x:0,y:1,z:2};
  weaponContact(fx,{...event,blocked:true});
  weaponContact(fx,{...event,combo:0});
  assert.equal(fx.live.length,0);
  for(let i=0;i<20;i++)weaponContact(fx,event);
  assert.equal(fx.live.length,1);
  fx.drain();
  const wave={...event,wave:2,last:true,type:'pulse',hits:3};
  const flights=()=>fx.live.filter(e=>e.key.startsWith('flight-'));
  volleyContact(fx,{...wave,hits:0},true);
  volleyContact(fx,{...wave,last:false},true);
  volleyContact(fx,wave,false);
  assert.equal(flights().length,0);
  volleyContact(fx,wave,true);
  assert.equal(flights().length,1);
  const warnings=[];
  const packed={live:Array(51),disc:(...args)=>warnings.push(args),ring(){},burst(){}};
  for(const hero of names){
    const actor={u:{...u,hero},motion:{cast(){}},swing:0};
    technique(packed,actor,{...u,type:'ult',to:target},false,null,true);
    volleyContact(packed,{...wave,u:actor.u},false);
  }
  assert.equal(warnings.length,names.length);
  assert.ok(warnings.every(([kind])=>kind==='warn'));
  console.log('Flights OK • six weapons, 13 gestures, dodge path, flash, pooling, contact and volley limits');
}finally{
  await vite.close();
}
