import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import type {Plugin} from 'vite';
import {validateVariations} from './validate-repertory-variations.mjs';
import type {Repertory} from '../src/repertory/data';
import {alternativeLinks} from '../src/repertory/alternatives';

/** Only publish the question and its jump target. Both halves of the
 * link must agree with the complete, separately delivered catalogue. */
export function packAlternatives(root:string){
  const read=(file:string)=>JSON.parse(readFileSync(join(root,file),'utf8'));
  const book:Repertory=read('data/canon/repertory.json');
  const fiction=read('data/canon/repertory-variations.json');
  const published:Repertory=read('public/data/repertory.json');
  if([book,published].some(b=>b.version!==1||b.reviewStatus!=='source_checked'||b.sourceEdition!=='wikisource-collated')||
    !isDeepStrictEqual(published.scenes,book.scenes)||!isDeepStrictEqual(published.fiction,fiction))
    throw Error('Unreviewed or stale catalogue for the garden choices');
  validateVariations(fiction,book);
  return alternativeLinks({...book,fiction});
}

export function alternativeIndex(root:string):Plugin{
  const links=packAlternatives(root);
  return {
    name:'garden-alternative-index',apply:'build',
    config:()=>({define:{__GARDEN_VARIATIONS__:JSON.stringify(links)}}),
  };
}
