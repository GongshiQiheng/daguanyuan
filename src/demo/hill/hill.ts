import {
  DoubleSide, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial,
  type Material, type Texture,
} from 'three';
import {Surface,type Side} from './surface.ts';
import {hillSite,earth,bank} from './terrain.ts';
import {limestone} from './limestone.ts';
import {grove,verge} from './grove.ts';
import {carpet,implementsAtMound} from './keepsakes.ts';
import {grain,sprays} from './atlas.ts';
import {gardenWall} from './wall.ts';
import {handProps,evidenceAt,pickups} from './gathering.ts';
import {returnRoad} from './returnRoad.ts';

// Only the first three share a terrain, walking marks and pickable flowers.
export type HillScene=Side|'return';

function scenery(side:Side,full:boolean){
  const site=hillSite(side);
  const earthworks=new Surface(),body=new Surface(),slender=new Surface();
  const growth=new Surface(),bright=new Surface();
  earth(earthworks,site,full);
  bank(earthworks,site,full);
  gardenWall(earthworks,site,full);
  limestone(earthworks,site,full);
  grove(earthworks,growth,site,full);
  verge(slender,growth,site,full);
  carpet(body,site,full);
  implementsAtMound(earthworks,body,bright,site);
  return {earthworks,body,slender,growth,bright};
}

export function bringToLife(time:{value:number},texture:Texture){
  const material=new MeshLambertMaterial({
    vertexColors:true,side:DoubleSide,map:texture,alphaTest:.37,alphaToCoverage:true,
    emissive:0x192111,emissiveIntensity:.48,
  });
  material.customProgramCacheKey=()=> 'flower-hill-spray-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.hillClock=time;
    shader.vertexShader='attribute float flex; uniform float hillClock;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float gust=sin(hillClock*1.59+position.x*1.31+position.z*.63);
        float beat=sin(hillClock*2.17+position.y*4.79+position.z*2.2);
        transformed.x+=flex*(.028*gust+.016*beat);
        transformed.z+=flex*.017*beat;
      `);
  };
  return material;
}

/** Hold the two sides of a single hill during a crossing. The actor stage
 * stays live while the composition changes. No resources survive unmount. */
export function makeHill(full:boolean){
  const time={value:0};
  const ground=grain(),leaf=sprays();
  ground.anisotropy=full?4:1;
  const foliage=bringToLife(time,leaf);
  const dry=new MeshStandardMaterial({map:ground,vertexColors:true,roughness:.97,side:DoubleSide});
  const skin=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.81});
  const brass=new MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.42,side:DoubleSide});
  const grass=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const sets=new Map<HillScene,Group>();
  const get=(side:HillScene)=>{
    const prior=sets.get(side);
    if(prior)return prior;
    const root=new Group();
    root.name=side==='return'?'return-road':'flower-hill-'+side;
    function add(layer:Surface,id:string,mat:Material,cast:boolean,receive:boolean){
      const mesh=new Mesh(layer.geometry(id,mat===foliage),mat);
      mesh.name=id;
      mesh.castShadow=cast&&full;mesh.receiveShadow=receive&&full;
      root.add(mesh);
    }
    if(side==='return'){
      const road=returnRoad(full);
      add(road.paving,'flagstone-path',dry,false,true);
      add(road.wall,'moon-gate',dry,true,true);
      add(road.gallery,'vermilion-gallery',skin,true,true);
      add(road.garden,'roadside-garden',dry,true,true);
      add(road.sprigs,'willow-and-crabapple',foliage,true,true);
    }else{
      const batch=scenery(side,full);
      add(batch.earthworks,'peach-grove',dry,true,true);
      add(batch.slender,'meadow',grass,false,true);
      add(batch.growth,'spring-foliage',foliage,true,true);
      add(batch.body,'fallen-flowers',skin,side==='back',true);
      if(side==='back')add(batch.bright,'flower-hoe',brass,true,true);
      handProps(root,skin,side,full);
      evidenceAt(root,side,{},0,0,pickups(),true);
    }
    sets.set(side,root);
    return root;
  };
  // Release the hill on the way home, but keep its textures and shaders.
  // A later visit rebuilds the mound from the player's saved evidence.
  function releaseOthers(road?:boolean){
    for(const [side,group] of sets){
      if(road===(side==='return'))continue;
      group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
      sets.delete(side);
    }
  }
  const dispose=()=>{
    releaseOthers();
    for(const m of [dry,skin,brass,grass,foliage,ground,leaf])m.dispose();
  };
  return {get,time,releaseOthers,dispose};
}
