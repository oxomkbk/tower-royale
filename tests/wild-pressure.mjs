/** Frame-rate and pose independence of the visual contact response. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createServer} from 'vite';
import {WeightTransfer,strikeSite} from '../src/wild/weight-transfer.js';
import {WeaponCharge} from '../src/wild/weapon-charge.js';

const profiles={jianchen:'jian',lingxiao:'spear',yueying:'daggers',
  zhuguang:'bow',zhenyue:'hammer',leisun:'crossbow'};
const victim={x:0,y:1,z:2.7};
const unique=new Set(),glints=new Set();
const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b);
for(const [hero,weapon] of Object.entries(profiles)){
  const u={hero,x:0,y:1,z:0,yaw:0,slashYaw:0};
  const event={u,target:victim,y:2.16,combo:1};
  const light=strikeSite(event),back=strikeSite({...event,combo:2});
  assert.ok(light.tangent*back.tangent<0);
  assert.ok(light.z<victim.z);
  near(Math.hypot(light.x-victim.x,light.z-victim.z),.404);
  const rising=strikeSite({...event,combo:4});
  const down=strikeSite({...event,combo:3});
  assert.ok(down.y>light.y&&rising.y<light.y);
  assert.ok(down.lift<0&&rising.lift>0);
  assert.ok(Object.values(strikeSite({...event,target:u})).every(Number.isFinite));

  function state(n){
    const k=new WeightTransfer(weapon);
    k.start({combo:4});k.touch({});k.shot(weapon);
    k.receive(rising,.31,12);
    for(let i=0;i<n;i++)k.step(.05/n);
    return k;
  }
  const k=state(1),fine=state(12);
  for(const key of ['rise','turn','grip','rear']){
    near(k[key].p,fine[key].p);near(k[key].v,fine[key].v);
  }
  assert.ok(k.grip.p>.3&&k.grip.p<1.31);
  unique.add(k.grip.p);
  k.chain(.25,1,1,false);
  const load=k.load;
  k.chain(.5,1,1,false);
  assert.ok(k.drive>1&&k.load<load*.01);
  k.chain(.75,1,1,false);
  assert.ok(k.coast>.5);
  const before=k.turn.p;
  for(let i=0;i<20;i++)k.receive(light,.68,15);
  near(k.turn.p,before);
  k.step(.066);
  assert.ok(Math.abs(k.turn.p)<.47,'clustered turns stay limited');
  k.step(1.5);near(k.grip.p,0,.001);

  const root=new T.Group(),effect=new WeaponCharge(root);
  const kit={blade:new T.Object3D(),bow:new T.Object3D(),second:new T.Object3D()};
  kit.blade.position.set(1,.42,-2);
  kit.blade.rotation.set(.6,.17,.88);
  kit.second.position.set(-1,1,2);
  const motion={cut:2,progress:.5,force:k,stop:.24};
  const actor={u,kit,m:{L:{weapon}},motion,draw:0,reload:0};
  effect.update(actor,true,'#91ccee');
  const mesh=effect.mesh,p=mesh.material.uniforms;
  const steel=weapon==='daggers'?kit.second:kit.blade;
  assert.ok(mesh.visible&&mesh.position.equals(steel.position));
  near(mesh.quaternion.angleTo(steel.quaternion),0);
  glints.add(p.tool.value);
  const full=p.gain.value;
  effect.update(actor,false,'#91ccee');
  assert.ok(p.gain.value<full*.5);
  motion.cut=0;effect.update(actor,true,'#91ccee');
  assert.ok(!mesh.visible,'interruption must release the weapon effect');
  actor.draw=1;actor.reload=.26;
  effect.update(actor,true,'#91ccee');
  assert.ok(mesh.visible);
  assert.equal(p.shot.value,weapon==='crossbow'?0:1);
  u.dead=true;effect.update(actor,true,'#91ccee');assert.ok(!mesh.visible);
  effect.dispose();assert.equal(root.children.length,0);
}
assert.equal(unique.size,6);
assert.equal(glints.size,6);

const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
  const {weaponContact}=await vite.ssrLoadModule('/src/wild/contact.js');
  const {BladeWake}=await vite.ssrLoadModule('/src/wild/blade-wake.js');
  const fx={time:0,calls:[],mesh(key,g,material,life,fn){
    const m=new T.Mesh(g,material());fn(0,m);this.calls.push(m);
  }};
  const styles=new Set();
  for(const hero in profiles){
    const u={hero,x:0,y:0,z:0},event={u,target:victim,y:1.16,heavy:true};
    fx.calls.length=0;fx.time++;
    weaponContact(fx,{...event,volley:true});
    weaponContact(fx,{...event,blocked:true});
    assert.equal(fx.calls.length,0);
    for(let i=0;i<20;i++)weaponContact(fx,event);
    assert.equal(fx.calls.length,1);
    assert.equal(fx.calls[0].material.uniforms.mode.value,14);
    const root=new T.Group(),wake=new BladeWake(root);
    const a={u,swing:1,draw:0,m:{L:{weapon:profiles[hero]}},
      motion:{age:.06,hit:.17,skill:{},progress:.32,stop:0},
      kit:{blade:new T.Object3D(),second:new T.Object3D()}};
    for(let i=0;i<8;i++){
      a.motion.age+=.014;
      a.kit.blade.rotation.z+=.128;
      wake.update(a,.014);
    }
    assert.ok(wake.mesh.visible);
    styles.add(wake.mat.uniforms.style.value);
    const n=wake.n;
    for(let i=0;i<4;i++)wake.update(a,.014);
    assert.equal(wake.n,n,'no duplicate knots in hit stop');
    a.motion.skill=null;wake.update(a,.014);
    assert.equal(wake.n,0);
    assert.ok(!wake.mesh.visible&&!wake.charge.mesh.visible);
    wake.dispose();
  }
  assert.equal(styles.size,6);
  console.log('Pressure OK • six grip springs, projected contact, return, armour, motion trails and interruptions');
}finally{await vite.close()}
