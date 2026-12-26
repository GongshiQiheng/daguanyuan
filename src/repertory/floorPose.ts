import * as THREE from 'three';
import {bow} from './blocking';
import {between,clamp,ease,mix} from './staging';
import {prepareGroundFolds} from './trouserFolds';
import {mossShot,slipCursor,slipKeys} from './mossSlip';
import {moonPoem,stoneCursor,stoneKeys} from './craneFlight';
import {indoor,indoorFrame,indoorPose,prepareIndoorFolds,type IndoorPose} from './indoorPose';
import type {Performance} from './director';
import type {Rig} from './rig';

export type FloorPose='trace'|'bow'|'retrieve'|'prayer'|'rise'|'rescue'|'support'|'salute'|'sacrifice'|'hang'|'squat'|'net'|'plead'|'appeal'|'trip'|'slip'|'stone'|IndoorPose;
type Key={drop:number;lean:number};

export function floorPose(p:Performance,id:string):FloorPose|null{
  if(p.scene.id==='thread.077.visit')return 'seated';
  const interior=indoorPose(p.id,id);
  if(interior)return interior;
  if(p.id===mossShot&&id==='liulaolao')return 'slip';
  if(p.scene.id===moonPoem&&p.beat.id==='water'&&id==='xiangyun')return 'stone';
  if(p.id==='cheng120.081.revisit/catch'&&id==='daishu')return 'net';
  if(p.id==='original80.058.revisit/moment'&&id==='ouguan')return 'squat';
  if(p.id==='original80.067.questioning/moment'&&id==='xinger')return 'plead';
  if(p.id==='original80.074.confirmation/moment'&&id==='ruhua')return 'appeal';
  if(p.id==='cheng120.101.revisit/moment'&&id==='wangxifeng')return 'trip';
  if(p.id==='original80.078.requiem/hang'&&id==='baoyu')return 'hang';
  if(p.id==='original80.078.revisit/libation'&&id==='baoyu')return 'sacrifice';
  if(p.scene.id==='cheng120.097.revisit'&&id==='zijuan')return 'support';
  if(p.scene.id==='cheng120.097.revisit'&&p.beat.id==='remains'&&id==='xueyan')return 'rescue';
  if(p.scene.id==='original80.066.revisit'&&id==='liuxianglian'){
    if(p.beat.id==='moment')return 'rise';
    if(p.beat.id==='salute')return 'salute';
  }
  if(p.scene.id==='cheng120.087.revisit'&&id==='miaoyu')return 'rise';
  if(p.set==='roses'&&id==='lingguan')return 'trace';
  if(p.scene.id==='original80.074.pouch'&&id==='wangxifeng')return 'retrieve';
  if(p.scene.id==='original80.043.revisit'&&id==='mingyan')return 'prayer';
  if(p.set==='boat'&&p.beat.id==='bows'&&id==='baoyu')return 'bow';
  return null;
}

// Undo the waist hinge after footwork restores the legs. Keep both shoes
// planted under a crouching actor, or ahead of the stool for a sitter.
export function plantFoldedFeet(rig:Rig,drop:number,forward=0){
  const inverse=rig.body.quaternion.clone().invert();
  const scale=rig.body.parent?.scale.y??1;
  for(const leg of [rig.leftLeg,rig.rightLeg]){
    if(!leg)continue;
    leg.position.y+=drop/scale;
    leg.position.z+=forward/scale;
    leg.position.sub(rig.body.position).applyQuaternion(inverse);
    leg.quaternion.copy(inverse);
  }
}

// Hinge the torso, keeping the feet and lower edge of the robe near the floor.
// Both rising from the final bow and lifting the hairpin follow this path.
const hinges={stone:.637,slip:.658,net:.401,squat:.36,plead:.74,appeal:.734,trip:.58,trace:.327,bow:.74,salute:.74,prayer:.737,retrieve:.534,rise:.74,hang:.738,sacrifice:.723,rescue:.681,support:.695};
const trace:Key[]=[{drop:.541,lean:.59},{drop:.501,lean:.167}];
const pickup:Key[]=[{drop:0,lean:.006},{drop:.291,lean:.254},{drop:.557,lean:.779}];
const bows:Key[]=[{drop:0,lean:0},{drop:.469,lean:.102},
  {drop:.473,lean:.441},{drop:.482,lean:.78},{drop:.496,lean:1.119}];
const rise:Key[]=[{drop:.305,lean:.012},{drop:.184,lean:.179},{drop:0,lean:0}];
const rescue:Key[]=[{drop:0,lean:0},{drop:.146,lean:.287},{drop:.332,lean:.478}];
const support:Key[]=[{drop:0,lean:.051},{drop:.117,lean:.22},{drop:.143,lean:.321}];
const sacrifice:Key[]=[{drop:0,lean:0},{drop:.157,lean:.186},{drop:.242,lean:.285}];
const hang:Key[]=[{drop:0,lean:0},{drop:.053,lean:.347}];
const squat:Key[]=[{drop:.516,lean:.28},{drop:.504,lean:.18}];
const stumble:Key[]=[{drop:0,lean:0},{drop:.092,lean:.324},{drop:.457,lean:.622},{drop:.524,lean:.816}];
const net:Key[]=[{drop:0,lean:0},{drop:.307,lean:.453},{drop:.575,lean:.832}];
const poses={stone:stoneKeys,slip:slipKeys,net,squat,plead:bows,appeal:bows,trip:stumble,hang,sacrifice,salute:bows,support,rescue,trace,rise,bow:bows,prayer:bows,retrieve:pickup};
export function kneeFrame(mode:FloorPose,beat:string,t:number){
  if(indoor(mode))return indoorFrame(mode,t);
  const keys=poses[mode];
  const cursor=mode==='trace'?(beat==='rain'?ease(t,.336,.743):0):
    mode==='slip'?slipCursor(t):
    mode==='stone'?stoneCursor(t):
    mode==='net'?2*ease(t,.553,.79)-.392*ease(t,.836,.98):
    mode==='squat'?ease(t,.621,.881):
    mode==='trip'?ease(t,.228,.325)+2*ease(t,.322,.448)-.72*ease(t,.513,.599)-2.28*ease(t,.642,.81):
    mode==='plead'?ease(t,.378,.492)+3*between(t,.482,.705,.094)+3*between(t,.714,.939,.097):
    mode==='appeal'?ease(t,.649,.786)+.881*between(t,.78,.992,.104):
    mode==='hang'?between(t,.051,.398,.137):
    mode==='sacrifice'?2-ease(t,.334,.48)+ease(t,.746,.874)-2*ease(t,.88,.997):
    mode==='salute'?ease(t,.019,.203)+3*between(t,.199,.686,.154)-ease(t,.717,.909):
    mode==='support'?(beat==='old-cloth'?ease(t,.501,.921):beat==='burn-pages'?1+ease(t,.112,.311):1):
    mode==='rescue'?2*ease(t,.099,.291)-ease(t,.326,.481)-ease(t,.523,.721):
    mode==='rise'?2*ease(t,.586,.705):
    mode==='retrieve'?2*(ease(t,.389,.56)-ease(t,.633,.815)):
    mode==='prayer'?ease(t,.411,.52)+3*Math.sin(3*Math.PI*clamp((t-.52)/.419))**2:
    t>.878 ? 1-ease(t,.878,.98) : ease(t,.003,.091)+3*bow(t);
  const i=Math.max(0,Math.min(keys.length-2,Math.floor(cursor)));
  const f=clamp(cursor-i);
  const drop=mix(keys[i].drop,keys[i+1].drop,f);
  const lean=mix(keys[i].lean,keys[i+1].lean,f);
  const pivot=hinges[mode];
  return {drop,lean,height:pivot*(1-Math.cos(lean)),depth:-pivot*Math.sin(lean),i,f};
}

/** Make a few private fold shapes on the rigid skirt, shoes and, for the
 * last bow, the red mantle. The source glTF and all face shapes stay intact.
 * Interpolate the shapes on the GPU instead of changing vertices per frame. */
export function prepareFolds(model:THREE.Object3D,id:string,mode:FloorPose){
  if(indoor(mode))return prepareIndoorFolds(model,id,mode);
  if(mode==='plead'||mode==='appeal'||mode==='squat'||mode==='net'||mode==='trip'||mode==='slip'||mode==='stone'){
    return prepareGroundFolds(model,id,mode,poses[mode],hinges[mode],(beat,t)=>kneeFrame(mode,beat,t));
  }
  const fold:THREE.Mesh[]=[], keys=poses[mode];
  const pivot=hinges[mode],point=new THREE.Vector3(),local=new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!(o instanceof THREE.Mesh)||o instanceof THREE.SkinnedMesh||o.morphTargetInfluences)return;
    const mantle=mode==='bow'&&o.name===id+'_body_Woven_silk';
    const hem=mantle||o.parent?.name===id+'_skirt';
    if(!hem&&o.parent?.name!==id+'_leftLeg'&&o.parent?.name!==id+'_rightLeg')return;
    const geometry=o.geometry.clone() as THREE.BufferGeometry;
    const position=geometry.getAttribute('position');
    const inverse=o.matrixWorld.clone().invert();
    geometry.morphTargetsRelative=true;
    geometry.morphAttributes.position=keys.map(({drop,lean})=>{
      const deltas=new THREE.Float32BufferAttribute(new Float32Array(position.count*3),3);
      const cos=Math.cos(lean),sin=Math.sin(lean);
      for(let i=0;i<position.count;i++){
        local.fromBufferAttribute(position,i);
        point.copy(local).applyMatrix4(o.matrixWorld);
        const height=point.y;
        const fixed=hem?1-ease(height,.309,.906):1;
        // The front of the skirt folds over the knees, the heels fold back.
        point.y+=drop*(hem?1-ease(height,.054,.91):1);
        const kneeling=mode==='bow'||mode==='salute'||mode==='prayer';
        if(!hem&&kneeling){
          // Pivot the shin around the toes. The heel rises and the shin
          // angles forward under the hem as the knee touches the ground.
          const bend=ease(drop,0,.463)*1.373;
          const toe=mode==='prayer'?.173:.174;
          const ankle=height-.037;
          const above=point.z-toe;
          point.y=drop+.008+.027*Math.cos(bend)+ankle*Math.cos(bend)-above*Math.sin(bend);
          point.z=toe-.307*Math.sin(bend)+ankle*Math.sin(bend)+above*Math.cos(bend);
        }else{
          const knee=hem?(kneeling?-.082:.217)+(kneeling?.473:.191)*ease(point.z,-.1,.143):.044;
          point.z+=drop*knee*fixed;
        }
        const y=point.y-pivot, z=point.z;
        point.y+=fixed*(y*(cos-1)+z*sin);
        point.z+=fixed*(z*(cos-1)-y*sin);
        point.applyMatrix4(inverse).sub(local);
        deltas.setXYZ(i,point.x,point.y,point.z);
      }
      return deltas;
    });
    geometry.computeBoundingSphere();
    o.geometry=geometry;
    o.updateMorphTargets();
    fold.push(o);
  });
  return {
    update(beat:string,t:number){
      const {i,f}=kneeFrame(mode,beat,t);
      for(const mesh of fold){
        const weights=mesh.morphTargetInfluences!;
        weights.fill(0);weights[i]=1-f;weights[i+1]=f;
      }
    },
    dispose(){for(const mesh of fold)mesh.geometry.dispose()},
  };
}
