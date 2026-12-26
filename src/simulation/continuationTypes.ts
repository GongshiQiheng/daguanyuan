import {z} from 'zod';
import {ensembleCues,ensembleStates} from '../../server/ensemble.mjs';
const id=z.enum(['baoyu','daiyu','baochai','wangxifeng']);
export const ensembleActor=z.string().regex(/^[a-z]{1,24}$/);
export const ensembleRecord=z.object({
 id:ensembleActor,state:z.enum(ensembleStates),quote:z.string().min(4).max(160),
 learned:z.string().max(80),intention:z.string().max(80),
}).strict();
export const ensembleSchema=z.object({
 focus:ensembleActor,people:z.array(ensembleRecord.extend({number:z.number().int().positive()})).max(16),
}).strict();
export const ensembleAction=ensembleRecord.extend({
 entry:z.string().max(100),to:z.union([id,z.literal('none')]),place:z.string().min(1).max(80),cue:z.enum(ensembleCues),
}).strict();
export type EnsembleAction=z.infer<typeof ensembleAction>;
export type Ensemble=z.infer<typeof ensembleSchema>;
export const reviewSchema=z.object({approved:z.boolean(),checks:z.array(z.object({category:z.enum(['chronology','knowledge','motivation','continuity','branch','edition','staging']),status:z.enum(['pass','blocked']),evidence:z.string().min(1).max(220)}).strict()).length(7),issues:z.array(z.string().min(1).max(220)).max(7)}).strict();
export const sourceSchema=z.object({sceneId:z.string().min(1).max(80).optional(),label:z.string().min(1).max(160),through:z.number().int().min(1).max(120),summary:z.string().min(1).max(16000),tail:z.string().max(6000),characters:z.number().int().nonnegative(),sha256:z.string(),imported:z.boolean()});
export const chapterSourceSchema=z.object({chapter:z.number().int().min(81).max(120),title:z.string().max(200),sourceEdition:z.string().max(80),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
export const continuationResultSchema=z.object({ensembleActions:z.array(ensembleAction).max(1).optional(),title:z.string().min(1).max(100),narrative:z.string().min(200).max(3000),memory:z.string().min(1).max(10000),threads:z.array(z.string().min(1).max(200)).max(8),causality:z.string().min(1).max(500),characterStates:z.array(z.object({agent:id,alive:z.boolean()}).strict()).length(4),consequences:z.array(z.object({agent:id,fact:z.string().min(1).max(500)}).strict()).max(4),staging:z.array(z.object({agent:id,place:z.string(),action:z.enum(['read','write','rest','observe']),caption:z.string().min(1).max(120)}).strict()).max(2),sourceChapter:chapterSourceSchema.optional(),review:reviewSchema.optional()}).strict();
export const episodeSchema=z.object({ensembleActions:z.array(ensembleAction).max(1).optional(),shots:continuationResultSchema.shape.staging.optional(),number:z.number().int().positive(),title:z.string().max(100),narrative:z.string().max(3000),causality:z.string().max(500),sourceChapter:chapterSourceSchema.optional(),review:reviewSchema.optional()});
export const continuationSchema=z.object({ensemble:ensembleSchema.optional(),source:sourceSchema,sequence:z.number().int().nonnegative(),playbackChapter:z.number().int().min(80).max(120).optional(),direction:z.string().max(800),memory:z.string().max(10000),threads:z.array(z.string().max(200)).max(8),episodes:z.array(episodeSchema).max(3)});
export type StorySource=z.infer<typeof sourceSchema>;
export type Continuation=z.infer<typeof continuationSchema>;
export interface NarrativeProvider {narrative(operation:'story-read'|'story-continue'|'story-review',payload:unknown,signal:AbortSignal):Promise<unknown>}
