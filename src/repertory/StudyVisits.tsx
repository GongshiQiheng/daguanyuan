import {useEffect,useLayoutEffect,useMemo,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import {loadChapter} from './reading';
import type {StageShot} from './stagePhase';
import {basketAt,basketShot} from './studyVisitsCamera';
import {basketStand,willowBasket} from './studyVisitsBasket';
import {inkAt,pageY,titleMarks,titleShot} from './studyVisitsPen';

type Verse={name:string;text:string};

// Keep the collated chapter's orthography and order, just as in the
// reading pane. The five headings and poems precede the title in §17.
export function poems(score:StageShot['score'],paragraphs:Record<string,string>):Verse[]{
  if(score.id!==titleShot||'origin' in score.scene||score.scene.editionId!=='original80'||score.scene.chapter!==64)return [];
  const line=(n:number)=>{
    const key='collated-064-p'+String(n).padStart(4,'0');
    return score.beat.paragraphIds.includes(key)?paragraphs[key]??'':'';
  };
  if(!line(17).includes('《五美吟》'))return [];
  const verses=Array.from({length:5},(_,i)=>({
    name:line(7+i*2),text:line(8+i*2).replace(/[，。？！]/gu,''),
  }));
  return verses.every(({name,text})=>[...name].length===2&&[...text].length===28)?verses:[];
}

function manuscript(verses:Verse[]){
  const canvas=document.createElement('canvas');
  canvas.width=864;canvas.height=544;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#f5e5c5';c.fillRect(0,0,864,544);
  c.strokeStyle='#bb9161';c.lineWidth=2;c.strokeRect(23,18,818,508);
  c.lineWidth=1;c.strokeRect(29,24,806,496);
  c.textAlign='center';c.textBaseline='middle';
  // Use the reviewed verses in their original order. Only the title
  // column is new ink. The camera moves to the writer's side of the desk.
  for(const [i,poem] of verses.entries()){
    const x=794-i*122;
    c.font='29px "Kaiti SC",STKaiti,KaiTi,serif';c.fillStyle='#302723';
    [...poem.name].forEach((glyph,j)=>c.fillText(glyph,x,65+j*36));
    c.font='25px "Kaiti SC",STKaiti,KaiTi,serif';c.fillStyle='#44352e';
    [...poem.text].forEach((glyph,j)=>c.fillText(glyph,x-37-34*Math.floor(j/14),84+29*(j%14)));
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function freshInk(){
  const positions:number[]=[],offsets:number[]=[];
  for(const line of titleMarks){
    offsets.push(positions.length/3);
    const strip=line.map(([x,,z],i)=>{
      const before=line[Math.max(0,i-1)],after=line[Math.min(i+1,line.length-1)];
      const dx=after[0]-before[0],dz=after[2]-before[2];
      const u=i/(line.length-1);
      const w=(.00129+.00082*Math.sin(Math.PI*u)+.00024*Math.cos(8*u))/Math.hypot(dx,dz);
      return [[x-w*dz,pageY,z+w*dx],[x+w*dz,pageY,z-w*dx]];
    });
    for(let k=1;k<strip.length;k++)positions.push(...strip[k-1][0],...strip[k][0],...strip[k-1][1],
      ...strip[k-1][1],...strip[k][0],...strip[k][1]);
  }
  offsets.push(positions.length/3);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  function update(t:number){
    const {line,progress}=inkAt(t);
    const current=offsets[line];
    const count=line<titleMarks.length?6*Math.floor((titleMarks[line].length-1)*progress):0;
    geometry.setDrawRange(0,current+count);
  }
  return {geometry,update};
}

function Sheet({score,phase}:StageShot){
  const [verses,set]=useState<Verse[]>([]);
  useEffect(()=>{
    const {scene}=score;
    if('origin' in scene)return;
    const ctrl=new AbortController();
    void loadChapter(scene.chapter,scene.chapterSha256,ctrl.signal).then(({paragraphs})=>{
      if(!ctrl.signal.aborted)set(poems(score,paragraphs));
    }).catch(()=>{}); // Leave the paper blank when the source cannot be verified.
    return ()=>ctrl.abort();
  },[score]);
  const page=useMemo(()=>manuscript(verses),[verses]);
  const writing=useMemo(freshInk,[]);
  const tick=()=>writing.update(phase.current);
  useLayoutEffect(tick);
  useFrame(tick);
  useLayoutEffect(()=>()=>page.dispose(),[page]);
  useLayoutEffect(()=>()=>writing.geometry.dispose(),[writing]);
  return <group name="writing-paper">
    <mesh position={[.041,.7695,.746]}><boxGeometry args={[.427,.019,.274]}/><meshStandardMaterial color="#ecdbb5"/></mesh>
    <mesh position={[.041,.7801,.746]} rotation={[-Math.PI/2,0,Math.PI]}>
      <planeGeometry args={[.426,.273]}/><meshStandardMaterial map={page} roughness={.91}/>
    </mesh>
    <mesh name="title-ink" geometry={writing.geometry}><meshBasicMaterial side={T.DoubleSide} color="#291d19"/></mesh>
  </group>;
}

function Flowers({phase}:StageShot){
  const basket=useMemo(willowBasket,[]),stand=useMemo(basketStand,[]);
  const update=()=>{basket.position.set(...basketAt(phase.current))};
  useLayoutEffect(update);
  useFrame(update,-1);
  useLayoutEffect(()=>()=>{for(const obj of [basket,stand]){obj.geometry.dispose();obj.material.dispose()}},[basket,stand]);
  return <>
    <primitive object={stand} dispose={null}/>
    <primitive object={basket} dispose={null}/>
  </>;
}

export function StudyVisits(props:StageShot){
  if(props.score.id===titleShot)return <Sheet {...props}/>;
  if(props.score.id===basketShot&&props.score.visible.some(a=>a.id==='yinger'))return <Flowers {...props}/>;
  return null;
}
