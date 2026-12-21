/** Two moon gates face inwards. Keep their visual and crossing planes
 * together so a change in the architecture also moves the trigger. */
import * as T from 'three';
import { shared } from './terrain.js';

export const gates=[
  {kind:'palace',name:'西山月阙',team:0,x:-89.5,y:30.4,z:49,yaw:Math.PI/2},
  {kind:'palace',name:'北岭星门',team:1,x:53,y:31.9,z:-88.5,yaw:0}
];
const middle=4.41;
const vertexShader=/* glsl */`
  varying vec2 p;
  void main(){
    p=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=/* glsl */`
  varying vec2 p;
  uniform float time;
  uniform sampler2D mist;
  uniform vec3 hue;
  float wind(vec2 u){
    vec3 f=texture2D(mist,u).rgb;
    return .5*f.r+.33*f.g+.17*f.b;
  }
  float ring(float r,float x){return 1./(1.+90000.*(r-x)*(r-x));}
  void main(){
    float r=length(p);
    float a=atan(p.y,p.x+.0001);
    float b=a+r*3.-time*.44;
    vec2 rot=vec2(sin(b),cos(b))*r;
    float n=wind(rot*.8+vec2(time*.034,0.));
    float streak=wind(rot*1.45+n*.25-time*.014);
    float v=sin(a*5.+r*23.+n*12.-time*1.8);
    float cloud=smoothstep(.20,.94,n*.45+streak*.65+.15*v);
    vec3 aura=hue*(.17+cloud*(.63+1.6*r*r))*smoothstep(.04,.92,r);
    vec3 gold=vec3(2.,1.22,.44);
    float orbit=cos(12.*a+time*.96),sun=abs(cos(6.*a-time*.49));
    float filigree=ring(r,.92)+ring(r,.76+.087*orbit)+ring(r,.63+.15*sun);
    float ticks=step(.953,cos(96.*a+time*7.68))*smoothstep(.79,.818,r)*(1.-smoothstep(.86,.872,r));
    float star=pow(max(0.,orbit),28.)*exp(-abs(r-.846)*48.);
    vec3 col=aura+gold*(.66*filigree+.69*ticks+star*3.);
    col+=hue*(.053/max(.02,1.017-r));
    gl_FragColor=vec4(col*smoothstep(1.7,6.8,1./gl_FragCoord.w),1.);
  }`;
export function stargates(noise){
  const root=new T.Group();
  const geometry=new T.CircleGeometry(3.54,96);
  for(const g of gates){
    const mat=new T.ShaderMaterial({
      uniforms:{time:shared.time,mist:{value:noise},hue:{value:new T.Color(g.team?0xff4d86:0x41edff)}},
      vertexShader,fragmentShader,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,side:T.DoubleSide
    });
    mat.forceSinglePass=true;
    const orb=new T.Mesh(geometry,mat);
    orb.rotation.y=g.yaw;
    orb.position.set(g.x,g.y+middle,g.z);
    orb.renderOrder=3;
    root.add(orb);
  }
  return root;
}

// Only crossing the circular opening from the front leads to the other
// court. Test the segment at the plane so sprinting can't skip the opening.
export function throughGate(previous,p){
  for(const g of gates){
    const axis=g.team?'z':'x',other=g.team?'x':'z';
    if(previous[axis]<=g[axis] || p[axis]>g[axis])continue;
    const t=(previous[axis]-g[axis])/(previous[axis]-p[axis]);
    const d=T.MathUtils.lerp(previous[other],p[other],t)-g[other];
    const h=T.MathUtils.lerp(previous.y,p.y,t)-g.y-middle;
    if(d*d+h*h>3.47*3.47)continue;
    const exit=gates[1-g.team];
    p.set(exit.x,exit.y+middle+h,exit.z);
    p[other]+=1.8;
    p[axis]+=d;
    return exit;
  }
}
