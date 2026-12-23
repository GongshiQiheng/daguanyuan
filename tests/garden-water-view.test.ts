import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Frustum,Matrix4,PerspectiveCamera,Shape,ShapeGeometry,Vector2,Vector3} from 'three';
import {shots} from '../data/canon/garden-shots.json';
import type {Manifest} from '../src/data/types';
import {siteFrame} from '../src/scene/sitePlacements';
import {waterInView,waterLevel,waterShape} from '../src/scene/waterGeometry';

const manifest:Manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8'));
const geometry=new ShapeGeometry(waterShape(manifest.lake));
const world=new Matrix4().makeRotationX(-Math.PI/2).setPosition(0,waterLevel,0);
const inView=waterInView(geometry);

describe('reflection visibility follows the camera',()=>{
 it.each([[1470,753],[390,844],[1600,900],[1024,768],[844,390]])(
  'skips the invisible lake at the feast and keeps it across the creek at %i × %i',(width,height)=>{
   const camera=new PerspectiveCamera(38,width/height,.05,2400);
   for(const shot of shots){
    const creek=shot.sceneId==='original80.076.moon-poem';
    if(!creek&&!['original80.075.round','original80.076.flute'].includes(shot.sceneId))continue;
    const place=manifest.places.find(p=>p.id===shot.placeId)!;
    for(let i=0;i<=24;i++){
     const frame=siteFrame(place,shot,width,height,i/24);
     camera.position.set(...frame.position);
     camera.lookAt(...frame.target);
     camera.fov=frame.vertical;
     camera.updateProjectionMatrix();
     camera.updateMatrixWorld(true);
     expect(inView(camera,world),shot.beatId+' at '+i).toBe(creek);
    }
   }
  });

 it('keeps water in a close-up even if the entire shoreline is outside the picture',()=>{
  const camera=new PerspectiveCamera(25,1,.02,80);
  camera.position.set(0,0,10);
  camera.updateMatrixWorld(true);
  const square=new ShapeGeometry(new Shape([[-12,-12],[12,-12],[12,12],[-12,12]].map(([x,y])=>new Vector2(x,y))));
  const visible=waterInView(square);
  const position=square.getAttribute('position');
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(let i=0;i<position.count;i++)expect(frustum.containsPoint(new Vector3().fromBufferAttribute(position,i))).toBe(false);
  expect(visible(camera,new Matrix4())).toBe(true);
  camera.lookAt(0,0,20);
  camera.updateMatrixWorld(true);
  expect(visible(camera,new Matrix4())).toBe(false);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld(true);
  const move=new Matrix4().makeTranslation(18,0,0);
  expect(visible(camera,move)).toBe(false);
  camera.fov=75;
  camera.updateProjectionMatrix();
  expect(visible(camera,move)).toBe(true);
  square.dispose();
 });

 it('preserves a grazing edge when rotating away from a wall',()=>{
  const camera=new PerspectiveCamera(41,1.25,.05,900);
  const p=geometry.getAttribute('position');
  for(let i=0;i<p.count;i+=3){
   const shore=new Vector3().fromBufferAttribute(p,i).applyMatrix4(world);
   camera.position.copy(shore).add(new Vector3(0,.3,12));
   camera.lookAt(shore);
   camera.updateMatrixWorld(true);
   expect(inView(camera,world)).toBe(true);
  }
 });
});
