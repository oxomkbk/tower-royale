/** Costume showcase acting. Add small upper-body gestures to the captured
 * motion, in model space, without moving the planted feet or the display root. */
import * as T from 'three';

// Twist, cant, free arm elevation, elbow, wrist yaw, trailing arm, smile.
const stances = {
  lingxiao: [-.35,-.052,.19,-.67,-.94,-.13,.18],
  yueying:  [-.33,.037,.19,-.45,.38,-.31,.04],
  xingli:   [ .52,.039,.31,-.89,-.58,-.21,.52],
  zhuguang: [-.28,-.047,.27,-.09,-.15,-.24,.32],
  zhenyue:  [-.26,-.041,.19,-.17,.18,-.28,.05],
  lingxi:   [ .46,.038,.38,-1.04,-.51,-.18,.62],
  yanhuang: [-.29,-.04,.25,-.75,-.87,-.26,.29],
  jianchen: [-.39,-.052,.26,-.61,-.62,-.16,.12],
  leisun:   [ .51,.055,0,0,0,0,.42],
  xuanming: [-.31,.053,.29,-.51,-.29,-.12,.02]
};
const axis = new T.Euler(), q = new T.Quaternion(), inv = new T.Quaternion();
const turn = new T.Quaternion(), root = new T.Quaternion();
const joints = ['spine_01','spine_02','spine_03','upperarm_l','lowerarm_l','upperarm_r','hand_l','hand_r'];

export class Poise {
  constructor(m) {
    this.m=m;
    this.bones=joints.map(k=>m.b[k]);
    this.open=[];
    if(m.L.top==='robe') for(const name of m.a.av.names) {
      if (!/^(index|middle|ring|pinky)_0[123]_l$/.test(name)) continue;
      const b=m.b[name];
      const local=m.a.av.rest[b.parent.name].clone().invert().multiply(m.a.av.rest[name]);
      this.open.push([b,new T.Quaternion().setFromRotationMatrix(local)]);
      this.bones.push(b);
    }
    this.before=this.bones.map(b=>b.quaternion.clone());
    this.t=0;
    this.profile=stances[m.id] || stances.xingli;
    this.active=false;
    m.gazeT=.96;
  }
  reset() {
    if (!this.active) return;
    this.bones.forEach((b,i)=>b.quaternion.copy(this.before[i]));
    this.active=false;
  }
  apply(dt,weight) {
    this.t+=dt;
    const m=this.m, t=this.t, [twist,tilt,arm,elbow,yaw,trail,smile]=this.profile;
    const breath=Math.sin(t*1.95), glance=Math.sin(t*.95), answer=Math.sin(t*.63);
    const rise=Math.exp(-2.6*t), follow=Math.sin(t*1.5)*.04;
    const eye=Math.max(-.45,Math.min(.45,Math.sin(m.group.rotation.y)*.78));
    const look=this.look??={y:0,p:0,r:0};
    look.y=-eye+.098*glance+rise*.34;
    look.p=.034+.025*answer+.13*rise;
    look.r=tilt*1.15+.022*Math.sin(t*.78);
    if(!m.look || m.look===look) m.look=look;
    m.expression=smile*(.8+.19*answer)*weight;
    if(weight<.001) return;
    this.active=true;
    m.body.getWorldQuaternion(root);
    this.bones.forEach((b,i)=>this.before[i].copy(b.quaternion));
    function pose(b,x,y,z) {
      b.parent.getWorldQuaternion(q);
      inv.copy(q).invert().multiply(root);
      turn.setFromEuler(axis.set(x*weight,y*weight,z*weight,'YXZ'));
      q.copy(inv).multiply(turn).multiply(inv.invert());
      b.quaternion.premultiply(q);
    }
    const B=this.bones;
    const twistNow=twist+.051*answer-.18*rise;
    for(let i=0;i<3;i++) pose(B[i],(-.034-.029*breath)/3,twistNow/3,tilt/3);
    if(m.id!=='leisun') {
      pose(B[3],-.1+follow,.09,arm+.04*glance);
      pose(B[4],elbow+.06*breath,yaw+.08*answer,follow);
      pose(B[5],-.06+.04*glance,-.05,trail-follow);
      if(m.id==='lingxiao') pose(B[7],-.02,.03,-.64+follow);
      if(m.L.top==='robe') {
        pose(B[6],-.14,.29,-.22+follow);
        for(const [b,q0] of this.open) b.quaternion.slerp(q0,.83*weight);
        if(m.L.orb==='star'||m.L.orb==='water') pose(B[7],-.04,.05,.67+follow);
      }
    }
  }
}
