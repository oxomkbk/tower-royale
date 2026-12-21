/** A standalone portrait stage. It never moves the battlefield or the match camera. */
import * as T from 'three';
import { Court } from './court.js';
import { shared } from './terrain.js';
import { settings } from '../game/settings.js';

const TAU=Math.PI*2;
function inlay(){
  const cv=document.createElement('canvas');
  cv.width=cv.height=1536;
  const g=cv.getContext('2d');
  g.scale(1.5,1.5);g.translate(512,512);
  const fill=g.createRadialGradient(0,0,0,0,0,512);
  fill.addColorStop(0,'#254b5c');fill.addColorStop(.55,'#09283c');fill.addColorStop(1,'#061220');
  g.fillStyle=fill; g.fillRect(-512,-512,1024,1024);
  for (const r of [100,107,162,169,256,266,281,338,346,358,444,451,464,496,502]){
    g.strokeStyle=r%2?'#f2d9a1':'#65bbbd';g.lineWidth=r%3?2:4;
    g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();
  }
  for(let k=0;k<48;k++){
    g.rotate(TAU/48);g.strokeStyle='#ddba78';g.lineWidth=2;
    g.beginPath();g.moveTo(-27,446);g.lineTo(0,392);g.lineTo(27,446);g.moveTo(0,456);g.lineTo(0,485);g.stroke();
    g.fillStyle=k%2?'#73efff':'#e8cb91';g.beginPath();g.moveTo(0,406);g.lineTo(9,432);g.lineTo(0,443);g.lineTo(-9,432);g.fill();
    if (k%3===0){
      g.beginPath();g.moveTo(0,337);g.bezierCurveTo(-112,279,-32,145,0,49);g.bezierCurveTo(32,145,112,279,0,337);g.stroke();
      g.beginPath();g.moveTo(0,329);g.quadraticCurveTo(-65,255,0,125);g.quadraticCurveTo(65,255,0,329);g.stroke();
    }
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
let moon;
export class Pavilion {
  constructor(stage){
    this.stage=stage;
    stage.showcase(true);
    const sc=this.sc=new T.Scene();
    this.cam=new T.PerspectiveCamera(38,1,.1,45);
    this.time=0;
    sc.environment=stage.scene.environment;
    sc.environmentIntensity=.46;
    moon??=new T.TextureLoader().load(import.meta.env.BASE_URL+'assets/gallery/celestial.png');
    moon.colorSpace=T.SRGBColorSpace;
    sc.background=moon;sc.backgroundIntensity=.82;
    const sun=this.sun=new T.DirectionalLight(0xffdec1,3.2);
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-3,right:3,bottom:-3,top:3,near:.15,far:12});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00025;sun.shadow.normalBias=.012;sun.shadow.radius=2.8;
    sun.position.set(-2.4,3.55,3.7);
    const rim=new T.DirectionalLight(0x85dcff,5.35);
    rim.position.set(1.8,2,-3);
    sc.add(sun,rim,new T.HemisphereLight(0xe3f7ff,0x9c7071,1.04));
    this.resources=[];
    this.lacquer=inlay();
    this.resources.push(this.lacquer);
    const deck=new T.MeshStandardMaterial({map:this.lacquer,metalness:.44,roughness:.32});
    const gold=new T.MeshStandardMaterial({color:0xf0cb85,metalness:.65,roughness:.3});
    const floor=this.add(new T.CircleGeometry(3.15,96).rotateX(-Math.PI/2),deck);
    this.court=new Court(this,floor);
    this.add(new T.CylinderGeometry(3.14,3.05,.15,96,1,true),gold).position.y=-.08;
    const gems=new T.MeshBasicMaterial({color:0x65ead8});
    this.add(new T.TorusGeometry(3.02,.012,6,96).rotateX(-Math.PI/2),gems);
    const dust=new T.BufferGeometry(), points=[];
    for(let i=0;i<140;i++)points.push(Math.sin(i*5.91)*3.55, (i*.531)%3.8, -2+Math.cos(i*7.33)*2.1);
    dust.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const mat=new T.PointsMaterial({color:0xffe4a9,size:.013,blending:T.AdditiveBlending,transparent:true,opacity:.72,depthWrite:false});
    this.dust=new T.Points(dust,mat); sc.add(this.dust);this.resources.push(dust,mat);
  }
  add(geometry,mat){
    const m=new T.Mesh(geometry,mat);this.sc.add(m);this.resources.push(geometry,mat);return m;
  }
  shade(pos){
    const sh=this.add(new T.PlaneGeometry(1.45,.92).rotateX(-Math.PI/2),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.003,.012,.017,.89*pow(1.-smoothstep(.035,1.,length(q)),1.25));}'
    }));
    sh.position.copy(pos);sh.position.y+=.007;
  }
  frame(dt,{x=0,y=1.56,d=5,aim=.67,offset=0}={}){
    const s=this.stage, c=this.cam;
    this.time+=dt;
    c.aspect=s.cam.aspect;
    c.position.set(x,y,d * Math.max(1,1.4/c.aspect));
    c.lookAt(offset,aim,0);c.updateProjectionMatrix();c.updateMatrixWorld();
    this.dust.rotation.y=this.time*.042;
    this.dust.position.y=Math.sin(this.time*.34)*.16;
    const w=Math.min(1,c.aspect*9/16), h=Math.min(1,16/9/c.aspect);
    moon.repeat.set(w,h);moon.offset.set((1-w)*.5,(1-h)*.36);
    shared.time.value=this.time;
    const u=s.pipe.u, save=this.saved??(this.saved={});
    for(const key of ['exposure','bloom','contrast','sat','fowOn','haze','dead','flash']) save[key]=u[key].value;
    u.exposure.value=.94*settings.exposure; u.bloom.value=.245;u.contrast.value=1.06;u.sat.value=1.07;
    u.dead.value=u.flash.value=u.haze.value=u.fowOn.value=0;
    s.r.info.reset();
    this.sun.castShadow=settings.gfx.shadow>0;
    s.r.shadowMap.autoUpdate=false;
    s.r.shadowMap.needsUpdate=this.sun.castShadow;
    this.court.reflect(x,aim,offset);
    try {s.pipe.render(this.sc,c);} finally { for (const key in save)u[key].value=save[key]; }
    s.stat.calls=s.r.info.render.calls;s.stat.tris=s.r.info.render.triangles;

  }
  dispose(){ this.court.dispose();this.sun.shadow.dispose();this.stage.r.shadowMap.needsUpdate=true;for(const item of new Set(this.resources)) item.dispose(); this.sc.clear(); this.stage.showcase(false); }
}
