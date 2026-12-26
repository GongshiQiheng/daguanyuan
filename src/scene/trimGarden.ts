import {Box3,BufferGeometry,Mesh,Vector3,type Object3D} from 'three';

// Several planted borders predate the final positions of the study walls.
// Discard only ground-level triangles inside the measured floor rectangle,
// before the renderer uploads the decoded courtyard for the first time.
// The Blender collection, potted plants and elevated foliage are untouched.
const halls=new Set(['yihongyuan','qiushuangzhai','hengwuyuan']);
const trimmed=new WeakSet<BufferGeometry>();
export function trimGarden(root:Object3D,placeId:string){
  if(!halls.has(placeId))return;
  root.updateMatrixWorld(true);
  let room:Box3|undefined;
  const beds:Mesh<BufferGeometry>[]=[];
  root.traverse(object=>{
    if(!(object instanceof Mesh))return;
    if(object.name.endsWith('_floorwood')){
      const g:BufferGeometry=object.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      room=g.boundingBox?.clone().applyMatrix4(object.matrixWorld);
    }
    if(/_focal_(?:leaf(?:dark)?|moss|bark)(?:_?\d+)?$|_plants$/.test(object.name))beds.push(object);
  });
  // Yihongyuan's detailed border may mount separately from the building.
  // Its GLB carries the bounds of the same floor in courtyard coordinates.
  const floor=root.userData.trimFloor;
  if(!room&&floor&&placeId==='yihongyuan'){
    room=new Box3(new Vector3().fromArray(floor.min),new Vector3().fromArray(floor.max)).applyMatrix4(root.matrixWorld);
  }
  if(!room)return;
  for(const bed of beds){
    const g=bed.geometry,index=g.index,p=g.getAttribute('position');
    if(!index||!p||trimmed.has(g)||g.groups.length)continue;
    const {min,max}=room;
    const point=new Vector3(),kept:number[]=[];
    const inside=(i:number)=>{
      point.fromBufferAttribute(p,i).applyMatrix4(bed.matrixWorld);
      return point.y<max.y+.61&&point.x>min.x&&point.x<max.x&&point.z>min.z&&point.z<max.z;
    };
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2);
      if(!inside(a)&&!inside(b)&&!inside(c))kept.push(a,b,c);
    }
    if(kept.length!==index.count)g.setIndex(kept);
    trimmed.add(g);
  }
}
