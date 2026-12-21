/** Jade terrace. A reflected camera draws just the posed meshes, at reduced
 * resolution. Reuse the existing model buffers, skeleton and animation time. */
import * as T from 'three';
import { lanterns } from './lights.js';
import { shared } from './terrain.js';
import { Rand } from './noise.js';
import { settings } from '../game/settings.js';

const tau=Math.PI*2;
export class Court {
  constructor(p, floor) {
    this.p=p;
    this.cam=new T.PerspectiveCamera();
    this.rt=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:true});
    this.matrix=new T.Matrix4();
    this.active={value:0};
    this.ground=floor;
    floor.receiveShadow=true;
    floor.material.onBeforeCompile=s=>{
      s.uniforms.below={value:this.rt.texture};
      s.uniforms.reflectVP={value:this.matrix};
      s.uniforms.wet=this.active;
      s.uniforms.elapsed=shared.time;
      s.vertexShader='varying vec3 jadePos;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n jadePos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader=`
        uniform sampler2D below;uniform mat4 reflectVP;uniform float wet,elapsed;varying vec3 jadePos;
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec4 pr=reflectVP*vec4(jadePos,1.);
        vec2 ij=pr.xy/pr.w*.5+.5;
        float r=length(jadePos.xz);
        float pulse=pow(max(0.,cos(r*7.-elapsed*1.3)),8.);
        float spec=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        float stone=sin(jadePos.x*63.+sin(jadePos.z*152.))*.5+.5;
        if(wet>.01 && min(ij.x,ij.y)>0. && max(ij.x,ij.y)<1.){
          ij.y+=stone*.0019;
          vec4 blend=texture2D(below,ij)*.46;
          vec2 stepSize=vec2(.0023,.0035)*(.42+r);
          blend+=.135*(texture2D(below,ij+stepSize)+texture2D(below,ij-stepSize)
                    +texture2D(below,ij+vec2(-stepSize.x,stepSize.y))+texture2D(below,ij+vec2(stepSize.x,-stepSize.y)));
          float mask=wet*(.28+.51*spec)*(1.-smoothstep(.55,2.9,r));
          outgoingLight=outgoingLight*(1.-mask*blend.a)+blend.rgb*mask;
        }
        outgoingLight += vec3(.014,.25,.27)*spec*(.32+stone*.33)+
          diffuseColor.rgb*vec3(.7,1.,1.2)*pulse*.32;
        #include <opaque_fragment>`);
    };
    const R=new Rand(58);
    const lights=[];
    for(let i=0;i<72;i++){
      const side=i%2?1:-1;
      const x=R.r(1.25,7.5),y=R.r(-.24,4);
      lights.push(side*x,y,R.r(-11.2,-3.8),R.r(.042,.155));
    }
    this.festival=lanterns(lights);p.sc.add(this.festival);
    this.festival.traverse(o=>{if(o.isMesh)p.resources.push(o.geometry,o.material)});
    this.sigil=this.halo();
    const data=[];
    for(let j=0;j<240;j++) data.push(R.r(0,tau),R.n(),R.n());
    const flakes=new T.BufferGeometry();
    flakes.setAttribute('position',new T.Float32BufferAttribute(data,3));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false, uniforms:{t:shared.time},
      vertexShader:`
        uniform float t;
        varying float a,d;
        void main(){
          a=position.x+t*(.25+.09*position.y);
          float r=1.34+position.y*3.;
          float h=fract(position.z+.04*t);
          vec3 p=vec3(cos(a)*r,h*3.75,.65*sin(a)*r-1.4);
          vec4 l=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*l;
          gl_PointSize=clamp(69.*(.26+.7*position.z)/max(1.,-l.z),1.,21.);
          d=smoothstep(0.,.18,h)*(1.-smoothstep(.75,1.,h));
        }`,
      fragmentShader:`
        varying float a,d;uniform float t;
        void main(){
          float ang=a*11.+t*.62;
          vec2 uv=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*(gl_PointCoord-.5);
          uv.y+=uv.x*uv.x*.58;
          float dist=length(uv*vec2(2.6,4.2+2.*sin(a*4.)));
          if(dist>1.)discard;
          gl_FragColor=vec4(mix(vec3(1.,.3,.15),vec3(1.8,.96,.34),.5+uv.x),d*(1.-smoothstep(.6,1.,dist))*.89);
        }`
    });
    this.leaves=new T.Points(flakes,mat);this.leaves.frustumCulled=false;
    p.sc.add(this.leaves);p.resources.push(flakes,mat);
  }
  halo(){
    // A crescent armillary behind the selected hero, visible edge-on in the floor.
    const p=this.p;
    const geom=new T.PlaneGeometry(2.95,2.95);
    const mat=new T.ShaderMaterial({
      transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{t:shared.time},
      vertexShader:'varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        varying vec2 q;uniform float t;
        float line(float n,float w){return 1.-smoothstep(0.,w,abs(n));}
        void main(){
          float r=length(q); if(r>.999||r<.5)discard;
          float a=atan(q.y,q.x)+t*.064;
          float teeth=pow(max(0.,cos(96.*a)),10.);
          float cusp=abs(sin(a*6.));
          float dot1=length(vec2((r-.81)*.71,cusp*.094));
          float gilt=.61*line(r-.863,.0035)+.6*line(r-.89,.003)
            +teeth*line(r-.877,.013)*.85+.77*line(r-.76,.004)
            +line(dot1-.054,.003)*.73+.78*line(dot1-.044,.002)
            +1.25*line(dot1,.023);
          float streak=pow(max(0.,cos(a*3.-t*.6)),18.);
          vec3 c=vec3(1.5,.75,.17)*gilt*(.41+streak);
          c+=vec3(.024,.75,.94)*(line(r-.751,.029)*.56+line(r-.9,.019))*(.12+streak);
          gl_FragColor=vec4(c,smoothstep(-.9,.06,q.y));
        }`
    });
    const mesh=p.add(geom,mat);
    mesh.position.set(0,1.16,-1.36);mesh.renderOrder=1;return mesh;
  }
  reflect(x,aim,offset){
    const p=this.p, s=p.stage, r=s.r, hero=p.cam, cam=this.cam;
    const enabled=settings.gfx.env>0;
    this.festival.visible=this.leaves.visible=enabled;
    this.sigil.visible=!offset;
    this.active.value=enabled ? 1 : 0;
    if(!enabled)return;
    const width=Math.min(768,Math.ceil(s.pipe.w*.46));
    this.rt.setSize(width,Math.ceil(width/hero.aspect));
    cam.projectionMatrix.copy(hero.projectionMatrix);
    cam.position.set(x,-hero.position.y,hero.position.z);
    cam.lookAt(offset,-aim,0);cam.updateMatrixWorld();
    this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const sc=p.sc, bg=sc.background, auto=r.autoClear;
    const target=r.getRenderTarget(), color=r.getClearColor(this.color??=new T.Color()),alpha=r.getClearAlpha();
    const hidden=[];
    for (const o of sc.children) if(o.visible&&!o.isLight&&!o.userData.portrait){
      o.visible=false;hidden.push(o);
    }
    const needs=r.shadowMap.needsUpdate, prev=r.shadowMap.autoUpdate;
    try {
      r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;
      sc.background=null;r.setRenderTarget(this.rt);r.setClearColor(0,0);r.autoClear=true;
      r.render(sc,cam);
    } finally {
      r.setClearColor(color,alpha);r.autoClear=auto;r.setRenderTarget(target);
      r.shadowMap.autoUpdate=prev;r.shadowMap.needsUpdate=needs;sc.background=bg;
      for(const o of hidden)o.visible=true;
    }
  }
  dispose(){this.rt.dispose()}
}
