import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Inlay} from '../repertory/inlay';
import {atlasWidth,paintedPaper,type Motif} from './interiorPaper';

const motifs=new Map<string,Motif>([
  ['xiaoxiangguan','bamboo'],['yihongyuan','blossom'],['qiushuangzhai','autumn'],['longcuian','pine'],
  ['nuanxiangwu','blossom'],['hengwuyuan','pine'],['daoxiangcun','autumn'],
]);
const rightAngle=Math.PI/2;

// A reversible stage dressing in the existing rooms. Plane coordinates are
// measured on the inside faces of the two delivered courtyard meshes.
export function interiorSetting(placeId:string,night:boolean,visit=false){
  const farm=placeId==='daoxiangcun',bare=placeId==='hengwuyuan';
  const floor=farm?.53:.587;
  const motif=motifs.get(placeId);
  if(!motif)return null;
  const width=atlasWidth(motif);
  const g=new Inlay(),papers:T.BufferGeometry[]=[],shades:T.BufferGeometry[]=[];
  const wood=farm?'#785131':bare?'#504134':{bamboo:'#32463b',blossom:'#672326',autumn:'#6b3728',pine:'#40342c'}[motif];
  const edge='#a47543',dark='#32211e',silk=motif==='blossom'?'#833e34':'#455655';
  // Work along each wall with its normal pointing into the room.
  function wall(x:number,z:number,yaw:number,build:()=>void){
    const lists=[g.parts,papers,shades],begin=lists.map(l=>l.length);
    build();
    for(const [k,list] of lists.entries()){
      for(let j=begin[k];j<list.length;j++)list[j].rotateY(yaw).translate(x,0,z);
    }
  }
  function paper(x:number,y:number,z:number,w:number,h:number,panel=0,flip=false,round=false){
    const plane=round?new T.CircleGeometry(w/2,56):new T.PlaneGeometry(w,h);
    const uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=flip?1-uv.getX(i):uv.getX(i),v=uv.getY(i);
      if(panel)uv.setXY(i,(258+(panel-1)*128+124*u)/width,(2+252*v)/256);
      else if(flip)uv.setXY(i,(46+207*u)/width,(4+213*v)/256);
      else uv.setXY(i,(2+252*u)/width,(2+252*v)/256);
    }
    papers.push(plane.translate(x,y,z));
  }
  // Vertex alpha bakes a soft fall-off into the lower wall, timber returns
  // and corners. The only translucent geometry is a single front-facing pass.
  function shade(x:number,y:number,z:number,w:number,h:number,base:number,mode='wall'){
    const plane=new T.PlaneGeometry(w,h,mode==='ground'?12:18,mode==='ground'?8:10),uv=plane.attributes.uv;
    const tint=new T.Color(mode==='ground'?'#190f10':night?'#2f1e1b':'#463022');
    const rgba=new Float32Array(4*uv.count);
    for(let i=0;i<uv.count;i++){
      const u=Math.abs(2*uv.getX(i)-1),v=Math.abs(2*uv.getY(i)-1);
      const a=mode==='ground'?.82*(1-u**3)*(1-v**3):mode==='corner'?
        base*Math.exp(-5*(u*u+v*v)):base+.34*u**5+.35*v**4;
      tint.toArray(rgba,i*4);rgba[4*i+3]=Math.min(.81,a);
    }
    plane.setAttribute('color',new T.BufferAttribute(rgba,4));
    if(mode==='ground')plane.rotateX(-rightAngle);
    shades.push(plane.translate(x,y,z));
  }
  function dado(w:number,base=.13){
    shade(0,2.51,.014,w,3.83,base);
    for(const y of [.67,1.09])g.box([0,y,.024],[w,.078,.05],wood);
    g.box([0,1.15,.027],[w,.016,.042],edge);
    const n=Math.ceil(w/1.22);
    for(let i=0;i<n;i++){
      g.box([(i+.5)*w/n-w/2,.873,.012],[w/n-.027,.379,.02],dark);
    }
  }
  function casement(x:number,w:number,mirror=false){
    // The rice paper sits between the old bars and the unmodified screen.
    paper(x,2.425,-.095,w+.013,2.264,0,mirror);
    for(const sign of [-1,1]){
      const side=x+sign*(w/2+.016);
      g.box([side,2.425,.022],[.061,2.336,.073],wood);
      g.box([side,2.425,.061],[.009,2.263,.006],edge);
      g.box([x,2.425+sign*1.14,.037],[w+.148,.068,.104],wood);
      g.box([x,2.425+sign*1.115,.091],[w+.073,.009,.006],edge);
      if(w<1)continue;
      for(const top of [-1,1]){
        const u=side-sign*.123,v=2.425+top*1.016;
        g.box([u,v,.02],[.225,.026,.036],wood);
        g.box([u-sign*.098,v+top*.046,.02],[.026,.111,.036],wood);
        g.box([u+sign*.03,v+top*.047,.02],[.067,.066,.031],edge);
      }
    }
  }
  function scroll(x:number,w:number,y:number,panel=1){
    const h=w*2.16;
    g.box([x,y,.036],[w,h,.022],silk);
    g.box([x,y,.05],[w*.897,h*.8,.009],edge);
    paper(x,y,.059,w*.858,h*.777,panel);
    for(const sign of [-1,1]){
      const Y=y+sign*h/2;
      g.add(new T.CylinderGeometry(.024,.024,w+.115,10),dark,[x,Y,.046],[0,0,rightAngle]);
      for(const end of [-1,1])g.box([x+end*(w/2+.042),Y,.046],[.023,.043,.043],edge);
      g.line([[x+sign*w*.39,y+h/2,.043],[x,y+h/2+.24,.027]],.006,dark);
    }
  }

  // Low side console, brush-bound volumes and a small celadon bottle.
  function consoleTable(x:number,w:number,h:number,vaseSide:number){
    const y=floor+h,z=.319;
    shade(x,floor+.005,z,w+.28,.75,0,'ground');
    g.box([x,y-.034,z],[w,.068,.471],wood);
    g.box([x,y-.078,z],[w-.09,.022,.413],edge);
    g.box([x,y-.127,z],[w-.126,.076,.388],dark);
    g.box([x,floor+.175,z],[w-.11,.045,.388],wood);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const X=x+sx*(w/2-.082),Z=z+sz*.166;
      g.box([X,floor+h/2-.047,Z],[.06,h-.094,.06],wood);
      g.box([X,floor+.066,Z],[.066,.018,.066],edge);
      g.box([X-sx*.064,y-.211,Z],[.202,.049,.054],wood,0,sx*.61);
    }
    for(let i=0;i<3;i++){
      const X=x-vaseSide*w*.248+.014*i,Y=y+i*.051;
      g.box([X,Y+.024,z],[.303,.047,.213],'#dbc797');
      g.box([X,Y+.047,z],[.312,.008,.221],i===1?'#763e31':'#355150');
      g.box([X-.14,Y+.025,z],[.042,.05,.224],wood);
    }
    const X=x+vaseSide*w*.256;
    const profile=[[0,0],[.076,0],[.078,.025],[.063,.034],[.104,.089],[.113,.165],[.09,.23],[.043,.284],[.034,.383],[.054,.413],[.049,.427],[.031,.411],[.026,.347],[0,.347]];
    g.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),18),motif==='blossom'?'#c3c6ae':'#6c9c94',[X,y,z]);
    for(const [Y,r] of [[.03,.077],[.236,.089],[.413,.056]])g.add(new T.TorusGeometry(r,.005,5,18),edge,[X,y+Y,z],[rightAngle,0,0]);
    for(const s of [-1,1]){
      const d=s*vaseSide,Y=y+(s===1?.887:1.061);
      g.line([[X,y+.37,z],[X+d*.081,y+.686,z],[X+d*.192,Y-.066,z-.026],[X+d*.223,Y,z]],.009,dark);
      for(let i=0;i<6;i++){
        const stem=X+d*(.055+i*.022),tip=y+.625+(Y-y-.676)*i/5,side=i%2?1:-1;
        g.add(new T.SphereGeometry(1,6,4).scale(.029,.086,.024),'#526544',[stem+side*.048,tip+.047,z-.014],[0,0,-side*.834]);
      }
      if(motif!=='bamboo')for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5;
        g.add(new T.SphereGeometry(.028,7,4),motif==='blossom'?'#b34e4a':'#d0a96a',[X+d*.223+.031*Math.cos(a),Y+.031*Math.sin(a),z]);
      }
    }
  }

  function shelves(width:number,rows:number){
    const height=.306*rows+.137;
    const w=width-.072,depth=.277;
    g.box([0,floor+height*.5,.017],[w,height,.03],dark);
    for(const s of [-1,1]){
      g.box([s*(width-.042)/2,floor+height*.5,.146],[.041,height,depth],wood);
      g.box([s*(width-.042)/2,floor+height*.5,.29],[.014,height-.166,.01],edge);
    }
    for(let i=0;i<=rows;i++){
      const y=floor+.087+i*.306;
      g.box([0,y,.148],[width+(i===rows?.051:0),.041,.30],wood);
      if(i===rows)break;
      const cols=width>1?3:2;
      for(let j=0;j<cols;j++){
        const x=w*((j+.5)/cols-.5),count=2+(i+2*j)%3;
        for(let k=0;k<count;k++){
          const wide=w/cols-.044-.018*(k%2),z=.165+.007*Math.cos(j+5*k+i);
          const X=x+.011*Math.sin(k+j*.22),Y=y+.048+k*.054;
          const binding=['#4e3432','#434f58','#425451','#7b5230','#71644b'][(i*7+j*3+k)%5];
          g.box([X,Y,z],[wide,.049,.219],'#d3bb93');
          g.box([X,Y+.024,z],[wide+.007,.007,.228],binding);
          g.box([X,Y,z+.111],[wide,.045,.009],binding);
          g.box([X+wide*.206,Y,z+.116],[wide*.36,.023,.003],'#d7c59e');
        }
      }
    }
  }

  if(farm){
    // A shallow window return covers the flat baked clay wall. Keep all
    // of the plaster, paper and posts inside this room's lower eaves.
    wall(0,-9.795,0,()=>{
      shade(0,1.916,.014,12.97,2.782,.138);
      for(const y of [.585,1.017,3.195])g.box([0,y,.06],[12.975,.106,.106],wood);
      for(const s of [-1,1]){
        for(const x of [1.027,4.173,6.361]){
          g.add(new T.CylinderGeometry(.074,.102,2.795,10),wood,[s*x,1.93,.117]);
          g.add(new T.CylinderGeometry(.132,.138,.209,12),'#7c7867',[s*x,floor+.105,.117]);
        }
        paper(s*2.575,2.13,.034,2.959,1.971,0,s<0);
        for(let i=0;i<8;i++)g.box([s*2.575+(i-3.5)*.412,2.135,.062],[.036,2.052,.042],wood);
        for(const y of [1.118,1.348,2.791,3.015,3.113])g.box([s*2.575,y,.096],[2.997,.042,.046],wood);
      }
      scroll(0,.836,2.017,1);
      consoleTable(2.814,2.129,.665,1);
      for(let j=0;j<6;j++){
        const theta=j*2.39996;
        const px=3.438+.194*Math.cos(theta),py=1.959+.062*j,pz=.308+.112*Math.sin(theta);
        g.line([[3.36,1.58,.322],[px,py,pz]],.009,'#5d3b25');
        for(let k=0;k<5;k++){
          const a=k*2*Math.PI/5+theta;
          g.add(new T.SphereGeometry(.03,7,4),'#d78376',[px+.039*Math.cos(a),py+.039*Math.sin(a),pz]);
        }
      }
    });
  }else if(bare){
    // Baochai's nearly empty room is deliberately left without scrolls.
    wall(0,-14.54,0,()=>{
      dado(21.6,.118);
      for(const s of [-1,1]){
        casement(s*4.6,1.92);
        casement(s*9.2,1.92,true);
      }
      casement(0,1.92);
      for(const x of [-6.92,-2.3,2.3,6.92])g.box([x,2.324,.029],[.091,3.47,.073],wood);
    });
    wall(10.81,-11,-rightAngle,()=>dado(7.085,.169));
  }else if(motif==='bamboo'){
    wall(0,-10.02,0,()=>{
      dado(4.266,night?.23:.14);
      casement(0,2.59);
      scroll(1.725,.591,2.49);
      shade(1.335,3.16,.092,1.524,1.571,night?.82:.67,'corner');
      if(visit){
        shade(-1.716,1.668,.017,.823,2.248,.32);
        const first=g.parts.length;
        shelves(.793,7);
        for(const part of g.parts.slice(first))part.translate(-1.711,0,.026);
      }else consoleTable(-1.595,.919,.756,-1);
    });
    if(visit)wall(-2.105,-8.987,rightAngle,()=>shelves(1.337,7));
    for(const s of [-1,1])wall(s*2.14,-7.398,-s*rightAngle,()=>dado(5.218,night?.19:.1));
  }else if(placeId==='nuanxiangwu'){
    wall(-7.82,-7,rightAngle,()=>{
      dado(5.114,.179);
      for(const s of [-1,1])casement(s*1.373,1.628,s>0);
      scroll(0,.653,2.516,2);
    });
    wall(-5.34,-9.57,0,()=>{
      dado(4.919,.146);
      casement(.024,2.638);
      scroll(1.914,.743,2.395,1);
    });
    shade(-5,.594,-6.598,.694,.707,0,'ground');
    shade(-7.167,.594,-7.806,1.154,2.362,0,'ground');
  }else if(motif==='blossom'){
    wall(0,-12.82,0,()=>{
      dado(11.89,.23);
      for(const s of [-1,1]){
        casement(4*s,2.36,s<0);
        scroll(2.023*s,.885,2.466,s<0?1:2);
      }
      consoleTable(2.185,1.612,.739,1);
    });
    wall(0,-11.705,0,()=>{
      paper(0,2.9,-.082,2.109,3.703);
      for(const s of [-1,1]){
        g.box([s*1.059,2.9,.002],[.014,3.721,.016],edge);
        for(const y of [1.153,4.647]){
          g.box([0,y,.005],[2.097,.032,.044],wood);
          g.box([s*.902,y,.024],[.122,.122,.017],edge,0,Math.PI/4);
          g.box([s*.902,y,.035],[.08,.08,.012],wood,0,Math.PI/4);
        }
      }
    });
  }else if(motif==='autumn'){
    shade(-8,.594,-5.91,1.586,1.455,0,'ground');
    shade(.144,.594,-6.019,6.069,1.97,0,'ground');
    shade(.034,.594,-7.488,1.18,1.094,0,'ground');
    wall(-10.82,-8,rightAngle,()=>{
      dado(6.124,.21);
      for(const s of [-1,1])casement(s*1.625,1.919,s<0);
      consoleTable(1.673,2.476,.654,1);
    });
    wall(0,-11.07,0,()=>{
      dado(21.596,.122);
      casement(0,2.65);
      casement(-7.333,2.65,true);
      for(const s of [-1,1])scroll(s*3.73,1.045,2.502,s<0?1:2);
    });
  }else{
    wall(-8.82,-8,rightAngle,()=>{
      dado(7.604,.135);
      for(const s of [-1,1])casement(s*1.041,.462,s<0);
      paper(0,2.328,.071,1.308,1.308,1,false,true);
      g.ring([0,2.328,.064],.683,.045,wood);
      g.ring([0,2.328,.085],.66,.012,edge);
      consoleTable(0,2.47,.66,1);
    });
    wall(0,-11.82,0,()=>{
      dado(17.58,.15);
      for(const x of [-6,0,6])casement(x,2.64,x===0);
      scroll(-3,.857,2.4,2);
    });
    for(const s of [-1,1])wall(s*6,-4.18,Math.PI,()=>{
      dado(5.576,.21);
      casement(0,2.64,s<0);
    });
  }

  const root=new T.Group(),joinery=g.mesh('interior-joinery',.86,.045);
  const map=paintedPaper(motif,night,visit);
  const screens=new T.Mesh(mergeGeometries(papers),new T.MeshBasicMaterial({map,toneMapped:false}));
  screens.name='interior-paper';
  const patina=new T.Mesh(mergeGeometries(shades),new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  patina.name='interior-shade';
  for(const geo of papers.concat(shades))geo.dispose();
  root.add(joinery,screens,patina);
  return {root,dispose(){
    map.dispose();
    for(const mesh of [joinery,screens,patina]){
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }};
}
