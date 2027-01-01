// Shared GLSL. Every surface in the scene uses the same sky, fog, season and weather functions, so the world always agrees with itself.
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm3(vec2 p){return vnoise(p)*.55+vnoise(p*2.07+7.1)*.28+vnoise(p*4.3+3.7)*.17;}
float fbm5(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=vnoise(p)*a;p=p*2.03+vec2(17.3,9.1);a*=.5;}return s/.97;}
`;
export const GLOBALS = /* glsl */`
uniform vec3 uSunDir,uSunCol,uSkyZen,uSkyHor,uSkyGlow,uFogCol,uGroundCol,uSkyAmb; uniform float uCut; uniform float uTime,uFogDen,uMist,uCloud,uCloudDark,uStars,uSnow,uWet,uRain,uWind;
`;
export const SKY = /* glsl */`
vec3 skyBase(vec3 d){float y=max(d.y,0.);float s=max(dot(d,uSunDir),0.);vec3 c=mix(uSkyHor,uSkyZen,pow(smoothstep(0.,.62,y),.62));
 float az=max(dot(normalize(d.xz+1e-4),normalize(uSunDir.xz+1e-4)),0.);c+=uSkyGlow*(pow(s,7.)*.55+pow(s,60.)*.9+pow(az,3.)*exp(-y*7.)*.55);return c;}
vec3 skyFull(vec3 d,float sharp){vec3 c=skyBase(d);if(d.y>0.01){vec2 p=d.xz/(d.y+.16);float w=uTime*.0035;float n=fbm5(p*1.15+vec2(w,w*.4));float n2=fbm5(p*2.9+vec2(w*1.6,0.)+n*1.3);float cov=mix(.72,.26,uCloud);float m=smoothstep(cov,cov+.34,n*.72+n2*.28);
 float s=max(dot(d,uSunDir),0.);float lit=mix(.55,1.,smoothstep(.25,.7,n2));vec3 cc=(uSkyAmb*1.35+uSkyHor*.35+uSunCol*.16*smoothstep(-.02,.2,uSunDir.y)+uSkyGlow*(.35+1.5*pow(s,3.)))*lit*mix(1.,.72,uCloudDark);
 float a=m*smoothstep(.01,.16,d.y)*mix(.55,.97,uCloud);c=mix(c,cc,a);float disc=smoothstep(.99988,.99996,dot(d,uSunDir));c+=uSunCol*disc*18.*(1.-a)*sharp;
 if(uStars>.01&&sharp>.5){vec2 q=vec2(atan(d.z,d.x)*90.,asin(d.y)*110.);vec2 i=floor(q);float h=h21(i);vec2 o=fract(q)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.7;float st=step(.965,h)*smoothstep(.11,.0,length(o))*(.35+.65*h21(i+11.));c+=vec3(.85,.9,1.)*st*uStars*(1.-a)*smoothstep(.02,.25,d.y)*.9;}}
 return c;}
`;
export const FOG = /* glsl */`
vec3 applyFog(vec3 c,vec3 wp,vec3 cam){vec3 v=wp-cam;float d=length(v);vec3 dir=v/max(d,1e-3);float f=1.-exp(-d*uFogDen);
 float h=mix(wp.y,cam.y,.35);float low=exp(-max(h+24.,0.)*.055);float n=uMist>.01?fbm3(wp.xz*.012+uTime*.012):0.;f=max(f,uMist*low*(1.-exp(-d*.0065))*(.55+.75*n));
 vec3 fc=uFogCol+uSkyGlow*pow(max(dot(dir,uSunDir),0.),5.)*.35;return mix(c,fc,clamp(f,0.,1.));}
`;
// outdoor exposure in model space (x east, y north, z up): 0 under roofs and indoors, 1 in the open
export const SHELTER = /* glsl */`
float exposedAt(vec3 b){float ins=step(-18.9,b.x)*step(b.x,21.9)*step(-2.95,b.y)*step(b.y,13.95)*step(-.7,b.z);float top=b.x<-6.9?7.08:7.5;
 if(b.x>11.&&b.y>8.9)top=3.9; ins*=1.-step(top,b.z);if(b.x>-5.3&&b.x<.5&&b.y>13.&&b.y<16.1&&b.z<3.1)ins=1.;
 float um=(abs(b.x+9.75)-3.75<0.&&abs(b.y+5.75)<1.5&&abs(abs(b.x+9.75)-2.2)<1.5&&b.z<2.3)?1.:0.;return 1.-max(ins,um);}
`;
