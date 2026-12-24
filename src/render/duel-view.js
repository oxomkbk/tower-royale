import {Vector4} from 'three';

// Only the shoulder camera writes these world-space capsules. A radius
// of zero disables them for selection, the map and the overhead camera.
export const duelView={value:[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]};
export function setDuelView(me,other){
  const [a,b]=duelView.value;
  if(me)a.set(me.x,me.y+1.02,me.z,.72);
  else a.w=0;
  if(other&&!other.dead)b.set(other.x,other.y+(other.boss?1.76:.98),other.z,other.boss?1.19:.62);
  else b.w=0;
}

// Compute coverage at vertices. Occlude only the intervening part of
// a raised decoration. A pillar behind the fighter keeps its full hue.
export const duelMask=/* glsl */`
  uniform vec4 duel[2];
  float duelClear(vec3 vertex){
    float light=1.;
    for(int i=0;i<2;i++){
      if(duel[i].w<=0.)continue;
      vec3 subject=(viewMatrix*vec4(duel[i].xyz,1.)).xyz;
      if(subject.z>=-.42||vertex.z<subject.z-.13)continue;
      float ratio=clamp(vertex.z/subject.z,.0,1.);
      vec2 gap=vertex.xy-subject.xy*ratio;
      gap.y*=.62;
      float r=duel[i].w*(.46+.63*ratio);
      float occlusion=(1.-smoothstep(.5*r,1.72*r,length(gap)))*
        smoothstep(-.13,.63,vertex.z-subject.z);
      light=min(light,1.-.93*occlusion);
    }
    return light;
  }
`;
