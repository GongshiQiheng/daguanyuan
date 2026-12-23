export function chapterName(n:number){
  const digits='零一二三四五六七八九';
  const rest=n%100,tens=Math.floor(rest/10),ones=n%10;
  const hundreds=n>=100?'一百'+(rest&&rest<10?'零':''):'';
  return hundreds+(tens?(tens===1&&!hundreds?'':digits[tens])+'十':'')+(ones?digits[ones]:'');
}

export const chapterLabel=(n:number)=>'第'+chapterName(n)+'回';
