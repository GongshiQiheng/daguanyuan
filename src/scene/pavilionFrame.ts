import {BufferAttribute,CatmullRomCurve3,Color,CylinderGeometry,Group,Mesh,MeshBasicMaterial,PlaneGeometry,TorusGeometry,TubeGeometry,Vector3} from 'three';
import {Inlay} from '../repertory/inlay';
import {dicuiEaves} from './dicuiEaves';
import {dicuiFinish} from './dicuiFinish';

// Chapter 27 calls for a papered carved screen. The surveyed pavilion is
// open, so this temporary piece fits *inside* its existing stone platform,
// below the roof, without changing the place model or its saved openings.
// Stage-local Y=0 is the shared high/low deck. The flying fan passes just
// in front of the lattice; both girls approach the rings from behind.
const pine='#416e63',lacquer='#30554e',dark='#1a3630',jade='#77998b';
const braid='#a87942',gilt='#dcb871',cedar='#704234',ink='#41544b';
const hinge=2.244;

// A slight backlit wash across the paper, with a darker edge at each rail.
// Each pane shares the paint with its timber. No image or draw per pane.
function screen(g:Inlay,x:number,z:number,moving:boolean,compact:boolean){
  const width=1.27,bottom=.844,height=1.37,cy=bottom+height*.5;
  for(const side of [-1,1]){
    const sheet=new PlaneGeometry(width,height,compact?6:11,compact?8:13);
    if(side<0)sheet.rotateY(Math.PI);
    g.add(sheet,'#fff0c9',[x,cy,z]);
    const {color,position}=g.parts[g.parts.length-1].attributes;
    for(let j=0;j<position.count;j++){
      const a=position.getX(j)-x,b=position.getY(j)-cy;
      const band=Math.pow(Math.abs(a)*1.574,6)+Math.pow(Math.abs(b)*1.46,6);
      const glow=.886-.184*band+.115*b+.056*Math.cos(7.13*a+5.2*b);
      color.setXYZ(j,glow,glow*.948,glow*.78);
    }
  }
  for(const s of [-1,1]){
    g.box([x+s*.619,cy,z],[.04,height+.027,.036],pine);
    g.box([x,cy+s*.678,z],[width,.049,.036],pine);
    g.box([x+s*.574,cy,z],[.011,height-.08,.023],braid);
    g.box([x,cy+s*.621,z],[width-.08,.012,.023],braid);
  }
  // Narrow head and foot rails, with a single lozenge centred in each.
  for(let i=-2;i<=2;i++){
    const u=x+i*.228;
    g.box([u,cy,z],[.017,1.229,.025],lacquer);
    for(const s of [-1,1]){
      g.box([u,cy+.493*s,z],[.099,.099,.022],pine,0,Math.PI/4);
      g.box([u,cy+.493*s,z],[.046,.046,.028],gilt,0,Math.PI/4);
    }
  }
  for(const h of [-.405,-.354,.354,.405])g.box([x,cy+h,z],[width-.12,.018,.025],lacquer);
  for(const s of [-1,1]){
    g.box([x+s*.343,cy,z],[.017,.711,.024],pine);
    g.box([x+s*.284,cy,z],[.117,.018,.027],pine);
  }
  // Cloud-shaped braces at the waist, in the same green as the open rails.
  g.add(new TorusGeometry(.172,.0115,5,compact?18:24),pine,[x,cy,z]);
  for(const s of [-1,1])for(const q of [-1,1]){
    g.box([x+s*.171,cy+q*.274,z],[.141,.015,.024],pine);
    g.box([x+s*.108,cy+q*.314,z],[.015,.093,.024],pine);
  }
  if(!moving)return;
  const hand=Math.sign(x)*.137;
  g.box([hand,1.104,.022],[.062,.098,.009],braid,.003);
  g.line([[hand,1.09,.022],[hand,1.09,-.053]],.0095,braid);
  g.ring([hand,1.044,-.052],.043,.0068,gilt);
}

// The lower panel is recessed on the inside. This keeps the narrow gap
// below the sash clear of fingers as the actors withdraw their hands.
function parapet(g:Inlay,x:number,z:number,compact:boolean){
  g.box([x,.366,z],[1.267,.721,.069],lacquer);
  g.box([x,.751,z+.056],[1.267,.127,.027],pine);
  g.box([x,.811,z+.055],[1.269,.014,.036],braid);
  for(const side of [-1,1]){
    const at=(d:number)=>z+side*d;
    g.box([x,.371,at(.038)],[1.132,.513,.021],pine);
    for(const up of [-1,1]){
      g.box([x,.371+up*.262,at(.052)],[1.145,.017,.018],braid);
      g.box([x+up*.557,.371,at(.052)],[.017,.518,.018],braid);
      g.box([x+up*.59,.37,at(.049)],[.019,.606,.011],jade);
      g.box([x,.37+up*.302,at(.049)],[1.19,.019,.011],jade);
      for(const s of [-1,1]){
        const y=.371+up*.183;
        g.box([x+s*.475,y,at(.056)],[.069,.069,.016],jade,0,Math.PI*.25);
      }
      const stem=new CatmullRomCurve3([[.43,.4],[.34,.344],[.257,.437],[.156,.373]]
        .map(([u,y])=>new Vector3(x+up*u,y,at(.05))));
      g.add(new TubeGeometry(stem,compact?6:8,.011,4),jade);
    }
    g.add(new TorusGeometry(.135,.012,4,compact?16:22),braid,[x,.373,at(.055)]);
    for(let i=0;i<4;i++)g.box([x+.054*Math.cos(i*Math.PI/2),.373+.054*Math.sin(i*Math.PI/2),at(.055)],
      [.073,.073,.012],jade,0,Math.PI/4);
    g.box([x,.373,at(.064)],[.046,.046,.017],gilt,0,Math.PI/4);
  }
}

function frame(compact:boolean){
  const g=new Inlay();
  for(const s of [-1,1]){
    parapet(g,.635*s,.004,compact);
    parapet(g,2.046*s,-.107,compact);
    screen(g,2.046*s,-.101,false,compact);
    for(const offset of [1.353,2.756]){
      const x=offset*s;
      g.box([x,1.58,-.063],[.142,3.16,.189],pine,.01);
      g.box([x,.093,-.063],[.202,.186,.213],dark,.01);
      g.box([x,.205,-.063],[.177,.046,.213],braid);
      for(const side of [-1,1]){
        g.box([x,1.37,side*.098-.063],[.099,2.192,.01],lacquer);
        for(const k of [-1,1])g.box([x+k*.039,1.37,side*.105-.063],[.009,2.15,.006],braid);
        g.box([x,2.384,side*.117-.063],[.069,.069,.012],gilt,0,Math.PI/4);
      }
      g.box([x,2.923,-.063],[.257,.088,.244],cedar);
      g.box([x,2.989,-.063],[.377,.048,.255],braid);
    }
    for(const u of [.296,1.115]){
      const x=s*u;
      g.box([x,2.296,-.041],[.046,.134,.027],braid);
      g.add(new CylinderGeometry(.022,.022,.087,12),braid,[x,hinge,0],[0,0,Math.PI/2]);
    }
    // Tie the screens into the existing diagonal pair of wooden columns
    // centred on x=±sqrt(8), z=±sqrt(8) in the pavilion's own coordinates.
    g.box([s*2.81,3.094,-1.1],[.183,.154,5.66],cedar);
    g.box([s*2.81,3.013,-1.1],[.196,.016,5.66],braid);
    g.box([s*2.81,3.208,-1.1],[.209,.073,5.66],lacquer);
  }
  g.box([0,2.354,-.054],[5.621,.153,.148],lacquer);
  g.box([0,2.44,-.054],[5.603,.027,.156],braid);
  g.box([0,3.123,-.061],[5.558,.166,.16],cedar);
  g.box([0,3.058,-.061],[5.576,.038,.176],pine);
  for(let j=-8;j<=8;j++){
    g.box([j*.319,2.722,-.065],[.378,.024,.052],ink,0,Math.PI/3.26);
    g.box([j*.319,2.722,-.065],[.378,.024,.052],ink,0,-Math.PI/3.26);
    g.box([j*.319,2.722,-.065],[.067,.067,.062],braid,0,Math.PI/4);
  }
  for(const y of [2.559,2.886])g.box([0,y,-.065],[5.556,.031,.066],pine);
  dicuiEaves(g,compact);
  return g.mesh('pavilion-screen',.704,.047);
}

// Soft shadow at the foot of the reversible partition. It sits between the
// surveyed platform at y=-0.000046 and the moving foot shadows at y=.006.
function shadow(compact:boolean){
  const g=new PlaneGeometry(6.08,1.462,compact?18:36,compact?10:16),p=g.attributes.position;
  const colors=new BufferAttribute(new Float32Array(4*p.count),4),tint=new Color('#201712');
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),u=p.getY(i);
    const across=Math.max(0,x-2.68);
    const strength=Math.exp(-7*Math.abs(u)-36*across*across);
    colors.setXYZW(i,tint.r,tint.g,tint.b,.82*strength);
  }
  g.setAttribute('color',colors);g.rotateX(-Math.PI/2);g.translate(0,.002,-.049);
  return new Mesh(g,new MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}));
}

export function pavilionFrame(compact=false){
  const fixed=frame(compact),leaves=new Inlay(),root=new Group();
  for(const side of [-1,1])screen(leaves,.635*side,.034,true,compact);
  const sash=leaves.mesh('pavilion-shutter',.672,.075),contact=shadow(compact);
  sash.geometry.translate(0,-hinge,0);
  sash.position.y=hinge;
  dicuiFinish(fixed.material,0);
  dicuiFinish(sash.material,hinge);
  fixed.receiveShadow=sash.receiveShadow=true;
  contact.name='pavilion-contact';
  root.add(fixed,sash,contact);
  function dispose(){
    for(const mesh of [fixed,sash,contact]){mesh.geometry.dispose();mesh.material.dispose()}
  }
  return {root,fixed,sash,dispose};
}
