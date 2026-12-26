// The planted garden ends at z=147. Its approach and the adjacent urban
// paving meet there at different elevations. Both use this course in metres,
// leaving the original ground mesh and the playable route untouched.
export const stoneTools=`
float gateHash(vec2 t){
 vec3 n=fract(t.xyx*vec3(.1031,.11369,.13787));
 n+=dot(n,n.yzx+19.19);
 return fract((n.x+n.y)*n.z);
}
float gateGrain(vec2 t){
 vec2 i=floor(t),f=fract(t);
 f=f*f*(3.-2.*f);
 return mix(mix(gateHash(i),gateHash(i+vec2(1,0)),f.x),mix(gateHash(i+vec2(0,1)),gateHash(i+1.),f.x),f.y);
}
// Wider slabs on the principal axis with a narrow edging course. Aged
// joints fade before they can alias when the camera is pulled back.
float gateJoint(vec2 tile,vec2 pixel){
 vec2 w=max(pixel,vec2(.001)),p=abs(fract(tile)-.5);
 vec2 gap=smoothstep(vec2(.489)-.61*w,vec2(.496)+.47*w,p)*(1.-smoothstep(vec2(.13),vec2(.43),w));
 return max(gap.x,gap.y);
}
`;
export const gatePaving=stoneTools+`
vec3 forecourtStone(vec2 q,vec2 footprint){
 float a=abs(q.x),edge=abs(a-5.24);
 float border=1.-smoothstep(.124,.139,edge);
 float fine=1.-smoothstep(.008,.028,max(footprint.x,footprint.y));
 vec2 dims=a<5.24?vec2(.78,.43):vec2(.52,.29);
 vec2 tile=(q-vec2(0.,147.))/dims;
 tile.x+=.5*mod(floor(tile.y),2.);
 float joint=gateJoint(tile,footprint/dims);
 float tint=gateHash(floor(tile));
 float cloud=gateGrain(q*1.32);
 float rough=gateGrain(q*7.7+.39*cloud);
 float dust=.5;
 if(fine>0.)dust=mix(.5,gateGrain(q*64.3+rough),fine);
 float heel=1.-smoothstep(.94,3.1,a+.53*cloud);
 float line=1.-smoothstep(.021,.081,abs(q.y-147.));
 vec3 stone=mix(vec3(.136,.152,.15),vec3(.254,.233,.187),.17+.63*tint+.2*cloud);
 stone*=.82+.18*heel+.15*rough+.22*(cloud-.5)+.36*(dust-.5);
 float bandGap=gateJoint(vec2(.5,(q.y-147.)/.86),footprint/.86);
 stone=mix(stone,vec3(.117,.134,.13)*(.62+.81*rough)*(1.-.32*bandGap),border);
 return stone*(1.-.52*joint*(1.-border))*(1.-.49*line);
}
`;

export const gateGarden=`
if(abs(vGround.x)<49.&&vGround.z>136.&&vGround.z<147.6){
 vec2 yard=vec2(abs(vGround.x),vGround.z);
 float mud=groundNoise(vGround.xz*3.3)+.55*groundNoise(vGround.xz*13.2);
 float pavers=(1.-smoothstep(10.85,12.21,yard.x+.62*(mud-.75)))*smoothstep(140.9,141.5,yard.y);
 float side=1.-smoothstep(33.,48.,yard.x);
 float foot=1.-smoothstep(.45,1.69,abs(yard.y-138.5)+.28*(mud-.75));
 foot*=smoothstep(11.67,12.63,yard.x);
 float plinth=1.-smoothstep(.86,1.62,max(abs(yard.x-13.),abs(yard.y-142.)));
 float stepEnd=mix(142.66,141.5,smoothstep(4.12,4.43,yard.x));
 float sill=(1.-smoothstep(-.05,.48,yard.y-stepEnd))*(1.-smoothstep(12.37,12.77,yard.x))*smoothstep(140.7,141.53,yard.y);
 float footing=max(foot,max(sill,plinth));
 float verge=smoothstep(10.6,13.26,yard.x+.41*mud);
 float gravel=groundNoise(vGround.xz*47.)-.5;
 vec3 edgeSoil=mix(vec3(.071,.096,.043),vec3(.186,.167,.091),smoothstep(.36,1.41,mud+.53*gravel));
 vec3 approach=mix(diffuseColor.rgb,edgeSoil*(.85+.42*gravel),.68*verge*smoothstep(136.1,137.19,yard.y));
 if(pavers>.0)approach=mix(approach,forecourtStone(vGround.xz,slabWidth*vec2(1.48,.88)),pavers);
 diffuseColor.rgb=mix(diffuseColor.rgb,approach*(1.-.55*footing),side);
}
`;

// Pot contact is tied to the existing lazy-loaded gate detail. It must not
// leave circular marks on the street after detailed scenery is released.
export const gatePots={value:0};

export const gateStreet=`
vec3 gatePoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
vec3 gatePixel=fwidth(gatePoint);
float gateNear=1.-smoothstep(42.,91.,length(vViewPosition));
if(gateNear>0.&&uTownRole.z>.5&&abs(gatePoint.x)<58.&&abs(gatePoint.z-154.)<26.){
 vec2 q=gatePoint.xz;
 vec3 paving=forecourtStone(q,gatePixel.xz);
 float apron=(1.-smoothstep(38.,57.,abs(q.x)))*(1.-smoothstep(16.,25.,abs(q.y-154.)));
 float edge=1.-smoothstep(.05,.66,abs(q.y-147.));
 float wallFoot=1.-smoothstep(.57,1.51,abs(q.y-166.));
 wallFoot*=1.-smoothstep(15.04,15.67,abs(q.x));
 float pot=distance(vec2(abs(q.x),q.y),vec2(4.65,150.2));
 float shadow=uGatePots*(.49*(1.-smoothstep(.59,.827,pot))+.26*(1.-smoothstep(.62,1.53,pot)));
 paving*=1.-max(.35*edge,max(.58*wallFoot,shadow));
 diffuseColor.rgb=mix(diffuseColor.rgb,paving,apron*gateNear);
}
// Only the original paired perimeter wall instances. Moisture collects in
// the lime at the stone footing and run-off beneath the dark coping tiles.
if(gateNear>0.&&abs(vStreet.y-138.5)<.15&&abs(abs(vStreet.x)-80.25)<.15){
 vec2 q=gatePoint.xy;
 float wash=gateGrain(q*vec2(1.47,.81));
 float sand=gateGrain(q*7.4+.72*wash);
 float stain=gateGrain(q*vec2(7.7,1.75)+.36*sand);
 float lower=1.-smoothstep(.63,1.63+.36*wash,q.y+.21*(stain-.5));
 float lip=smoothstep(5.61+.34*stain,6.23,q.y);
 vec3 plaster=mix(vec3(.414,.358,.275),vec3(.543,.52,.422),wash);
 plaster*=.883+.17*sand+.075*(stain-.5)-.42*lip-.45*lower;
 vec2 tile=q/vec2(1.15,.34);
 tile.x+=.5*mod(floor(tile.y),2.);
 float seams=gateJoint(tile,gatePixel.xy/vec2(1.15,.34));
 vec3 stone=vec3(.102,.132,.125)*(.55+.31*sand+.35*gateHash(floor(tile)))*(1.-.49*seams);
 float rib=.5+.5*cos(q.x*23.4);
 float flutes=1.-smoothstep(.071,.14,gatePixel.x);
 vec3 coping=vec3(.062,.091,.095)*(.68+.85*mix(.5,rib,flutes)+.16*wash);
 vec3 wall=q.y<.69?stone:q.y<6.16?plaster:coping;
 diffuseColor.rgb=mix(diffuseColor.rgb,wall,gateNear);
}
`;

// Gate, porch and both existing side plinths. No new collision or depth
// surfaces are introduced to the steps used by staged arrivals.
export const gateStairs=`
vec3 entryPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
vec2 blockPixel=fwidth(gardenSurface);
if(abs(entryPoint.x)<14.1&&abs(entryPoint.z-142.)<1.17&&entryPoint.y<1.14){
 float pedestal=step(12.07,abs(entryPoint.x))*step(141.09,entryPoint.z);
 float horizontal=step(max(craftFace.x,craftFace.z),craftFace.y);
 vec2 scaleTile=mix(vec2(1.27,.36),vec2(.898,.543),pedestal);
 vec2 course=gardenSurface/scaleTile;
 course.x+=.5*mod(floor(course.y),2.);
 vec2 w=max(vec2(.001),blockPixel/scaleTile);
 vec2 cut=smoothstep(.49-.57*w,.502+.42*w,abs(fract(course)-.5))*(1.-smoothstep(vec2(.15),vec2(.42),w));
 float seam=max(cut.x,cut.y*pedestal);
 float foot=1.-smoothstep(.17,.48+.24*pedestal,entryPoint.y);
 float iron=craftNoise(gardenSurface*4.2);
 float sand=craftNoise(gardenSurface*17.+iron);
 float worn=1.-.5*seam+.2*(iron-.5)+.17*(sand-.5);
 // Three 35 cm treads. Keep the rear joint damp and the rounded front
 // lip polished, with a small contact patch under the existing path lamp.
 float tread=fract((entryPoint.z-141.95)/.35);
 float toe=smoothstep(.83,.991,tread);
 float back=1.-smoothstep(.0,.19,tread);
 float lampBase=1.-smoothstep(.19,.39,length(entryPoint.xz-vec2(2.,142.)));
 float face=horizontal*(1.-pedestal)*smoothstep(141.46,141.55,entryPoint.z);
 worn*=1.+face*(.18*toe-.36*back-.46*lampBase+.13*(1.-smoothstep(.35,1.61,abs(entryPoint.x))));
 vec3 base=mix(vec3(.161,.181,.164),vec3(.27,.251,.202),.56*craftHash(floor(course))+.44*iron);
 base*=worn*(.65+.35*horizontal)*(1.-.36*foot);
 diffuseColor.rgb=mix(diffuseColor.rgb,base,.76*(1.-smoothstep(30.,55.,length(vViewPosition))));
}
`;
