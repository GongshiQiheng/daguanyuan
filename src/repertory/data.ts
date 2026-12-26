/** Public collated text only. The final forty chapters belong to the Cheng–Gao continuation. */
export type RepertoryEdition = 'original80' | 'cheng120';
export interface RepertoryCharacter {
  id: string;
  name: string;
  aliases: string[];
  /** Chapter from which an alias may be shown, not necessarily a formal name change. */
  aliasFrom?: Record<string, number>;
  /** Earlier name shown before this chapter, with the later portrait suppressed. */
  earlyName?: {name: string; before: number};
  bio: string;
  /** Null means a literary identity without a stage model. */
  modelId: string | null;
  /** The evidence for this card, not necessarily the character's first appearance. */
  chapter: number;
  paragraphIds: string[];
}
export interface RepertoryRelation {
  fromId: string;
  toId: string;
  label: string;
  /** Disambiguates scenes that share a paragraph of the same chapter. */
  sceneId?: string;
  /** A witnessed relationship or action at this point, not a permanent assertion. */
  chapter: number;
  paragraphIds: string[];
}
export type RepertoryCue = 'stand' | 'walk' | 'observe' | 'listen' | 'talk' | 'turn' | 'read' | 'write' | 'sit' | 'leave' | 'wait' | 'gesture';
export interface RepertoryActor {
  id: string;
  cue: RepertoryCue;
  /** A dramatic position, not an absolute coordinate. */
  slot: string;
  targetId?: string;
}
export type Onlooker = 'outer'|'inner';
export type Viewpoint = {text:string;knowledge:string;actors:RepertoryActor[]};
export interface RepertoryBeat {
  /** Two editorial cuts over the same timed passage, with their own visible cast. */
  sides?:Record<Onlooker,Viewpoint>;
  id: string;
  durationMs: number;
  /** Paraphrased action, never a quotation. */
  text: string;
  /** Artistic direction. Does not update the world. */
  direction: string;
  paragraphIds: string[];
  /** Highlight inside one unmodified source paragraph. UTF-16 indices, end exclusive. */
  highlight?: {paragraphId: string; start: number; end: number};
  actors: RepertoryActor[];
  /** Characters heard but not visible in this shot. */
  voices: string[];
  observations: {by: string; kind: 'heard' | 'seen' | 'inferred' | 'mistaken' | 'unidentified'; text: string}[];
}
export interface RepertoryScene {
  id: string;
  editionId: RepertoryEdition;
  chapter: number;
  title: string;
  summary: string;
  location: string;
  /** Display anchor only. Never use as a source of character locations. */
  placeId: string | null;
  certainty: 'explicit' | 'residency_inference' | 'display_only' | 'unmodeled';
  eventId: string | null;
  chapterSha256: string;
  characterIds: string[];
  mentionedIds: string[];
  paragraphIds: string[];
  beats: RepertoryBeat[];
}
export interface RepertoryTrail {
  title: string;
  intro: string;
  /** Ordered scene IDs. A chapter can contribute several moments or only one. */
  sceneIds: string[];
}
export interface RepertoryMotif {
  id:string;
  title:string;
  kind:'object'|'echo';
  nodes:Array<{sceneId:string;beatId:string;paragraphId:string;note:string}>;
}
export type MotifRun={motif:RepertoryMotif;position:number};
export interface VariationTake {id:string;title:string;result:string;beats:RepertoryBeat[]}
export interface Variation {
  sceneId:string;chapterSha256:string;after:string;anchor:NonNullable<RepertoryBeat['highlight']>;
  question:string;context:string;contrast:string;options:VariationTake[];
}
export interface Repertory {
  version: 1;
  sourceEdition: 'wikisource-collated';
  reviewStatus: 'source_checked';
  note: string;
  characters: RepertoryCharacter[];
  relations: RepertoryRelation[];
  scenes: RepertoryScene[];
  trails: RepertoryTrail[];
  /** Published only after the separate object index passes its paragraph checks. */
  motifs?: RepertoryMotif[];
  /** Staged fiction. Source checks above cover only the original catalogue. */
  fiction?:{kind:'fiction';version:1;reviewStatus:'staging_checked';variations:Variation[]};
}
