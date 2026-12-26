// Stage lighting for the Chapter 18 procession only. The text supplies
// the festive occasion. These locations are staging choices, kept outside
// the centre aisle and the diagonal turn of the existing arrival path.
export const arrivalLights=[117.4,120.78,124.16,130.92];
export const arrivalSide=2.94;
export const grottoLantern=[-.51,2.13,111.09];
export const processionLight={value:0};
export const warmWalk=`
if(uProcession>.5){
 vec3 pointAtGate=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 if(abs(pointAtGate.x)<10.&&pointAtGate.z>109.&&pointAtGate.z<139.){
  vec3 local=vec3(abs(pointAtGate.x),pointAtGate.yz);
  float along=local.z<122.47?(local.z<119.09?${arrivalLights[0]}:${arrivalLights[1]}):
    (local.z<127.54?${arrivalLights[2]}:${arrivalLights[3]});
  vec3 lamp=vec3(${arrivalSide},1.74,along)-local;
  float d2=dot(lamp,lamp);
  float influence=(1.-smoothstep(7.,37.,d2))/(.87+.58*d2);
  vec3 cave=vec3(${grottoLantern.join(',')})-pointAtGate;
  float fleck=dot(cave,cave);
  influence+=.29*(1.-smoothstep(1.,9.,fleck))/(.71+fleck);
  float foot=1.-smoothstep(.21,.59,length(lamp.xz));
  vec3 warmPaving=totalEmissiveRadiance+vec3(.85,.326,.087)*influence;
  totalEmissiveRadiance=warmPaving*(1.-.79*foot);
 }
}
`;
