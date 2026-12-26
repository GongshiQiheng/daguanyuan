import type {MeshStandardMaterial} from 'three';
import {stoneTools} from './gateSurfaces';
import {surface} from './visitRoomBatch';
import {witnessLamp} from './nightWitnessMarks';

// Use the garment's own coordinates, so the piping and the dark brocade
// bend around the returns. The tea and lamp share the same plum blossom.
const ornaments=`
float petalWash(vec2 q){
  float r=length(q);
  float a=atan(q.y,q.x+.00001);
  return 1.-smoothstep(.182,.218,r-.061*cos(5.*a));
}
float satinThread(vec2 uv){
  vec2 width=fwidth(uv);
  vec2 thread=sin(6.28318*uv)*(1.-smoothstep(vec2(.17),vec2(.55),width));
  return (thread.x+.56*thread.y)*.062;
}
float satinLine(float d,float radius,float blur){
  return 1.-smoothstep(radius-.5*blur,radius+blur,abs(d));
}
// Gold couched thread forms a pair of eyes, swept brows and whiskers.
// Small stitches merge into the indigo ground in the wide view.
vec3 shoeToe(vec3 dye,vec2 uv){
  vec2 q=vec2(abs(uv.x)*.928,(uv.y-10.238)*.299);
  float blur=max(.024,length(fwidth(uv)*vec2(.888,.27)));
  float fade=1.-smoothstep(.055,.235,blur);
  vec2 pupil=q-vec2(.345,.037);
  float r=length(pupil*vec2(1.,1.07));
  float arc=q.y-.269-.117*sin(6.64*(q.x-.151));
  float brow=satinLine(arc,.053,blur)*smoothstep(.016,.136,q.x)*(1.-smoothstep(.66,.791,q.x));
  float stroke=satinLine(q.y+.194+.142*sin(5.56*q.x),.031,blur)*(1.-smoothstep(.573,.736,q.x));
  float cord=satinLine(q.y+.362+.142*sin(4.69*q.x),.023,blur)*(1.-smoothstep(.622,.798,q.x));
  float browline=satinLine(arc-.119,.015,blur)*(1.-smoothstep(.39,.681,q.x));
  vec3 flax=vec3(.94,.582,.207);
  vec3 tint=mix(dye,flax,max(max(brow,browline),max(stroke,cord)));
  tint=mix(tint,vec3(.62,.134,.051),satinLine(r-.204,.033,blur));
  tint=mix(tint,vec3(1.,.823,.502),satinLine(r-.147,.05,blur));
  tint=mix(tint,vec3(.021,.019,.018),satinLine(r,.098,blur));
  tint=mix(tint,vec3(.984,.875,.598),satinLine(length(pupil-vec2(.012,.041)),.033,blur));
  float nose=length(vec2(q.x,q.y+.101)*vec2(.783,1.28));
  tint=mix(tint,vec3(.67,.116,.058),satinLine(nose,.116,blur));
  return mix(dye,tint,fade);
}
`;

const finish=`
{
  vec3 p=witnessPosition.xyz;
  float kind=floor(witnessPosition.w+.5);
  vec2 uv=witnessSeam;
  vec3 facet=abs(cross(dFdx(p),dFdy(p)));
  vec2 q=facet.y>max(facet.x,facet.z)?p.xz:vec2(facet.z>facet.x?p.x:p.z,p.y);
  float closeView=1.-smoothstep(.001,.008,length(fwidth(q)));
  float wash=gateGrain(18.*q);
  float dust=gateGrain(124.*q+wash);
  float worn=.957+.083*(wash-.5)+.158*(dust-.5)*closeView;
  vec3 paper=vec3(0.);
  vec3 dye=diffuseColor.rgb;
  if(kind==${surface.wood}.||kind==${surface.post}.){
    vec2 grain=kind==${surface.post}.?q.yx:q;
    float curl=gateGrain(grain*vec2(6.8,37.3));
    float strand=gateGrain(grain*vec2(14.,194.)+2.67*curl);
    worn*=.86+.263*curl+.394*(strand-.5)*closeView;
    roughnessFactor=.56+.17*strand;
  }else if(kind==${surface.brick}.){
    float oxide=smoothstep(.39,1.06,dust+.17*(wash-.5));
    dye=mix(dye,dye*vec3(.749,.864,.912),oxide);
    roughnessFactor=.349+.15*oxide;
    metalnessFactor=.43;
  }else if(kind==${surface.quilt}.){
    vec2 repeats=uv*vec2(8.,6.);
    vec2 cell=fract(repeats+.5)-.5;
    float seam=min(uv.x,1.-uv.x);
    float lozenge=abs(cell.x)+abs(cell.y);
    float fade=1.-smoothstep(.038,.22,length(fwidth(repeats)));
    float sprig=petalWash(cell);
    worn*=1.+(.177*sprig+.208*satinLine(lozenge-.401,.029,.023))*fade+satinThread(uv*vec2(152.,103.));
    float edging=max(satinLine(seam-.056,.016,.007),satinLine(seam-.106,.006,.004));
    edging=max(edging,satinLine(uv.y-.809,.012,.004));
    dye=mix(dye,vec3(.897,.503,.172),.831*edging);
    roughnessFactor=.51;
  }else if(kind==${surface.floor}.){
    float row=smoothstep(.21,.37,abs(fract(uv.x*10.17)-.5));
    worn*=.906+.121*wash+.14*row+.071*sin(uv.y*6.28);
  }else if(kind==${surface.linen}.){
    if(uv.y<13.83){
      // The thread has worn pale on both toes. Let the two rubbed
      // spots vary slightly with the shoe, below the embroidered face.
      float nap=gateGrain(uv*vec2(64.,4.8));
      float along=uv.x+(.095*sign(.49-p.x));
      float wear=length(vec2(1.17*along,.642*(uv.y-8.15)));
      float rub=1.-smoothstep(.192,1.15,wear+.39*(nap-.5)+.21*(dust-.5));
      dye=shoeToe(dye,uv);
      dye=mix(dye,vec3(.773,.644,.429),rub*(.39+.51*nap));
      worn*=.917+.134*nap;
      worn*=1.+satinThread(uv*vec2(52.,12.));
      float seam=abs(uv.y-7.81);
      float knot=smoothstep(.209,.369,abs(fract(uv.x*10.18)-.5));
      dye=mix(dye,vec3(.916,.626,.32),knot*satinLine(seam,.123,.07)*(1.-rub));
    }
    if(uv.y>19.)worn*=.67+.184*dust;
    roughnessFactor=.516;
  }else if(kind==${surface.reed}.){
    if(p.y>.489&&p.y<.533&&uv.y>0.){
      vec2 petal=vec2(fract(uv.x*7.+.5)-.5,(uv.y-.043)*17.);
      float bloom=petalWash(petal);
      float stem=satinLine(petal.x+.131*sin(7.*petal.y),.014,.007)*step(petal.y,0.);
      float leaf=1.-smoothstep(.087,.113,length(vec2(petal.x+.45*petal.y-.341,petal.y+.207)*vec2(.67,1.)));
      dye=mix(dye,vec3(.039,.207,.249),max(leaf,stem));
      dye=mix(dye,vec3(.045,.144,.325),bloom);
      dye=mix(dye,vec3(.706,.234,.136),1.-smoothstep(.043,.067,length(petal)));
    }
    roughnessFactor=.279;
  }else if(kind==${surface.clay}.){
    float rim=length(p.xz-vec2(-.98,.736));
    float glint=length((p.xz-vec2(-.999,.716))*vec2(.61,1.76));
    dye+=vec3(.599,.323,.077)*satinLine(glint,.009,.004);
    worn*=.833-.423*smoothstep(.048,.06,rim);
    roughnessFactor=.167;
  }else if(kind==${surface.paper}.){
    vec2 tile=vec2(fract(uv.x*8.)-.5,uv.y);
    float clear=1.-smoothstep(.318,.513,abs(tile.x));
    float glow=.47+.84*clear*(1.-smoothstep(.01,.14,abs(tile.y)));
    vec2 flower=vec2(tile.x+.082,(tile.y+.038)*14.);
    float print=petalWash(flower);
    paper=vec3(1.,.471,.107)*glow*(1.56+.191*wash+.093*dust-.958*print);
    dye*=.29;
  }
  vec3 delta=p-vec3(${witnessLamp.join(',')});
  float lamp=1./(1.+9.4*dot(delta,delta));
  diffuseColor.rgb=dye*worn*(1.+lamp*vec3(1.03,.57,.211));
  totalEmissiveRadiance+=paper+dye*(vec3(.099,.086,.079)+lamp*vec3(.847,.412,.107));
}
`;

export const witnessFinish:MeshStandardMaterial['onBeforeCompile']=shader=>{
  const vary='varying vec4 witnessPosition; varying vec2 witnessSeam;\n';
  shader.vertexShader='attribute float visitKind;\n'+vary+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nwitnessPosition=vec4(position,visitKind);witnessSeam=uv;');
  shader.fragmentShader=vary+stoneTools+ornaments+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+finish);
};
