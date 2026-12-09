// Shared GLSL optical-column and scattering functions used by the sky and terrain.
export const atmosphereGLSL = `uniform vec3 atmosphereRadial;
uniform float atmosphereRadius;
uniform float atmosphereAltitude;
uniform float atmosphereHeight;
uniform float atmosphereDensity;
uniform float atmosphereMode;
uniform float atmosphereStrength;
float atmosphereH(vec3 ray,float t){
 float r=atmosphereRadius+atmosphereAltitude;
 float delta=t*(2.*r*dot(ray,atmosphereRadial)+t);
 return atmosphereAltitude+delta/(max(.000001,sqrt(max(0.,r*r+delta))+r));
}
float atmosphereSegment(vec3 ray,float a,float b){
 if(b<=a)return 0.;
 float sum=0.;
 // Quadratic sample spacing concentrates work toward the low-altitude endpoint.
 float ha=atmosphereH(ray,a),hb=atmosphereH(ray,b);
 for(int i=0;i<6;i++){
  float j=float(i),u=j/6.,v=(j+1.)/6.;
  float t0=mix(a,b,ha<hb?u*u:1.-(1.-u)*(1.-u));
  float t1=mix(a,b,ha<hb?v*v:1.-(1.-v)*(1.-v));
  float h=max(0.,atmosphereH(ray,(t0+t1)*.5));
  float den=atmosphereMode>.5?1.:exp(-h);
  sum+=den*(t1-t0);
 }
 return sum;
}
float atmosphereColumn(vec3 ray,float maxPath){
 if(atmosphereDensity<=0.||atmosphereStrength<=0.)return 0.;
 float r=atmosphereRadius+atmosphereAltitude,mu=dot(ray,atmosphereRadial),b=r*mu;
 float shell=atmosphereRadius+atmosphereHeight;
 float disc=b*b-(r-shell)*(r+shell);
 if(disc<=0.)return 0.;
 float root=sqrt(disc),lo=max(0.,-b-root),hi=min(maxPath,-b+root);
 if(hi<=lo)return 0.;
 // The opaque planet stops sky rays at sea level, not at the far side of the atmosphere.
 float groundDisc=b*b-(r-atmosphereRadius)*(r+atmosphereRadius);
 if(b<0.&&groundDisc>0.){float hit=-b-sqrt(groundDisc);if(hit>=0.)hi=min(hi,hit);}
 if(hi<=lo)return 0.;
 float mid=clamp(-b,lo,hi);
 return (atmosphereSegment(ray,lo,mid)+atmosphereSegment(ray,mid,hi))*atmosphereDensity*atmosphereStrength;
}
vec3 scatterDepth(float col,vec3 ray,vec3 sun){
 float mu=dot(ray,sun),phase=.75*(1.+mu*mu);
 vec3 beta=vec3(.075,.20,.48);
 vec3 scattered=1.-exp(-col*beta);
 float haze=1.-exp(-col*.036);
 return scattered*vec3(.52,.73,1.)*phase+vec3(.75,.65,.48)*haze*.32;
}
`;
