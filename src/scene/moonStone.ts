import {BoxGeometry,CylinderGeometry,LatheGeometry,Vector2,type BufferGeometry} from 'three';

// All dimensions are in metres from the temporary stone landing. The
// original 24-sided ring has a 1.70 m opening, centred at y=1.750 m
// in the site. These thin, rounded stone courses fit over that same ring.
export const archCentre=1.524;
export const sillCentre=-.026;

type Add=(part:BufferGeometry,tint:string)=>void;
export function dressMoonGate(add:Add,compact:boolean){
  // This batch has no map. Tag parts in the spare first UV component so
  // the whole sill, ring, steps, wall and metal trim use one draw.
  const set=(part:BufferGeometry,kind:number,tint:string)=>{
    const uv=part.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setX(i,kind);
    add(part,tint);
  };
  const box=(kind:number,color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>
    set(new BoxGeometry(w,h,d).translate(x,y,z),kind,color);
  const stone='#908c7e',slate='#676b64',lime='#c6b89e';
  // A continuous slab just above the existing route at 0.220 m. Do not
  // bury the actor contact projections 6 mm above the performance floor.
  box(2,stone,0,-.094,.143,11.83,.188,5.866);
  // On the inner side two narrow steps return to the lower court.
  box(5,slate,0,-.109,-2.943,5.25,.087,.318);
  box(5,slate,0,-.143,-3.23,4.94,.05,.262);

  const relief=compact?
    [[1.984,-.269],[1.997,-.288],[1.981,-.304],[1.747,-.304],[1.717,-.328],[1.68,-.322],[1.663,-.307]]:
    [[1.984,-.266],[1.997,-.288],[1.991,-.303],[1.953,-.308],[1.944,-.301],[1.753,-.301],
      [1.742,-.292],[1.727,-.298],[1.718,-.316],[1.701,-.329],[1.682,-.326],[1.667,-.316],[1.662,-.294]];
  // Lathe profile starts at the back. At the front the decreasing
  // radius faces out of the court. The inside of the arch faces inwards.
  const rim=relief.map(([r,z])=>new Vector2(r,-z));
  const profile=[...rim,...relief.slice().reverse().map(([r,z])=>new Vector2(r,z)),rim[0]];
  const ring=new LatheGeometry(profile,compact?80:128).rotateX(Math.PI/2).translate(0,archCentre,sillCentre);
  set(ring,4,stone);
  for(const s of [-1,1]){
    // The straight wall stops 2 m from the axis. Trim the return behind
    // the new reveal. The hidden overlap prevents strips of sky at grazing angles.
    const band=(x:number,w:number,y:number,h:number)=>{
      if(h<=0)return;
      box(3,lime,s*x,y,sillCentre,w,h,.507);
    };
    const width=.052;
    for(let i=0;i<22;i++){
      const x=.762+(i+.5)*width;
      const dy=Math.sqrt(Math.max(0,1.906**2-x*x));
      const low=archCentre-dy,upper=archCentre+dy;
      if(low>0)band(x,width,low*.5,low);
      if(upper<2.501)band(x,width,(upper+2.501)*.5,2.501-upper);
    }
    band(6.454,9.096,1.25,2.5);
    box(5,slate,s*6.275,.172,sillCentre,9.45,.362,.593);
    box(5,stone,s*6.322,.354,sillCentre,9.356,.034,.627);
    box(5,stone,s*6.361,.383,sillCentre,9.278,.034,.594);
    // Cover the model's narrow raised stone verge in a single coping.
    box(5,slate,s*1.4,.027,1.495,.125,.054,2.99);
    box(5,'#aba694',s*1.4,.052,1.495,.133,.012,2.99);
    // A black-stone flower bed keeps the branch roots on the soil and
    // lets the moving cloth pass through the centre and along both sides.
    for(const face of [-1,1]){
      box(6,'#483f2e',s*4.18,.009,face*1.164,3.35,.032,1.63);
      box(5,slate,s*4.16,.041,face*2.004,3.419,.083,.092);
      box(5,stone,s*4.16,.087,face*2.004,3.419,.017,.081);
      box(5,slate,s*2.50,.041,face*1.165,.109,.083,1.594);
    }
    // Match the existing Sunwen column centres and the 0.46 m square foot.
    const post=s*2.4;
    for(const [y,top,base,h] of [[.473,.188,.223,.039],[.512,.194,.18,.042],[.542,.175,.196,.024]]){
      set(new CylinderGeometry(top,base,h,compact?12:24).translate(post,y,.424),5,slate);
    }
    // The fast architectural layer can arrive after the actors. The
    // lacquer sleeve spans the complete 0.444–3.274 m timber in both LODs.
    set(new CylinderGeometry(.15,.155,2.755,compact?20:32).translate(post,1.897,.424),8,'#7d2d21');
    for(const y of [.558,.642,3.163])set(new CylinderGeometry(.161,.161,.014,compact?20:32).translate(post,y,.424),7,'#bb8b4e');
    set(new CylinderGeometry(.195,.168,.053,compact?20:32).translate(post,3.214,.424),8,'#562b1e');
    // A bevel and a flat lip in front of the chipped original footing.
    box(5,slate,post,.222,.424,.478,.448,.481);
    box(5,stone,post,.445,.424,.489,.03,.497);
  }
  box(5,stone,0,.009,sillCentre,2.094,.022,.482);
}
