import {editionIdSchema, type EditionId} from '../data/editions';

export const EDITION_KEY = 'daguanyuan.edition.v1';

/** Reading the chosen edition must not decode or migrate a journal. */
export function savedEdition():EditionId {
  try {return editionIdSchema.safeParse(localStorage.getItem(EDITION_KEY)).data ?? 'original80';}
  catch {return 'original80';}
}
