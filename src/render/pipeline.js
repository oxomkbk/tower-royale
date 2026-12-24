/** HDR render pipeline: MSAA scene target with depth -> optional AO -> bloom pyramid -> composite (fog of war, haze, grading, tone map). */
import * as T from 'three';
import { shared } from './terrain.js';
import { Reflections } from './reflections.js';
import { Air } from './air.js';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const qc = new T.Camera();
const mk = (fs, uniforms, extra = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.air = new Air(); this.wet = new Reflections(); this.w = this.h = 0; this.samples = 4; this.bloomOn = true; this.ao = false; this.levels = 5; this.mips = [];
    this.down = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; uniform float thr;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o*px).rgb, vec3(24.)); if(!(c.r+c.g+c.b < 100.)) c = vec3(0.); if(first>.5){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(thr, thr*2.2, l); } return c; }
      void main(){ vec3 c = s(vec2(0.))*.125; c += (s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.)))*.03125; c += (s(vec2(0.,-2.))+s(vec2(0.,2.))+s(vec2(-2.,0.))+s(vec2(2.,0.)))*.0625; c += (s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125; gl_FragColor = vec4(c,1.); }`,
      { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 }, thr: { value: 1.15 } });
    this.up = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t,vUv).rgb*4.; c += (texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.; c += texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor = vec4(c/16.*k,1.); }`,
      { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }, { blending: T.AdditiveBlending, transparent: true });
    const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform mat4 invVP; uniform vec2 nf; vec3 wpos(vec2 uv, float d){ vec4 p = invVP*vec4(uv*2.-1., d*2.-1., 1.); return p.xyz/p.w; }`;
    this.aoMat = mk(/* glsl */`varying vec2 vUv; ${DEPTH} uniform mat4 vp; uniform vec3 cam; uniform vec2 px; uniform float rad;
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ float d = texture2D(tDepth,vUv).r; if(d>=1.){ gl_FragColor=vec4(1.); return; } vec3 p = wpos(vUv,d); vec3 a = wpos(vUv+vec2(px.x,0.),texture2D(tDepth,vUv+vec2(px.x,0.)).r)-p, b = wpos(vUv+vec2(0.,px.y),texture2D(tDepth,vUv+vec2(0.,px.y)).r)-p; vec3 a2 = p-wpos(vUv-vec2(px.x,0.),texture2D(tDepth,vUv-vec2(px.x,0.)).r), b2 = p-wpos(vUv-vec2(0.,px.y),texture2D(tDepth,vUv-vec2(0.,px.y)).r); if(dot(a2,a2)<dot(a,a)) a=a2; if(dot(b2,b2)<dot(b,b)) b=b2; vec3 n = normalize(cross(a,b));
        float o=0., r0=h(gl_FragCoord.xy)*6.283; for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., an=r0+float(i)*2.39996, z=1.-f*.9, q=sqrt(1.-z*z); vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))), bt=cross(n,t); vec3 s=p+(t*cos(an)*q+bt*sin(an)*q+n*z)*rad*(.15+f*.85)+n*.03; vec4 c=vp*vec4(s,1.); vec2 u=c.xy/c.w*.5+.5; vec3 w=wpos(u,texture2D(tDepth,u).r); float ds=length(s-cam), dw=length(w-cam); o += step(dw,ds-.03)*smoothstep(rad*2.2,0.,ds-dw); } gl_FragColor=vec4(vec3(1.-o/12.),1.); }`,
      { tDepth: { value: null }, invVP: { value: new T.Matrix4() }, vp: { value: new T.Matrix4() }, cam: { value: new T.Vector3() }, nf: { value: new T.Vector2() }, px: { value: new T.Vector2() }, rad: { value: 1.1 } });
    this.aoBlur = mk(/* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float s=0.; for(int i=-2;i<2;i++) for(int j=-2;j<2;j++) s+=texture2D(t,vUv+(vec2(float(i),float(j))+.5)*px).r; gl_FragColor=vec4(vec3(s/16.),1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
    this.comp = mk(/* glsl */`varying vec2 vUv; uniform highp sampler3D lightField; uniform float lampPower, gloss, ratio; uniform vec4 impact;
      uniform vec4 spark[3];
      uniform vec4 wakeOrigin,wakeColor;
      uniform vec3 firelight[3]; uniform sampler2D tWet; uniform sampler2D tScene, tBloom, tFow, tAO, tAir; uniform float airOn; uniform vec3 sunRay, rayColor; ${DEPTH}
      uniform float bloom, fowOn, aoOn, exposure, sat, vig, time, haze, contrast, half_, flash, dead; uniform vec3 hazeCol, lift, tint, cam, flashCol; uniform vec2 px;
      vec3 aces(vec3 v){ v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){
        vec2 uv=vUv;
        float crest=0.;
        if(impact.w>.0){
          vec2 p=(uv-impact.xy)*vec2(ratio,1.);
          float r=length(p), age=impact.z;
          float wave=(r-.028-.19*age*(2.-age))/.023;
          crest=exp(-wave*wave)*impact.w*(1.-age)*(1.-age);
          uv-=p/vec2(ratio,1.)*(crest*.004/max(.02,r));
        }
        vec3 c = min(texture2D(tScene,uv).rgb, vec3(64.));
        c+=crest*vec3(.085,.15,.175);
        float d = texture2D(tDepth,uv).r; vec3 w = wpos(uv,d); float dist = length(w-cam);
        if(aoOn>.5 && d<1.) c *= mix(1., texture2D(tAO,vUv).r, .69);
        if(airOn>.01 && d<1.){
          vec4 air=texture2D(tAir,uv);
          float sunny=smoothstep(.02,.94,air.g);
          float lm=dot(c,vec3(.23,.63,.14));
          // Cool skylight remains on the shadowed side of the cloud bank.
          vec3 ambient=mix(vec3(.49,.67,.85),vec3(1.15,1.09,1.025),sunny);
          float fest=smoothstep(1.,1.44,lampPower);
          // Separate shadow and light colours without clipping bright spells.
          ambient*=mix(vec3(1.),mix(vec3(.76,.73,1.01),vec3(1.30,1.14,1.015),sunny),fest);
          c *= mix(ambient, vec3(1.),smoothstep(.55,1.35,lm));
          if(aoOn<.5) c *= mix(1.,air.b,.76);
          float fog=air.r*air.r*(1.18+.48*max(dot(normalize(w-cam),sunRay),0.));
          float low=1.-smoothstep(.12,3.1,w.y);
          float farSide=smoothstep(18.,40.,dist);
          float stage=air.a*fest*low;
          float cold=smoothstep(-.5,.45,sin(w.x*.244+w.z*.192+time*.047));
          vec3 fibres=mix(vec3(.38,.102,.037),vec3(.028,.235,.44),cold);
          c*=1.+stage*.49;
          c+=stage*fibres*(.235+.29*farSide);
          c+=air.a*air.a*fest*vec3(.035,.072,.12);
          c += rayColor*airOn*(.092*fog+.006*air.r)*(.56+.73*farSide);
          c+=vec3(.025,.18,.225)*fest*farSide*low*air.r*air.r*(1.-sunny*.62);
          c += hazeCol*farSide*(.007+.016*low)*(1.-smoothstep(42.,65.,dist));
        }
        // The same pulsing lights that illuminate models also light the
        // air in front of them. Clip each integral to the visible segment.
        if(spark[0].w+spark[1].w+spark[2].w>.001 && d<1.){
          vec3 ray=(w-cam)/max(.01,dist);
          for(int j=0;j<3;j++){
            if(spark[j].w<=.001)continue;
            vec3 delta=spark[j].xyz-cam;
            float t=dot(delta,ray);
            vec3 gap=delta-ray*clamp(t,0.,dist);
            float g=dot(gap,gap);
            vec3 surface=spark[j].xyz-w;
            float bounce=1./(1.+.17*dot(surface,surface));
            vec3 halo=firelight[j]*(.083*exp(-g*.152)+.086*exp(-g*.9));
            c+=spark[j].w*(halo+.35*bounce*bounce*firelight[j]*sqrt(clamp(c,vec3(0.),vec3(.95))));
          }
        }
        if(gloss>.0 && d<1.) c+=texture2D(tWet,vUv).rgb*gloss;
        // The flash travels in world space, across the actual surfaces
        // in the depth buffer. No full-screen sprite or extra render pass.
        if(wakeOrigin.w>0. && d<1.){
          vec3 offset=w-wakeOrigin.xyz;
          float len=length(offset);
          float t=wakeOrigin.w;
          float radius=wakeColor.w*t*(2.-t);
          float delta=radius-len;
          float front=1.-smoothstep(.04,.84,abs(delta));
          float echo=1.-smoothstep(.0,.21,abs(delta-.73));
          float aura=smoothstep(-1.2,1.2,delta)*(1.-smoothstep(1.2,4.,delta));
          float reflectance=1.-smoothstep(.27,1.81,max(c.r,max(c.b,c.g)));
          float strength=(1.-smoothstep(.18,1.,t))*smoothstep(.0,.06,t);
          float rim=.54+.46*smoothstep(.02,.89,abs(offset.y)/max(.05,len));
          vec3 glint=wakeColor.rgb*(.73*front+.27*echo+.17*aura);
          c+=glint*strength*reflectance*rim*(.128+sqrt(max(vec3(0.),c)));
        }
        if(lampPower>0. && d<1.){
          vec3 uvw = (w.xzy+vec3(80.,80.,2.))/vec3(160.,160.,14.);
          float gate=(1.-smoothstep(73.,80.,max(abs(w.x),abs(w.z))))*(1.-smoothstep(9.,12.,w.y));
          vec3 power=texture(lightField,uvw).rgb;
          float flicker=sin(w.x*1.5+w.z*.78+time*3.15)*.049+sin(w.z*2.4+time*4.25)*.028;
          vec3 radiance=power*lampPower*gate*(1.+flicker);
          // Raking lights pick up the local surface colour; preserve hot emissives.
          vec3 albedo=sqrt(clamp(c,0.,.6));
          c+=radiance*(.087+albedo*1.84)*(1.-smoothstep(.32,1.35,max(c.r,max(c.g,c.b))));
        }
        if(fowOn>.001 && d<1.){ vec2 f=(w.xz+half_)/(2.*half_); float v = texture2D(tFow,f).r; v = smoothstep(.12,.88,v); v = mix(1., v, fowOn*smoothstep(90.,70.,max(abs(w.x),abs(w.z)))); float l = dot(c,vec3(.25,.6,.15)); vec3 dk = mix(vec3(l),c,.6)*vec3(.5,.55,.66); c = mix(dk,c,v); }
        if(d<1.) c = mix(c, hazeCol, haze*(1.-exp(-max(0.,dist-32.)*.013)));
        vec3 glow=texture2D(tBloom,vUv).rgb*bloom; c += glow/(1.+glow*.42); c = mix(c, flashCol, flash); c *= exposure*tint*mix(vec3(1.),vec3(.66,.72,.82),dead); c = aces(c); c = pow(c, vec3(1./2.2));
        if(airOn>.01){
          c = c * (.935 + .095*c);
          float tone=dot(c,vec3(.25,.6,.15));
          c+=vec3(-.017,.017,.045)*smoothstep(.01,.23,tone)*(1.-smoothstep(.22,.65,tone));
          c+=vec3(.019,.006,-.015)*smoothstep(.42,.88,tone);
        } float l = dot(c,vec3(.2126,.7152,.0722)); c = mix(vec3(l),c,sat*(1.-dead*.62)); c = mix(vec3(.5),c,contrast); c += lift*(1.-c)*(1.-l)*.5; vec2 q=vUv-.5; c *= 1.-vig*dot(q,q)*1.5; c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`,
      { impact:{value:new T.Vector4(0,0,0,0)}, ratio:{value:1}, spark:{value:Array.from({length:3},()=>new T.Vector4(0,0,0,0))},
        firelight:{value:Array.from({length:3},()=>new T.Color())},tWet:{value:null}, gloss:{value:0}, lightField:{value:null}, lampPower:{value:0}, airOn:{value:0}, tAir:{value:null}, rayColor:{value:new T.Color()}, sunRay:{value:new T.Vector3()}, tScene: { value: null }, tBloom: { value: null }, tFow: { value: null }, tAO: { value: null }, tDepth: { value: null }, invVP: { value: new T.Matrix4() }, nf: { value: new T.Vector2() }, bloom: { value: 0.55 }, fowOn: { value: 0 }, aoOn: { value: 0 }, exposure: { value: 1 }, sat: { value: 1.12 }, vig: { value: 0.32 }, time: { value: 0 }, haze: { value: 0.5 }, contrast: { value: 1.1 }, half_: { value: 72 }, flash: { value: 0 }, dead: { value: 0 }, hazeCol: { value: new T.Color(0.6, 0.75, 0.9) }, lift: { value: new T.Vector3(0, 0, 0) }, tint: { value: new T.Vector3(1, 1, 1) }, cam: { value: new T.Vector3() }, flashCol: { value: new T.Color(4, 4, 4) }, px: { value: new T.Vector2() } });
    this.u = this.comp.uniforms;
    this.u.wakeOrigin={value:new T.Vector4(0,0,0,0)};
    this.u.wakeColor={value:new T.Vector4(0,0,0,0)};
  }
  setSize(w, h) { w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (w === this.w && h === this.h && this.main?.samples === this.samples) return; this.dispose(); this.w = w; this.h = h;
    const depth = new T.DepthTexture(w, h, T.UnsignedIntType); depth.format = T.DepthFormat; this.main = new T.WebGLRenderTarget(w, h, { format: T.RGBFormat, type: T.UnsignedInt101111Type, samples: this.samples, depthTexture: depth, generateMipmaps: false }); let a = w, b = h; this.mips = [];
    for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new T.WebGLRenderTarget(a, b, { format: T.RGBFormat, type: T.UnsignedInt101111Type, depthBuffer: false })); }
    if (this.ao) { this.aoA = new T.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); this.aoB = new T.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); } }
  dispose() { this.air.free(); this.wet.free(); this.main?.depthTexture?.dispose(); this.main?.dispose(); this.mips.forEach((m) => m.dispose()); this.aoA?.dispose(); this.aoB?.dispose(); this.aoA = this.aoB = null; }
  pass(mat, target) { quad.material = mat; this.r.setRenderTarget(target); this.r.render(qs, qc); }
  render(scene, cam, output = null) {
    const r = this.r, u = this.u, auto = r.autoClear; r.setRenderTarget(this.main); r.autoClear = true; r.render(scene, cam); r.autoClear = false;
    const ivp = new T.Matrix4().multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.invVP.value.copy(ivp); u.cam.value.setFromMatrixPosition(cam.matrixWorld); u.tDepth.value = this.main.depthTexture; u.tScene.value = this.main.texture;
    if (this.ao && !this.aoA) { const w = this.w, h = this.h; this.w = 0; this.setSize(w, h); this.render(scene, cam, output); return; }
    u.aoOn.value = this.ao ? 1 : 0;
    if (this.ao) { const a = this.aoMat.uniforms; a.tDepth.value = this.main.depthTexture; a.invVP.value.copy(ivp); a.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); a.cam.value.copy(u.cam.value); a.px.value.set(1 / this.w, 1 / this.h); this.pass(this.aoMat, this.aoA); this.aoBlur.uniforms.t.value = this.aoA.texture; this.aoBlur.uniforms.px.value.set(2 / this.w, 2 / this.h); this.pass(this.aoBlur, this.aoB); u.tAO.value = this.aoB.texture; }
    if (this.bloomOn) { const d = this.down.uniforms, q = this.up.uniforms; let src = this.main; for (let i = 0; i < this.mips.length; i++) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i === 0 ? 1 : 0; this.pass(this.down, this.mips[i]); src = this.mips[i]; } for (let i = this.mips.length - 1; i > 0; i--) { q.t.value = this.mips[i].texture; q.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); q.k.value = 0.85; this.pass(this.up, this.mips[i - 1]); } u.tBloom.value = this.mips[0].texture; }
    const world=this.world;
    const lit=world && scene===world.scene && !output;
    u.lampPower.value=lit ? shared.lampPower.value : 0;
    for(let i=0;i<3;i++){
      const l=lit && this.lights?.[i].l;
      const a=u.spark.value[i];
      if(l && l.intensity>.01){
        a.copy(l.position);a.w=l.intensity*.05;
        u.firelight.value[i].copy(l.color);
      }else a.w=0;
    }
    u.lightField.value=lit ? world.festival.volume : null;
    const active=world && this.useAir && scene===world.scene && !output;
    const reflect=active && world.water.mat.uniforms.refl.value>.5;
    u.gloss.value=reflect ? Math.min(1.,shared.lampPower.value) : 0;
    u.tWet.value=reflect ? this.wet.render(this,world,cam) : null;
    const scattering = active && this.air.render(this,world);
    u.airOn.value=scattering ? world.theme.mist : 0;
    u.tAir.value=scattering || null;
    if(scattering){
      u.sunRay.value.copy(world.sunDir);
      u.rayColor.value.copy(world.sun.color);
    }
    u.ratio.value=this.w/this.h;
    this.pass(this.comp, output); r.setRenderTarget(null); r.autoClear = auto;
  }
}
