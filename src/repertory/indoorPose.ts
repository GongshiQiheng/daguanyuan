import {Euler,Mesh,Quaternion,Vector3,type Object3D} from 'three';
import {between,clamp,ease,mix} from './staging';

export const seatDrop=.305;
export type IndoorPose='seated'|'laughSeated'|'laughStep'|'liftLid'|'tipChest';
export function indoorPose(shot:string,id:string):IndoorPose|null{
  if(shot==='original80.040.granny-banquet/laugh'){
    if(id==='daiyu')return 'laughSeated';
    if(id==='baoyu')return 'laughStep';
    if(id==='xiangyun'||id==='jiamu')return 'seated';
  }
  if(shot==='original80.074.search-chest/open'){
    if(id==='xiren')return 'liftLid';
    if(id==='wangxifeng')return 'seated';
  }
  if(shot==='original80.074.search-chest/empty'&&id==='qingwen')return 'tipChest';
  return null;
}
export function indoorStep(mode:string|null){
  return mode==='laughStep'||mode==='liftLid'||mode==='tipChest';
}
export function indoor(mode:string|null):mode is IndoorPose{
  return mode==='seated'||mode==='laughSeated'||indoorStep(mode);
}

// Both hands start at the base of the case. Straighten the knees as it
// rolls up, then step into the throw without reaching through the back.
// time, knee drop, forward lean, depth
const tip=[
  [0,.292,.752,-.387],[.055,.489,1.15,-.387],[.221,.384,1.057,-.387],
  [.294,.294,.877,-.387],[.38,.143,.711,-.342],[.495,.045,.395,-.17],
  [.556,.027,.315,-.121],[.795,0,.026,-.121],
];
function chestFrame(t:number){
  let i=0;
  while(i<tip.length-2&&t>tip[i+1][0])i++;
  const a=tip[i],b=tip[i+1],f=ease(t,a[0],b[0]);
  const drop=mix(a[1],b[1],f),lean=mix(a[2],b[2],f);
  return {i,f,drop,lean,z:mix(a[3],b[3],f),height:.696*(1-Math.cos(lean)),depth:-.696*Math.sin(lean)};
}
export const chestStep=(t:number)=>chestFrame(t).z;
export function indoorFrame(mode:IndoorPose,t:number){
  if(mode==='tipChest')return chestFrame(t);
  const f=mode==='laughStep'?ease(t,.13,.8):mode==='laughSeated'?between(t,.08,.96,.24):
    mode==='liftLid'?between(t,0,.97,.21):0;
  const drop=mode==='laughStep'?.18*f:mode==='liftLid'?.22:seatDrop;
  const lean=f*(mode==='laughSeated'?.221:mode==='liftLid'?.137:0);
  return {lean,drop,height:0,depth:0,i:0,f};
}

// The lower robe of the fitted Ming outfits shares the bodice draw. Fold
// lining, embroidery and front panels in the same metric frame, leaving
// the upper jacket in place so the hands stay on the prop.
export function prepareIndoorFolds(model:Object3D,id:string,mode:IndoorPose){
  const folded:Mesh[]=[];
  const seated=!indoorStep(mode),fixedSeat=mode==='seated';
  const keys=mode==='tipChest'?tip.map(([t])=>chestFrame(t)):fixedSeat?[indoorFrame(mode,0)]:
    [indoorFrame(mode,0),indoorFrame(mode,mode==='laughStep'?1:.4)];
  model.updateMatrixWorld(true);
  const scale=model.getObjectByName(id+'_body')!.getWorldScale(new Vector3()).y;
  model.traverse(o=>{
    if(!(o instanceof Mesh)||o.morphTargetInfluences)return;
    const skirt=o.parent?.name===id+'_skirt';
    const panel=(id==='daiyu'||id==='wangxifeng')&&(o.name===id+'_body_Woven_silk'||o.name.startsWith(id+'_ming_11_front'));
    if(!skirt&&!panel)return;
    const geometry=o.geometry.clone(),position=geometry.getAttribute('position');
    const inverse=o.matrixWorld.clone().invert(),point=new Vector3(),local=new Vector3();
    let hem=Infinity,seam=0;
    if(mode==='tipChest')for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      hem=Math.min(hem,point.y);seam=Math.max(seam,point.y);
    }
    const shapes=keys.map(({drop,lean,height,depth})=>{
      const undo=new Quaternion().setFromEuler(new Euler(lean,0,mode==='laughStep'?drop*.74:0,'YXZ')).invert();
      const c=Math.cos(lean),s=Math.sin(lean),strength=clamp(drop/.489);
      // A still sitter has just one key, always at full weight. Bake it
      // into this instance's clone to reuse the standing shader without
      // allocating a morph texture for each piece of the robe.
      const target=fixedSeat?position:position.clone();
      for(let i=0;i<position.count;i++){
        local.fromBufferAttribute(position,i);
        point.copy(local).applyMatrix4(o.matrixWorld);
        const weight=mode==='tipChest'?1:1-ease(point.y,.325,.845);
        if(!weight){if(!fixedSeat)target.setXYZ(i,0,0,0);continue}
        const knee=ease(point.z,-.12,.102);
        if(mode==='tipChest'){
          // At the deepest bend the waist is only a handspan above the
          // floor. Distribute each pleat between hem and waist so that
          // the middle row cannot turn inside out as her knees rise.
          const u=clamp((point.y-hem)/(seam-hem)),fold=strength*Math.sin(Math.PI*u);
          const edge=point.z+drop*(.264*knee-.054);
          point.y=mix(hem-.043*strength+drop-height*scale,seam*c-point.z*s,u)+.009*fold;
          point.z=mix(edge-depth*scale,seam*s+point.z*c,u**(1+1.35*strength))+
            fold*(.061*knee-.084*(1-knee));
        }else{
          point.y+=drop;
          point.z+=seated?(id==='xiangyun'?.05+.105*knee:.09+.196*knee):drop*(.40*knee-.083);
        }
        point.applyQuaternion(undo).applyMatrix4(inverse).sub(local).multiplyScalar(weight);
        // Match the old Float32 morph offset before adding the base.
        if(fixedSeat)point.set(Math.fround(point.x),Math.fround(point.y),Math.fround(point.z)).add(local);
        target.setXYZ(i,point.x,point.y,point.z);
      }
      return target;
    });
    if(!fixedSeat){
      geometry.morphTargetsRelative=true;
      geometry.morphAttributes.position=shapes;
    }
    geometry.computeBoundingSphere();geometry.computeBoundingBox();
    o.geometry=geometry;
    if(!fixedSeat)o.updateMorphTargets();
    folded.push(o);
  });
  return {
    update(_beat:string,t:number){
      if(fixedSeat)return;
      const {i,f}=indoorFrame(mode,t);
      for(const m of folded){
        const w=m.morphTargetInfluences!;
        w.fill(0);w[i]=1-f;
        if(f>0)w[i+1]=f;
      }
    },
    dispose(){for(const m of folded)m.geometry.dispose()},
  };
}
