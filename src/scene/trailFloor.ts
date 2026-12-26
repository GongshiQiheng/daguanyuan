const pads=[
 [-2.77,1.31,.32],[-3.04,.88,.37],[-3.36,.43,.4],[-3.44,-.08,.38],
 [-3.29,-.61,.37],[-3.36,-1.19,.44],[-3.46,-1.78,.43],[-3.6,-2.35,.42],
 [-3.64,-2.91,.37],[-3.46,-3.49,.43],[-3.28,-4.02,.38],[-3.24,-4.49,.35],
 [-3.42,-4.98,.32],[-3.75,-5.41,.3],[-4.06,-5.8,.29],[-4.38,-6.2,.31],
 [-4.8,-6.56,.32],[-5.25,-6.85,.33],[-5.72,-7.16,.36],[-6.24,-7.43,.35],
 [-6.75,-7.69,.36],[-7.26,-7.95,.39],[-7.8,-8.17,.36],[-8.31,-8.48,.33],
];
export const walk=pads.map(([x,z,r],j)=>{
 const before=j?pads[j-1][1]-z:.44,after=j+1<pads.length?z-pads[j+1][1]:.42;
 return [x,z,r,.397*Math.min(before,after)];
});
const stones=walk.map(p=>'vec4('+p.map(n=>n.toFixed(4)).join(',')+')').join(',\n');

// The entry path is shaded directly on the existing court floor. Its moss
// follows the physical stepping stones through the rock. There is no second
// coplanar strip or cut edge in the chapter 17 close-up.
export const trailFloor=`
vec2 grotto=vGround.xz-vec2(0.,111.);
if(abs(grotto.x)<9.62&&abs(grotto.y+2.61)<7.16&&weatherClose>.001){
 vec2 walkPoint=grotto;
 float z=walkPoint.y;
 float pathX=-3.34+.68*smoothstep(.32,1.4,z)-.29*(1.-smoothstep(.0,1.75,abs(z+2.4)))
  +.13*(1.-smoothstep(.06,1.07,abs(z+4.32)))-1.13*(1.-smoothstep(-6.56,-4.43,z));
 pathX-=1.69*max(0.,-6.2-z);
 vec2 stoneUv=walkPoint/vec2(.47,.255);
 stoneUv.x+=mod(floor(stoneUv.y),2.)*.5;
 vec2 stepSize=max(vec2(.001),slabWidth*vec2(1.48/.47,.88/.255));
 vec2 faceDist=abs(fract(stoneUv)-.5);
 vec2 width=vec2(.008,.014);
 vec2 mortar=smoothstep(.5-width-.52*stepSize,.5-width+.64*stepSize,faceDist);
 float crack=max(mortar.x,mortar.y)*(1.-smoothstep(.07,.21,max(stepSize.x,stepSize.y)));
 float tileTint=groundHash(floor(stoneUv));
 mat2 spin=mat2(.6,.8,-.8,.6);
 float part=groundNoise(walkPoint*2.2);
 float leafBed=groundNoise(spin*walkPoint*8.6+.76*part);
 float chips=groundNoise(walkPoint*32.+.84*leafBed);
 float fine=1.-smoothstep(.005,.015,max(slabWidth.x*1.48,slabWidth.y*.88));
 float grit=mix(.5,groundNoise(spin*walkPoint*107.+.31*chips),fine);
 float age=.32*part+.37*leafBed+.18*chips+.13*grit;
 float wear=.67+.205*tileTint+.38*age+.21*(chips-.5)+.29*(grit-.5);
 float margin=1.-smoothstep(.035,.35,abs(walkPoint.x-pathX)-.56+.2*(part-.5));
 float bedEdge=abs(walkPoint.x-pathX)+.32*(age-.5)+.057*sin(z*4.7);
 float lane=(1.-smoothstep(.35,.96,bedEdge))*smoothstep(-6.96,-5.91,z)*(1.-smoothstep(1.16,2.09,z));
 // Damp soils against the jambs. Leave the place where the speakers stand
 // relatively dry and let irregular growth follow the joints.
 float wallGap=min(length((walkPoint-vec2(-.97,-.64))*vec2(.63,1.)),
  min(length((walkPoint-vec2(.83,.29))*vec2(.91,.62)),length((walkPoint-vec2(-5.41,-.74))*vec2(.93,.61))));
 float damp=1.-smoothstep(.63,1.63,wallGap+.31*(leafBed-.5));
 float crust=smoothstep(.25,.78,.72*lane+.34*damp+.60*(age-.39)+crack*.27+.06*margin);
 vec3 dampStone=mix(vec3(.174,.19,.179),vec3(.255,.249,.216),tileTint);
 vec3 pavement=dampStone*wear*(1.-.59*crack);
 vec3 moss= mix(vec3(.043,.056,.033),vec3(.137,.159,.065),smoothstep(.24,.71,age));
 moss*=.54+.54*chips+.32*grit;
 vec3 localWalk=mix(pavement,moss,crust)*(1.-.38*damp);
 if(lane>.02){
  const vec4 pads[${walk.length}]=vec4[${walk.length}](${stones});
  int around=int(clamp((1.31-z)*1.95+.5+1.53*max(0.,-z-6.2),0.,${walk.length-1}.));
  float touch=0.;
  for(int i=-1;i<=1;i++){
   vec4 pad=pads[clamp(around+i,0,${walk.length-1})];
   touch=max(touch,1.-smoothstep(.73,1.43,length((walkPoint-pad.xy)/pad.zw)));
  }
  localWalk*=1.-.61*touch;
 }
 float focus=weatherClose*(1.-smoothstep(7.48,9.56,abs(grotto.x)))*(1.-smoothstep(5.83,7.12,abs(z+2.61)));
 diffuseColor.rgb=mix(diffuseColor.rgb,localWalk,focus);
}
`;
