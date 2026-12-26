// These shaders use the same east/up/south coordinates, water height and
// vertical / horizontal lens limits as the full scene. Colours in this
// short-lived view are display RGB, including the foliage WebP.
const sunlight=`
vec3 sun(vec3 w){
 return vec3((w.xz-w.y*vec2(.53,.44))/166.,(9.-w.y)/40.);
}`;
export const shadowVertex=`#version 300 es
layout(location=0) in vec3 point;
${sunlight}
void main(){gl_Position=vec4(sun(point),1.);}`;
export const shadowFragment=`#version 300 es
precision highp float;
void main(){}`;

export const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 colour;
layout(location=2) in vec2 part;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 lens;
uniform highp int pass;
uniform float turn;
out vec3 world;
out vec3 pigment;
flat out vec2 kind;
void main(){
 kind=part; pigment=colour;
 if(pass==0){
   world=basis*vec3(point.xy*lens,1.);
   gl_Position=vec4(point.xy,1.,1.);
   return;
 }
 world=point;
 if(part.x==6.){
   float high=step(.78,abs(basis[2].y));
   float tile=mix(mod(floor(turn-colour.z+.5),4.),4.,high);
   pigment.xy=(vec2(tile,part.y)+.5+sign(colour.xy)*.5)/vec2(5.,8.);
   world.y+=high*2.5*abs(colour.y);
   world+=basis[0]*colour.x*3.125+basis[1]*(mix(colour.y*3.125+2.30769*abs(colour.y),sign(colour.y)*abs(colour.x)*3.125,high));
 }
 vec3 p=world;
 if(pass==3)p.y=-.24-p.y;
 vec3 v=(p-eye)*basis;
 gl_Position=vec4(v.xy/lens,v.z*1.00006667-.16000533,v.z);
}`;
export const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world;
in vec3 pigment;
flat in vec2 kind;
uniform highp int pass;
uniform vec3 eye;
uniform sampler2D canopy;
uniform sampler2DShadow shadow;
out vec4 outColour;
${sunlight}
float hash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
float mist(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float hillside(vec2 v){
 return mist(v)*.53+mist(2.6*v)*.26+mist(7.7*v)*.14+mist(19.*v)*.07;
}
void main(){
 vec3 haze=vec3(.97,.922,.813);
 if(pass==0){
   vec3 ray=normalize(world);
   float y=ray.y+min(.23,eye.y*.00136);
   vec3 sky=mix(haze,vec3(.44,.69,.77),smoothstep(.003,.215,ray.y));
   vec2 v=normalize(ray.xz);
   float hill=hillside(v*16.)*.078-.014;
   float slope=hillside(v*26.+24.)*.07-.03;
   sky=mix(sky,mix(haze,vec3(.59,.67,.64),smoothstep(-.007,.057,y)),1.-smoothstep(hill-.001,hill+.001,y));
   sky=mix(sky,mix(haze,vec3(.42,.55,.53),smoothstep(-.024,.03,y)),1.-smoothstep(slope-.001,slope+.001,y));
   outColour=vec4(mix(sky,vec3(.35,.53,.49),1.-smoothstep(-.12,-.018,y)),1.);
   return;
 }
 if(pass==4){outColour=vec4(kind.y/255.,0.,0.,1.);return;}
 float type=kind.x;
 if(pass==3&&world.y<-.12)discard;
 vec3 c=pigment;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float d=length(eye-world);
 vec3 uv=sun(world)*.5+.5;
 float light=texture(shadow,uv-vec3(0,0,.0016+.001*(1.-abs(n.y))));
 if(type==6.){
   vec4 card=texture(canopy,pigment.xy);
   if(card.a<.32)discard;
   c=card.rgb*vec3(.98,1.,.87)*(.7+.36*fract(pigment.y*8.))*(.81+.19*light);
 }else if(type==5.){
   vec2 wind=world.xz*vec2(.7,4.);
   float ripple=mist(wind+mist(.37*wind));
   c=mix(vec3(.206,.436,.43),vec3(.57,.73,.71),smoothstep(24.,155.,d))+.062*(ripple-.4)+.05*light;
 }else{
   float diffuse=max(dot(n,normalize(vec3(.53,1.,.44))),0.);
   float amber=0.;
   if(type==1.){
     float leaf=mist(world.xz*.21)*.65+mist(world.xz*.85)*.35;
     c=mix(vec3(.202,.357,.297),vec3(.497,.587,.36),leaf);
     c+=.07*(hash(floor(world.xz*8.))-.5);
   }else if(type==2.){
     vec2 slope=mix(world.xz,world.zx,step(abs(n.z),abs(n.x)));
     float cover=1.-smoothstep(.06,.21,fwidth(slope.x));
     float roll=cos(19.4*slope.x);
     float joint=smoothstep(.72,.93,cos(19.*slope.y));
     c*=1.+cover*(.156*roll-.185*joint);
     amber=.052*diffuse;
   }else if(type==3.){
     float plank=world.x+world.z;
     c*=.94+.055*mist(vec2(plank*3.,world.y*32.));
   }else if(type==4.){
     float t=world.x+world.z;
     vec2 tile=abs(fract(vec2(t,world.y)*vec2(2.7,2.4))-.5);
     c=mix(c,vec3(.30,.16,.09),smoothstep(.407,.49,max(tile.x,tile.y))*(1.-smoothstep(.035,.17,fwidth(t))));
   }
   vec3 shade=vec3(.58,.615,.651)*(.99+.13*n.y);
   c*=shade+light*(vec3(.45,.416,.36)*diffuse+vec3(.087,.063,.036));
   c+=light*vec3(amber,amber*.85,amber*.54);
 }
 float fog=smoothstep(99.,321.,d);
 c=mix(c,mix(haze,vec3(.71,.79,.735),.72),fog);
 if(pass==3)c=mix(c,vec3(.35,.58,.58),.64+.13*hash(gl_FragCoord.xy));
 outColour=vec4(c,1.);
}`;
