import {useLayoutEffect,useMemo} from 'react';
import {Inlay} from './inlay';
import type {StageShot} from './stagePhase';
import {towerScene} from './towerActions';

const dark='#623626',wood='#8b4a30',gold='#c6955c';
function stand(b:Inlay,x:number,z:number,h:number){
  // Leave the carved apron below the top exposed. Li Wan specifically
  // warns against damaging the ya-zi while the furniture is moved.
  b.box([x,h-.029,z],[.574,.058,.402],wood,.014);
  b.box([x,h-.016,z],[.577,.008,.405],gold);
  b.box([x,h-.079,z],[.478,.042,.304],dark);
  b.box([x,h-.111,z],[.515,.026,.342],wood);
  for(const s of [-1,1]){
    const a=x+.217*s;
    b.box([a,h*.48,z],[.027,.029,.264],dark);
    for(const k of [-1,1]){
      const d=z+.131*k;
      b.box([a,(h-.143)/2+.023,d],[.046,h-.117,.046],wood,.008);
      b.box([a,.023,d],[.064,.046,.061],dark,.011);
      b.line([[a,h-.232,d],[a-s*.033,h-.162,d],[a-s*.109,h-.143,d],[x,h-.142,d]],.016,dark);
      b.line([[a,h-.195,d],[a,h-.146,z]],.012,dark);
    }
  }
}

export function towerFurniture(garden=false){
  const b=new Inlay();
  stand(b,1.473,.044,.869);
  stand(b,1.714,-.451,.923);
  stand(b,2.071,.095,.861);
  // The passage in the replay set is a stage entrance. In the courtyard
  // the actual building and steps already supply this part of the view.
  if(!garden){
    for(let i=0;i<11;i++){
      const y=.148*(i+1),z=-1.338-.255*i;
      b.box([0,y-.041,z],[1.728,.082,.266],wood);
      b.box([0,y-.137,z-.107],[1.712,.119,.041],dark);
      b.box([0,y-.026,z+.135],[1.73,.011,.006],gold);
    }
    for(const s of [-1,1]){
      const x=s*.806;
      b.line([[x,.84,-1.241],[x,2.413,-3.952]],.039,dark);
      for(let i=0;i<11;i+=2){
        b.box([x,.148*(i+1)+.354,-1.338-.255*i],[.043,.759,.045],wood);
      }
    }
  }
  return b.mesh('tower-stands',.62,.07);
}

function Furniture({garden}:{garden:boolean}){
  const mesh=useMemo(()=>towerFurniture(garden),[garden]);
  useLayoutEffect(()=>()=>{mesh.geometry.dispose();mesh.material.dispose()},[mesh]);
  return <primitive object={mesh} dispose={null}/>;
}

export function TowerProps({score,garden=false}:StageShot&{garden?:boolean}){
  return score.scene.id===towerScene?<Furniture garden={garden}/>:null;
}
