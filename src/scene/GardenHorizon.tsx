import {useRamble} from '../journey/ramble';
import {useLayoutEffect,useMemo} from 'react';
import {useCourt} from '../repertory/court';
import * as THREE from 'three';
import {useGarden} from '../state/store';
import type {GardenSeason} from './seasonMaterials';

const day:Record<GardenSeason,string[]>={
 spring:['#f8e8d2','#9ac7d3','#9fb3ab','#839e92'],
 summer:['#f7eacf','#8ab9ca','#93aeae','#74938c'],
 autumn:['#fee6c1','#a2b8c3','#bea994','#938c77'],
 winter:['#f0ede5','#b1c3d4','#b2c4c9','#94a7b3'],
};
const moon=['#526a7d','#132338','#334856','#263943'];

/** Three keeps the compiled material's uniform object. Update its values in
 * place when light or season changes, even after the scene has gone idle. */
export function skyPalette(){
 return {haze:{value:new THREE.Color()},zenith:{value:new THREE.Color()},
  ridge:{value:new THREE.Color()},foothill:{value:new THREE.Color()},daylight:{value:1},midAutumn:{value:0}};
}

export function skyLight(values:ReturnType<typeof skyPalette>,season:GardenSeason,night:boolean){
 const shades=night?moon:day[season];
 (['haze','zenith','ridge','foothill'] as const).forEach((key,i)=>values[key].value.set(shades[i]));
 values.daylight.value=night?0:1;
}

// No texture or screen-space plane. The sky uses the camera rotation alone,
// so the two distant ridgelines meet at the same azimuth after a complete orbit.
const vertex=`
varying vec3 ray;
void main(){
 ray=position;
 // End the sky in fully fogged space. At the far clip plane the edge of
 // the finite base mesh would otherwise cut a hard line across the hills.
 float distanceToMist=max(128.,length(cameraPosition)+35.)+250.;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*(distanceToMist+8.),1.);
}`;
const fragment=`
varying vec3 ray;
uniform vec3 haze;
uniform vec3 zenith;
uniform vec3 ridge;
uniform vec3 foothill;
uniform float daylight;
uniform float midAutumn;
float hash2(vec2 p){
 return fract(sin(dot(p,vec2(123.2,371.19)))*43758.5453);
}
float grain(vec2 p){
 vec2 f=fract(p),q=floor(p); f=f*f*(3.-2.*f);
 return mix(mix(hash2(q),hash2(q+vec2(1,0)),f.x),
  mix(hash2(q+vec2(0,1)),hash2(q+vec2(1,1)),f.x),f.y);
}
float relief(vec2 v){
 return grain(v)*.52+grain(v*2.3)*.27+grain(v*5.3)*.14+grain(v*12.2)*.07;
}
void main(){
 vec3 view=normalize(ray);
 float y=view.y;
 vec2 v=view.xz;
 vec3 sky=mix(haze,zenith,1.-exp(-max(y,0.)*10.5));
 float draft=grain(v*5.6+vec2(3.14,7.31));
 float veil=smoothstep(.42,.79,relief(v*11.+y*vec2(22.,61.)+.85*draft));
 sky=mix(sky,haze,.36*veil*smoothstep(.01,.10,y));
 if(daylight<.5){
  // A fixed azimuth makes the moon pass behind buildings and foliage.
  // The view ray is also used by the real reflection pass on the pond.
  vec3 disk=normalize(mix(vec3(-.19,.021,-.98),vec3(-.276,.145,.96),midAutumn));
  float d=length(view-disk);
  float shine=exp(-d*12.)*.097+exp(-d*65.)*.34;
  float radius=.0081+.0137*midAutumn;
  float face=1.-smoothstep(radius-.0009,radius+.0009,d);
  float cirrus=smoothstep(.34,.79,relief(v*13.+y*vec2(26.,67.)));
  float gauze=1.-smoothstep(.06,.33,y);
  sky+=vec3(.7,.83,.99)*shine+vec3(.024,.034,.042)*gauze;
  float craters=relief(vec2(view.x*131.,view.y*136.)+vec2(3.,9.));
  sky=mix(sky,vec3(1.,.925,.70)*(1.-midAutumn*.21*craters),face);
  sky+=vec3(.05,.065,.09)*midAutumn*exp(-d*7.);
  sky=mix(sky,haze,cirrus*.34);
 }
 float air=1.-smoothstep(50.,230.,cameraPosition.y);
 float dip=min(abs(cameraPosition.y)*.00136,.23);
 float massif=grain(v*6.7+vec2(1.27,2.13));
 float peak=relief(v*13.+vec2(83.,19.))*.068+.043*(massif-.49)-.002-dip;
 float hill=relief(v*21.+vec2(18.,33.))*.055-.019-dip;
 // Let warm haze settle below the crests. Subordinate spurs follow the
 // view ray, keeping the shoreline reflection and sky continuous on orbit.
 float spur=grain(v*92.+vec2(34.,-58.)*(y+dip));
 float folds=grain(v*41.+vec2(11.,-27.)*(y+dip));
 float shoulder=.007*(folds-.55)+.003*(spur-.5);
 float lowMist=smoothstep(.003,.040,peak-y);
 // The same folds that shape the silhouette shade its lit faces. Let
 // mist settle in the low valleys without painting another outline.
 float lightFace=smoothstep(.34,.87,.37*folds+.43*spur+.2*massif);
 float valley=smoothstep(.001,.027,hill-y);
 vec3 highCountry=mix(ridge,haze,.315*lowMist)*(.907+.153*lightFace);
 vec3 nearCountry=mix(foothill,ridge,.43*valley)*(.824+.23*lightFace+.073*folds);
 sky=mix(sky,highCountry,air*.68*(1.-smoothstep(peak-.0009,peak+.0009,y-shoulder)));
 sky=mix(sky,nearCountry,air*.76*(1.-smoothstep(hill-.0008,hill+.0008,y-.65*shoulder)));
 vec3 horizon=mix(vec3(.0185,.0467,.0704),vec3(.768,.799,.680),daylight);
 float earthLine=-abs(cameraPosition.y)/(max(128.,length(cameraPosition)+35.)+250.);
 sky=mix(horizon,sky,smoothstep(earthLine+.002,earthLine+.059,y));
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
}`;

/** A distant, interpretive landscape beyond the placed city blocks. */
export default function GardenHorizon(){
 const season=useGarden(s=>s.season),night=useGarden(s=>s.timeOfDay==='night');
 const visit=useRamble(s=>s.sightId==='aojingxiguan');
 const mid=useCourt(s=>s.session?.shot.placeId==='aojingxiguan');
 const uniforms=useMemo(skyPalette,[]);
 useLayoutEffect(()=>{uniforms.midAutumn.value=mid||visit?1:0},[uniforms,mid,visit]);
 useLayoutEffect(()=>skyLight(uniforms,season,night),[uniforms,season,night]);
 return <mesh name="远山与天色" frustumCulled={false} renderOrder={1000}>
  <sphereGeometry args={[1,24,12]}/>
  <shaderMaterial side={THREE.BackSide} depthWrite={false} toneMapped={false}
   uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}/>
 </mesh>;
}
