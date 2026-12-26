import {
  AdditiveBlending,BufferGeometry,DoubleSide,Group,Material,Mesh,MeshLambertMaterial,MeshStandardMaterial,
  PlaneGeometry,ShaderMaterial,
} from 'three';
import {Surface} from '../hill/surface.ts';
import {grain,sprays} from '../hill/atlas.ts';
import {bringToLife} from '../hill/hill.ts';
import {castBronze,finishPart,layerFor,shadowPrint,trimSet} from './finishes.ts';
import {courtyardBeds} from './planting.ts';
import {haft,panelOrnaments,rearCourt} from './hardware.ts';
import {knocker} from './knocker.ts';

function halo(clock:{value:number}) {
  // Depth-test the soft fringe against the posts, open gate and actors.
  // The centre is left to the actual emissive silk shade in the GLB.
  const base=new PlaneGeometry(1,1);
  const group=new Group();
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms:{lightClock:clock},
    vertexShader:`
      varying vec2 tex;
      void main(){
        tex=uv-.5;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        mv.xy+=position.xy*1.733;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 tex;
      uniform float lightClock;
      void main(){
        float radius=length(tex*vec2(2.04,1.82));
        float f=pow(max(0.,1.-radius),3.84);
        float halo=.349+.024*sin(lightClock*2.31);
        gl_FragColor=vec4(1.,.59,.242,halo*f);
      }`,
  });
  for(const x of [-1,1])for(const z of [-1,1]){
    const m=new Mesh(base,material);
    m.position.set(1.32*x,2.14,.64*z);
    m.name='lamp-halo';m.renderOrder=6;m.frustumCulled=false;
    group.add(m);
  }
  return {group,base,material};
}

export function makeCourt(night:boolean,full:boolean){
  const time={value:0},branch=shadowPrint(),wood=grain(),flora=sprays();
  wood.anisotropy=full?4:1;
  const overlays=new Group();
  overlays.name='court-garden';
  const branches=new Surface(),stones=new Surface(),flowers=new Surface(),leaves=new Surface(),accent=new Surface();
  courtyardBeds(stones,branches,leaves,flowers,full);
  rearCourt(accent,leaves,full);
  const rough=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,map:wood,roughness:.972});
  const petals=new MeshLambertMaterial({side:DoubleSide,vertexColors:true,emissive:0x270e0c,emissiveIntensity:night?.71:.13});
  const hardware=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,metalness:.28,roughness:.54});
  const bronze=castBronze(wood);
  const greenery=bringToLife(time,flora);
  const materials=new Set<Material>([rough,petals,hardware,greenery,bronze]);
  const geometries=new Set<BufferGeometry>();
  function piece(name:string,s:Surface,m:Material,cast=false){
    const g=s.geometry(name,m===greenery);
    geometries.add(g);
    const mesh=new Mesh(g,m);
    mesh.name=name;mesh.castShadow=cast&&full;mesh.receiveShadow=full;
    return mesh;
  }
  overlays.add(piece('garden-limestone',stones,rough,true),piece('arched-crabapple',branches,rough,true),
    piece('garden-flowers',flowers,petals),piece('garden-sprays',leaves,greenery,true),piece('red-silk-and-joinery',accent,hardware));
  if(night){
    const lights=halo(time);
    overlays.add(lights.group);
    materials.add(lights.material);geometries.add(lights.base);
  }
  const fittings=new Map<string,Mesh>();
  for(const s of [-1,1]){
    const metal=new Surface();
    knocker(metal,s,full);
    panelOrnaments(metal,s);
    fittings.set(s===-1?'gate_left':'gate_right',piece('bronze-rosette',metal,bronze,true));
  }
  const bar=new Surface();
  haft(bar);
  fittings.set('bolt',piece('bar-brass-bindings',bar,bronze));
  const undo:Array<()=>void>=[];
  let active=true;
  function mount(model:Group){
    if(undo.length)throw Error('Gate garden already mounted');
    active=true;
    model.traverse(o=>{
      if(!(o instanceof Mesh)||!(o.material instanceof MeshStandardMaterial))return;
      if(o.name==='set-leaf'||o.name==='set-petal'){
        const visible=o.visible;
        o.visible=false;
        undo.push(()=>{o.visible=visible;});
        return;
      }
      const part=layerFor(o.name);
      if(!part)return;
      const mat=o.material,geometry=o.geometry;
      const pigment=finishPart(mat,part,time,night,wood,branch);
      o.material=pigment;
      if(part==='cedar'||part==='stone'||(part==='metal'&&o.name.startsWith('gate_'))){
        const local=trimSet(geometry,part);
        o.geometry=local;
        undo.push(()=>{o.geometry=geometry;local.dispose();});
      }
      undo.push(()=>{o.material=mat;pigment.dispose();});
    });
    for(const [key,item] of fittings){
      const parent=model.getObjectByName(key);
      if(!parent)continue;
      parent.add(item);
      undo.push(()=>{parent.remove(item);});
    }
  }
  const dispose=()=>{
    if(!active)return;
    active=false;
    for(const restore of undo)restore();
    undo.length=0;
    for(const g of geometries)g.dispose();
    for(const m of materials)m.dispose();
    for(const map of [branch,wood,flora])map.dispose();
  };
  return {overlays,time,mount,dispose};
}
