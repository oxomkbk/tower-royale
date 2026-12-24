import * as T from 'three';
import {settings} from '../game/settings.js';
import {courtArt} from './court.js';
import {CurtainPose} from './curtain-pose.js';
import {CurtainCall,cues,finaleDuration} from './curtain-call.js';
import {CurtainFX} from './curtain-fx.js';

// This pass only sees the lit skeleton and its effects. The backdrop stays
// at display resolution, independent of combat dynamic resolution.
const fragment=`
varying vec2 tex;
uniform sampler2D subject, plate;
uniform float anchor,foot,height,time,win,ratio,ready,focus,pan;
uniform vec2 bootA,bootB;
vec3 film(vec3 c){
  c=max(c*.42,vec3(0.));
  return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
}
void main(){
  vec2 uv=tex;
  float zoom=min(.94,min(.679/anchor,.321/(1.-anchor)));
  float crop=min(zoom,ratio*.5625);
  vec2 back=vec2((uv.x-anchor)*crop+.679,uv.y);

  if(ratio<=1.)back.y=(uv.y-.5)*1.85+.042;
  // Change focus with the real lens. Reuse the plate mip pyramid instead
  // of blurring the face or allocating an extra fullscreen pass.
  vec2 pivot=vec2(.679,.53);
  back=mix(back,pivot,.135*focus);
  back.x+=pan*focus*.027;
  vec3 sky=texture2D(plate,clamp(back,0.,1.),3.5*focus).rgb;
  vec3 bg=mix(vec3(.03,.08,.11),sky*(1.-focus*.17),ready);
  vec2 xy=vec2((uv.x-anchor)*ratio,uv.y-foot)*height;
  float shade=exp(-dot(xy*vec2(1.8,16.),xy*vec2(1.8,16.)));
  vec2 d1=(uv-bootA)*vec2(ratio,1.)*height;
  vec2 d2=(uv-bootB)*vec2(ratio,1.)*height;
  vec2 v=vec2(6.3,24.);
  float contact=min(dot(v*d1,v*d1),dot(v*d2,v*d2));
  bg*=1.-.86*exp(-contact);
  bg*=1.-.62*shade;
  if(win<.5&&uv.y<foot+.12){
    // Short-lived silver ripples over the stone at each bracing foot.
    vec2 axis=vec2(1.,4.);
    float edge=min(length(d1*axis),length(d2*axis));
    float pulse=fract(time*.55);
    bg+=vec3(.32,.52,.88)*exp(-152.*abs(edge-pulse*.97))*sin(pulse*3.14159)*.65;
  }
  if(uv.y<foot){
    vec2 mirrored=vec2(uv.x+.0019*sin(uv.y*425.),foot+(foot-uv.y)*1.74);
    vec4 refl=texture2D(subject,mirrored);
    bg=mix(bg,film(refl.rgb)*.68,.46*refl.a*(1.-smoothstep(.0,.14,foot-uv.y)));
  }
  vec4 fg=texture2D(subject,uv);
  float a=clamp(fg.a,0.,1.);
  vec3 color=bg*(1.-a)+film(fg.rgb/max(.01,a))*a;
  color+=max(fg.rgb-vec3(a),0.)*(1.-a)*.83;
  color*=1.-.23*smoothstep(.35,.71,length(uv-.5));
  gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(.4545)),1.);
}`;
export class Curtain{
  constructor(g,won=g.sim.over.win,hero=g.sim.me.hero){
    this.g=g;
    const {st}=g;
    this.won=won;
    this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.duration=finaleDuration;
    this.call=new CurtainCall(g.app.audio,hero,won);
    this.scene=new T.Scene();
    this.scene.environment=st.scene.environment;this.scene.environmentIntensity=.40;
    const key=new T.DirectionalLight(won?0xffebca:0xcbdfff,won?2.12:1.73);
    key.position.set(-3,5,4);
    const edge=new T.DirectionalLight(won?0xffb43b:0x80c9ff,won?4.6:4.36);
    edge.position.set(2,3,-3);
    this.scene.add(key,edge,new T.HemisphereLight(0xcfe6ff,0x786882,.86));
    this.pose=new CurtainPose(g,this.scene,won,hero);
    this.lite=settings.preset==='smooth'||settings.gfx.particles<.8;
    this.fx=new CurtainFX(this.scene,won,this.pose.id,cues[this.pose.id].color,this.lite,g.actors.kit.geos);
    this.cam=new T.PerspectiveCamera(30,1,.09,30);
    const hdr=st.r.extensions.has('EXT_color_buffer_float')&&!this.lite;
    this.rt=new T.WebGLRenderTarget(4,4,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
      samples:this.lite?0:Math.min(4,st.r.capabilities.maxSamples)});
    this.plate=new T.Texture(courtArt(won?'ascent-court':'descent-court'));
    this.plate.colorSpace=T.SRGBColorSpace;
    this.u={subject:{value:this.rt.texture},plate:{value:this.plate},anchor:{value:.69},foot:{value:.12},
      time:{value:0},bootA:{value:new T.Vector2()},bootB:{value:new T.Vector2()},
      focus:{value:0},pan:{value:0},height:{value:2.5},win:{value:won?1:0},ratio:{value:1},ready:{value:0}};
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthWrite:false,depthTest:false,uniforms:this.u,
      vertexShader:'varying vec2 tex; void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment
    }));
    this.flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
    this.quad.frustumCulled=false;
    this.sole=new T.Vector3();
    this.clearColor=new T.Color();this.spin=0;this.angle=0;
    this.startTime=null;this.last=0;this.ready=false;
  }
  warm(){
    // Submit programs under the result seal. Don't block the character's
    // first spoken line on a cold shader link or an image upload.
    const r=this.g.st.r,old=r.getRenderTarget();
    try{
      r.setRenderTarget(this.rt);
      r.compile(this.scene,this.cam);
      r.setRenderTarget(null);
      r.compile(this.quad,this.flat);
      if(this.plate.image.naturalWidth&&!this.u.ready.value){
        this.plate.needsUpdate=true;r.initTexture(this.plate);this.u.ready.value=1;
      }
    }finally{r.setRenderTarget(old)}
  }
  begin(now){
    this.startTime=now;this.last=0;this.spin=this.angle=0;
    this.pose.face.reset();
    this.call.reset();
  }
  settle(now){
    this.startTime=now-this.duration*1000;this.last=0;
    this.call.stop();this.pose.face.reset();
  }
  render(now,end=false){
    const {st}=this.g,{r}=st,{cam,u,pose,rt}=this;
    const w=st.canvas.width,h=st.canvas.height;
    if(!(w&&h))return;
    const changed=this.w!==w||this.h!==h;
    if(this.plate.image?.naturalWidth&&!u.ready.value){
      this.plate.needsUpdate=true;u.ready.value=1;
      this.last=0;
    }
    if(!changed&&this.last&&end&&Math.abs(this.spin-this.angle)<.001){
      if(this.calm||now-this.last<(this.lite?49:31))return;
    }
    const dt=this.last?T.MathUtils.clamp((now-this.last)*.001,0,.05):1/60;
    this.last=now;this.w=w;this.h=h;
    const elapsed=Math.max(0,(now-this.startTime)*.001);
    const time=this.call.actionTime(this.calm?this.duration:elapsed);
    const ratio=w/h,portrait=ratio<=1;
    // Follow the shot sheet through the line, then open out to the report.
    // Reframe for narrow screens without moving the head behind the captions.
    const [size,focus,azimuth,pitch,mark]=pose.lens(time);
    const narrow=T.MathUtils.clamp((1.52-ratio)*1.9,0,1);
    const anchor=portrait?.5:mark+narrow*.041;
    const close=(1-T.MathUtils.smoothstep(size,1,1.81))*(1-T.MathUtils.smoothstep(time,2.96,3.55));
    const visible=size*(1-.149*close)*pose.m.body.scale.y;
    const span=portrait?visible*Math.max(1.97,1.16/ratio):visible*(1+.084*narrow);
    const center=portrait?.253:.445;
    const base=focus*pose.m.body.scale.y;
    const dist=span/(2*Math.tan(T.MathUtils.degToRad(15)));
    const orbit=T.MathUtils.degToRad(azimuth);
    this.angle+=(this.spin-this.angle)*(this.calm?1:1-Math.exp(-dt*13));
    pose.frame(time,dt,end?0:this.call.frame(elapsed),this.angle,elapsed,this.call,orbit);
    const head=pose.m.bonePos('Head',this.sole);
    const height=base+close*T.MathUtils.clamp(head.y-.035-base,-.09,.08);
    if(changed){
      const scale=Math.min(1,(this.lite?860:1600)/Math.max(w,h));
      rt.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
    }
    cam.position.set(Math.sin(orbit)*dist,height+dist*Math.tan(T.MathUtils.degToRad(pitch)),Math.cos(orbit)*dist);
    cam.lookAt(0,height,0);
    cam.setViewOffset(w,h,(.5-anchor)*w,(.5-center)*h,w,h);
    cam.updateMatrixWorld();
    u.anchor.value=anchor;u.height.value=span;u.ratio.value=ratio;u.foot.value=1-center-height/span;
    this.fx.frame(time,pose,settings.flash?1:.32);
    u.focus.value=1-T.MathUtils.smoothstep(size,1,2.28);
    u.pan.value=Math.sin(orbit);
    u.time.value=time;
    this.projectFoot('foot_r',u.bootA.value);
    this.projectFoot('foot_l',u.bootB.value);
    const old=r.getRenderTarget(),auto=r.autoClear,alpha=r.getClearAlpha();
    r.getClearColor(this.clearColor);
    try{
      r.info.reset();r.autoClear=true;r.setClearColor(0,0);
      r.setRenderTarget(rt);r.render(this.scene,cam);
      r.setRenderTarget(null);r.render(this.quad,this.flat);
      this.ready=true;
    }finally{
      r.setRenderTarget(old);r.setClearColor(this.clearColor,alpha);r.autoClear=auto;
    }
  }
  projectFoot(name,out){
    const p=this.pose.m.bonePos(name,this.sole);
    p.y=.008;p.z+=.055;p.project(this.cam);
    out.set(.5+.5*p.x,.5+.5*p.y);
  }
  dispose(){
    this.call.stop();this.pose.dispose();this.fx.dispose();
    this.scene.clear();this.plate.dispose();this.rt.dispose();
    this.quad.geometry.dispose();this.quad.material.dispose();
  }
}
