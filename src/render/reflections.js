/** Wet paving and river specular. March only the visible ground, with the
 * terrain control map as a material mask. The reflection is energy-limited
 * so a projectile won't become a second, false attack indicator. */
import * as T from 'three';
const fs=/* glsl */`
uniform sampler2D sceneColor, depthMap, stone, noiseTex;
uniform mat4 vp, invVP;
uniform vec3 eye;
uniform float time;
varying vec2 vUv;
vec3 worldPoint(vec2 uv){
  vec4 p=invVP*vec4(uv*2.-1., textureLod(depthMap,uv,0.).r*2.-1.,1.);
  return p.xyz/p.w;
}
void main(){
  gl_FragColor=vec4(0.);
  vec3 p=worldPoint(vUv);
  if(p.y>1.115 || distance(p,eye)>47.) return;
  vec4 m=textureLod(stone,p.xz/224.+.5,0.);
  float floorY=mix(0.,1.05,smoothstep(.22,.92,p.y));
  float water=1.-smoothstep(-.53,-.3,p.y);
  float paving=(m.b+m.a)*(1.-smoothstep(.05,.23,abs(p.y-floorY)));
  if(water+paving<.16) return;
  vec3 viewDir=normalize(eye-p);
  p+=viewDir*(max(0.,-.30-p.y)/max(.15,viewDir.y));
  vec3 w=textureLod(noiseTex,p.xz*.033,0.).rgb;
  vec2 distort=textureLod(noiseTex,p.xz*.19+vec2(.007,.012)*time*water,0.).gb-.5;
  float wet=smoothstep(.29,.63,.54*w.r+.34*w.g+.12*w.b);
  vec3 n=normalize(vec3(distort.x*(.076+.26*water),1.,distort.y*(.06+.21*water)));
  vec3 ray=reflect(-viewDir,n);
  vec4 origin=vp*vec4(p,1.), delta=vp*vec4(ray,0.);
  float start=0.,finish=0.;
  for(int i=0;i<16;++i){
    float a=float(i);
    float t=.18+a*(.185+.047*a);
    vec4 q=origin+delta*t;
    vec2 uv=q.xy/q.w*.5+.5;
    if(q.w<.1 || max(abs(uv.x-.5),abs(uv.y-.5))>.499) break;
    float depth=textureLod(depthMap,uv,0.).r*2.-1.;
    if(depth<q.z/q.w){ finish=t;break; }
    start=t;
  }
  if(finish<=0.) return;
  for(int j=0;j<4;++j){
    float t=(start+finish)*.5;
    vec4 q=origin+delta*t;
    if(textureLod(depthMap,q.xy/q.w*.5+.5,0.).r*2.-1.<q.z/q.w) finish=t;
    else start=t;
  }
  vec4 q=origin+delta*finish;
  vec2 uv=q.xy/q.w*.5+.5;
  vec3 hit=worldPoint(uv);
  float ok=(1.-smoothstep(.21,1.6,distance(hit,p+ray*finish)))*smoothstep(.11,.48,hit.y-p.y);
  ok*=1.-smoothstep(.4,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  float f=pow(1.-clamp(dot(n,viewDir),0.,1.),2.);
  vec3 c=max(vec3(0.),textureLod(sceneColor,uv,0.).rgb-.028);
  float scale=mix(paving*(.053+.22*wet),.51,water)*(.76+f*2.);
  gl_FragColor=vec4(c/(1.+c*.85)*scale*ok,1.);
}`;
export class Reflections{
  constructor(){
    const v=value=>({value});
    this.u={sceneColor:v(null),depthMap:v(null),stone:v(null),noiseTex:v(null),
      vp:v(new T.Matrix4()),invVP:v(null),eye:v(null),time:v(0)};
    this.material=new T.ShaderMaterial({
      uniforms:this.u,depthWrite:false,depthTest:false,
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:fs
    });
  }
  render(pipe,world,cam){
    const u=this.u;
    const stride=Math.max(2,Math.ceil(Math.sqrt(pipe.w*pipe.h/450000)));
    this.rt??=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
    this.rt.setSize(Math.ceil(pipe.w/stride),Math.ceil(pipe.h/stride));
    u.sceneColor.value=pipe.main.texture;
    u.depthMap.value=pipe.main.depthTexture;
    u.stone.value=world.terrain.userData.materialMask;
    u.noiseTex.value=world.noise;
    u.eye.value=pipe.u.cam.value;
    u.invVP.value=pipe.u.invVP.value;
    u.vp.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    u.time.value=pipe.u.time.value;
    pipe.pass(this.material,this.rt);
    return this.rt.texture;
  }
  free(){this.rt?.dispose();this.rt=null}
}
