/**
 * Sun visibility in a shallow participating layer. Reuse the directional
 * shadow depth and the water's tileable noise. The main camera is the only
 * consumer (never run for maps, portraits, probe captures or skill icons).
 * The three channels are in-scatter, illumination and contact visibility.
 */
import * as T from 'three';

const airFS = /* glsl */`
uniform highp sampler2DShadow shadowDepth;
uniform sampler2D tDepth, clouds;
uniform mat4 invVP, lightSpace;
uniform vec3 eye, sun;
uniform vec2 pixel;
uniform float elapsed;
varying vec2 vUv;
vec3 pointAt(vec2 uv, float d) {
  vec4 v=invVP*vec4(uv*2.-1.,d*2.-1.,1.);
  return v.xyz/v.w;
}
float field(vec3 p){
  vec2 st=(p.xz - sun.xz*(p.y/max(.32,sun.y)))*.0095 + vec2(elapsed*.00092,elapsed*.00034);
  vec3 a=textureLod(clouds, st, 0.).rgb;
  // Dappled light shaft edges on a separate, wind-driven scale.
  vec2 veil=textureLod(clouds,st*2.47+vec2(.0013,-.00081)*elapsed,0.).rg;
  return smoothstep(.322,.687,dot(a,vec3(.42,.25,.08))+dot(veil,vec2(.16,.09)));
}
float hollow(vec3 p,vec2 offset){
  vec2 v=clamp(vUv+offset,vec2(.001),vec2(.999));
  vec3 delta=pointAt(v,textureLod(tDepth,v,0.).r)-p;
  float f=length(delta);
  return clamp(dot(normalize(eye-p),delta)/max(.04,f),-.94,.94)*(1.-smoothstep(.6,1.5,f));
}
float cavity(vec3 p){
  // Only attenuate concave pairs. Opposite slopes cancel on level roads.
  vec2 stepSize = pixel*clamp(20./max(5.,distance(p,eye)),.35,2.);
  vec2 a = stepSize*vec2(1.,.36), b=stepSize*vec2(-.36,1.);
  float d=hollow(p,a)+hollow(p,-a), e=hollow(p,b)+hollow(p,-b);
  return 1.-.42*max(0., min(1.2, (d+e)*.52-.04));
}
void main(){
  float z=texture2D(tDepth,vUv).r;
  if(z>=.99999){gl_FragColor=vec4(0.,1.,1.,0.);return;}
  vec3 P=pointAt(vUv,z);
  float reach=distance(eye,P);
  vec3 ray=(eye-P)/max(.01,reach);
  vec3 entry=P+ray*min(reach,clamp((10.-P.y)/max(.25,ray.y),0.,28.));
  vec3 p0=(lightSpace*vec4(P,1.)).xyz;
  vec3 p1=(lightSpace*vec4(entry,1.)).xyz;
  vec3 stepUV=(p1-p0)/12.;
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float scatter=0., energy=0.;
  #pragma unroll_loop_start
  for(int i=0;i<12;i++){{
    float k=float(UNROLLED_LOOP_INDEX)+.22+jitter*.56;
    vec3 at=p0+k*stepUV;
    float open=textureLod(shadowDepth,at,0.);
    float cover=field(mix(P,entry,k/12.));
    float w=1.-.64*(k/12.);
    energy+=w;
    scatter+=open*(.11+.89*cover)*w;
  }}
  #pragma unroll_loop_end
  float nearby=(1.-smoothstep(34.,65.,reach));
  float cloud=field(P);
  // The light-space projection also anchors flowing shafts above the valley.
  // Store their density in the otherwise unused alpha channel of the air pass.
  vec2 plain=P.xz - sun.xz*(P.y/max(.32,sun.y));
  vec2 thread=vec2(dot(plain,vec2(.816,-.578)),dot(plain,vec2(.578,.816)));
  vec2 wind=vec2(.007,-.012)*elapsed;
  vec2 drift=textureLod(clouds,thread*vec2(.031,.011)+wind,0.).rg;
  float veil=textureLod(clouds,thread*vec2(.108,.029)-wind*.4,0.).r;
  float density=smoothstep(.42,.79,drift.x*.44+drift.y*.22+veil*.34);
  float limb=clamp(scatter/energy*1.41,0.,1.);
  density*=limb*nearby*smoothstep(1.,8.,reach);
  float lengthInAir=clamp(distance(P,entry)/13.,0.,1.3);
  gl_FragColor=vec4(scatter/energy*lengthInAir*nearby,mix(1.,cloud,nearby),cavity(P),density);
}`;

export class Air {
  constructor(){
    const v = value => ({value});
    this.u = {
      shadowDepth:v(null), clouds:v(null), tDepth:v(null), invVP:v(null),
      lightSpace:v(null), eye:v(null), sun:v(null), elapsed:v(0), pixel:v(new T.Vector2())
    };
    this.mat = new T.ShaderMaterial({
      uniforms:this.u, depthWrite:false, depthTest:false,
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:airFS
    });
  }
  render(pipe, world){
    const {u}=this, {sun}=world, shadow=sun.shadow;
    if(!sun.castShadow || !shadow.map?.depthTexture?.compareFunction) return;
    this.rt ??= new T.WebGLRenderTarget(2,2,{depthBuffer:false});
    const stride = Math.max(3, Math.ceil(Math.sqrt(pipe.w*pipe.h / 260000)));
    this.rt.setSize(Math.ceil(pipe.w/stride),Math.ceil(pipe.h/stride));
    u.shadowDepth.value=shadow.map.depthTexture;
    u.clouds.value=world.noise;
    u.tDepth.value=pipe.main.depthTexture;
    u.invVP.value=pipe.u.invVP.value;
    u.lightSpace.value=shadow.matrix;
    u.eye.value=pipe.u.cam.value;
    u.sun.value=world.sunDir;
    u.elapsed.value=pipe.u.time.value;
    u.pixel.value.set(8/pipe.h,8/pipe.h).multiplyScalar(.85);
    u.pixel.value.x *= pipe.h/pipe.w;
    pipe.pass(this.mat,this.rt);
    return this.rt.texture;
  }
  free(){this.rt?.dispose();this.rt=null;}
}
