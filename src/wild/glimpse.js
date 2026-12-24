import {Vector3} from 'three';
import {el,btn,add} from '../ui/dom.js';
import {sigil} from './court.js';

// A single still rendered on demand by the active game's camera pipeline.
// The controls orbit a private camera and never step the actors or the arena.
export function glimpse(g){
  const stage=g.st,pilot=g.pilot,hero=g.sim.me;
  const optic=stage.cam.clone();
  const pivot=new Vector3(hero.x,hero.y+1.4,hero.z),up=new Vector3(0,1,0);
  const initial=optic.position.clone().sub(pivot);
  const aim=optic.getWorldDirection(new Vector3());
  const initialDistance=pilot.range;
  const frame=el('div','wrScout');
  const canvas=el('canvas','', '',{width:600,height:600,'aria-label':'当前战场镜头预览，左右拖动可试转向'});
  const clear=btn(sigil('replay'),'wrCentre',()=>{spin=0;redraw()},'预览视角复位');
  const value=el('span','wrReadout');
  const note=el('span','wrDrag','左右拖动试转向');
  add(frame,canvas,el('i','wrCorner'),value,note,clear);
  let spin=0,pointer,scheduled=0,drawn=-Infinity,details=false;
  const context=canvas.getContext('2d',{alpha:false});
  const focused=()=>g.phase==='pause'&&frame.isConnected&&!!frame.offsetWidth&&!stage.lost;
  function redraw(){
    if(!scheduled)scheduled=requestAnimationFrame(paint);
  }
  function paint(now){
    scheduled=0;
    if(!focused())return;
    // No continuous second scene. Limit GPU copies during a long pointer drag.
    if(now-drawn<58){redraw();return}
    drawn=now;
    optic.position.copy(initial).addScaledVector(aim,initialDistance-pilot.range)
      .applyAxisAngle(up,spin).add(pivot);
    optic.quaternion.copy(stage.cam.quaternion);
    optic.rotateOnWorldAxis(up,spin);
    optic.aspect=stage.cam.aspect;
    optic.updateProjectionMatrix();optic.updateMatrixWorld();
    const world=stage.world;
    world.visibility.before(optic,world.sunDir,world.sun.castShadow);
    try{
      stage.pipe.render(stage.scene,optic);
      const source=stage.canvas,w=source.width,h=source.height;
      // Keep vertical framing identical to gameplay. Crop the sides for the square port.
      const side=Math.min(w,h);
      context.drawImage(source,(w-side)*.5,(h-side)*.5,side,side,0,0,600,600);
      value.textContent=details?w+' × '+h:pilot.range.toFixed(1)+' 米';
    }finally{world.visibility.after()}
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointer=e.clientX;
  };
  canvas.onpointermove=e=>{
    if(pointer==null||!canvas.hasPointerCapture(e.pointerId))return;
    const gain=(e.pointerType==='mouse'?.00255:2.55/innerHeight)*pilot.follow.options.sensitivity*.01;
    spin=Math.min(.85,Math.max(-.85,spin-(e.clientX-pointer)*gain));
    pointer=e.clientX;redraw();
  };
  canvas.onlostpointercapture=()=>{pointer=null};
  return {
    attach(pane,quality){
      if(!pane)return;
      details=quality;
      frame.classList.toggle('wrQuality',quality);
      pane.classList.add('wrWide');
      pane.querySelector('header').after(frame);
      redraw();
    },
    redraw,
    reset(){spin=0;redraw()}
  };
}
