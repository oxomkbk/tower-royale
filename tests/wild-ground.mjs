/** Exercise the actual geometry and pooled callbacks without a WebGL context.
 * Use the same import.meta.env transform as the game's asset loader. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  // Periodic reflections are rendered one side at a time. Nothing can
  // sample the spare target until all six faces and mipmaps are ready.
  const {Water}=await vite.ssrLoadModule('/src/render/terrain.js');
  {
    const w=Object.create(Water.prototype),original=new T.WebGLCubeRenderTarget(256);
    const before=new T.WebGLRenderTarget(32,32);
    Object.assign(w,{group:new T.Group(),cubeRT:original,face:0,probe:new T.CubeCamera(.5,400,original),
      mat:{uniforms:{env:{value:original.texture}}}});
    let draws=0;
    const renderer={xr:{enabled:true},shadowMap:{autoUpdate:true,needsUpdate:true},
      getRenderTarget:()=>before,getActiveCubeFace:()=>3,getActiveMipmapLevel:()=>1,
      setRenderTarget(rt,index,mip=0){this.rt=rt;this.index=index;this.mip=mip},
      render(scene,camera){
        assert.equal(this.rt,w.spare);
        assert.equal(camera,w.probe.children[this.index]);
        assert.equal(this.index,draws++%6);
        assert.equal(w.group.visible,false);
        assert.equal(this.shadowMap.needsUpdate,false);
        assert.equal(this.rt.texture.mipmapsAutoUpdate,this.index===5);
      }};
    for(let j=0;j<12;j++){
      const last=j%6===5,old=w.cubeRT;
      assert.equal(w.refreshFace(renderer,{}),last);
      assert.equal(w.cubeRT===old,!last);
      assert.equal(w.mat.uniforms.env.value,w.cubeRT.texture);
      assert.ok(w.group.visible&&renderer.xr.enabled&&renderer.shadowMap.needsUpdate);
      assert.equal(renderer.rt,before);
      assert.equal(renderer.index,3);assert.equal(renderer.mip,1);
    }
    assert.equal(w.cubeRT,original);
    renderer.render=()=>{throw Error('probe interrupted')};
    assert.throws(()=>w.refreshFace(renderer,{}),/probe interrupted/);
    assert.equal(w.face,0);
    assert.ok(w.group.visible&&renderer.xr.enabled&&renderer.shadowMap.needsUpdate);
    assert.equal(renderer.rt,before);
    w.spare.dispose();original.dispose();before.dispose();
  }
  const {Battlefield}=await vite.ssrLoadModule('/src/wild/battlefield.js');
  const {SkillField}=await vite.ssrLoadModule('/src/wild/skill-field.js');
  const {ChimeWing}=await vite.ssrLoadModule('/src/wild/chime-art.js');
  const {prepareApparitions}=await vite.ssrLoadModule('/src/wild/apparitions.js');
  const seen=new Set();
  const fx={q:1,flash:true,pool:{},light(){},burst(){},one(){},free(e){e.dead=true},
    mesh(key,g,create,life,fn){
      if(!seen.has(key)){
        const n=g.attributes.position.count;
        assert.ok(n>0);
        for(const attr of Object.values(g.attributes)){
          if(!attr.isInstancedBufferAttribute)assert.equal(attr.count,n);
          assert.ok(attr.array.every(Number.isFinite),key);
        }
        if(g.index)assert.ok(g.index.count%3===0&&g.index.array.every(i=>i<n),key);
        else assert.equal(n%3,0,key);
        seen.add(key);
      }
      const m=new T.Mesh(g,create());
      fn(0,m,0);fn(.5,m,life/2);
      return {key,m,life,t:0};
    }};
  const crest=new T.Vector4(),grass=new T.Group(),grassMat=new T.MeshStandardMaterial();
  const tuft=new T.InstancedMesh(new T.PlaneGeometry(),grassMat,1);
  grass.add(tuft);
  const water={mat:{uniforms:{hm:{value:{}}}},hits:0,ripple(){this.hits++}};
  const wave=new T.Vector4(0,0,0,0);
  const stage={scene:new T.Scene(),vfx:fx,cam:new T.PerspectiveCamera(),
    pipe:{u:{impact:{value:crest},wakeOrigin:{value:wave},wakeColor:{value:new T.Vector4()}}},
    world:{water,foliage:{grass,grassMat}}};
  const petals={wave:[],stride:new T.Vector4(),radius:new T.Vector4(),gust(){}};
  const me={x:0,y:0,z:0,hero:'jianchen',yaw:0};
  const sim={me,peaks:[],time:0,floor:()=>me.y};
  const field=new Battlefield(stage,sim,petals);
  assert.notEqual(tuft.material,grassMat);
  prepareApparitions(fx);field.warm();
  const wings=new ChimeWing(stage);wings.warm();
  wings.fire(sim,{u:me,target:{},x:0,y:1,z:2});
  wings.dispose();
  assert.ok(seen.has('returning-crane')&&seen.has('ringing-blade'));
  assert.equal(stage.scene.children.length,0);
  assert.ok(seen.size>=14);
  for(const [x,y,z,mode] of [[-32,0,32,0],[-14,-.54,-12,2],[-28,0,0,1]]){
    Object.assign(me,{x,y,z});
    field.event({type:'crash',u:me,x,y,z});
    assert.equal(field.live.at(-1).m.material.uniforms.medium.value,mode);
  }
  assert.equal(water.hits,1);
  assert.ok(wave.w>0);
  fx.flash=false;field.frame(.025);assert.equal(wave.w,0);
  field.event({type:'crash',u:me,x:me.x,y:me.y,z:me.z});
  assert.equal(wave.w,0);fx.flash=true;
  for(let i=0;i<42;i++){
    sim.time+=.2;
    field.event({type:'crash',u:me,x:me.x,y:me.y,z:me.z});
  }
  assert.equal(field.live.length,16);
  for(const e of field.live)e.t=e.life;
  field.frame(.1);
  assert.equal(field.live.length,0);
  field.dispose();
  assert.equal(crest.w,0);
  assert.equal(wave.w,0);
  assert.equal(tuft.material,grassMat);
  const heroes=['jianchen','lingxiao','zhuguang','yueying','zhenyue','leisun'];
  // Inspect the generated world-space crests, not just a different tint.
  Object.assign(me,{x:0,y:0,z:0});
  const wind=new Battlefield(stage,sim,petals);
  wind.warm();
  const traces=wind.fronts,mesh=traces.e.m,geo=mesh.geometry;
  const forms=new Set();
  for(const hero of heroes){
    me.hero=hero;
    traces.cast(me,0,0,0,0,5,false,0,true);
    assert.equal(traces.e.m,mesh,'one shared mesh for all fronts');
    const {position,flight}=geo.attributes;
    forms.add(JSON.stringify([position.array.slice(0,72),flight.array.slice(0,72)]));
    for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite));
    wind.frame(2);
    assert.equal(geo.drawRange.count,0,'hide expired fronts');
  }
  assert.equal(forms.size,heroes.length);
  // A dry strike enters the river after travelling. Only the closest
  // unobstructed lantern and branch respond, once the front arrives.
  const responses=[];
  fx.burst=(x,y,z)=>responses.push({x,y,z});
  stage.world.lanternSites=[[1,0],[3,0],[2,0]];
  stage.world.foliage.boughs=[{x:-3,y:0,z:0,s:1}];
  sim.floor=(x,z)=>z>1.34?-.54:0;
  sim.clear=(_,p)=>p.x!==1;
  me.hero='jianchen';sim.time++;
  const dry=water.hits;
  traces.cast(me,0,0,0,0,5,false,0,true);
  wind.frame(.027);
  assert.equal(water.hits,dry);
  assert.equal(responses.length,0);
  wind.frame(.34);
  assert.equal(water.hits,dry+1);
  assert.equal(responses.filter(p=>p.x===2&&p.y>1).length,1);
  assert.ok(responses.some(p=>p.x<0&&p.y>3));
  assert.ok(!responses.some(p=>p.x===1||p.x===3));
  wind.frame(2);
  traces.cast(me,0,4,0,0,7,false,2,true);
  wind.frame(.37);
  assert.equal(water.hits,dry+1,'no splash or prop activation below a deck');
  assert.equal(traces.slots[0].events.length,0);
  wind.frame(2);
  for(const q of [1,.5]){
    fx.q=q;
    for(let n=0;n<21;n++){
      traces.cast(n%3?{...me}:me,0,0,0,n,5,false,0,true);
      wind.frame(.031);
    }
    assert.ok(traces.slots.length<=(q===1?5:3)&&traces.slots.some(p=>p?.own));
    fx.flash=false;wind.frame(.01);
    assert.ok(mesh.material.uniforms.level.value<.5);
    wind.frame(2);fx.flash=true;
  }
  wind.dispose();
  assert.equal(geo.drawRange.count,0);
  assert.equal(traces.e,null);
  sim.floor=()=>me.y;
  Object.assign(me,{x:0,y:-.54,z:0,speed:1});
  sim.units=[me,...Array.from({length:19},(_,i)=>({...me,hero:heroes[(i+1)%heroes.length]}))];
  for(const q of [1,.5]){
    fx.q=q;
    const echoes=new SkillField(stage,sim);
    echoes.warm();echoes.frame(.01);
    for(const u of sim.units)echoes.event({type:'ult',u,x:0,y:u.y,z:0});
    for(const b of echoes.batches.values())assert.equal(b.live.length,0);
    const before=water.hits;
    for(let n=0;n<3;n++)for(const u of sim.units)
      echoes.event({type:'pulse',u,x:0,y:u.y,z:4,last:n===2});
    echoes.frame(.64);
    assert.equal(echoes.batches.size,heroes.length);
    assert.ok(water.hits>before);
    const local=echoes.batches.get(me.hero).live.find(p=>p.own);
    assert.ok(local,'respect player quota during simultaneous casts');
    me.x=local.x;me.z=local.z;
    echoes.frame(.1);
    assert.ok(local.touched>0);
    const target={x:local.x-.31,y:local.y,z:local.z,guard:false};
    echoes.event({type:'hit',u:me,target,combo:1,pursuit:true});
    assert.ok(local.relayAt>echoes.clock,'the next strike excites an earlier skill with travel time');
    assert.ok(local.dx>.9&&local.power>1);
    const total=water.hits;
    echoes.frame(.25);
    assert.ok(water.hits>total,'a renewed echo pushes the water again');
    for(const {e,live} of echoes.batches.values()){
      assert.ok(live.length>0&&live.length<=(q===1?44:22));
      assert.equal(e.m.geometry.instanceCount,live.length);
      assert.ok(e.m.geometry.attributes.rootPose.array.every(Number.isFinite));
      assert.ok(e.m.geometry.attributes.surge.array.every(Number.isFinite));
      assert.ok(live.every(p=>p.own||p.relayAt<0),'do not recolor rival skills');
    }
    echoes.frame(4);
    for(const {e} of echoes.batches.values())assert.equal(e.m.geometry.instanceCount,0);
    echoes.dispose();
  }
  console.log('Contact OK •',seen.size,'geometries, six fronts, banks, lanterns, branches, ripples and reuse');
}finally{
  await vite.close();
}
