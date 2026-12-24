import * as T from 'three';

export function standardGeometry(){
  const verts=[],tex=[],parts=[],idx=[];
  function add(x,y,z,u,v,part){
    verts.push(x,y,z);tex.push(u,v);parts.push(part);
    return parts.length-1;
  }
  function quilt(cols,rows,insert){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const n=parts.length;
      insert(i/cols,j/rows);
      if(i&&j)idx.push(n-cols-2,n-1,n,n,n-cols-1,n-cols-2);
    }
  }
  function spindle(section,across=false,ox=0,oy=0,part=-1){
    quilt(8,section.length-1,(s,t)=>{
      const [y,r]=section[Math.round(t*(section.length-1))],a=6.283185*s;
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      add(ox+(across?y:x),oy+(across?x:y),z,0,0,part);
    });
  }
  spindle([[-.08,.079],[.15,.059],[2.97,.039]],false,0,0,-2);
  spindle([[-.06,.13],[.14,.099],[.24,.052],[.31,.093],[.35,.037]]);
  spindle([[2.63,.037],[2.72,.095],[2.84,.054],[2.95,.134],[3.27,0]]);
  spindle([[-.96,0],[-.84,.081],[-.77,.042],[.77,.042],[.84,.081],[.96,0]],true,0,2.74);
  quilt(12,18,(u,v)=>add((u-.5)*1.16,2.71-v*(2.22-.75*Math.abs(u-.5)),.101,u,v,0));
  for(const side of [-1,1]){
    quilt(3,14,(u,v)=>add(side*(.623+.127*u+.083*v),2.7-v*(1.64+.31*u),.09,u,v,1));
    for(const x of [.52,.68])spindle([[-.05,.067],[.05,.067]],true,x*side,2.74);
    // The gold corner weights share the silk's displacement at the hem.
    quilt(5,4,(s,t)=>{
      const r=[.012,.048,.015,.032,0][Math.round(t*4)],a=6.283185*s;
      add(.58*side+r*Math.cos(a),.865-.278*t,.101+r*Math.sin(a),0,1,2);
    });
  }
  for(let bird=3;bird<6;bird++){
    const nose=add(-.27,0,.007,.9,0,bird),back=add(.22,.012,.005,.6,0,bird);
    const ridge=add(0,.071,0,1,0,bird);
    for(const side of [-1,1]){
      const tip=add(.14,.07,.53*side,.81,1,bird);
      const fold=add(.04,-.03,.16*side,.05,.29,bird);
      const tail=add(.51,.028,.17*side,.98,.15,bird);
      idx.push(nose,tip,fold,fold,tip,back,nose,fold,ridge,ridge,fold,tail,ridge,tail,back);
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('part',new T.Float32BufferAttribute(parts,1));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
