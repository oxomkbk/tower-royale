/** The renderer tests one bounding sphere for a whole instanced grove.
 * Its empty upper half intersects the camera long after the last blade of
 * grass leaves the screen. Use the actual bounds of the planted cells.
 * Expand along the light ray to keep offscreen shadow casters visible. */
import * as T from 'three';

export class GardenVisibility {
  constructor(...groups){
    this.cells=[];
    this.hidden=[];
    this.frustum=new T.Frustum();
    this.clip=new T.Matrix4();
    this.offset=new T.Vector3();
    this.swept=new T.Box3();
    this.endpoint=new T.Box3();
    for(const group of groups){
      group.updateWorldMatrix(true,true);
      group.traverse(o=>{
        if(!o.isMesh)return;
        let b;
        if(o.isInstancedMesh){
          o.computeBoundingBox();
          b=o.boundingBox.clone();
        }else if(o.geometry.userData.cellBounds){
          b=o.geometry.userData.cellBounds.clone();
        }else return;
        b.applyMatrix4(o.matrixWorld).expandByScalar(.57);
        this.cells.push({o,b});
      });
    }
  }
  before(camera,sun,shadows){
    const f=this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {o,b} of this.cells){
      if(!o.visible || f.intersectsBox(b))continue;
      if(shadows && o.castShadow){
        this.offset.copy(sun).multiplyScalar(-Math.max(0,b.max.y+2)/Math.max(.2,sun.y));
        this.swept.copy(b).union(this.endpoint.copy(b).translate(this.offset));
        if(f.intersectsBox(this.swept))continue;
      }
      o.visible=false;
      this.hidden.push(o);
    }
  }
  after(){
    for(const o of this.hidden)o.visible=true;
    this.hidden.length=0;
  }
}
