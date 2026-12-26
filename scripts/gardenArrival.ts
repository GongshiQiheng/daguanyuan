import {readFileSync} from 'node:fs';
import type {Plugin} from 'vite';
import pages from '../data/canon/garden-volumes.json';
import places from '../data/canon/places.json';
import {atlasLabels} from '../src/data/atlas';
import type {Manifest} from '../src/data/types';
import {waterMapPath} from '../src/data/waterMapPath';
import {volumeNumber} from '../src/journey/volumes';

const escapeText=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const at=(n:number)=>(50+n/3.36).toFixed(2)+'%';
const outline=(p:number[][])=>p.filter((_,i)=>i%2===0).map(pair=>pair.map(Math.round));

// Ordinary fragment links work as soon as the HTML arrives. Keep the opening
// free of narrative text and saves. The application resolves the last choice.
export function openingPages(m:Manifest){
  if(pages.reviewStatus!=='staging_checked')throw Error('Unreviewed garden volumes');
  const ids=new Set<string>();
  const link=(id:string,label:string,style='')=>{
    if(!/^(journey=[a-z-]+|atlas=[a-z_]+)$/.test(id)||ids.has(id))throw Error('Invalid opening destination');
    ids.add(id);
    return `<a id="${id}" href="#${id}"${style}>${label}</a>`;
  };
  const book=pages.volumes.map(v=>link('journey='+v.id,
    `<small>${volumeNumber(v)}</small>${escapeText(v.title)}`)).join('');
  // Reuse the full atlas's label offsets and a reduced outline of the stage.
  // Round only the preview paths, never the walkable coordinates.
  const lake=waterMapPath({...m.lake,outline:outline(m.lake.outline??[]),holes:m.lake.holes?.map(outline)});
  const xy=new Map(m.pathNodes.map(({id,position:[x,,z]})=>[id,Math.round(x)+','+Math.round(z)]));
  const roads=m.pathEdges.map(({from,to})=>'M'+xy.get(from)+' '+xy.get(to)).join('');
  const stops=places.map(({id,name})=>{
    const stop=m.places.find(p=>p.id===id);
    if(!stop)throw Error('Missing opening map position for '+id);
    const [x,y]=atlasLabels[id]??[stop.position[0],stop.position[2]];
    return link('atlas='+id,escapeText(name),` style="left:${at(x)};top:${at(y)}"`);
  }).join('');
  return `<section class="first-pages" aria-label="先选一卷或一处园景">
    <div class="first-book">${book}</div>
    <div class="first-map">
      <svg aria-hidden="true" viewBox="-168 -168 336 336">
        <circle r="164" fill="#e1d7b1" stroke="#bc9b62" stroke-width="1.5"/>
        <circle r="160" fill="#ecdfba" stroke="#967847" stroke-width=".5"/>
        <path fill="#8ca784" opacity=".32" d="M-85-135Q-220 24-68 134L-107 12M20-152L143-56L109 102Z"/>
        <path fill="#80aea8" stroke="#5f8982" fill-rule="evenodd" d="${lake}"/>
        <path stroke="#fff4d4" stroke-width="2" fill="none" d="${roads}"/>
      </svg>${stops}
    </div>
  </section>`;
}

// Defer the blocking theme only in production. React activates this same
// preloaded request before mount. The plain reading link stays independent.
export function gardenArrival(production:boolean):Plugin{
  return {
    name:'garden-nonblocking-opening',
    transformIndexHtml:{
      order:'post',
      handler(html){
        const marker='<section class="first-pages"></section>';
        if(!html.includes(marker))throw Error('Missing opening page marker');
        const manifest=JSON.parse(readFileSync('public/scene-manifest.json','utf8')) as Manifest;
        const content=html.replace(marker,()=>openingPages(manifest));
        if(!production)return content;
        const opening=content.replace(/<link rel="stylesheet"([^>]*?)>/g,
          '<link rel="preload" as="style" data-entry-theme fetchpriority="high"$1>');
        if(!opening.includes('data-entry-theme'))throw Error('Missing entry stylesheet');
        return opening;
      },
    },
  };
}
