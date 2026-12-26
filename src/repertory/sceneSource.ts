import type {StageScene,SavedStage} from './saved';
import type {RepertoryBeat} from './data';
export type {StageScene};
export function isSaved(scene:StageScene|{origin:'garden'}):scene is SavedStage {return 'origin' in scene&&scene.origin==='saved'}
export function placeForBeat(scene:StageScene, beat:RepertoryBeat) {
  return isSaved(scene) ? {...scene, ...scene.shots[beat.id]} : scene;
}
