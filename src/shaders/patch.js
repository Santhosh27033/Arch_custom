// Extends MeshStandardMaterial with: baked multi-layer light, metre-scaled finishes, snow, rain, puddles and aerial fog.
import * as THREE from 'three';
import { NOISE, GLOBALS, SKY, FOG, SHELTER } from './chunks.js';
import { G } from '../core/uniforms.js';
const ROOM_GLSL = `
uniform float uCirc[4]; uniform vec3 uHi; uniform vec4 uHiBox; uniform float uExt,uFire,uPool,uSunOn; uniform vec3 uBounce;
 float roomLevel(vec3 b){ float r=uCirc[0]; // living 0, kitchen 1, bedroom 2, bath 3
 if(b.z>3.75){ r=uCirc[2]; if(b.x<-6.||(b.y>5.95&&b.y<8.05&&b.x<10.)||(b.x<-1.05&&b.y<6.))r=uCirc[0]; else if((b.x>17.05&&b.y<5.95)||(b.y>8.&&(b.x<-1.5||(b.x>4.5&&b.x<7.7))))r=uCirc[3]; }
 else if((b.y<6.&&b.x>12.)||(b.y>8.&&b.x>6.5&&b.x<8.7))r=uCirc[3]; else if(b.y>8.&&b.x>8.7)r=uCirc[1]; else if(b.y<6.05)r=mix(uCirc[0],uCirc[1],smoothstep(-6.8,-5.2,b.x)*(1.-step(7.,b.x)));
 return r; }
`;
/** opts: baked, snow (0..1), wet, macro, stone, caustic, twoSided, curtain, leaf, pivot */
export function patch(mat, opts = {}) {
  mat.userData.opts = opts; const local = mat.userData.u ||= {};
  if (opts.pivot) local.uPivot = { value: opts.pivot };
  mat.defines = { ...(mat.defines || {}), ...(opts.baked ? { BAKED: '' } : {}), ...(opts.macro ? { MACRO: '' } : {}), ...(opts.stone ? { STONE: '' } : {}), ...(opts.caustic ? { CAUSTIC: '' } : {}), ...(opts.nr ? { NRMAP: '' } : {}), ...(opts.curtain ? { CURTAIN: '' } : {}), ...(opts.pivot ? { PIVOT: '' } : {}), ...(opts.snow ? { SNOWY: opts.snow.toFixed(2) } : {}), ...(opts.wet ? { WETTABLE: '' } : {}), ...(opts.defines || {}) };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, local);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vB,vW; varying vec3 vWN;
      #ifdef PIVOT
      uniform vec3 uPivot;
      #endif
      #ifdef BAKED
      attribute vec4 _sky,_sun,_lamp; varying vec3 vSky,vSunB,vLamp,vAux; uniform vec3 uMaxA,uMaxB;
      #endif
      ${opts.vertHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 lp=position;
      #ifdef PIVOT
      lp+=uPivot;
      #endif
      vB=vec3(lp.x,-lp.z,lp.y);
      #ifdef BAKED
      vSky=_sky.rgb*_sky.rgb*uMaxA.x; vSunB=_sun.rgb*_sun.rgb*uMaxA.y; vLamp=_lamp.rgb*_lamp.rgb*uMaxA.z; vAux=vec3(_sky.a*_sky.a*uMaxB.x,_lamp.a*_lamp.a*uMaxB.y,_sun.a*_sun.a*uMaxB.z);
      #endif
      ${opts.vertBody || ''}`)
      .replace('#include <fog_vertex>', `vec4 fw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      fw=instanceMatrix*fw;
      #endif
      fw=modelMatrix*fw; vW=fw.xyz; vWN=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vB,vW; varying vec3 vWN; ${GLOBALS}${NOISE}${FOG}${SHELTER}
      #ifdef BAKED
      varying vec3 vSky,vSunB,vLamp,vAux; ${ROOM_GLSL}
      #endif
      float gSnow=0.,gWet=0.,gExp=1.; ${opts.fragHead || ''}`)
      .replace('#include <map_fragment>', `
      #if defined(SNOWY)||defined(WETTABLE)
      gExp=exposedAt(vB);
      #endif
      ${opts.mapFragment || `
      #ifdef USE_MAP
      vec4 tx=texture2D(map,vMapUv);
      #ifdef STONE
      float sm=smoothstep(.45,.55,fbm3(vB.xz*.55+vB.y*.55)); tx=mix(tx,texture2D(map,vMapUv*1.13+vec2(.37,.21)),sm);
      #endif
      diffuseColor*=tx;
      #endif`}
      #ifdef MACRO
      diffuseColor.rgb*=.87+.24*fbm3(vB.xy*.33+vB.z*.41);
      #endif
      float up=clamp(vWN.y,-1.,1.);
      #ifdef SNOWY
      {float n=fbm3(vB.xy*1.1)+.35*vnoise(vB.xy*7.); gSnow=uSnow*gExp*SNOWY*smoothstep(.62,.86,up+(n-.65)*.32)*smoothstep(0.,.35,uSnow*1.3-n*.35);}
      #endif
      #ifdef WETTABLE
      gWet=uWet*gExp*(1.-gSnow); {float pud=smoothstep(.56,.68,fbm3(vB.xy*.45+3.))*smoothstep(.97,.995,up)*gWet; diffuseColor.rgb*=mix(1.,.62,gWet*smoothstep(-.3,.6,up)); gWet=max(gWet*.55*smoothstep(-.2,.7,up),pud);}
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.68,.75),gSnow);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
      #if defined(NRMAP)&&defined(USE_NORMALMAP)
      roughnessFactor=clamp(roughness*texture2D(normalMap,vNormalMapUv).a,.04,1.);
      #endif
      ${opts.roughFragment || ''}
      roughnessFactor=mix(roughnessFactor,.07,gWet); roughnessFactor=mix(roughnessFactor,.82,gSnow);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-gSnow);')
      .replace('#include <normal_fragment_maps>', `${opts.normalFragment || `
      #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz;
      #ifdef STONE
      mapN=mix(mapN,texture2D(normalMap,vNormalMapUv*1.13+vec2(.37,.21)).xyz,sm);
      #endif
      mapN=mapN*2.-1.; mapN.xy*=normalScale*(1.-.85*max(gSnow,gWet)); normal=normalize(tbn*mapN);
      #endif`}
      #ifdef WETTABLE
      if(uRain>.01&&gWet>.5){vec2 q=vB.xy*5.;vec2 i=floor(q);float t=fract(uTime*1.3+h21(i));vec2 o=fract(q)-.5-(vec2(h21(i+2.),h21(i+5.))-.5)*.5;float r=length(o);float w=sin((r-t*.45)*46.)*exp(-abs(r-t*.45)*24.)*(1.-t);normal=normalize(normal+(viewMatrix*vec4(o.x/r*w*.35,0.,-o.y/r*w*.35,0.)).xyz*uRain);}
      #endif`)
      .replace('#include <lights_fragment_maps>', `
      #if defined(USE_ENVMAP)&&defined(STANDARD)
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
      #endif
      #ifdef BAKED
      float rl=roomLevel(vB); vec3 art=vLamp*rl+vec3(1.,.72,.45)*vAux.y*uExt+vec3(1.,.42,.14)*vAux.x*uFire*(.85+.15*sin(uTime*9.)*sin(uTime*5.3))+vec3(.42,.85,.95)*vAux.z*uPool;
      vec3 bk=vSky*uSkyAmb+vSunB*uBounce+art; bk=max(bk,uCut*uSkyAmb*(.52+.30*vWN.y+.10*vWN.x)*(.35+.65*smoothstep(0.,.06,dot(vSky+vLamp*.2,vec3(.33))))); irradiance=bk*PI;
      float so=clamp(dot(vSky,vec3(.333))*1.5,0.,1.); radiance=radiance*so+(vSunB*uBounce+art*.8+vSky*uSkyAmb*.6)*mix(.7,1.,material.roughness);
      #endif
      ${opts.lightFragment || ''}`)
      .replace('#include <opaque_fragment>', `
      #ifdef CAUSTIC
      if(vB.z<-.1&&vB.y>-12.43&&vB.y<-8.38&&vB.z>-1.75){vec2 p=vB.xy*1.35+vB.z*.4;float t=uTime*.55;vec2 w=vec2(vnoise(p+t*.5),vnoise(p.yx-t*.4+4.));float a=abs(vnoise(p*1.9+w*1.4+t*.35)-.5),b=abs(vnoise(p*2.1-w*1.3-t*.3+9.)-.5);float cs=pow(clamp(1.-min(a,b)*5.5,0.,1.),5.);outgoingLight+=diffuseColor.rgb*cs*(uSunCol*max(uSunDir.y,0.)*.5+vec3(.42,.85,.95)*vAux.z*uPool*.9);}
      #endif
      #ifdef BAKED
      if(uHi.x>0.&&vB.x>uHiBox.x&&vB.x<uHiBox.z&&vB.y>uHiBox.y&&vB.y<uHiBox.w&&vB.z>uHi.y&&vB.z<uHi.z)outgoingLight+=vec3(.66,.47,.24)*uHi.x*(.35+.25*sin(uTime*2.2));
      #endif
      outgoingLight-=max(reflectedLight.directSpecular-vec3(2.2),vec3(0.));
      ${opts.outFragment || ''}
      #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vW,cameraPosition);');
  };
  mat.customProgramCacheKey = () => JSON.stringify(mat.defines) + (opts.key || '');
  return mat;
}
/** uniforms + chunks for plain ShaderMaterials */
export const shaderHead = GLOBALS + NOISE + SKY + FOG + SHELTER;
