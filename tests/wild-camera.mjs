/** Synthetic choreography on the real perspective camera. Keep the stage
 * free of unrelated obstacles, then verify the rendered directions and
 * positions, including optical correction, at three refresh rates. */
import assert from 'node:assert/strict';
import {PerspectiveCamera,Quaternion,Vector3,MeshStandardMaterial} from 'three';
import {createServer} from 'vite';
import {Follow} from '../src/wild/follow.js';
import {rockCutaways} from '../src/wild/cutaway.js';
import {clearView} from '../src/wild/sightline.js';
const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const {unitY}=await vite.ssrLoadModule('/src/render/terrain.js');
const {Pilot}=await vite.ssrLoadModule('/src/wild/pilot.js').finally(()=>vite.close());
const ease=t=>t*t*(3-2*t);
const deg=180/Math.PI;

// Replay the lens path of the longbow dodge next to the south bank.
// Both feet stay on the lane while the left corner crosses rising shale.
{
  const sim={me:{x:-19.9,y:0,z:11.76},floor:unitY,
    solid:(x,y,z,pad)=>y<unitY(x,z)+pad};
  const p={g:{sim},auto:true,zoom:0,arm:5.8,cam:new PerspectiveCamera(),
    eye:new Vector3(),ray:new Vector3(),aim:new Vector3(),pitch:-.17};
  let minArm=p.arm;
  for(const [x,z,yaw] of [[-19.48,13.44,1.81],[-19.51,13.31,1.80],
    [-19.57,13.13,1.79],[-19.65,12.88,1.78],[-19.77,12.58,1.76],
    [-19.90,12.24,1.75],[-20.04,11.90,1.73],[-20.18,11.57,1.71]]){
    p.eye.set(x,1.98,z);p.yaw=yaw;
    p.ray.set(Math.sin(yaw),Math.tan(p.pitch),Math.cos(yaw)).normalize();
    clearView(p,1/60,5.8);
    minArm=Math.min(p.arm,minArm);
    const lens=p.cam.position;
    assert.ok(lens.y>=unitY(lens.x,lens.z)+.25);
  }
  assert.ok(minArm>4.35,'avoid a point-blank zoom during the river dodge, min arm '+minArm);
}

// Third-person cutaways need separate shader variants for scanned boulders
// and river shale. The shared grove is reused when leaving the 3D mode.
{
  const shoulder=new Vector3(1,2,3);
  const scanned=new MeshStandardMaterial(),shale=new MeshStandardMaterial();
  scanned.customProgramCacheKey=()=>'rock';
  const a={isInstancedMesh:true,material:scanned};
  const b={isInstancedMesh:true,geometry:{userData:{shale:true}},material:shale};
  const plant={isInstancedMesh:true,material:shale};
  const restore=rockCutaways({children:[a,b,plant]},shoulder);
  assert.equal(plant.material,shale);
  assert.notEqual(a.material.customProgramCacheKey(),b.material.customProgramCacheKey());
  for(const mesh of [a,b]){
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
    mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uShoulder.value,shoulder);
    assert.match(shader.fragmentShader,/if\(pixel<hole\)discard/);
  }
  restore();
  assert.equal(a.material,scanned);
  assert.equal(b.material,shale);
}

function sample(hz,seconds,setup,script){
  const m={x:500,y:0,z:500,combat:5},enemy={x:500,y:0,z:503};
  const sim={me:m,clear:()=>true,winds:{active:false},floor:()=>0,solid:()=>false};
  const cam=new PerspectiveCamera(56,16/9);
  const p=Object.assign(Object.create(Pilot.prototype),{g:{sim},cam,ray:new Vector3(),
    eye:new Vector3(),aim:new Vector3(),lastView:new Quaternion(),follow:new Follow(),
    auto:true,range:5.1,distance:5.1,arm:5.1,target:enemy,zoom:0,yaw:0,pitch:-.17,
    kick:0,sway:0,flow:0});
  setup(p,m,enemy);
  for(let i=0;i<2*hz;i++)p.camera(1/hz);
  let turn=0,fov=0,arm=0,speed=0;
  const position=new Vector3(),rotation=new Quaternion(),screen=new Vector3();
  for(let i=0;i<seconds*hz;i++){
    const prior=cam.fov,length=p.arm;
    position.copy(cam.position);rotation.copy(cam.quaternion);
    script(i/hz,p,m,enemy);
    p.camera(1/hz);
    turn+=rotation.angleTo(cam.quaternion)*deg;
    fov+=Math.abs(cam.fov-prior);arm+=Math.abs(p.arm-length);
    speed=Math.max(speed,position.distanceTo(cam.position)*hz);
    for(const o of [m,p.target])if(o){
      screen.set(o.x,o.y+1,o.z).project(cam);
      assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<1,
        'subject slipped out of shot on frame '+i+' at '+hz+' Hz');
    }
  }
  return {turn,fov,arm,speed,p};
}

for(const hz of [30,60,144]){
  const launch=sample(hz,2,()=>{},(t,p,m,v)=>{
    const q=t%.86;
    v.y=Math.max(0,q*(7.4-13*q));v.air=v.y>0;
  });
  assert.ok(launch.turn<24,'repeated knockups should not pull the lens up and down '+launch.turn);
  const melee=sample(hz,2.4,(p,m,v)=>{
    p.g.sim.units=[m,v,...Array.from({length:18},()=>({x:510,y:0,z:501}))];
  },(t,p)=>{
    for(const r of p.g.sim.units.slice(2))r.x=t>.31&&t<1.5?503:511;
  });
  assert.ok(melee.arm>.8&&melee.arm<1.66&&melee.speed<2.2);
  assert.ok(melee.fov<.01);
  const shadow=sample(hz,1.8,(p,m)=>{m.hero='yueying'},(t,p,m)=>{
    m.shadowStep=true;m.dash=Math.max(0,.22-t);
    m.z=500+8*ease(t<.22?t/.22:t<.49?1:t<.81?1-(t-.49)/.32:0);
    m.flow=t>=.49&&t<.81?{lift:.18,time:t-.49,duration:.32}:null;
    m.y=m.flow?4*.18*m.flow.time/.32*(1-m.flow.time/.32):0;
  });
  assert.ok(shadow.turn<15&&shadow.speed<29,'crossing should not force a U-turn');
  const circle=sample(hz,3.3,()=>{},(t,p,m,v)=>{
    v.z=500+2*Math.cos(t*6);v.x=500+1.41*Math.sin(t*6);
  });
  assert.ok(circle.turn<55&&circle.arm<1.8,'close flanks should not spin the boom');
  const other={x:502,y:0,z:503};
  const retarget=sample(hz,4,(p,m,v)=>{v.x-=2},(t,p,m,v)=>{
    p.target=Math.floor(t/.23)%2?other:v;
  });
  assert.ok(retarget.turn<38&&retarget.speed<3.2,'avoid shoulder changes in a crowd');
  const bow=sample(hz,5,(p,m,v)=>{v.z=513},(t,p,m,v)=>{
    m.aim=t%.73<.348;v.x=500+Math.sin(t*1.2)*2.7;
  });
  assert.ok(bow.fov<10&&bow.arm<2&&bow.fov>3,'one framing adjustment during a volley');
  const grapple=sample(hz,1.3,(p,m,v)=>{v.z=518},(t,p,m)=>{
    const q=Math.min(1,t/.49);
    m.z=500+16*ease(q);m.y=.82*Math.sin(Math.PI*q);
    m.hook=q===1?null:{ax:500,az:500,x:500,z:516,y:0,total:.49,elapsed:t};
  });
  assert.ok(grapple.speed<47,'lens should ease into a long grapple');
  const {p}=sample(hz,1,p=>{p.auto=false;p.target=null},(t,p,m)=>{m.aim=true});
  assert.ok(p.zoom>.99&&p.cam.fov<43,'manual aim retains full zoom');
  p.follow.turn(p,20,0,.00255);
  const yaw=p.yaw;p.camera(1/hz);
  assert.ok(yaw>p.yaw,'manual drag must be immediate');
  console.log(hz,'Hz • crossing / circling / switches / volley FOV (total degrees)',
    [shadow.turn,circle.turn,retarget.turn,bow.fov].map(v=>v.toFixed(1)).join(' / '));
}
