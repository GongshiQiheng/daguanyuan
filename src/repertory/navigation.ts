import {create} from 'zustand';
import type {ReadingPath} from './readingPath';
import type {ShotAddress} from './address';
import type {SavedReading} from './saved';

export type ReplayRequest = {
  /** A local entry may request the checked fork at this exact beat. */
  choices?:boolean;
  reply?:boolean;
  sketch?: 'morning';
  eventId?: string;
  personId?: string;
  placeId?: string;
  chapter?: number;
  fullText?: boolean;
  /** Local reading cue only. Render the matching source slice, never a supplied quote. */
  excerpt?: {paragraphId:string;start:number;end:number;quote:string};
  library?: boolean;
  query?: string;
  shot?: ShotAddress;
  /** Within this beat only. Never exported in the link or the journal. */
  offsetMs?: number;
  path?: ReadingPath;
  side?: 'inner'|'outer';
  /** Local review of a previously approved episode. Never sent to the public catalogue. */
  episode?: SavedReading;
};
export const useReplay = create<{request: ReplayRequest | null}>(() => ({request: null}));
export const revisit = (request: ReplayRequest = {}) => useReplay.setState({request});
export const closeReplay = () => useReplay.setState({request: null});
