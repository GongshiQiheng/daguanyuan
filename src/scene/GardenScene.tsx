import '../loading/zonePackets';
import {stageTextures} from './textureUpload';
import {openingSky,usePrepared,useSurfaceAdditions} from './warmSurface';
import {gardenEvents} from './gardenPointer';
import {supportsStage} from '../repertory/RenderGuard';
import {pondSubject,useRamble} from '../journey/ramble';
import WalkingCamera from './WalkingCamera';
import {GardenSigns,signBoard,SignProjector} from './GardenSigns';
import FrameCapture from './FrameCapture';
import {useVisit} from '../journey/visit';
import {roomAt} from './interiorViews';
import {trimGarden} from './trimGarden';
import {applyLens, courtyardFrame, fitBox, gardenWelcomeFrame, lensFov} from './cameraFraming';
import {overviewFrame} from './overviewFraming';
import {RecoveryContext,ReportFailure,GardenRecovery,recoveryQueue} from './GardenRecovery';
import {liveShot,courtGraphics,useCourt,type SiteShot} from '../repertory/court';
import {retryChunk} from '../loading/retryChunk';
import {lens} from '../fate/lens';
import {useThread} from '../fate/entry';
import {tracksShot,siteFrame,sitePoint} from './sitePlacements';
import {useReplay} from '../repertory/navigation';
import {endLife,useLifeDetail,useLifeVisit} from '../journey/life/visit';
import {dailyFrame,dailyStop,lifeFrame} from './dailySchedule';
import GardenSeasons from './GardenSeasons';
import {useSimulation,useWorldHidden} from '../simulation/entry';
import {currentWorld} from '../simulation/worldState';
import {arrival,packets,primeOverview} from '../arrival/transfer';
import {restoreOverview} from './restoreOverview';
import {use,lazy,Suspense,useCallback,useDeferredValue,useEffect,useMemo,useRef,useLayoutEffect,Component,type ReactNode} from 'react';
import {detailModel,finishModel,prioritizeAsset,setGardenDemand} from '../loading/assetDelivery';
import {firstGarden,gardenAccents,slowArrival} from '../loading/arrival';
import NearPlanting from './NearPlanting';
import {useLoadingStages,useOpenedLayer} from '../loading/stages';
import {Canvas,useFrame,useLoader,useThree,type ThreeEvent} from '@react-three/fiber';
import {CameraControls,Line,useGLTF,useProgress,useTexture} from '@react-three/drei';
import * as THREE from 'three';
import {refineGround} from './groundSampler';
import {firstGround,hasArrivalMaps,openingTrees,CanopyLoader} from './arrivalMaps';
import {groundResources,pondResources} from './groundResources';
import {DetailResources,zoneRetryKey} from './detailResources';
import {GardenLights} from './GardenLights';
import {waterLevel,waterShape} from './waterGeometry';
import {RGBELoader} from 'three-stdlib';
import LivingTrees from './LivingTrees';
import GroundCover from './GroundCover';
import Understory from './Understory';
import SunwenPlanting from './SunwenPlanting';
import SunwenArchitecture from './SunwenArchitecture';
import GardenHorizon from './GardenHorizon';
import {prepareDecoder} from '../loading/modelDelivery';
import SunwenLandscape from './SunwenLandscape';
import {finishMaterials} from './materials';
import {useGardenShelter} from './useGardenShelter';
import {sunOffset,moonOffset} from './gardenShelter';
import {batchOverview,distantSurfaceVisible,eventPlaceId} from './batchOverview';
import {useGarden,relatedPlaces} from '../state/store';
import type {Manifest,ScenePlace,Vec3} from '../data/types';
import {GuidedTourController} from '../navigation/GuidedTourController';
const base=import.meta.env.BASE_URL;
const detailCache=new DetailResources(url=>useGLTF.clear(url));
const finishCache=new DetailResources(url=>useGLTF.clear(url));
export function findPlaceId(object:THREE.Object3D):string|null{let current:THREE.Object3D|null=object;while(current){if(current.userData.placeId)return current.userData.placeId;current=current.parent}return null}
type BoundaryProps={children:ReactNode;onRetry?:(error:Error,together:boolean)=>void;label?:string;fallback?:ReactNode;resetKey?:string;sharedGround?:boolean};
class ModelBoundary extends Component<BoundaryProps,{error:Error|null}>{
 state:{error:Error|null}={error:null};
 static getDerivedStateFromError(error:unknown){return {error:error instanceof Error?error:new Error(String(error))}}
 componentDidUpdate(previous:BoundaryProps){
  if(this.state.error&&(previous.label!==this.props.label||previous.resetKey!==this.props.resetKey))this.setState({error:null});
 }
 render(){
  const {error}=this.state,{onRetry,fallback,label}=this.props;
  if(!error)return this.props.children;
  // Overview owns retry for the texture group shared with SunwenLandscape.
  if(!onRetry||this.props.sharedGround&&zoneRetryKey(error,base)==='ground')return fallback??null;
  return <>{fallback}<ReportFailure label={label??'园景'} message={error.message}
    retry={all=>{onRetry(error,all);this.setState({error:null})}}/></>;
 }
}
// Let the visitor walk while the more expensive water and wildlife stream in.
// The special shutter requires the actual scene, not a Suspense stand-in.
function PondReady({water}:{water:'ready'|'simple'}){
 useLayoutEffect(()=>{
  useRamble.setState({water});
  return ()=>{if(useRamble.getState().water===water)useRamble.setState({water:undefined});};
 },[water]);
 return null;
}
function WildlifeReady({id}:{id:string}){
 useLayoutEffect(()=>{
  useRamble.setState({wildlife:id});
  return ()=>{if(useRamble.getState().wildlife===id)useRamble.setState({wildlife:undefined});};
 },[id]);
 return null;
}
function Wildlife({id}:{id:string}){
 const [Animal]=useStableState(()=>lazy(()=>import('./SightWildlife')));
 return <Suspense fallback={null}><Animal placeId={id}/><WildlifeReady id={id}/></Suspense>;
}
const CloisterPlum=lazy(()=>import('./CloisterPlum'));
const EstateDress=lazy(()=>import('./EstateDress'));
const ChamberFabric=lazy(()=>import('./ChamberFabric'));
const StudyDetail=lazy(()=>import('./StudyDetail'));
const WinterLodge=lazy(()=>import('./WinterLodge'));
const QujingRockery=lazy(()=>import('./QujingRockery'));
// Start the data and its owning script together, only after the shell can
// be seen. Keep the lazy identity outside the inner Suspense. The existing
// ModelBoundary removes this entire attempt on failure, so a retry gets a
// new import and the original error remains visible in GardenRecovery.
function StreetLayer({onTrees,children}:{onTrees:(rows:number[][])=>void;children:ReactNode}){
 const [Street]=useStableState(()=>lazy(()=>{
  useGLTF.preload(base+'models/urban-context.glb');
  return import('./UrbanContext');
 }));
 return <Suspense fallback={null}><Street onTrees={onTrees}/>{children}</Suspense>;
}
function PondLayer({manifest}:{manifest:Manifest}){
 const [Pond]=useStableState(()=>lazy(()=>{
  useTexture.preload(pondResources);
  return import('./GardenWater');
 }));
 return <Suspense fallback={<SimpleWater manifest={manifest}/>}>
  <Pond manifest={manifest} fallback={<SimpleWater manifest={manifest}/>}><PondReady water="ready"/></Pond>
 </Suspense>;
}
const SimulationActors=lazy(()=>import('./SimulationActors'));
let arrivalPath:string|undefined;
let gardenScene:Promise<THREE.Group|null>|undefined;
function primeModel(path:string){
 useGLTF.preload(base+path);
 prepareDecoder();
}
export function preloadGarden(path:string){
 if(arrivalPath)return;
 arrivalPath=path;
 if(packets&&path===firstGarden){
  // Keep errors local. Falling back must use the exact existing model,
  // cache, decoder and retry path, even when the guide script was blocked.
  gardenScene??=primeOverview(packets).then(result=>result&&restoreOverview(...result))
   .catch(()=>null).then(scene=>{
    if(!scene)primeModel(path);
    return scene;
   });
 }else primeModel(path);
 useTexture.preload(firstGround);
 if(hasArrivalMaps)useLoader.preload(CanopyLoader,openingTrees);
}

function RefineGround(){
 // A loader without a passive GPU upload cannot resurrect the discarded
 // preview after refineGround has switched the compiled shaders.
 const preview=useLoader(THREE.TextureLoader,firstGround);
 const full=useLoader(THREE.TextureLoader,groundResources(true));
 const {gl,invalidate}=useThree();
 useEffect(()=>{
  full[1].colorSpace=THREE.SRGBColorSpace;
  return stageTextures(gl,full,()=>{
   refineGround(preview,full);
   invalidate();
  });
 },[gl,preview,full,invalidate]);
 return null;
}

function Accents({onReady}:{onReady:(scene:THREE.Group)=>void}){
 const model=useGLTF(base+gardenAccents);
 useLayoutEffect(()=>onReady(model.scene),[model.scene,onReady]);
 return null;
}
type OverviewProps={manifest:Manifest;detailId:string|null;complete:boolean;onReady:(ready:boolean)=>void;accents:THREE.Group|null};
function Overview(props:OverviewProps){
 const scene=gardenScene?use(gardenScene):null;
 return scene?<GardenShell {...props} source={scene}/>:<OriginalShell {...props}/>;
}
function OriginalShell(props:OverviewProps){
 const {scene}=useGLTF(base+props.manifest.overview);
 return <GardenShell {...props} source={scene}/>;
}
function GardenShell({source,detailId,complete,onReady,accents}:OverviewProps&{source:THREE.Group}){
 const [light,soil,zones]=useLoader(THREE.TextureLoader,firstGround);const prepared=useMemo(()=>{soil.colorSpace=THREE.SRGBColorSpace;const clone=source.clone(true);
 // Rebuild one set of batches when the disjoint detail layer arrives.
 // Keep the current shell visible during the entire fetch and decode.
 if(accents)clone.add(accents.clone(true));
 finishMaterials(clone,light,soil,zones);
 return batchOverview(clone)},[source,light,soil,zones,accents]);
 useGardenShelter(source);
 const scene=usePrepared(prepared);
 const compactRock=useGarden(s=>s.qualityLevel==='low');
 const releases=useRef(new Map<THREE.Object3D,ReturnType<typeof setTimeout>>());
 useEffect(()=>{
  const pending=releases.current;
  // A replacement may be cancelled after linking but before its first draw.
  const held=new Set([prepared,scene]);
  for(const item of held)if(item){clearTimeout(pending.get(item));pending.delete(item)}
  // Strict Mode replays effects. Release only after a real unmount, otherwise
  // its replay would reuse a batch whose internal GPU textures are already null.
  return()=>{for(const item of held)if(item)pending.set(item,setTimeout(()=>{
   item.traverse(o=>{if(o instanceof THREE.BatchedMesh)o.dispose()});
   pending.delete(item);
  },0))};
 },[prepared,scene]);
 const time=useGarden(s=>s.timeOfDay);
 useLayoutEffect(()=>{if(!scene)return;scene.traverse(o=>{if(o instanceof THREE.BatchedMesh){
  const material=Array.isArray(o.material)?o.material[0]:o.material;
  for(const [i,id] of (o.userData.batchPlaceIds as (string|null)[]).entries())o.setVisibleAt(i,distantSurfaceVisible(id,detailId,complete,material.name));
 }if(o.userData.entityType==='place')o.visible=o.userData.placeId!==detailId;if(o instanceof THREE.Mesh){o.castShadow=!(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.name==='earth');o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial&&['lantern','screen','silk','paper'].includes(m.name)){m.emissive.set('#ffc785');m.emissiveIntensity=time==='night'?(m.name==='lantern'?2.7:.32):0}}});onReady(true)},[scene,detailId,complete,time,onReady]);
 if(!scene)return null;
 const click=(e:ThreeEvent<MouseEvent>)=>{if(useSimulation.getState().open||useCourt.getState().session||useRamble.getState().trip)return;const id=eventPlaceId(e);if(id){e.stopPropagation();useGarden.getState().choosePlace(id)}};
 // Remount the interactive primitive when a new batch replaces the shell.
 // Reconstructing it in place leaves R3F picking the retired batch.
 return <><primitive key={scene.uuid} object={scene} onClick={click}/>
  {(detailId==='qujingtongyou'||detailId==='daguanyuan_gate')&&<ModelBoundary><Suspense fallback={null}>
   <QujingRockery target={scene} layer={detailId==='daguanyuan_gate'?'arrival':'overview'} low={compactRock}/>
  </Suspense></ModelBoundary>}
 </>;
}
type DetailTier='low'|'high';
type ActiveCourt={id:string;tier:DetailTier};
type DetailProps={place:ScenePlace;requestedURL:string;onReady:(id:string|null,tier:DetailTier)=>void;finish?:boolean};
function DetailSlot({place,requestedURL,onReady,finish}:DetailProps){
 const cache=finish?finishCache:detailCache;
 // Only the overview and the landscape own ground surfaces. A separate
 // texture request here creates a duplicate GPU allocation even on cache hits.
 useLayoutEffect(()=>cache.reserve(requestedURL),[cache,requestedURL]);
 const retry=()=>cache.invalidate(requestedURL);
 return <ModelBoundary label={place.name} resetKey={requestedURL} onRetry={retry}>
  <Suspense fallback={null}><Detail place={place} requestedURL={requestedURL} onReady={onReady} finish={finish}/></Suspense>
 </ModelBoundary>;
}
function Detail({place,onReady,requestedURL,finish}:DetailProps){
 const cache=finish?finishCache:detailCache;
 const url=useDeferredValue(requestedURL),renderedTier:DetailTier=url.includes('places-low/')?'low':'high',low=renderedTier!=='high';
 const inside=useGarden(s=>s.hotspotId===place.id+'-study'&&s.cutaway);
 const time=useGarden(s=>s.timeOfDay);
 const g=useGLTF(url);
 const scene=useMemo(()=>{
  const clone=g.scene.clone(true);
  trimGarden(clone,place.id);
  finishMaterials(clone);
  return clone;
 },[g.scene,place.id]);
 const prepared=usePrepared(scene);
 useLayoutEffect(()=>cache.retain(url,g.scene,finish?1:low?2:3),[url,cache,g,finish,low]);
 useLayoutEffect(()=>{if(prepared!==scene)return;scene.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true}});onReady(place.id,renderedTier);return()=>onReady(null,renderedTier)},[scene,prepared,place.id,onReady,renderedTier]);
 useEffect(()=>{scene.traverse(o=>{if(o instanceof THREE.Mesh){const materials=Array.isArray(o.material)?o.material:[o.material];if(o.userData.roof||materials.every(m=>['roof','tile','tilelight','tiledark'].includes(m.name)))o.visible=!inside;for(const m of materials)if(m instanceof THREE.MeshStandardMaterial&&['lantern','screen','silk','paper'].includes(m.name)){m.emissive.set('#ffc785');m.emissiveIntensity=time==='night'?(m.name==='lantern'?2.7:.32):0}}})},[scene,inside,time]);
 if(prepared!==scene)return null;
 return <group position={place.position}><primitive key={scene.uuid} object={scene} dispose={null} onClick={(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(useSimulation.getState().open||useCourt.getState().session||useRamble.getState().trip)return;const state=useGarden.getState();if(state.selectedPlaceId!==place.id)state.choosePlace(place.id)}}/>
  {place.id==='longcuian'&&!finish&&<ModelBoundary><Suspense fallback={null}>
    <CloisterPlum scene={scene} low={low}/>
  </Suspense></ModelBoundary>}
  {!finish&&['yihongyuan','nuanxiangwu','xiaoxiangguan'].includes(place.id)&&<ModelBoundary><Suspense fallback={null}>
    <ChamberFabric scene={scene} placeId={place.id} low={low}/>
  </Suspense></ModelBoundary>}
  {(place.id==='qiushuangzhai'||place.id==='nuanxiangwu')&&!finish&&<ModelBoundary><Suspense fallback={null}>
    <StudyDetail scene={scene} studio={place.id==='nuanxiangwu'}/>
  </Suspense></ModelBoundary>}
  {place.id==='qujingtongyou'&&!finish&&<ModelBoundary><Suspense fallback={null}>
    <QujingRockery target={scene} layer="detail" low={low}/>
  </Suspense></ModelBoundary>}
 </group>;
}
const hdr=base+'textures/forest_grove.hdr';
// This installation has one verified local HDR map. Avoid loading EXR,
// gain-map and environment capture support on the way into the garden.
function GardenReflection({night}:{night:boolean}){
 const map=useLoader(RGBELoader,hdr);
 const {scene,invalidate}=useThree();
 useLayoutEffect(()=>{
  const prior=scene.environment,intensity=scene.environmentIntensity;
  map.mapping=THREE.EquirectangularReflectionMapping;
  map.colorSpace=THREE.LinearSRGBColorSpace;
  scene.environment=map;
  scene.environmentIntensity=night?.12:.18;
  invalidate();
  return ()=>{
   scene.environment=prior;
   scene.environmentIntensity=intensity;
   invalidate();
  };
 },[scene,map,night,invalidate]);
 useEffect(()=>()=>map.dispose(),[map]);
 return null;
}

function Atmosphere({environment=true}:{environment?:boolean}){
 const {scene,camera,invalidate,gl}=useThree();
 useLayoutEffect(()=>{
  const previous=scene.environment;
  const sky=openingSky();
  scene.environment=sky;
  return ()=>{if(scene.environment===sky)scene.environment=previous;sky.dispose()};
 },[scene]);
 const night=useGarden(s=>s.timeOfDay==='night'),high=useGarden(s=>s.qualityLevel==='high');
 const place=useGarden(s=>s.data?.manifest.places.find(p=>p.id===s.selectedPlaceId));
 const daily=useDailyVisit(),loaded=useGarden(s=>s.loaded);
 const acting=useCourt(s=>!!s.session);
 const sun=useRef<THREE.DirectionalLight>(null);
 const aim=useMemo(()=>{const target=new THREE.Object3D();if(place)target.position.fromArray(place.position);return target},[place]);
 const offset=night?moonOffset:sunOffset;
 const position=offset.map((v,i)=>place?place.position[i]+v:2.35*v) as Vec3;
 const span=acting?19:daily?16:place?(place.id==='daguanlou'?88:31):164;
 const shadows=high||!!place;
 const resolution=high?2048:1024;
 useLayoutEffect(()=>{
  if(!sun.current)return;
  const shadow=sun.current.shadow;
  // The default shadow map only refreshes the projection on first allocation.
  // Recompose it every time the light switches from the whole estate to one court.
  shadow.camera.updateProjectionMatrix();
  if(shadow.map&&(!shadows||shadow.map.width!==resolution)){
   shadow.map.dispose();shadow.map=null;
  }
  // Keep the light signature stable. Low overview skips depth rendering
  // without rebuilding every material on entry to (and exit from) a court.
  shadow.autoUpdate=shadows;
  shadow.intensity=shadows?1:0;
  gl.shadowMap.needsUpdate=true;
  invalidate();
 },[span,shadows,resolution,place,night,invalidate,gl]);
 useFrame(()=>{
  if(scene.fog instanceof THREE.Fog){
   scene.fog.near=acting?7:Math.max(128,camera.position.length()+35);
   scene.fog.far=scene.fog.near+(acting?(night?74:104):250);
  }
 });
 useEffect(()=>{
  const mats=new Set<THREE.MeshStandardMaterial>();
  scene.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial)mats.add(m)});
  for(const m of mats)if(['lantern','screen','silk','paper'].includes(m.name)){
   m.emissive.set(night?'#ffc785':'#201a0e');m.emissiveIntensity=night?(m.name==='lantern'?2.7:.32):0;
  }
  gl.shadowMap.needsUpdate=true;invalidate();
 },[scene,night,place,loaded,invalidate,gl]);
 return <>
  <color attach="background" args={[night?'#253d4b':'#e3e7d7']}/>
  <fog attach="fog" args={[night?'#253d4b':'#e3e7d7',310,670]}/>
  <hemisphereLight args={[night?'#9cb9d5':'#fff8ea',night?'#304138':'#c9bb99',night?.425:1.04]}/>
  <ambientLight intensity={night?.055:.15}/>
  <primitive object={aim}/>
  <directionalLight name="garden-sun" ref={sun} target={aim} position={position} intensity={night?1.10:2.82} color={night?'#a2c3f4':'#fff0d4'}
   castShadow shadow-mapSize={[resolution,resolution]} shadow-camera-left={-span} shadow-camera-right={span}
   shadow-camera-top={span} shadow-camera-bottom={-span} shadow-camera-far={place?255:520}
   shadow-normalBias={daily?.009:place?.018:.062} shadow-bias={place?-.000065:-.00016}/>
  <directionalLight position={[90,64,-140]} intensity={night?.19:.42} color="#b9d3cf"/>
  {environment&&<ModelBoundary label="环境光" onRetry={()=>useLoader.clear(RGBELoader,hdr)}>
   <Suspense fallback={null}><GardenReflection night={night}/></Suspense>
  </ModelBoundary>}
 </>;
}
const CourtCast=retryChunk(()=>import('./CourtCast'));
function SiteCompany({place,shot,ready}:{place:ScenePlace;shot:SiteShot;ready:boolean}){
 const revision=useCourt(s=>s.cast?.revision);
 const fail=useCourt(s=>s.cast?.fail);
 return fail&&<CourtCast key={revision} args={{place,shot,ready}} onFailure={()=>fail('script')}/>;
}
function walkRoom(id:string){
 // Two reception buildings retain their joinery. The rockery has no room.
 if(['daguanyuan_gate','daguanlou','qujingtongyou'].includes(id))return null;
 if(id==='longcuian')return ()=>import('./WalkCloister');
 if(['ouxiangxie','aojingxiguan','tubishanzhuang','luxuean','dicuiting'].includes(id))return ()=>import('./WalkPavilion');
 return ()=>import('./WalkInterior');
}
function WalkSet({place,children}:{place:ScenePlace;children:ReactNode}){
 const [Room]=useStableState(()=>{
  const load=walkRoom(place.id);
  return load?lazy(load):null;
 });
 return <Suspense fallback={null}>
   {Room&&<group position={place.position}><Room placeId={place.id}/></group>}
   {children}
 </Suspense>;
}
const NearGarden=lazy(()=>import('./NearGarden'));
const GateDetails=lazy(()=>import('./GateDetails'));
const LifeCourt=lazy(()=>import('./life/LifeCourt'));
const GardenDaily=lazy(()=>import('./GardenDaily'));
function useDailyVisit(){
 const selected=useGarden(s=>s.selectedPlaceId),time=useGarden(s=>s.timeOfDay);
 const eligible=useGarden(s=>s.daily&&s.closeView&&!s.hotspotId&&s.tourState.status==='idle'&&(s.spoilerLimit===null||s.spoilerLimit>=38));
 const simOpen=useSimulation(s=>s.open);
 return eligible&&!simOpen&&dailyStop(selected,time)?time:null;
}
function CameraManager({manifest}:{manifest:Manifest}){
 const hidden=useWorldHidden();
 const simulationOpen=useSimulation(s=>s.open)&&!hidden,simulationFocus=useSimulation(s=>s.open&&!hidden?s.focused:null),cameraMode=useSimulation(s=>s.cameraMode);
 const daily=useDailyVisit();
 const life=useLifeVisit(),closeLife=useLifeDetail();
 const performance=useCourt(liveShot),center=useCourt(s=>s.center);
 const {camera,size}=useThree();const panelOpen=useGarden(s=>s.panelOpen);
 const controls=useRef<CameraControls>(null),selected=useGarden(s=>s.selectedPlaceId),tour=useGarden(s=>s.tourState);
 const savedGarden=useRef<{position:Vec3;target:Vec3}|null>(null),wasSimulation=useRef(false);
 // Keep a live record of the last user-selected orbit. Opening a performance
 // also changes the viewport twice as the side panel retracts and returns.
 const savedCourt=useRef<{id:string;position:Vec3;target:Vec3;close:boolean;hotspot:string|null}|null>(null);
 const tracking=useRef(false),trackedPhase=useRef(-1);
 const invalidate=useThree(s=>s.invalidate);
 const projected=useMemo(()=>new THREE.Vector3(),[]);
 useLayoutEffect(()=>{
  lens.paint=invalidate;
  return ()=>{if(lens.paint===invalidate)delete lens.paint};
 },[invalidate]);
 useFrame(()=>{
  if(!lens.pins.size||!performance)return;
  const place=manifest.places.find(p=>p.id===performance.placeId);
  if(!place)return;
  for(const pin of lens.pins){
    if(pin.shot!==performance)continue;
    const {x,y,z}=projected.fromArray(sitePoint(place,performance,pin.point)).project(camera);
    const left=Math.round((x+1)*.5*size.width),top=Math.round((1-y)*.5*size.height);
    const visible=Math.abs(z)<=1&&left>26&&left<size.width-26&&top>55&&top<size.height-86;
    pin.element.style.visibility=visible?'visible':'hidden';
    if(visible){
      pin.element.style.left=left+'px';
      pin.element.style.top=top+'px';
    }
  }
 });
 const loaded=useGarden(s=>s.loaded);
 useLayoutEffect(()=>{
  if(loaded||performance||simulationOpen||tour.status!=='idle')return;
  const guide=arrival();
  guide.paint=pose=>{controls.current?.setLookAt(...pose.position,...pose.target,false)};
  if(guide.pose)guide.paint(guide.pose);
  return ()=>{guide.paint=undefined};
 },[loaded,performance,simulationOpen,tour.status]);
 const previousCourt=useRef(false),controlsTarget=useMemo(()=>new THREE.Vector3(),[]);
 const controller=useRef<GuidedTourController|null>(null),dwell=useRef(0),started=useRef(false);
 const planView=useGarden(s=>s.planView),closeView=useGarden(s=>s.closeView),architecturalFocus=useGarden(s=>s.architecturalFocusId),hotspot=useGarden(s=>s.hotspotId),cutaway=useGarden(s=>s.cutaway);
 useEffect(()=>{const state=useGarden.getState(),route=state.data?.routes.find(r=>r.id===tour.routeId);if(!route||tour.status==='idle'){controller.current=null;started.current=false;return;}
  dwell.current=0;controller.current=null;started.current=false;useGarden.setState({panelOpen:true,hotspotId:null});
 },[tour.routeId,tour.index,tour.revision,manifest]);
 useLayoutEffect(()=>{
  if(!(camera instanceof THREE.PerspectiveCamera))return;
  if(simulationOpen) {
    if(!wasSimulation.current&&controls.current) savedGarden.current={position:camera.position.toArray() as Vec3,target:controls.current.getTarget(new THREE.Vector3()).toArray() as Vec3};
    wasSimulation.current=true;
    return;
  }
  if(wasSimulation.current&&savedGarden.current) {
    wasSimulation.current=false;applyLens(camera,size.width,size.height,'garden');
    controls.current?.setLookAt(...savedGarden.current.position,...savedGarden.current.target,false);
    return;
  }
  const p=manifest.places.find(p=>p.id===selected),h=p?.hotspots.find(h=>h.id===hotspot),v=manifest.architecturalScenes?.find(p=>p.id===architecturalFocus);
  const room=roomAt(p,hotspot,cutaway);
  applyLens(camera,size.width,size.height,room?'interior':'garden');
  if(tour.status!=='idle'&&started.current)return;
  const toWorld=(local:Vec3)=>local.map((value,i)=>value+(p?.position[i]??0)) as Vec3;
  let framing:{position:Vec3;target:Vec3};
  const visit=life?lifeFrame(manifest,selected,size.width,size.height,camera.fov,closeLife):daily&&dailyFrame(manifest,selected,size.width,size.height,camera.fov,daily);
  const restore=previousCourt.current&&!performance?savedCourt.current:null;
  previousCourt.current=!!performance;
  if(performance&&p){
   const cast=useCourt.getState().cast;
   tracking.current=tracksShot(performance);
   trackedPhase.current=cast?.shot===performance?cast.phase.current:0;
   const frame=siteFrame(p,performance,size.width,size.height,trackedPhase.current);
   camera.fov=frame.vertical;
   camera.updateProjectionMatrix();
   framing=frame;
  }
  else if(restore&&restore.id===selected&&restore.close===closeView&&restore.hotspot===hotspot)framing=restore;
  else if(visit)framing=visit;
  else if(room)framing={position:toWorld(room.position),target:toWorld(room.target)};
  else if((h||cutaway)&&p)framing=courtyardFrame(p,size.width,size.height,camera.fov,true);
  else if(p)framing=courtyardFrame(p,size.width,size.height,camera.fov,closeView&&tour.status==='idle');
  else if(v){const half=(v.size??[14,10]).map(n=>n/2+2);framing=fitBox(new THREE.Box3(new THREE.Vector3(v.position[0]-half[0],v.position[1],v.position[2]-half[1]),new THREE.Vector3(v.position[0]+half[0],v.position[1]+v.height+2,v.position[2]+half[1])),new THREE.Vector3(...v.cameraPosition).sub(new THREE.Vector3(...v.cameraTarget)),size.width,size.height,camera.fov);}
  else framing=planView?overviewFrame(manifest,size.width,size.height,camera.fov,true):gardenWelcomeFrame(manifest,size.width,size.height,camera.fov);
  const guide=arrival();
  if(!guide.done&&!planView&&!v&&!performance&&!h&&!room&&!visit&&!cutaway&&tour.status==='idle'&&guide.pose&&guide.selected===p?.id)framing=guide.pose;
  controls.current?.setLookAt(...framing.position,...framing.target,false);
 },[selected,manifest,tour.status,tour.index,hotspot,cutaway,camera,size.width,size.height,planView,panelOpen,closeView,simulationOpen,simulationFocus,architecturalFocus,daily,life,closeLife,performance,center]);
 useFrame(()=>{
  if(!tracking.current||!performance||simulationOpen||!controls.current||!(camera instanceof THREE.PerspectiveCamera))return;
  const cast=useCourt.getState().cast;
  if(cast?.shot!==performance||cast.phase.current===trackedPhase.current)return;
  const place=manifest.places.find(p=>p.id===selected);
  if(!place)return;
  trackedPhase.current=cast.phase.current;
  const frame=siteFrame(place,performance,size.width,size.height,trackedPhase.current);
  camera.fov=frame.vertical;
  camera.updateProjectionMatrix();
  controls.current.setLookAt(...frame.position,...frame.target,false);
 },-2);
 useFrame(()=>{
  if(performance||!selected||simulationOpen||tour.status!=='idle'||!controls.current)return;
  const saved=savedCourt.current;
  if(!saved||saved.id!==selected||saved.close!==closeView||saved.hotspot!==hotspot){
   savedCourt.current={id:selected,close:closeView,hotspot,position:[0,0,0],target:[0,0,0]};
  }
  camera.position.toArray(savedCourt.current!.position);
  controls.current.getTarget(controlsTarget,true).toArray(savedCourt.current!.target);
 });
 useFrame((_,dt)=>{if(tour.status!=='playing'||!controls.current)return;const route=useGarden.getState().data?.routes.find(r=>r.id===tour.routeId);if(!route)return;
  if(!started.current){dwell.current+=Math.min(dt,1);if(dwell.current<5)return;if(tour.index>=route.orderedStops.length-1){useGarden.setState({tourState:{...tour,status:'paused'}});return;}controller.current=new GuidedTourController(manifest,route.orderedStops[tour.index],route.orderedStops[tour.index+1]);started.current=true;useGarden.setState({panelOpen:false});}
  const state=controller.current?.tick(Math.min(dt,.5));if(state){const {position,lookAhead,done}=state,target:Vec3=[lookAhead[0],lookAhead[1]+2.4,lookAhead[2]];if(!done)controls.current.setLookAt(position[0],position[1]+8,position[2]+.15,...target,false);else useGarden.getState().tourStep(tour.index+1);}
 });
 const minDistance=performance?1.76:simulationOpen?(cameraMode==='portrait'?.95:cameraMode==='close'?2.2:4):life?(closeLife?.65:3.4):daily?3.4:hotspot?.endsWith('-study')?1.4:8;
 return <CameraControls ref={controls} makeDefault minDistance={minDistance} dollyToCursor={false} maxDistance={performance?35:2000} minPolarAngle={.12} maxPolarAngle={performance?Math.PI*.579:Math.PI/2-.012} smoothTime={.65} draggingSmoothTime={.12} onControl={()=>{tracking.current=false}} onControlStart={()=>{tracking.current=false;if(useGarden.getState().tourState.status==='playing')useGarden.setState({tourState:{...useGarden.getState().tourState,status:'paused'}})}}/>;
}
function Markers({manifest}:{manifest:Manifest}){
 const simulationOpen=useSimulation(s=>s.open);
 const element=useThree(s=>s.gl.domElement);
 const restore=useCallback(()=>{element.style.cursor='';},[element]);
 useLayoutEffect(()=>restore,[restore,simulationOpen]);
 const state=useGarden();const {camera}=useThree();const marks=useMemo(()=>state.data?relatedPlaces(state.data,state.selectedCharacterId,state.selectedChapter,state.spoilerLimit):[],[state.data,state.selectedCharacterId,state.selectedChapter,state.spoilerLimit]);const focused=!!(state.selectedCharacterId||state.selectedChapter);const lineRoute=state.data?.routes.find(r=>r.id===state.tourState.routeId);
 const routePoints=useMemo(()=>lineRoute?lineRoute.pathNodeIds.map(id=>{const n=manifest.pathNodes.find(n=>n.id===id)!;return [n.position[0],n.position[1]+.16,n.position[2]] as Vec3}):[],[lineRoute,manifest]);
 const bead=useRef<THREE.Mesh>(null);useFrame(({clock})=>{if(bead.current&&routePoints.length>1&&state.motion){const i=Math.floor(clock.elapsedTime*1.5)%(routePoints.length-1),t=(clock.elapsedTime*1.5)%1;bead.current.position.fromArray(routePoints[i]).lerp(new THREE.Vector3(...routePoints[i+1]),t);bead.current.position.y+=.4}});
 return <>
 {!simulationOpen&&routePoints.length>1&&<><Line points={routePoints} color="#b67745" lineWidth={2}/><mesh ref={bead}><sphereGeometry args={[.65,10,8]}/><meshBasicMaterial color="#9c563e"/></mesh></>}
 {!simulationOpen&&manifest.places.map(p=>{const chosen=state.selectedPlaceId===p.id,related=focused&&marks.includes(p.id);return <group key={p.id} position={p.position}>
 {!chosen&&<mesh position={[0,3.6,0]} userData={{placeId:p.id}}
  onPointerOver={e=>{e.stopPropagation();element.style.cursor='pointer';}}
  onPointerOut={restore} onClick={e=>{e.stopPropagation();state.choosePlace(p.id)}}><boxGeometry args={[p.featured?32:22,7.2,p.featured?28:20]}/><meshBasicMaterial visible={false}/></mesh>}
 {!chosen&&related&&state.labels&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.23,0]}><ringGeometry args={[17,17.35,64]}/><meshBasicMaterial color="#537e6d" transparent opacity={.55} depthWrite={false} side={THREE.DoubleSide}/></mesh>}
 </group>})}
 <group visible={camera.position.y>0}/>
 </>;
}
function Metrics(){const {gl,scene,camera,controls,raycaster}=useThree();const samples=useRef<number[]>([]);useFrame((_,dt)=>{if(import.meta.env.MODE!=='test')return;samples.current.push(dt*1000);if(samples.current.length>360)samples.current.shift();(window as any).__gardenMetrics={frames:samples.current,drawCalls:gl.info.render.calls,triangles:gl.info.render.triangles,geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,dpr:gl.getPixelRatio(),renderer:gl.getContext().getParameter(gl.getContext().RENDERER)};(window as any).__gardenTest={gl,raycaster,cast:()=>useCourt.getState().cast,state:()=>useGarden.getState(),project:(id:string)=>{const p=useGarden.getState().data!.manifest.places.find(p=>p.id===id)!;const vec=new THREE.Vector3(...p.position);vec.y+=3;vec.project(camera);return {x:(vec.x+1)/2*gl.domElement.clientWidth,y:(1-vec.y)/2*gl.domElement.clientHeight}},scene,controls,camera}});return null}
function World({manifest,covered}:{manifest:Manifest;covered:boolean}){
 useSurfaceAdditions();
 const {gl,invalidate}=useThree();const loaded=useGarden(s=>s.loaded);
 const [overviewReady,setOverviewReady]=useStableState(false);
 const season=useGarden(s=>s.season),daily=useDailyVisit(),life=useLifeVisit();
 useEffect(()=>{
  if(!overviewReady)return;
  // Avoid transferring ownership underneath a pointer being dragged. The
  // controls already follow this camera as its view changes.
  const guide=arrival();
  const takeOver=()=>{guide.handOver=undefined;useGarden.setState({loaded:true})};
  if(!guide.dragging){takeOver();return}
  guide.handOver=takeOver;
  const timer=setTimeout(takeOver,4000);
  return()=>{clearTimeout(timer);guide.handOver=undefined};
 },[overviewReady]);
 const hotspot=useGarden(s=>s.hotspotId);
 const selected=useGarden(s=>s.selectedPlaceId);const [detailStatus,setDetailStatus]=useStableState<ActiveCourt|null>(null);const quality=useGarden(s=>s.qualityLevel);
 const detailId=detailStatus?.id??null;
 const [finishStatus,setFinishStatus]=useStableState<ActiveCourt|null>(null);
 const setFinishId=useCallback((id:string|null,tier:DetailTier)=>setFinishStatus(previous=>id?{id,tier}:previous?.tier===tier?null:previous),[]);
 const setDetailId=useCallback((id:string|null,tier:DetailTier)=>setDetailStatus(previous=>id?{id,tier}:previous?.tier===tier?null:previous),[]);
 const hidden=useWorldHidden();
 const acting=useCourt(liveShot);
 const trip=useRamble(s=>s.trip),line=useRamble(s=>s.line),sightId=useRamble(s=>s.sightId);
 const walking=trip&&trip.id===selected&&!acting&&!hidden?trip:undefined;
 const [walls,setWalls]=useStableState<string|null>(null),[roads,setRoads]=useStableState<string|null>(null);
 const simOpen=useSimulation(s=>s.open);
 const storyPlace=useSimulation(s=>s.open&&!hidden?(s.preview??(s.journal?currentWorld(s.journal):null))?.agents[s.focused??'baoyu'].location:null);
 const currentPlace=manifest.places.find(p=>p.id===(selected??storyPlace));
 const architecturalFocus=useGarden(s=>s.architecturalFocusId);
 // The overview already contains all courtyards. Keep it visible while a single
 // device-appropriate detail loads. Ignore transient selections during a tour.
 const [settledId,setSettledId]=useStableState<string|null>(null);
 const tier:DetailTier=quality==='low'&&currentPlace?.mobileModel?'low':'high';
 const nearId=architecturalFocus??currentPlace?.id;
 const core=currentPlace&&detailModel(tier==='low'?currentPlace.mobileModel!:currentPlace.model);
 const finish=core&&finishModel(core);
 useLayoutEffect(()=>{
  const paths=nearId?[`models/sunwen-fast/${nearId}.glb`]:[];
  if(!currentPlace){prioritizeAsset(...paths);setSettledId(null);return}
  prioritizeAsset(core!,...(finish?[finish]:[]),...paths);
  const timer=setTimeout(()=>setSettledId(currentPlace.id),100);
  return()=>clearTimeout(timer);
 },[currentPlace,core,finish,nearId]);
 const place=currentPlace?.id===settledId?currentPlace:undefined;
 const modelManifest=useMemo(()=>({...manifest,overview:arrivalPath??firstGarden}),[manifest]);
 const [accents,setAccents]=useStableState<THREE.Group|null>(null);
 const split=modelManifest.overview===firstGarden;
 const [conserve]=useStableState(slowArrival);
 const performing=!!acting,walkId=walking?.id;
 useEffect(()=>{
  // Fetch just the chosen room module while assembling the walkable route.
  // WalkSet still owns the ready gate, error boundary and retry.
  if(walkId)void walkRoom(walkId)?.().catch(()=>{});
 },[walkId]);
 useLayoutEffect(()=>{
  setGardenDemand({covered,walking:walkId,performing,conserve});
 },[covered,walkId,performing,conserve]);
 useLayoutEffect(()=>()=>setGardenDemand({}),[]);
 useEffect(()=>{if(!covered)invalidate()},[covered,invalidate]);
 const structureReady=!!place&&detailId===place.id&&detailStatus?.tier===tier;
 const complete=structureReady&&(!finish||finishStatus?.id===detailId&&finishStatus?.tier===tier);
 const nearReady=!!architecturalFocus||structureReady;
 const sceneryReady=overviewReady||nearReady;
 // Images and JS imports have their own browser queues. Only admit new
 // decorative layers once the visitor's court is on screen. A walk needs
 // the surrounding ground, walls and street independently of the timers.
 const waiting=!!currentPlace&&!structureReady;
 const onStage=useCourt(s=>s.cast?.onStage);
 const free=!covered&&!waiting&&(!performing||!!onStage);
 const stage=useLoadingStages(overviewReady,!free,conserve);
 const surrounds=useOpenedLayer(sceneryReady&&(!!walking||!!architecturalFocus||free&&stage>=1));
 const accentsDue=useOpenedLayer(overviewReady&&(!!walking||free&&stage>=2));
 const groundDue=useOpenedLayer(overviewReady&&free&&stage>=(conserve?2:1));
 const streetDue=useOpenedLayer(sceneryReady&&(nearId==='daguanyuan_gate'||free&&stage>=(conserve?3:2)));
 const waterDue=useOpenedLayer(pondSubject(acting?.placeId)||pondSubject(sightId)||sightId==='ouxiangxie'||
   free&&stage>=(conserve?3:2));
 useEffect(()=>{
  if(packets&&!covered&&(place||acting))prepareDecoder();
 },[place,acting,covered]);
 const [streetTrees,setStreetTrees]=useStableState<number[][]>([]);
 const pathReady=walking&&complete&&overviewReady&&(!split||accents)&&roads===walking.id&&walls===walking.id&&
   (walking.id!=='daguanyuan_gate'||streetTrees.length>0);
 // A visitor may go straight from the courtyard into a performance. Keep
 // the light canopy during entry on slow links, without evicting loaded trees.
 const [fineTrees,retain]=useStableState(false);
 useEffect(()=>{
  if(fineTrees||stage<3)return;
  if(!conserve||architecturalFocus){retain(true);return}
  if(!complete||acting)return;
  const timer=setTimeout(()=>retain(true),2500);
  return ()=>clearTimeout(timer);
 },[fineTrees,stage,conserve,architecturalFocus,complete,acting,detailId]);
 const [groundRevision,setGroundRevision]=useStableState(0);
 const retryOverview=(error:Error)=>{
  if(zoneRetryKey(error,base)==='ground'){
   useTexture.clear(groundResources(true));
   setGroundRevision(n=>n+1);
  }else useGLTF.clear(base+modelManifest.overview);
 };
 const retryZone=(error:Error,together:boolean)=>{
  const key=zoneRetryKey(error,base,nearId);
  if(together&&key?.includes('/sunwen-')&&!key.includes('/sunwen-fast/')){
   // A failed decoder can reject both parallel global models before
   // their common boundary gets a chance to report the second error.
   for(const layer of ['landscape','architecture'])useGLTF.clear(base+'models/sunwen-'+layer+'-fast.glb');
  }else if(key&&key!=='ground')useGLTF.clear(key);
 };
 if(import.meta.env.MODE==='test')(window as any).__gardenLoading={stage,overviewReady,overview:modelManifest.overview,detailId:complete?detailId:null,courtId:detailId,detailTier:detailStatus?.tier,requestedTier:tier,place:place?.id,courts:detailCache.snapshot(),finishes:finishCache.snapshot()};
 useEffect(()=>{const canvas=gl.domElement.closest<HTMLElement>('.canvas-wrap');if(canvas){
  canvas.dataset.courtReady=structureReady?detailId:'';
  canvas.dataset.detailReady=complete?detailId:'';
  canvas.dataset.detailTier=structureReady?tier:'';
 }},[gl,detailId,structureReady,complete,tier]);
 useEffect(()=>{gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true;invalidate()},[gl,invalidate,selected,quality,detailId,loaded,hotspot,complete,accents]);
 return <><GardenHorizon/><Atmosphere environment={stage>=(conserve?3:2)}/>
 <ModelBoundary onRetry={retryOverview}><Suspense fallback={null}><Overview manifest={modelManifest} detailId={detailId} complete={complete} onReady={setOverviewReady} accents={accents}/></Suspense></ModelBoundary>
 {groundDue&&hasArrivalMaps&&<ModelBoundary label="地表" resetKey={String(groundRevision)}
  onRetry={()=>{useTexture.clear(groundResources(true));setGroundRevision(n=>n+1)}}>
   <Suspense fallback={null}><RefineGround/></Suspense>
 </ModelBoundary>}
 {surrounds&&<ModelBoundary label="园林分区" sharedGround resetKey={groundRevision+':'+nearId} onRetry={retryZone} fallback={<>
  <ModelBoundary><Suspense fallback={null}><SunwenArchitecture fast/></Suspense></ModelBoundary>
  <ModelBoundary><Suspense fallback={null}><SunwenLandscape fast/></Suspense></ModelBoundary>
 </>}>
  <Suspense fallback={null}><SunwenArchitecture placeId={nearId} fast={!nearReady} detailed={(stage>=3||!!walking)&&nearReady} onPlaced={walking?setWalls:undefined}/></Suspense>
  <Suspense fallback={null}><SunwenLandscape placeId={nearId} fast={!nearReady} detailed={(stage>=3||!!walking)&&nearReady} onPlaced={walking?setRoads:undefined}/></Suspense>
 </ModelBoundary>}
 {streetDue&&<ModelBoundary label="园外街坊" onRetry={()=>useGLTF.clear(base+'models/urban-context.glb')}>
  <StreetLayer onTrees={setStreetTrees}>
   {nearReady&&nearId==='daguanyuan_gate'&&<Suspense fallback={null}><GateDetails manifest={manifest} low={quality==='low'}/></Suspense>}
  </StreetLayer>
 </ModelBoundary>}
 {split&&accentsDue&&<ModelBoundary label="全园" onRetry={()=>useGLTF.clear(base+gardenAccents)}><Suspense fallback={null}><Accents onReady={setAccents}/></Suspense></ModelBoundary>}
 {place&&core&&<DetailSlot key={place.id} place={place} requestedURL={base+core} onReady={setDetailId}/>}
 {place&&structureReady&&(place.id==='daguanlou'||place.id==='daguanyuan_gate')&&<ModelBoundary><Suspense fallback={null}>
   <group position={place.position}><EstateDress placeId={place.id}/></group>
 </Suspense></ModelBoundary>}
 {place&&structureReady&&finish&&<DetailSlot key={finish} place={place} requestedURL={base+finish} finish onReady={setFinishId}/>}
 <ModelBoundary label="树影" onRetry={()=>{useLoader.clear(CanopyLoader,openingTrees);for(const suffix of ['', '-low', '-fast'])useLoader.clear(CanopyLoader,base+`textures/vegetation/canopy-atlas${suffix}.webp`);for(const name of ['scholar-tree','ginkgo','chinese-pine','shrub','willow','crabapple','white-blossom','red-maple'])useGLTF.clear(base+'models/vegetation/'+name+'.glb')}}><Suspense fallback={null}><LivingTrees streetTrees={streetTrees} season={season} manifest={manifest} coarse={!fineTrees} refine={groundDue} suspendNear={!!selected&&!structureReady}/></Suspense></ModelBoundary>
 {nearReady&&<ModelBoundary label="花木布置" onRetry={()=>invalidate()}>
  <NearPlanting manifest={manifest}>{planted=><>
   <ModelBoundary label="岸边草木" onRetry={()=>useGLTF.clear(base+'models/vegetation/ground-cover.glb')}><Suspense fallback={null}><GroundCover manifest={planted}/></Suspense></ModelBoundary>
   <ModelBoundary label="竹下草木" onRetry={()=>useGLTF.clear([0,1].map(i=>base+`models/vegetation/fern-${i}.glb`))}><Suspense fallback={null}><Understory manifest={planted}/></Suspense></ModelBoundary>
   <ModelBoundary label="庭院花木" onRetry={()=>useGLTF.clear(['iris','peony','lotus','chrysanthemum','orchid'].map(name=>base+`models/vegetation/${name}.glb`))}><Suspense fallback={null}><SunwenPlanting season={season} manifest={planted}/></Suspense></ModelBoundary>
  </>}</NearPlanting>
 </ModelBoundary>}
 <ModelBoundary label="水面" fallback={<><SimpleWater manifest={manifest}/><PondReady water="simple"/></>} onRetry={()=>useTexture.clear(pondResources)}>
  {waterDue?<PondLayer manifest={manifest}/>:<SimpleWater manifest={manifest}/>}
 </ModelBoundary>
 {structureReady&&place&&!(acting&&place.id==='dicuiting')&&['hengwuyuan','xiaoxiangguan','aojingxiguan','dicuiting'].includes(place.id)&&
   <ModelBoundary><Suspense fallback={null}><NearGarden place={place} compact={tier==='low'}/></Suspense></ModelBoundary>}
 {structureReady&&place&&season==='winter'&&['luxuean','daoxiangcun'].includes(place.id)&&
    <ModelBoundary><Suspense fallback={null}><WinterLodge place={place} compact={tier==='low'}/></Suspense></ModelBoundary>}
 {life&&nearReady&&!acting&&!walking&&!simOpen&&!daily&&<ModelBoundary label="院中余事" onRetry={()=>{endLife()}}><Suspense fallback={null}><LifeCourt manifest={manifest} season={season}/></Suspense></ModelBoundary>}
 {daily&&nearReady&&<ModelBoundary label="园中日常" onRetry={()=>useGarden.setState({daily:false})}><Suspense fallback={null}><GardenDaily manifest={manifest} season={season}/></Suspense></ModelBoundary>}
 {acting&&currentPlace&&currentPlace.id===acting.placeId&&<SiteCompany place={currentPlace} shot={acting} ready={structureReady}/>}
 <GardenSeasons manifest={manifest} season={season}/><GardenLights manifest={manifest} daily={!!daily||life}/>{!acting&&!walking&&!life&&<Markers manifest={manifest}/>}
 {walking&&pathReady&&sightId===walking.id&&pondSubject(sightId)&&
   <ModelBoundary label="水畔生灵" resetKey={sightId} onRetry={()=>invalidate()}>
     <Wildlife id={sightId}/>
   </ModelBoundary>}
 {pathReady&&line&&walking&&place?
   <ModelBoundary label="步游" resetKey={walking.id} onRetry={()=>invalidate()}>
    <WalkSet key={place.id} place={place}><WalkingCamera trip={walking} line={line}/></WalkSet>
   </ModelBoundary>:<CameraManager manifest={manifest}/>}{simOpen&&!hidden&&<ModelBoundary label="推演人物"><Suspense fallback={null}><SimulationActors/></Suspense></ModelBoundary>}<Metrics/>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.35,0]} receiveShadow><planeGeometry args={[1800,1800]}/><meshStandardMaterial color="#a2aaa6" roughness={1}/></mesh>
 </>;
}
function SimpleWater({manifest}:{manifest:Manifest}){
 const geometry=useMemo(()=>new THREE.ShapeGeometry(waterShape(manifest.lake)),[manifest]);
 const night=useGarden(s=>s.timeOfDay==='night');
 return <mesh geometry={geometry} rotation={[-Math.PI/2,0,0]} position={[0,waterLevel,0]}><meshStandardMaterial color={night?'#2e4651':'#82aaa7'} roughness={.38}/></mesh>;
}
import {useState as useStableState} from 'react';
function Loading(){const {active}=useProgress();const loaded=useGarden(s=>s.loaded);const onSite=useCourt(s=>!!s.session);return active&&!onSite?<div className="scene-loading" role="status"><span className="live-dot"/>{loaded?'正在补齐园景细节':'园景正在后台展开'}{!loaded&&<small>阅读、推演与切换页面均可继续</small>}</div>:null}
function ContextHealth({onLost,onRestore}:{onLost:()=>void;onRestore:()=>void}){
 const {gl}=useThree();
 useLayoutEffect(()=>{
  const canvas=gl.domElement;
  const lost=(event?:Event)=>{
   event?.preventDefault();
   courtGraphics('lost');useSimulation.setState({sceneReady:false});useGarden.setState({loaded:false});
   onLost();
  };
  canvas.addEventListener('webglcontextlost',lost);
  canvas.addEventListener('webglcontextrestored',onRestore);
  if(gl.getContext().isContextLost())lost();
  else courtGraphics('ready');
  return ()=>{
   canvas.removeEventListener('webglcontextlost',lost);
   canvas.removeEventListener('webglcontextrestored',onRestore);
  };
 },[gl,onLost,onRestore]);
 return null;
}
export default function GardenScene({manifest,insets}:{manifest:Manifest;insets:{right:number;bottom:number}}){const [{contextLost,contextVersion},updateContext]=useStableState({contextLost:false,contextVersion:0});const loaded=useGarden(s=>s.loaded);const quality=useGarden(s=>s.qualityLevel);const selected=useGarden(s=>s.selectedPlaceId),closeView=useGarden(s=>s.closeView),hotspot=useGarden(s=>s.hotspotId);const playing=useGarden(s=>s.tourState.status==='playing');const webgl=supportsStage();
 useEffect(()=>{
  useSimulation.setState({sceneReady:loaded});
  return()=>{useSimulation.setState({sceneReady:false})};
 },[loaded]);
 const onLost=useCallback(()=>updateContext(state=>({...state,contextLost:true})),[]);
 // Use one fresh renderer for both browser and manual recovery. Rebuilding
 // the scene restores shadow maps and forces a new cast readiness signal.
 const restore=useCallback(()=>updateContext(state=>state.contextLost?
  {contextLost:false,contextVersion:state.contextVersion+1}:state),[]);
 useLayoutEffect(()=>{if(!webgl)courtGraphics('unavailable')},[webgl]);
 const recovery=useMemo(recoveryQueue,[]);
 const board=useMemo(signBoard,[]);
 const replay=useReplay(s=>s.request!==null);
 const book=useVisit(s=>!!s.opened);
 const thread=useThread(s=>s.open);
 const gallery=useGarden(s=>s.galleryOpen);
 const acting=useCourt(s=>!!s.session);
 const simBusy=useSimulation(s=>s.open&&(s.phase!=='ready'||!!s.playback));
 // The paper story, end cards and the initial invitation cover the canvas.
 // Resume before the first court frame, not after its actors report ready.
 const covered=!simBusy&&(replay||!playing&&!acting&&(book||gallery||thread));
 const finding=useRamble(s=>!!s.sightId&&!!s.ready);
 const photographing=useVisit(s=>s.clean),walking=useRamble(s=>!!s.trip);
 if(!webgl)return <div className="fallback no-webgl" role="status"><h2>当前设备无法显示三维园景</h2><p>仍可通过地点、人物与回目索引阅读全部资料。</p><a href="./reading.html">打开轻量阅读</a></div>;
 return <div className="canvas-wrap" style={insets} data-testid="garden-canvas" data-scene-ready={loaded} aria-busy={!loaded}><Canvas key={contextVersion} events={gardenEvents} frameloop={covered?'never':playing?'always':'demand'} camera={{position:gardenWelcomeFrame(manifest,window.innerWidth,window.innerHeight,lensFov(window.innerWidth,window.innerHeight)).position,fov:38,near:.08,far:2400}} dpr={quality==='high'?[1,1.5]:1} shadows gl={{antialias:true,alpha:false,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.0}}>{(photographing||finding)&&!contextLost&&<FrameCapture/>}<ContextHealth onLost={onLost} onRestore={restore}/>{!contextLost&&<RecoveryContext.Provider value={recovery}><World manifest={manifest} covered={covered}/></RecoveryContext.Provider>}<SignProjector board={board}/></Canvas>{loaded&&!contextLost&&!photographing&&!walking&&<GardenSigns board={board} manifest={manifest}/>}{!contextLost&&<GardenRecovery queue={recovery}/>}{selected&&!walking&&!hotspot&&<button className="court-framing" onClick={()=>useGarden.setState({closeView:!closeView})}>{closeView?'抬高看全院':'平视院景'}</button>}<Loading/>{contextLost&&<div className="fallback context-error" role="alert"><h2>三维场景已中断</h2><p>园景显示已中断，故事推演与存档继续进行。可用轻量画质重新载入。</p><button onClick={()=>{useGarden.setState({qualityLevel:'low',loaded:false});restore()}}>重新加载三维场景</button></div>}</div>;
}
