import {useLayoutEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Matrix4,Vector3} from 'three';
import {relatedPlaces,useGarden} from '../state/store';
import {useSimulation} from '../simulation/entry';
import {useCourt} from '../repertory/court';
import type {Manifest} from '../data/types';

// Project once per camera movement. Unlike one HTML root per landmark, the
// shared overlay can make room for another name and the actual page controls.
type Board={paint?:(matrix:Matrix4,w:number,h:number)=>void;wake?:()=>void;dirty:boolean};
export function signBoard():Board{return {dirty:true};}
export function SignProjector({board}:{board:Board}){
 const invalidate=useThree(s=>s.invalidate);
 const previous=useMemo(()=>new Matrix4(),[]);
 const matrix=useMemo(()=>new Matrix4(),[]);
 useLayoutEffect(()=>{
   board.wake=invalidate;board.dirty=true;invalidate();
   return ()=>{board.wake=undefined;};
 },[board,invalidate]);
 useFrame(({camera,size})=>{
   if(!board.paint)return;
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   if(!board.dirty&&matrix.equals(previous))return;
   previous.copy(matrix);board.dirty=false;
   board.paint(matrix,size.width,size.height);
 });
 return null;
}

type Bounds={left:number;top:number;right:number;bottom:number};
export function signFits(box:Bounds,blocked:Bounds[],w:number,h:number){
 const pad=7;
 if(!(box.left>=pad&&box.right<=w-pad&&box.top>=pad&&box.bottom<=h-pad))return false;
 return !blocked.some(r=>r.left<box.right+pad&&r.right>box.left-pad&&r.top<box.bottom+pad&&r.bottom>box.top-pad);
}

const compact=()=>window.matchMedia('(max-width:600px)');
function observeCompact(listener:()=>void){
 const query=compact();query.addEventListener('change',listener);
 return ()=>query.removeEventListener('change',listener);
}
interface Sign {
 id:string;name:string;title?:string;point:Vector3;rank:number;secondary:boolean;
}
export function GardenSigns({board,manifest}:{board:Board;manifest:Manifest}){
 const root=useRef<HTMLDivElement>(null);
 const narrow=useSyncExternalStore(observeCompact,()=>compact().matches);
 const simulation=useSimulation(s=>s.open);
 const acting=useCourt(s=>!!s.session);
 const {labels,selectedPlaceId:selected,selectedCharacterId:person,selectedChapter:chapter,architecturalFocusId:focus,
   closeView,data,spoilerLimit}=useGarden();
 const signs=useMemo(()=>{
   const list:Sign[]=[];
   if(!labels||simulation||acting||!data)return list;
   const focused=!!(person||chapter);
   const marks=focused?relatedPlaces(data,person,chapter,spoilerLimit):[];
   if(!focus)for(const p of manifest.places){
     const chosen=p.id===selected,related=marks.includes(p.id);
     if(selected&&(!chosen||closeView||narrow))continue;
     if(!chosen&&!related&&(focused||!(p.featured||['daguanyuan_gate','ouxiangxie'].includes(p.id))))continue;
     list.push({id:p.id,name:p.name,rank:chosen?3:related?2:1,secondary:false,
       point:new Vector3(p.position[0],p.boundingBox.max[1]+2.5,p.position[2])});
   }
   if(!selected)for(const p of manifest.architecturalScenes??[]){
     if(focus&&p.id!==focus)continue;
     list.push({id:p.id,name:p.name,title:p.character,rank:focus?3:0,secondary:true,
       point:new Vector3(p.position[0],p.position[1]+p.height+1.6,p.position[2])});
   }
   return list.sort((a,b)=>b.rank-a.rank);
 },[manifest,labels,narrow,simulation,acting,selected,focus,closeView,data,person,chapter,spoilerLimit]);
 useLayoutEffect(()=>{
   const layer=root.current;
   const app=layer?.closest('.garden-site');
   if(!layer||!app)return;
   const rows=signs.map((sign,i)=>({sign,node:layer.children[i] as HTMLButtonElement,w:0,h:0}));
   const visiblePoint=new Vector3();
   let reserved:Bounds[]=[];
   const project:Board['paint']=(matrix,w,h)=>{
     const occupied=[...reserved];
     for(const row of rows){
       const {node,sign}=row,p=visiblePoint.copy(sign.point).applyMatrix4(matrix);
       const x=Math.round((1+p.x)*w/2),y=Math.round((1-p.y)*h/2);
       const box={left:x-row.w/2,right:x+row.w/2,top:y-row.h/2,bottom:y+row.h/2};
       const show=p.z>=-1&&p.z<=1&&Math.abs(p.x)<(w<601?.75:.91)&&p.y<.76&&p.y>-.69&&signFits(box,occupied,w,h);
       if(show){
         occupied.push(box);
         const position='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
         if(node.style.transform!==position)node.style.transform=position;
       }
       const visibility=show?'visible':'hidden';
       if(node.style.visibility!==visibility)node.style.visibility=visibility;
     }
   };
   const controls=Array.from(app.querySelectorAll('.entrance,.scene-heading,.garden-view-tools,.minimap,.bottom-area,.court-framing'));
   const measure=()=>{
     const base=layer.getBoundingClientRect();
     for(const row of rows){row.w=row.node.offsetWidth;row.h=row.node.offsetHeight;}
     reserved=controls.map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>({
       left:r.left-base.left,right:r.right-base.left,top:r.top-base.top,bottom:r.bottom-base.top
     }));
     board.dirty=true;board.wake?.();
   };
   const observer=new ResizeObserver(measure);
   observer.observe(layer);
   for(const item of [...controls,...Array.from(layer.children)])observer.observe(item);
   board.paint=project;
   measure();
   return ()=>{board.paint=undefined;observer.disconnect();};
 },[board,signs]);
 return signs.length?<div className="garden-signs" ref={root}>
   {signs.map(({id,name,title,rank,secondary})=><button key={id} className={'place-label'+(rank===3?' selected':rank===2?' related':'')}
     title={title} aria-label={(secondary?'观赏':'定位')+name} onClick={()=>{
       const g=useGarden.getState();
       if(secondary)g.focusArchitecture(id);else g.choosePlace(id);
     }}>{secondary&&<span>景</span>}{name}</button>)}
 </div>:null;
}
