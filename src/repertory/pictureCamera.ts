import {between,ease,type XYZ} from './staging';

function view(eye:XYZ,aim:XYZ,spread:number,fov:number){
  return {eye,aim,spread,fov};
}

export function pictureView(beat:string,t:number,aspect:number){
  const phone=1-ease(aspect,.498,1.11);
  switch(beat){
    case 'uncover':{
      const lift=ease(t,.09,.816);
      return view([.291-.081*lift,1.465-.097*lift,3.685+.699*phone-.228*lift],
        [.291+.042*phone,.998+.121*lift,-.349],.442,32);
    }
    case 'recognize':{
      // Keep the other two women outside the close shot. Move with
      // Xiangling's hand from the first figure to the second.
      const point=ease(t,.314,.638)-ease(t,.779,.961);
      return view([.021-.071*point,1.419,1.326+.388*phone],
        [.32+.058*phone-.067*point,1.102+.071*between(t,.109,.846),-.689],.529-.155*phone,27);
    }
    case 'tease':{
      const turn=ease(t,.024,.624);
      return view([.283+.185*turn,1.463,3.53+.758*phone-.196*turn],
        [.294-.079*turn,1.092,-.113],.441,34);
    }
    case 'ask':return view([.138,1.548,2.742+.253*phone],[-.08,1.136,-.124],.363,34);
    case 'enter':{
      // Match the cast cut. Only the two women by the empty frame
      // appear in this angle. Open the aisle when Xifeng arrives.
      if(t<.39)return view([-.254,1.403,2.483+.622*phone],[-.027,1.165,-.093],.418,32);
      const arrival=ease(t,.448,.821);
      return view([.501-.226*arrival,1.527,4.041+.49*phone-.419*arrival],
        [.305+.042*phone-.112*arrival,1.099,.067],.433,33);
    }
    default:throw Error('Unknown picture beat '+beat);
  }
}
