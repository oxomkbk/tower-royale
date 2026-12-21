/** Painted plant sprays. Each fan is carried on folded strips with a fixed
 * root and a curved tip. A single instance draws the whole tussock. */
import * as T from 'three';
import { Rand } from './noise.js';

export function sprayTexture(kind) {
  const reed = kind === 'reed', cane = kind === 'cane';
  const c = document.createElement('canvas');
  c.width = 384; c.height = reed ? 512 : 320;
  const g = c.getContext('2d'), R = new Rand(reed ? 931 : cane ? 434 : 627);
  const h = c.height;
  const blade = (x,y,X,Y,bow,w,tone) => {
    const mid = (x+X)*.5, height = Math.min(y,Y) - bow;
    const gradient = g.createLinearGradient(x,y,X,Y);
    gradient.addColorStop(0, '#364c51');
    gradient.addColorStop(.58, tone);
    gradient.addColorStop(1, reed ? '#f4e58d' : '#cfe68d');
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo(mid-w,height-w, X,Y);
    g.quadraticCurveTo(mid+w,height+w, x,y);
    g.fillStyle = gradient; g.fill();
    g.strokeStyle = '#dff59a80'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x,y);
    g.quadraticCurveTo(mid,height,X,Y);
    g.stroke();
  };
  const tones = ['#78a775','#99b568','#659683','#9ebe7e','#aabb6c'];
  if (cane) {
    // Curved twigs carry alternating pendant leaves. The main stem passes
    // through the centre so its attachment holds at any viewing angle.
    for(let j=0;j<6;j++){
      const s = j%2 ? -1 : 1, dy = (j/2-1)*62;
      const x = 192+s*R.r(96,138), y = 117+dy;
      g.strokeStyle='#637a3d'; g.lineWidth=3.2; g.beginPath();
      g.moveTo(192,160);g.quadraticCurveTo(192+s*92, 89+dy, x,y);g.stroke();
      for(let i=0;i<10;i++){
        const t = (i+1)*.095, X = 192+(x-192)*t, Y = 160+(y-160)*t-38*t*(1-t);
        blade(X,Y, X+s*R.r(-35,52),Y+R.r(41,108),R.r(-16,32),R.r(9,19),R.pick(tones));
      }
    }
  } else {
    for (let i=0;i<(reed?24:35);i++){
      const dx = R.r(-1,1), x = 192+dx*104;
      const X = 192+dx*148+R.r(-42,42), Y=h*R.r(.14,.6)+Math.abs(dx)*h*.18;
      blade(x,h+14,X,Y,R.r(5,40),R.r(13,28),R.pick(tones));
    }
    if (reed) {
      for(let j=0;j<2;j++){
        const x = R.r(67,307), y=R.r(96,135);
        g.beginPath();g.moveTo(192,h);g.quadraticCurveTo(x,y+80,x,y-55);
        g.strokeStyle='#97a862';g.lineWidth=3;g.stroke();
        for(let k=0;k<24;k++){
          const d=y-2.5*k;
          blade(x,d,x+(k%2?-1:1)*R.r(5,16),d-R.r(15,31),8,9,'#f5d295');
        }
      }
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function sprayMesh(reed) {
  const R = new Rand(178), p=[], n=[], uv=[], index=[], color=[];
  const count = reed ? 8 : 4;
  for(let i=0;i<count;i++){
    const a=i*2.4, c=Math.cos(a), s=Math.sin(a);
    const spread=reed ? .37 : .18, r=spread*Math.sqrt(i/count);
    const height=(reed?1.94:.54)*R.r(.75,1.22), width=reed ? .68 : .49;
    const base=p.length/3;
    for(const t of [0,.56,1]){
      const d = r+height*t*t*R.r(.22,.42);
      for(const v of [-1,1]){
        const b=v*width*(.6+.4*t);
        p.push(c*d-s*b,height*t-.04,s*d+c*b);
        n.push(c*.45-s*v*.18,.88,s*.45+c*v*.18);
        uv.push(v*.5+.5,t);
        color.push(.28+t*.85,.47+t*.58,.72+t*.28);
      }
    }
    for(const k of [base,base+2]) index.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  const geom=new T.BufferGeometry();
  for(const [name,values] of Object.entries({position:p,normal:n,uv,color})){
    geom.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3));
  }
  geom.setIndex(index);
  return geom;
}
