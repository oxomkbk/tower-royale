/** Shared simulation/rendering coordinates. y is the absolute upper deck height. */
import * as T from 'three';
import { deck, material, shrine, treasure, SPAN, TONES } from './realm-art.js';
import { storm, sparks } from './realm-light.js';
import { FallenPetals } from './realm-wind.js';
import { lotusVeils } from './lotus-veils.js';
import {rockCutaways} from './cutaway.js';
import {Standards} from './standards.js';
import {riverSilk} from './river-silk.js';

export const PERCHES = [
  { x: -25, z:   5, y: 5.35, r: 3.4 },
  { x:  -5, z:  25, y: 6.20, r: 3.4 },
  { x:  25, z:  -5, y: 5.35, r: 3.4 },
  { x:   5, z: -25, y: 6.20, r: 3.4 },
  { x:  31, z:  31, y: 8.10, r: 4.25 },
  { x: -31, z: -31, y: 8.10, r: 4.25 },
  { x: -57, z:  -9, y: 7.20, r: 3.8 },
  { x:   9, z:  57, y: 6.70, r: 3.8 },
  { x:  57, z:   9, y: 7.20, r: 3.8 },
  { x:  -9, z: -57, y: 6.70, r: 3.8 },
];

const colors = Object.fromEntries(Object.entries(TONES).map(([k,c]) => [k,new T.Color(c)]));

export class Realm {
  constructor(stage, sim) {
    this.sim = sim;
    this.cam = stage.cam;
    this.root = new T.Group();
    this.root.name = '悬天莲台';
    stage.scene.add(this.root);
    this.clock = { value: 0 };
    this.world = stage.world;
    this.petals = new FallenPetals(this.clock,sim.floor);
    this.veils = lotusVeils(this.clock,PERCHES,this.petals);
    this.root.add(this.petals.mesh,this.veils);
    if(this.world?.noise){
      this.silk=riverSilk(this.clock,this.world.noise,sim.floor);
      this.root.add(this.silk);
    }
    this.wall = storm(this.clock);
    this.root.add(this.wall);
    this.shoulder=new T.Vector3();
    this.standards=new Standards(this,stage.vfx);
    this.restoreRocks=rockCutaways(stage.world?.foliage?.group,this.shoulder);
    this.surface = material(this.shoulder);
    this.matrix = new T.Matrix4();
    this.direction = new T.Vector3();
    const decks = new T.InstancedMesh(deck(), this.surface, PERCHES.length);
    decks.receiveShadow = true;
    decks.castShadow = true;
    PERCHES.forEach(({x,y,z,r}, i) => {
      this.matrix.makeScale(r / SPAN, 1, r / SPAN).setPosition(x,y,z);
      decks.setMatrixAt(i, this.matrix);
    });
    this.root.add(decks);

    // Drops can be appended after the match begins. Buffers grow only when
    // necessary, and are packed with visible, unopened shrines each frame.
    this.models = { glints: sparks(this.clock) };
    for (const k in TONES) {
      this.models[k] = { geometry: shrine(k), material: this.surface };
      this.models[k + 'Relic'] = { geometry: treasure(k), material: this.surface };
    }
    this.instances = {};
    this.allocate(sim.loot.length + 16);
    this.frame(0);
  }
  allocate(size) {
    this.capacity = size;
    for (const key in this.models) {
      const old = this.instances[key];
      if (old) {
        old.removeFromParent();
        old.dispose();
      }
      const model = this.models[key];
      const mesh = new T.InstancedMesh(model.geometry, model.material, size);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      if (key === 'glints') {
        mesh.setColorAt(0, colors.heal);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
        mesh.renderOrder = 3;
      }
      this.root.add(mesh);
      this.instances[key] = mesh;
    }
    this.batches = Object.values(this.instances);
  }
  frame(dt) {
    const { zone, me, loot } = this.sim;
    const t = this.clock.value += dt;
    const r = Math.max(.01, zone.r);
    this.wall.visible = !this.sim.free && zone.r > .01;
    this.wall.scale.set(r, 1, r);
    this.wall.position.set(zone.x, 11, zone.z);
    const edge = Math.hypot(me.x-zone.x, me.z-zone.z) - r;
    this.wall.material.uniforms.danger.value = T.MathUtils.smoothstep(edge,-3,.5);
    if (loot.length > this.capacity) this.allocate(loot.length + 16);
    for (const batch of this.batches) batch.count = 0;
    const { glints } = this.instances;
    const m = this.matrix, eye = this.cam.position;
    this.shoulder.set(me.x,me.y+1.06,me.z);
    this.petals.frame(dt,eye,me,this.world?.theme,t);
    const sky=this.world?.themeKey;
    this.silk?.userData.update(sky,me.combat,dt);
    this.standards.frame(sky);
    this.veils.material.uniforms.dye.value.set(sky==='sakura'?0xb72b53:sky==='sunset'?0xa62f22:0x234890);
    const front = this.direction.set(0,0,-1).applyQuaternion(this.cam.quaternion);
    for (const drop of loot) {
      if (drop.taken) continue;
      const {x,y,z,kind} = drop, base = this.instances[kind];
      if (!base) continue;
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
      if (dx*dx + dy*dy + dz*dz > 52*52 || dx*front.x + dy*front.y + dz*front.z < -3.9) continue;
      const seed = 2.8*x + 4.3*z;
      m.makeTranslation(x,y,z);
      base.setMatrixAt(base.count++,m);
      glints.setMatrixAt(glints.count,m);
      glints.setColorAt(glints.count++,colors[kind]);
      const relic = this.instances[kind + 'Relic'];
      m.makeRotationY(Math.atan2(-dx,-dz) + .44*Math.sin(t*1.7+seed));
      m.setPosition(x,y+.84+.08*Math.sin(t*2+seed),z);
      relic.setMatrixAt(relic.count++,m);
    }
    for (const batch of this.batches) {
      batch.visible = batch.count > 0;
      if (batch.visible) batch.instanceMatrix.needsUpdate = true;
    }
    if (glints.visible) glints.instanceColor.needsUpdate = true;
  }
  dispose() {
    this.restoreRocks();
    this.root.removeFromParent();
    this.root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
    });
    this.surface.dispose();
    this.wall.material.dispose();
    this.petals.mesh.material.dispose();
    this.standards.mesh.material.dispose();
    this.veils.material.dispose();
    this.silk?.material.dispose();
    this.models.glints.material.dispose();
    this.root.clear();
  }
}
