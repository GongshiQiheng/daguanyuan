import {useState} from 'react';
import {versionAsset} from '../loading/assetDelivery';
import type {RepertoryCharacter} from './data';

export function Portrait({person}: {person:RepertoryCharacter}) {
  const [broken, fail]=useState(false);
  return person.modelId&&!broken
    ? <img className="role-portrait" loading="lazy" decoding="async" alt="" width={54} height={54}
      onError={()=>fail(true)} src={versionAsset(import.meta.env.BASE_URL+'models/characters-stream/portraits/'+person.modelId+'.webp')}/>
    : <span className="role-portrait role-initial" aria-hidden="true">{person.name.slice(-2)}</span>;
}
