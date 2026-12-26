import type {Manifest} from '../data/types';
import {waterMapPath} from '../data/waterMapPath';

// The map follows the stage layout. Only the labels move to make room for
// neighbouring buildings. The lake, paths, bridges and anchors keep their coordinates.
const labels:Record<string,[number,number]>={
  longcuian:[-124,-131],luxuean:[-59,-101],tubishanzhuang:[14,-134],
  aojingxiguan:[95,-109],ouxiangxie:[93,-59],qiushuangzhai:[108,43],
  qujingtongyou:[-29,99],daguanyuan_gate:[3,143],dicuiting:[-23,53],
};

export default function GardenAtlas({manifest:m,here,trace,point,visited}:{
  manifest:Manifest;here:string;trace:Set<string>;visited?:Set<string>;point:(key:string)=>void;
}){
  const xy=new Map(m.pathNodes.map(n=>[n.id,n.position]));
  return <div className="atlas" role="group" aria-label="全园图，选择园景">
    <svg viewBox="-168 -168 336 336" aria-hidden="true">
      <defs>
        <pattern id="atlas-bank" patternUnits="userSpaceOnUse" width="12" height="8">
          <path d="M0 2 q3 2 6 0t6 0M-6 6q3 2 6 0t6 0t6 0" stroke="#f7ecc9" opacity=".38" fill="none" strokeWidth=".55"/>
        </pattern>
        <path id="atlas-lake" d={waterMapPath(m.lake)} fillRule="evenodd"/>
        <g id="atlas-pine"><path d="M0 1v-6M0-4L-5 0H5ZM0-8L-4-3H4ZM0-10L-2-6H2Z"/></g>
      </defs>
      <circle r="166" fill="#e3d7ac" stroke="currentColor" strokeWidth=".6" opacity=".5"/>
      <circle r="162" fill="#f2e6cb" stroke="#95744a" strokeWidth=".35"/>
      <path d="M-85-137 Q-122-97-147-67T-157 41 Q-120 130-42 155 L-95 46 Q-46-21-85-137M18-156L144-50L137 91L77 111L71-51Z" fill="#97ac81" opacity=".25"/>
      <g style={{fill:'#70875c',stroke:'#70875c',strokeWidth:.45,opacity:.54}}>
        {m.sunwenPlanting?.filter((_,i)=>i%9===0).slice(0,310).map(({position:[x,,z]},i)=>
          <use href="#atlas-pine" key={i} transform={'translate('+x+' '+z+') scale('+(i%4+4)/10+')'}/>)}
      </g>
      <use href="#atlas-lake" fill="#83aba0" stroke="#5a897b" strokeWidth="1"/>
      <use href="#atlas-lake" fill="url(#atlas-bank)"/>
      {[false,true].map(road=><g key={String(road)} stroke={road?'#fff1d9':'#b9925d'} opacity={road?.91:.75} strokeLinecap="round" strokeWidth={road?1.65:2.6}>
        {m.pathEdges.map(({from,to},i)=>{
          const a=xy.get(from)!,b=xy.get(to)!;
          return <line key={i} x1={a[0]} y1={a[2]} x2={b[0]} y2={b[2]}/>;
        })}
      </g>)}
      {m.places.map(({id,position:[x,,y]})=>{
        const [a,b]=labels[id]??[x,y];
        return <g key={id} fill={here===id?'#9d3829':'#544c34'}>
          <line x1={x} y1={y} x2={a} y2={b} stroke="currentColor" strokeWidth=".65"/>
          <circle cx={x} cy={y} r="2.4"/>
          {here===id&&<circle cx={x} cy={y} r="16" opacity=".34"/>}
        </g>;
      })}
    </svg>
    {m.places.map(({id,name,position:[x,,z]})=>{
      const [a,b]=labels[id]??[x,z];
      return <button key={id} style={{left:(50+a/3.36)+'%',top:(50+b/3.36)+'%'}}
        onClick={()=>point(id)} aria-pressed={here===id} data-route={trace.has(id)} data-visited={visited?.has(id)}
        aria-description={visited?.has(id)?'此行已访':undefined}
        aria-label={'查阅'+name}><span>{name}</span></button>;
    })}
  </div>;
}
