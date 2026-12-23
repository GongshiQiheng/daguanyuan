import {useLayoutEffect,useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import type {Performance} from './director';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';
import type {XYZ} from './staging';
import {bookStand,casket,deskTop,hasVisitObjects,quiltTop,visitPlace,type Piece} from './visitObjects';

const lacquer='#5e3026',wood='#834632',rim='#ac6743',gold='#e9bb72',blue='#2a4d64',cream='#f3deb0';
const both=[-1,1];

// The small stands, feet, inlaid borders and bedcover are scenic design.
// Each fixed arrangement, including its support, is a single draw.
function stand(b:Inlay,w:number,h:number,d:number){
  b.box([0,h-.028,0],[w,.056,d],wood,.012);
  b.box([0,h-.017,0],[w+.004,.01,d+.003],rim);
  b.box([0,h-.071,0],[w-.073,.04,d-.052],lacquer);
  for(const s of both){
    const x=s*(w/2-.059);
    b.box([x,.199,0],[.035,.044,d-.09],wood);
    b.box([0,h-.114,s*(d/2-.062)],[w-.133,.038,.026],wood);
    for(const u of both){
      const z=u*(d/2-.057);
      b.box([x,(h-.063)/2,z],[.072,h-.063,.072],wood,.007);
      b.box([x,.061,z],[.077,.071,.077],lacquer);
      b.box([x,.104,z],[.081,.014,.081],rim);
      b.line([[x,h-.242,z],[x-.043*s,h-.17,z],[x-.101*s,h-.146,z],[x-.13*s,h-.109,z]],.014,wood);
    }
  }
}
function table(small:boolean){
  const b=new Inlay();
  stand(b,small?.493:1.481,small?bookStand:deskTop,small?.275:.554);
  const m=b.mesh(small?'book-stand':'accounts-table',.7,.03);
  m.position.set(small?-.467:0,0,small?.547:.562);
  return m;
}

// The red rules and abbreviated brush marks are decoration, not a
// transcription of any request. They are visible on the reverse too.
function slip(b:Inlay,x:number,y:number,length:number){
  const red='#aa4637';
  b.box([x,y,0],[.132,.0029,length],'#f0d5a0');
  for(const s of both){
    const h=y+.00162*s;
    for(const u of both)b.box([x+.059*u,h,0],[.002,.0003,length-.011],red);
    for(const u of both)b.box([x,h,u*(length/2-.006)],[.119,.0003,.002],red);
    b.box([x+.039,h,.056],[.021,.0003,.022],red);
    b.box([x+.039,h+.0002*s,.056],[.013,.00019,.014],cream);
    for(let i=0;i<6;i++){
      const dx=x+.015-i*.011;
      b.box([dx,h,-.013],[.003,.0003,.089-i%3*.019],'#634433');
      b.box([dx,h,.058-i%2*.01],[.003,.0003,.027],'#70523f');
    }
  }
}
function request(pair:boolean){
  const b=new Inlay();
  if(pair){slip(b,-.0654,-.003,.2);slip(b,.0654,.001,.2)}
  else slip(b,0,0,.196);
  return b.mesh(pair?'requests':'returned',.9,0);
}

function kang(){
  const b=new Inlay();
  b.box([0,.259,0],[1.68,.518,.739],'#975f46',.012);
  b.box([0,.459,0],[1.707,.078,.756],lacquer,.008);
  for(let i=-2;i<=2;i++){
    b.box([.323*i,.247,.373],[.302,.28,.016],wood,.008);
    b.box([.323*i,.247,.382],[.266,.214,.012],rim,.006);
    b.box([.323*i,.247,.39],[.235,.18,.009],wood,.006);
  }
  b.box([0,.558,0],[1.702,.091,.783],'#947056',.02);
  b.box([0,quiltTop-.047,0],[1.726,.094,.796],'#466968',.033);
  for(const s of both){
    const z=s*.291;
    b.box([0,quiltTop,z],[1.665,.002,.077],'#6e8c7e');
    for(const edge of both)b.box([0,quiltTop+.001,z+edge*.03],[1.661,.002,.006],gold);
    for(let i=-12;i<=12;i++){
      const x=i*.066;
      b.add(new T.BoxGeometry(.027,.002,.027),'#aec2a0',[x,quiltTop+.002,z],[0,.785,0]);
      b.add(new T.BoxGeometry(.012,.002,.012),blue,[x,quiltTop+.003,z],[0,.785,0]);
    }
  }
  const m=b.mesh('kang-and-quilt',.84,0);
  m.position.set(.041,0,.696);
  return m;
}

function packet(){
  // A closed paper fold. Neither powder nor a label is visible.
  const b=new Inlay();
  b.box([0,-.002,0],[.127,.047,.096],'#eed1a5',.014);
  for(const s of both){
    b.add(new T.BoxGeometry(.092,.003,.072),s>0?'#f6e7c8':'#f1d9af',[s*.017,.022,0],[0,.141*s,0]);
    b.line([[s*.042,.024,-.041],[-s*.002,.025,.002],[s*.037,.024,.041]],.0017,'#bc976b');
    b.box([.024*s,0,0],[.005,.054,.099],'#97634b',.002);
  }
  b.box([0,0,0],[.129,.054,.005],'#945f45',.002);
  return b.mesh('paper-packet',.85,0);
}

function emptyCasket(){
  const b=new Inlay();
  stand(b,.554,1.006,.334);
  b.box([0,.475,0],[.513,.039,.324],wood,.006);
  for(let i=-4;i<=4;i++){
    const x=.046*i,h=.301-.04*(Math.abs(i)%3);
    b.box([x,.496+h/2,0],[.042,h,.201],i%2?blue:'#785841');
    b.box([x,.481+h,.103],[.033,.009,.005],gold);
    b.box([x,.43+h,.103],[.019,.065,.005],cream);
  }
  // The phoenix is missing. Leave only the silk bed and two empty loops.
  const shelf=b.parts.length;
  b.box([0,.022,0],[.337,.044,.228],lacquer,.011);
  b.box([0,.044,0],[.292,.014,.184],'#922c31',.005);
  for(const s of both){
    b.box([0,.048,.107*s],[.337,.055,.019],wood,.004);
    b.box([0,.075,.107*s],[.336,.006,.019],gold);
    b.box([.159*s,.048,0],[.019,.055,.212],wood,.004);
    b.box([.159*s,.075,0],[.019,.006,.212],gold);
    b.line([[.084*s,.052,-.03],[.084*s,.064,0],[.084*s,.052,.03]],.003,'#c98469');
  }
  b.box([0,.051,.119],[.037,.039,.009],gold,.004);
  b.add(new T.BoxGeometry(.34,.218,.025),lacquer,[0,.17,-.153],[-.354,0,0]);
  b.add(new T.BoxGeometry(.31,.189,.012),'#c78562',[0,.175,-.138],[-.354,0,0]);
  b.add(new T.BoxGeometry(.295,.173,.013),'#86373d',[0,.178,-.132],[-.354,0,0]);
  for(const g of b.parts.slice(shelf))g.translate(0,casket.position[1],0);
  const m=b.mesh('open-empty-casket',.61,.095);
  m.position.set(casket.position[0],0,casket.position[2]);m.rotation.y=casket.rotation[1];
  return m;
}

// A soft fold runs over the near arm. Keep the underside unchanged at
// the two palms and taper the fabric below its free, slightly rolled hem.
function drape(b:Inlay,side:number){
  const coat=side<0;
  const point=(u:number,v:number):XYZ=>{
    const spread=Math.sin(v*Math.PI*.5);
    const drop=Math.max(0,v-.42)/.58;
    const crease=Math.sin(7*u+.9*v)*.011;
    return [
      side*((coat?.097:.023)+(coat?.15:.206)*Math.sin(Math.min(1,v*1.52)*Math.PI*.5)+crease*spread),
      (coat?.083:.118)-.024*Math.max(0,1-v*9)-.022*spread-(coat?.199:.228)*drop+(.027*u*u+.006*Math.sin(6*u))*drop,
      (coat?-.032:-.015)+(.069+.052*spread)*u+.016*Math.sin(v*3.8),
    ];
  };
  function fold(start:number,end:number,n:number,color:string){
    const cloth=new T.PlaneGeometry(1,1,12,n),pos=cloth.getAttribute('position');
    for(let i=0;i<pos.count;i++)pos.setXYZ(i,...point(pos.getX(i)*2,start+(.5-pos.getY(i))*(end-start)));
    cloth.computeVertexNormals();b.add(cloth,color);
  }
  fold(0,.893,9,coat?'#237364':'#ca7655');
  fold(.893,.945,1,gold);
  fold(.945,1,1,coat?'#163e39':'#a24e3a');
}

// Folded front of the coat. An asymmetric, tapered downward fold rather
// than an unattached strip or a flat texture. The short stitches refer
// back to the repair in 052, with no second figure in the schoolroom.
function featherCape(){
  const b=new Inlay(),teal='#166159',jade='#418a7a',umber='#945d2a';
  const eye=(p:XYZ,size:XYZ,color:string)=>b.add(new T.SphereGeometry(1,9,5).scale(...size),color,p);
  b.box([0,-.027,0],[.443,.063,.251],umber,.03);
  b.box([0,.005,.002],[.461,.062,.258],teal,.03);
  b.box([0,.046,-.013],[.438,.052,.231],jade,.025);
  b.box([0,.052,.094],[.446,.02,.022],gold,.009);
  const front=(x:number,v:number):XYZ=>[x*(1-.048*v),.059-(.242+.021*Math.cos(12*x))*v,
    .119+.052*Math.sin(2.054*v)+.013*Math.sin(39*x+v)];
  const cloth=new T.PlaneGeometry(1,1,30,9),pos=cloth.getAttribute('position');
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...front(pos.getX(i)*.442,.5-pos.getY(i)));
  cloth.computeVertexNormals();b.add(cloth,teal);
  for(const v of [.061,.844,.895,.964]){
    const pts=Array.from({length:13},(_,i)=>front((i-6)*.0367,v));
    b.line(pts,v===.895?.007:.0026,v===.895?umber:gold);
  }
  for(let i=-3;i<=3;i++){
    const x=.061*i,y=i%2?.32:.482;
    const [px,py,pz]=front(x,y);
    b.line([front(x-.023,.78),[px-.012,py-.035,pz+.004],[px,py,pz+.004],[px+.003,py+.039,pz+.003]],.002,gold);
    eye([px,py,pz+.003],[.019,.029,.007],gold);
    eye([px,py,pz+.007],[.014,.021,.006],jade);
    eye([px,py,pz+.011],[.009,.012,.005],blue);
    eye([x,.071,.017],[.023,.006,.039],gold);
    eye([x,.075,.014],[.017,.005,.028],teal);
    eye([x,.079,.02],[.009,.004,.013],blue);
  }
  for(let i=0;i<8;i++)b.box([-.135+i*.005,.073,-.056],[.002,.002,.029],i%2?gold:umber);
  for(const s of both){
    b.box([s*.206,.044,-.014],[.018,.058,.207],umber,.008);
    b.box([s*.206,.074,-.013],[.008,.004,.206],gold);
  }
  drape(b,-1);
  const m=b.mesh('mended-peacock-coat',.424,.21);
  m.material.side=T.DoubleSide;
  return m;
}
function clothes(){
  // 090 p7 lists four garments wrapped together. Their folded edges use
  // the named colours. Do not add the missing old coat to this bundle.
  const b=new Inlay(),colours=['#2e435b','#1e598b','#aeba63','#b92b32'];
  for(let i=0;i<4;i++){
    const y=-.062+.042*i,w=.412-.014*i;
    b.box([0,y,0],[w,.051,.246],colours[i],.024);
    b.box([0,y+.005,.12],[w-.029,.009,.008],i===0?'#c2b7a2':gold,.003);
  }
  b.box([0,-.081,0],[.42,.023,.251],'#b87a55',.009);
  for(const s of both){
    b.box([s*.193,0,0],[.029,.168,.149],'#ae6950',.013,.131*s);
    b.box([s*.112,.087,0],[.177,.024,.174],'#d69165',.012,.041*s);
    b.box([s*.093,.096,0],[.017,.008,.183],gold,.002);
    b.line([[0,.112,-.005],[s*.046,.133,.014],[s*.023,.105,.044],[0,.112,-.005]],.008,cream);
  }
  b.box([0,0,0],[.028,.211,.264],'#945142',.009);
  b.bead([0,.114,0],[.024,.017,.017],gold);
  drape(b,1);
  const m=b.mesh('wrapped-garments',.82,0);
  m.material.side=T.DoubleSide;
  return m;
}
function sewnBooks(name:string){
  const b=new Inlay(),single=name==='zhuangzi';
  for(let i=0;i<(single?1:3);i++){
    const y=single?0:(i-1)*.032,w=single?.211:.238-i*.009;
    const color=single?'#537568':[blue,'#824233','#466776'][i];
    b.box([0,y,0],[w,.025,.168],cream,.003);
    for(const s of both)b.box([0,y+.014*s,0],[w+.004,.004,.174],color);
    b.box([w/2,y,0],[.009,.029,.174],color,.002);
    for(let k=-2;k<=2;k++){
      b.box([w/2-.004,y,k*.034],[.019,.034,.003],gold);
    }
    b.box([w/2-.01,y+.017,0],[.002,.002,.159],cream);
    b.box([-.072,y+.017,-.014],[.023,.002,.081],'#e7dbb9');
  }
  return b.mesh(name,.81,0);
}

export function makeVisitObjects(score:Performance){
  const root=new T.Group();
  const moving:{name:Piece;mesh:T.Mesh}[]=[];
  function add(name:Piece,mesh:T.Mesh){
    if(!mesh.name||mesh.name==='returned')mesh.name=name;
    root.add(mesh);moving.push({name,mesh});
  }
  const on=(id:string)=>score.visible.some(a=>a.id===id);
  if(hasVisitObjects(score))switch(score.scene.chapter){
    case 14:
      root.add(table(false));
      if(on('caiming'))add('requests',request(true));
      if(on('wangxifeng')){
        add('returned-one',request(false));
        add('returned-two',request(false));
      }
      break;
    case 60:
      root.add(kang());
      if(on('fangguan')&&on('jiahuan'))add('packet',packet());
      break;
    case 73:root.add(emptyCasket());break;
    case 89:if(on('mingyan'))add('peacock',featherCape());break;
    case 90:if(on('fenger'))add('clothes',clothes());break;
    case 118:
      if(on('baoyu')){
        root.add(table(true));add('zhuangzi',sewnBooks('zhuangzi'));
      }
      for(const id of ['sheyue','qiuwen','yinger'] as const)if(on(id))add(id,sewnBooks('books-'+id));
  }
  function update(t:number){
    for(const {name,mesh} of moving){
      const o=visitPlace(name,t);
      mesh.position.set(...o.position);mesh.rotation.set(...o.rotation,'YXZ');
    }
  }
  return {root,update,dispose(){
    root.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose()}});
  }};
}
function Props({score,phase}:StageShot){
  const item=useMemo(()=>makeVisitObjects(score),[score]);
  const update=()=>item.update(phase.current);
  useLayoutEffect(update);
  useFrame(update,-1);
  useLayoutEffect(()=>()=>item.dispose(),[item]);
  return <primitive object={item.root} dispose={null}/>;
}
export default function VisitObjects(props:StageShot){
  return hasVisitObjects(props.score)?<Props {...props}/>:null;
}
