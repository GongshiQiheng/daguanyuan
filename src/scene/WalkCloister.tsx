import EstateDress from './EstateDress';
import InteriorDress from './InteriorDress';

export default function WalkCloister({placeId}:{placeId:string}){
  return <><InteriorDress placeId={placeId}/><EstateDress placeId={placeId}/></>;
}
