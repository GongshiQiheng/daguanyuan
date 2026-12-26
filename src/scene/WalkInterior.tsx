import {useLayoutEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import * as T from 'three';
import {Inlay} from '../repertory/inlay';
import {canvasHeight,canvasWidth} from '../repertory/pictureActions';
import {unfinishedGarden} from '../repertory/pictureScroll';
import {useGarden} from '../state/store';
import {teaSetting} from './teaVessels';
import {interiorSetting} from './interiorSets';

const rooms=new Set(['xiaoxiangguan','yihongyuan','qiushuangzhai','hengwuyuan','daoxiangcun','nuanxiangwu']);

function readingDesk(){
  const g=new Inlay();
  for(const i of [0,1]){
    const x=.018*i,z=-.021*i,y=.036*i,cover=i?'#496766':'#6d4b32';
    g.box([x,y+.018,z],[.336,.032,.237],'#ecd9af');
    for(const h of [.003,.033])g.box([x,y+h,z],[.341,.006,.244],cover);
    g.box([x,y+.018,z-.118],[.338,.035,.009],cover);
    for(const u of [-.123,-.04,.04,.123]){
      g.line([[u+x,y+.037,z-.098],[u+x,y+.036,z-.125]],.002,'#f0daae');
      g.line([[u+x,y+.036,z-.125],[u+x,y+.007,z-.125]],.002,'#f0daae');
    }
    g.box([x-.043,y+.037,z+.075],[.173,.002,.036],'#dfc58b');
  }
  const jade='#96c7b4';
  g.box([.121,.0145,-.303],[.068,.029,.174],jade,.009);
  for(const z of [-.362,-.306,-.248])g.bead([.121,.036,z],[.026,.033,.023],jade);
  g.line([[-.093,.013,-.333],[.185,.055,-.333]],.008,'#b37b3c');
  g.line([[.179,.054,-.333],[.206,.058,-.333]],.009,'#36261a');
  g.add(new T.ConeGeometry(.008,.044,9),'#584232',[.226,.061,-.333],[0,0,-1.42]);
  const root=g.mesh('reading-desk',.76,.023);
  root.position.set(-1.731,1.5113,-6.658);
  return {root,dispose(){root.geometry.dispose();root.material.dispose()}};
}

// Incidental furnishings for the walk, kept out of the narrative scene.
// The bench sits on the actual paving behind the turn, clear of the door.
function harvestBench(){
  const g=new Inlay();
  const reed='#ac6c32',gold='#d69c50',knot='#744027';
  for(const s of [-1,1]){
    for(const z of [-.174,.174]){
      const x=s*.484;
      g.line([[x,0,z],[x,.457,z]],.037,reed);
      for(const y of [.048,.166,.397])g.add(new T.CylinderGeometry(.041,.041,.021,10),knot,[x,y,z]);
    }
    g.line([[s*.484,.152,-.174],[s*.484,.152,.174]],.023,reed);
    g.line([[-.508,.389,s*.174],[.508,.389,s*.174]],.032,knot);
    g.box([s*.562,.441,0],[.064,.053,.468],knot,.01);
  }
  for(let i=-4;i<=4;i++)g.box([0,.44,i*.052],[1.076,.052,.051],i%2?reed:gold,.007);
  g.line([[-.484,.152,0],[.484,.152,0]],.023,reed);

  const x=.17;
  g.add(new T.CylinderGeometry(.19,.145,.116,28),'#825333',[x,.524,0]);
  for(let j=0;j<7;j++)g.add(new T.TorusGeometry(.149+j*.0074,.009,5,24),
    j%2?gold:reed,[x,.476+.017*j,0],[Math.PI/2,0,0]);
  for(let j=0;j<18;j++){
    const a=j*Math.PI/9,u=Math.cos(a),v=Math.sin(a);
    g.line([[x+.148*u,.471,.148*v],[x+.196*u,.581,.196*v]],.006,knot);
  }
  for(const z of [-.014,.014])g.line([[x-.186,.55,z],[x-.155,.773,z],[x,.838,z],[x+.155,.773,z],[x+.186,.55,z]],.011,reed);
  for(let j=0;j<9;j++){
    const r=j<6?.123:.063,angle=j<6?j*Math.PI/3:j*2*Math.PI/3+.297;
    const a=x+r*Math.cos(angle),b=j<6?.602:.672,c=r*Math.sin(angle);
    g.bead([a,b,c],[.055,.046,.056],['#dd5c21','#e48525','#dc922b'][j%3]);
    g.bead([a,b+.043,c],[.022,.008,.023],'#5b692f');
    g.line([[a,b+.044,c],[a+.005,b+.063,c]],.004,knot);
  }
  // Folded cloth, with a narrow woven border.
  for(let i=0;i<3;i++)g.box([-.264,.488+i*.041,0],[.328-i*.012,.046,.292],i===1?'#72908b':'#3f6364',.018);
  for(const a of [-.372,-.355,-.176,-.163]){
    g.box([a,.594,0],[.006,.004,.268],'#d6c6a7');
    g.box([a,.53,.146],[.006,.109,.004],'#d6c6a7');
  }
  const root=g.mesh('harvest-bench',.84,.015);
  root.position.set(.058,.53,-8.294);
  root.rotation.y=-.17;
  return {root,dispose(){root.geometry.dispose();root.material.dispose()}};
}

// Lay the same unfinished study seen in the picture scene flat on the
// existing paper. Both delivered desks measure 1.8075 m at the surface.
function painting(night:boolean){
  const g=new Inlay();
  for(const sign of [-1,1]){
    const x=sign*(canvasWidth/2+.016);
    g.line([[x,.025,-.451],[x,.025,.451]],.026,'#9c6243');
    for(const end of [-1,1]){
      g.line([[x,.025,end*.438],[x,.025,end*.49]],.018,'#6e382e');
      g.line([[x,.025,end*.464],[x,.025,end*.477]],.02,'#ccad68');
    }
  }
  const root=g.mesh('study-rollers',.73,.052);
  root.position.set(.654,1.809,-4.734);
  const map=typeof document==='undefined'?null:unfinishedGarden();
  const art=new T.Mesh(new T.PlaneGeometry(canvasWidth,canvasHeight),
    new T.MeshBasicMaterial({map,color:map?'#ffffff':'#e8d4ae',toneMapped:false}));
  if(night)art.material.color.set('#c99d79');
  art.name='unfinished-study';
  art.rotation.x=-Math.PI/2;
  art.position.y=.004;
  root.add(art);
  return {root,dispose(){
    map?.dispose();art.geometry.dispose();art.material.dispose();
    root.geometry.dispose();root.material.dispose();
  }};
}

// These are local contact patches, not a second light or shadow map. The
// small lifts are measured from the highest top in the two mesh exports.
function contactShadows(id:string){
  if(id==='hengwuyuan')return null; // The tea service already owns its shades.
  const xyz:number[]=[],rgba:number[]=[],indices:number[]=[],ink=new T.Color('#14201b');
  // Exponents below one round the corners of the rectangular book shadows.
  function spot(x:number,y:number,z:number,rx:number,rz:number,alpha:number,shape=1,angle=0){
    const n=20,origin=xyz.length/3,c=Math.cos(angle),s=Math.sin(angle);
    const curve=(q:number)=>Math.sign(q)*Math.pow(Math.abs(q),shape);
    xyz.push(x,y,z);rgba.push(ink.r,ink.g,ink.b,alpha);
    for(const [r,strength] of [[.54,.86],[.78,.39],[1,0]]){
      const base=xyz.length/3;
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n,u=rx*r*curve(Math.cos(a)),v=rz*r*curve(Math.sin(a));
        xyz.push(x+u*c+v*s,y,z-u*s+v*c);
        rgba.push(ink.r,ink.g,ink.b,alpha*strength);
        const p=base+i,q=base+(i+1)%n;
        if(base===origin+1)indices.push(origin,q,p);
        else indices.push(p-n,q,p,q-n,q,p-n);
      }
    }
  }
  function desk(x:number,z:number,dx:number,dz:number,wide=true){
    if(wide)spot(x,.59,z,dx+.519,dz+.4,.42,.65);
    for(const u of [-dx,dx])for(const v of [-dz,dz])spot(x+u,.59,z+v,.212,.185,.68);
  }
  function consoleTop(x:number,y:number,z:number,w:number){
    spot(x-w*.248,y,z,.224,.173,.61,.43);
    spot(x+w*.256,y,z,.158,.155,.56);
  }
  if(id==='xiaoxiangguan'){
    desk(-3,-7,1.362,.48);
    spot(-1.717,.59,-9.797,.553,.343,.64,.44);
    spot(-1.917,.59,-8.987,.345,.837,.58,.44);
    spot(-1.911,1.513,-7.156,.169,.176,.67);
    spot(-1.731,1.513,-6.658,.242,.189,.71,.42);
    spot(-1.61,1.513,-6.961,.072,.127,.58,.6);
    spot(-1.684,1.513,-6.991,.193,.022,.3,.63);
  }else if(id==='yihongyuan'){
    desk(4,-8,1.6555,.48);
    spot(4,.59,-9.31,.582,.458,.48);
    spot(-5,.59,-9,3.14,1.83,.67,.48);
    consoleTop(2.185,1.328,-12.501,1.612);
    const y=1.713;
    spot(2.942,y,-8.13,.343,.234,.7,.38);
    spot(2.793,y,-7.767,.347,.268,.47,.44);
    spot(3.991,y,-8.095,.431,.321,.44,.41);
    spot(3.95,y,-7.72,.314,.086,.57,.43);
    spot(4.565,y,-7.892,.291,.19,.61);
    spot(4.456,y,-8.286,.078,.073,.56);
    spot(4.68,y,-8.11,.175,.062,.56,.58);
    spot(5.292,y,-8.156,.17,.172,.65);
  }else if(id==='qiushuangzhai'){
    desk(0,-6,2.564,.683,false); // Broad floor shadow belongs to interiorSetting.
    const y=1.4418;
    for(const z of [-5.4234,-5.7049])for(let i=0;i<9;i++)spot(-2.318+.4392*i,y,z,.148,.121,.48,.36);
    for(const x of [-2.074,-1.525,1.342,1.952])spot(x,y,-6.5025,.147,.146,.68);
    spot(1.867,y,-6.193,.127,.127,.55);
    spot(-1.537,y,-6.161,.217,.163,.49,.41);
    spot(-1.973,y,-5.839,.232,.171,.46,.46);
    spot(.82,y,-5.928,.188,.136,.6);
    spot(.415,y,-6.074,.126,.044,.45);
    spot(.659,y,-6.354,.052,.055,.59);
    spot(-.01,y,-6.062,.259,.207,.34,.42);
    spot(-.031,y,-5.812,.191,.066,.42,.56);
  }else if(id==='nuanxiangwu'){
    desk(1,-5,2.244,.823);
    const y=1.809;
    spot(-.365,y,-5.2,.332,.233,.65,.42);
    spot(2.7,y,-5.24,.159,.163,.62);
    for(const x of [-.074,1.382])spot(x,y,-4.734,.067,.551,.68,.32);
    for(const z of [-5.17,-4.298])spot(.654,y,z,.742,.021,.38,.29);
  }else if(id==='daoxiangcun'){
    consoleTop(2.814,1.197,-9.476,2.129);
    const turn=-.17;
    spot(.058,.532,-8.294,.875,.449,.42,.71,turn);
    for(const x of [-.484,.484])for(const z of [-.174,.174]){
      spot(.058+x*Math.cos(turn)+z*Math.sin(turn),.532,-8.294-x*Math.sin(turn)+z*Math.cos(turn),.123,.097,.7);
    }
    spot(.226,.998,-8.262,.217,.213,.68);
    spot(-.202,.998,-8.339,.221,.199,.6,.52,turn);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  g.setIndex(indices);
  const root=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  root.name='walk-contacts';
  root.renderOrder=1;
  return {root,dispose(){g.dispose();root.material.dispose()}};
}

// In this view the visitor can turn all the way round. Keep the back wall
// fitted between doorways, even when the walking line ends on the porch.
export function walkInterior(placeId:string,night:boolean){
  if(!rooms.has(placeId))return null;
  const setting=interiorSetting(placeId,night,placeId==='xiaoxiangguan');
  if(!setting)return null;
  const prop=placeId==='xiaoxiangguan'?readingDesk():placeId==='daoxiangcun'?harvestBench():
    placeId==='nuanxiangwu'?painting(night):placeId==='hengwuyuan'?writingTable(night):null;
  const shadows=contactShadows(placeId);
  if(prop)setting.root.add(prop.root);
  if(shadows)setting.root.add(shadows.root);
  return {root:setting.root,dispose(){shadows?.dispose();prop?.dispose();setting.dispose()}};
}

function writingTable(night:boolean){
  // The writing table next to the rock uses the same local coordinates
  // as the chrysanthemum exchange. No performers or playhead are attached.
  const table=teaSetting('hengwuyuan')!;
  const lantern=table.root.getObjectByName('silk-lantern');
  if(!night&&lantern instanceof T.Mesh)lantern.material.color.set('#dac695');
  table.root.position.set(1.84,.08,5.4);
  table.root.rotation.y=.47;
  return table;
}

export default function WalkInterior({placeId}:{placeId:string}){
  const night=useGarden(s=>s.timeOfDay==='night');
  const setting=useMemo(()=>walkInterior(placeId,night),[placeId,night]);
  const {gl,invalidate}=useThree();
  useLayoutEffect(()=>{
    if(!setting)return;
    gl.shadowMap.needsUpdate=true;
    invalidate();
    return ()=>{
      setting.dispose();
      gl.shadowMap.needsUpdate=true;
      invalidate();
    };
  },[setting,gl,invalidate]);
  return setting?<primitive object={setting.root} dispose={null}/>:null;
}
