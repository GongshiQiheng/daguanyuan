import {Mesh,type Object3D,type WebGLRenderer} from 'three';
import {finishHead,type finishActor} from './actorFinish';
import {rigOf,type Rig} from './rig';
import {viewResources} from './viewResources';
import type {Performance} from './stagePlan';
import type {Lens} from './staging';

// Stay with one face throughout a two-shot, even if the order of the
// speaking parts changes. Never add a character to an empty reverse angle.
export function actorFocus(p:Performance,lens:Lens='director'){
  if(p.detail||lens==='wide'||p.visible.length>3||!p.visible.length)return;
  if(lens==='portrait'&&!p.side&&p.set!=='gate'&&p.set!=='pavilion'&&p.set!=='bamboo')
    return p.visible[0].id;
  switch(p.scene.id){
    case 'original80.026.closed-door':case 'original80.034.revisit':return 'daiyu';
    case 'original80.027.butterflies':return 'baochai';
    case 'original80.027.burial':case 'original80.034.entrusted':return 'baoyu';
    case 'original80.037.poetry-club':
      if(p.beat.id==='transcribe'||p.beat.id.startsWith('if-rhyme-'))return 'baochai';
      if(p.beat.id==='finish'||p.beat.id.startsWith('if-quatrain'))return 'daiyu';
  }
}

// Sample the renderer after the base scene has had time to draw. The
// optional surfaces add at most 49k triangles and one larger morph texture.
// No WebGL readbacks or per-frame changes of detail.
export function headRoom(gl:Pick<WebGLRenderer,'info'|'capabilities'>,memory?:number){
  return (!memory||memory>4)&&gl.capabilities.maxTextureSize>=4096&&
    gl.info.render.triangles<1_500_000&&gl.info.memory.textures<512;
}

export type ActorView={
  id:string;source:Object3D;model:Object3D;rig:Rig;finish:ReturnType<typeof finishActor>;
};

/** Swap only the private cranium. Keep the neck joint, camera target,
 * cloth skeleton, hands, contact poses, all prop links and their buffers.
 * The original actor stays ready for a synchronous return to a wide shot. */
export function mountActorHead({id,source,model,rig,finish}:ActorView,packet:Object3D){
  const name=id+'_cranium';
  const original=rig.head.getObjectByName(name),head=source.getObjectByName(name)?.clone();
  if(!head||original?.parent!==rig.head)return;
  for(const suffix of ['face','cranium_Combed_dark_hair']){
    const key=id+'_'+suffix,part=head.getObjectByName(key),high=packet.getObjectByName(key);
    if(!(part instanceof Mesh)||!(high instanceof Mesh)||!high.geometry.index||
      !high.geometry.attributes.position||!high.geometry.attributes.normal||!high.geometry.attributes.color||
      JSON.stringify(part.morphTargetDictionary)!==JSON.stringify(high.morphTargetDictionary))return;
    part.geometry=high.geometry;
  }
  const handles=viewResources();
  const old=rigOf(original,id,(rig.face as Mesh).castShadow);
  let detail:ReturnType<typeof finishHead>;
  try{
    handles.prepare(head,model);
    detail=finishHead(head,id);
  }catch(error){
    handles.dispose();
    throw error;
  }
  const next=rigOf(head,id,(rig.face as Mesh).castShadow);
  rig.head.remove(original).add(head);
  Object.assign(rig,next);
  const reset=finish.showHead(detail);
  return ()=>{
    reset();
    rig.head.remove(head).add(original);
    Object.assign(rig,old);
    detail.dispose();
    handles.dispose();
  };
}
