/** Canopy sprays painted once, with connected twigs, venation, cupped
 * petals, stamens and small buds. All colour stops are in sRGB. */
import * as T from 'three';
import { Rand, smooth } from './noise.js';
import { pbr } from './assets.js';
import { occlude } from './occlude.js';

export function leafTexture(kind) {
  const bloom = kind === 'sakura', pine = kind === 'pine';
  const R = new Rand(pine ? 73 : bloom ? 55 : 67);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = bloom ? 1024 : 768;
  const g = canvas.getContext('2d');
  g.translate(canvas.width / 2, canvas.height / 2);
  g.scale(canvas.width / 512, canvas.width / 512);
  const line=(x,y,u,v,w,color)=>{
    g.strokeStyle=color;g.lineWidth=w;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  };
  const leaf=(x,y,a,l,w)=>{
    g.save();g.translate(x,y);g.rotate(a);
    const fill=g.createLinearGradient(0,-w*.5,0,w*.6);
    fill.addColorStop(0,bloom?'#e6bc86':'#d9e693');
    fill.addColorStop(.48,bloom?'#a78965':'#99c686');
    fill.addColorStop(.5,bloom?'#74595a':'#548275');
    fill.addColorStop(1,bloom?'#ccb581':'#acd484');
    g.fillStyle=fill;g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(l*.29,-w,l*.51,-w*.47,l,-w*.19);
    g.bezierCurveTo(l*.6,w*.68,l*.29,w*.74,0,0);g.fill();
    line(0,0,l*.87,-w*.1,.72,'#f8ffa3bd');
    if(!pine)for(let i=0;i<4;i++){
      const p=.15+i*.14;
      for(const s of [-1,1])line(p*l,-p*w*.1,(p+.19)*l,w*(.36*s-.05),.55,'#efecbb80');
    }
    g.restore();
  };
  function flower(x,y,r) {
    g.save();g.translate(x,y);g.rotate(R.r(0,6.28));
    g.scale(r,r*R.r(.58,1));
    const f=g.createRadialGradient(.08,.02,0,0,0,1.2);
    f.addColorStop(0,'#af275b');f.addColorStop(.3,'#f980a9');
    f.addColorStop(.67,R.pick(['#ffc2d9','#ffe0da','#ffcee4']));
    f.addColorStop(.96,'#fff9ec');f.addColorStop(1,'#ffe2e8');
    for(let i=0;i<5;i++){
      g.rotate(1.2566);g.fillStyle=f;
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(.69,-.84,1.46,-.36,1.04,0);
      g.bezierCurveTo(1.39,.43,.5,.71,0,0);
      g.fill();
      line(.1,0,.91,.04,.024,'#fff2ea98');
      line(.17,0,.75,-.2,.019,'#d8448080');
      line(.16,0,.78,.21,.015,'#db729188');
      line(0,0,.33,.05,.034,'#fffbc7');
      g.fillStyle='#fff09e';g.beginPath();g.arc(.33,.05,.065,0,6.284);g.fill();
    }
    g.restore();
  }
  for(let i=0;i<(pine?23:16);i++){
    const a=i*2.4+R.r(-.16,.16),l=R.r(126,pine?212:198);
    g.save();g.rotate(a);g.globalAlpha=1;
    const k=R.r(-.2,.2);
    line(0,0,l,l*k,2.7,pine?'#574a45':'#754953');
    for(let j=0;j<(pine?22:9);j++){
      const t=(j+1)/ (pine?23:10),x=t*l,y=k*x;
      for(const s of [-1,1]){
        const dir=s*R.r(.4,1.43);
        if(!bloom || R.n()<.27)
          leaf(x,y,dir,pine?R.r(17,37):R.r(36,57),pine?R.r(4.1,8.7):R.r(21,30));
      }
      if(!bloom)continue;
      const u=x+R.r(-7,24),v=y+R.r(-42,42);
      line(x,y,u,v,1.65,'#b96a74');
      flower(u,v,R.r(10.5,24.5));
      if(R.n()<.55)flower(x,y,R.r(8,17));
      if(j===8)flower(x+12,y,10);
    }
    g.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace; texture.anisotropy=4;
  return texture;
}

// Keep bark grain parallel to the limb. Crease the silhouette around
// buttresses, blend normals at the cylindrical seam and stain the root.
export function woodGeometry(g, index) {
  const {position:p,uv}=g.attributes;
  const {radialSegments:n,tubularSegments:m,path,radius}=g.parameters;
  const col=[],len=path.getLength();
  for(let i=0;i<=m;i++){
    const t=i/m,mid=path.getPointAt(t);
    for(let j=0;j<=n;j++){
      const v=i*(n+1)+j,a=(j%n)*2*Math.PI/n;
      const y=p.getY(v),flute=Math.cos(4*a+t*2)+.6*Math.sin(3*a-t*3+index);
      const root=1-smooth(.05,.95,y);
      const size=1+flute*(.048+root*.095)+root*.26;
      p.setXYZ(v,mid.x+(p.getX(v)-mid.x)*size,mid.y+(y-mid.y)*size,mid.z+(p.getZ(v)-mid.z)*size);
      const light=(.83+.13*flute)*(1-.37*root);
      col.push(light*(1-root*.37),light*(1+.47*root),light*(1+.24*root));
      uv.setXY(v,j/n+index*.141,(1-t)*len/Math.max(.65,radius*6.28)+index*.227);
    }
  }
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  const normal=g.attributes.normal,avg=new T.Vector3(),b=new T.Vector3();
  for(let i=0;i<=m;i++){
    const v=i*(n+1);
    avg.fromBufferAttribute(normal,v).add(b.fromBufferAttribute(normal,v+n)).normalize();
    normal.setXYZ(v,avg.x,avg.y,avg.z);
    normal.setXYZ(v+n,avg.x,avg.y,avg.z);
  }
  return g;
}

export function barkMaterial() {
  const mat=pbr('bark',{vertexColors:true,color:0xddc8b6,ns:1.15});
  const base=mat.onBeforeCompile;
  mat.onBeforeCompile=(s,r)=>{
    base.call(mat,s,r);
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float tufts = texture2D(map, vMapUv*2. + .41).g;
      float moss = smoothstep(.28,.58,tufts + (vColor.g-vColor.r)*.73);
      diffuseColor.rgb = mix(diffuseColor.rgb,
        vec3(.153,.31,.093)*(.19+1.45*tufts), moss*.8);
    `);
  };
  return occlude(mat,'rootBark');
}
