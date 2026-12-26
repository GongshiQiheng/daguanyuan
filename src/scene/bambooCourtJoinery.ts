import {BoxGeometry,Group} from 'three';
import {Inlay} from '../repertory/inlay';
import {dryingCloths} from '../repertory/setPose';
import type {Performance} from '../repertory/director';
import {dryingSilk} from './bambooCourtSilk';
import {bambooRailWindow} from './bambooRailWindow';

const lacquer='#683b2d',bark='#4e3127',wood='#976349',reed='#c39a5e',gilt='#ce9c56';
const jade='#30594f',leaf='#67866a';
const railShift=-.0156;

// Short freestanding section of drying rail on the ground just below
// the existing west window. The gesture ends at the first folded square.
function railing(){
  const g=new Inlay();
  for(const side of [-1,1]){
    const x=side*1.091;
    g.box([x,.048,.295],[.207,.096,.192],bark,.011);
    g.box([x,.115,.271],[.114,.051,.12],wood);
    g.box([x,.479,.263],[.079,.766,.083],lacquer);
    g.line([[x,.849,.262],[x,1.301,.262]],.023,wood);
    for(const y of [.143,.799,.881,1.058,1.265])g.box([x,y,.262],[.078,.018,.077],gilt);
    g.bead([x,1.303,.262],[.034,.023,.034],reed);
    for(const h of [.214,.812])g.box([x*.894,h,.26],[.259,.031,.028],wood);
  }
  for(const y of [.186,.842]){
    g.box([0,y,.26],[2.243,.05,.058],lacquer);
    g.box([0,y+.026,.26],[2.244,.008,.059],gilt);
  }
  for(let j=-3;j<=3;j++){
    const x=j*.301;
    g.box([x,.513,.263],[.029,.606,.03],wood);
    g.box([x,.513,.263],[.137,.137,.036],lacquer,0,Math.PI/4);
    g.box([x,.513,.263],[.082,.082,.041],jade,0,Math.PI/4);
    g.box([x,.513,.263],[.03,.03,.046],gilt,0,Math.PI/4);
  }
  g.line([[-1.146,1.27,.269],[1.146,1.27,.269]],.018,reed);
  bambooRailWindow(g,railShift);
  return g.mesh('bamboo-drying-rail',.736);
}

// The two flanking carved windows are opaque in both model tiers. A
// removable propped sash fits the open 1.86 m centre bay. The original
// columns, sides, paper screens, steps, floor and roof stay in place.
function windowBay(){
  const g=new Inlay();
  const rail=(x:number,y:number,w:number,h:number,d:number,color:string,z=.086)=>
    g.box([x,y,z],[w,h,d],color);
  for(const s of [-1,1]){
    const x=.894*s;
    rail(x,1.47,.082,2.69,.127,lacquer);
    rail(x,1.448,.025,2.557,.145,wood);
    for(const y of [.773,2.137,2.583]){
      rail(x,y,.104,.082,.161,bark);
      rail(x,y+.041,.106,.01,.159,gilt);
    }
    // Side stays are clear of the inner palms and the sightline over the sill.
    g.line([[s*.806,1.196,.147],[s*.806,1.875,.942]],.018,wood);
    for(const y of [1.294,1.493,1.698])g.line([[s*.806,y,.147+(y-1.196)*1.17],
      [s*.806,y+.017,.167+(y-1.196)*1.17]],.021,gilt);
  }
  rail(0,.451,1.737,.639,.091,lacquer);
  rail(0,.794,1.866,.077,.247,bark);
  rail(0,.835,1.849,.015,.251,wood);
  for(const side of [-1,1]){
    rail(0,.451,1.581,.459,.027,jade,.086+side*.053);
    for(const sign of [-1,1]){
      rail(0,.451+sign*.24,1.623,.014,.019,gilt,.086+side*.064);
      rail(sign*.802,.451,.015,.477,.019,gilt,.086+side*.064);
    }
    for(const x of [-.601,-.299,0,.299,.601]){
      g.box([x,.451,.086+side*.076],[.15,.15,.018],leaf,0,Math.PI/4);
      g.box([x,.451,.086+side*.087],[.117,.117,.012],jade,0,Math.PI/4);
      g.ring([x,.451,.086+side*.094],.055,.006,gilt);
    }
  }
  rail(0,2.161,1.79,.075,.141,bark);
  rail(0,2.457,1.744,.532,.064,jade);
  rail(0,2.708,1.841,.108,.159,lacquer);
  for(let j=-4;j<=4;j++){
    const x=j*.18;
    for(const y of [2.248,2.611])rail(x,y,.181,.017,.086,gilt);
    rail(x,2.435,.017,.36,.083,leaf);
    g.box([x,2.423,.084],[.115,.115,.094],gilt,0,Math.PI/4);
    g.box([x,2.423,.084],[.091,.091,.106],jade,0,Math.PI/4);
  }
  const tilt=-1.29;
  const pane=(x:number,y:number,w:number,h:number,d:number,color:string)=>{
    g.add(new BoxGeometry(w,h,d),color,[x,2.123+y*Math.cos(tilt),.136+y*Math.sin(tilt)],[tilt,0,0]);
  };
  for(const s of [-1,1]){
    pane(.424*s,-.629,.82,1.259,.021,'#f1dfb5');
    for(const i of [-1,0,1])pane(.424*s+i*.397,-.629,.029,1.261,.048,lacquer);
  }
  for(const y of [-.03,-.217,-1.037,-1.237])pane(0,y,1.667,.031,.051,wood);
  // A thin wooden landing levels the step below Xiangling with Tanchun's
  // surveyed floor. The strip by the sill straddles the original threshold.
  for(let i=0;i<6;i++){
    g.box([0,-.045,.525+i*.167],[1.821,.09,.166],i%2?'#734833':'#77503c');
  }
  g.box([0,-.053,1.456],[1.845,.106,.036],bark);
  return g.mesh('bamboo-open-window',.719);
}

export function bambooCourtProps(score:Pick<Performance,'id'>){
  const rail=score.id==='original80.034.railing/moment';
  if(!rail&&score.id!=='original80.048.rhyme/window'&&score.id!=='original80.048.rhyme/mishear')return;
  const root=new Group(),fixed=rail?railing():windowBay();
  const cloth=rail?dryingSilk():undefined;
  fixed.receiveShadow=true;
  root.add(fixed);
  if(cloth){
    // Keep the front fold under the fingers, with the rod behind them.
    cloth.position.z=fixed.position.z=railShift;
    root.add(cloth);
  }
  const breeze=dryingCloths(cloth);
  return {root,fixed,cloth,update(t:number){breeze?.(t)},dispose(){
    fixed.geometry.dispose();fixed.material.dispose();
    cloth?.geometry.dispose();cloth?.material.dispose();
  }};
}
