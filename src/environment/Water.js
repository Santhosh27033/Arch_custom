// Pool: planar or environment reflection, Fresnel, depth absorption, ripples. Lake: its own long-wave shader.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { shaderHead } from '../shaders/patch.js';
import { G } from '../core/uniforms.js';
const WV = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const NRM = `vec2 gr(vec2 p){float e=.06;float a=fbm3(p);return vec2(fbm3(p+vec2(e,0.))-a,fbm3(p+vec2(0.,e))-a)/e;}`;
export class Water {
  constructor(scene) {
    const w = 16, d = 4.28, geo = new THREE.PlaneGeometry(w, d);
    const shader = { name: 'Pool', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uPlanar: { value: 0 } }, vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUvR;varying vec3 vW;void main(){vUvR=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uPlanar,uPool;varying vec4 vUvR;varying vec3 vW;${shaderHead}${NRM}
      void main(){vec3 V=normalize(cameraPosition-vW);vec2 p=vec2(vW.x,-vW.z);float t=uTime;vec2 g=gr(p*1.1+vec2(t*.10,t*.06))*.030+gr(p*3.1-vec2(t*.13,-t*.11))*.014;g*=.8+.5*uWind;
       if(uRain>.01){for(int k=0;k<2;k++){vec2 q=p*(3.+float(k)*2.1);vec2 i=floor(q);float ph=fract(t*1.1+h21(i+float(k)*9.));vec2 o=fract(q)-.5-(vec2(h21(i+2.),h21(i+5.))-.5)*.4;float r=length(o)+1e-3;g+=o/r*sin((r-ph*.5)*40.)*exp(-abs(r-ph*.5)*18.)*(1.-ph)*.22*uRain;}}
       vec3 N=normalize(vec3(-g.x,1.,g.y));if(cameraPosition.y<vW.y)N=-N;float c=clamp(dot(N,V),0.,1.);float F=.02+.98*pow(1.-c,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
       vec3 env=skyFull(normalize(R),0.);vec3 refl=env;if(uPlanar>.5){vec2 uv=vUvR.xy/vUvR.w+vec2(g.x,g.y)*.9;refl=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;}
       refl+=uSunCol*pow(max(dot(normalize(R),uSunDir),0.),900.)*16.;
       vec3 T=refract(-V,N,.752);float depth=vW.x>-.6?mix(.35,1.5,clamp((1.-vW.x)/1.6,0.,1.)):1.53;float path=depth/max(-T.y,.25);vec3 tr=exp(-vec3(.50,.085,.085)*path);
       vec3 sc=vec3(.030,.150,.165)*(uSkyAmb*1.3+uSunCol*max(uSunDir.y,0.)*.5)+vec3(.03,.16,.19)*uPool*.30;float a=1.-(1.-F)*dot(tr,vec3(.33));vec3 col=refl*F+sc*(1.-F)*(1.-tr);gl_FragColor=vec4(applyFog(col,vW,cameraPosition),clamp(a,0.,1.));}` };
    this.pool = new Reflector(geo, { textureWidth: 960, textureHeight: 540, clipBias: .003, shader, multisample: 0 }); const m = this.pool.material; Object.assign(m.uniforms, G); m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.depthWrite = false; this.pool.rotation.x = -Math.PI / 2; this.pool.position.set(-7, -.068, 10.54); this.pool.renderOrder = 4; this._orb = this.pool.onBeforeRender; scene.add(this.pool);
    const fm = new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, vertexShader: WV, fragmentShader: `uniform float uPool;varying vec3 vW;${shaderHead}void main(){float n=fbm3(vec2(vW.x*9.,vW.y*1.2+uTime*1.8));float st=smoothstep(.5,.8,n);vec3 V=normalize(cameraPosition-vW);vec3 c=mix(uSkyAmb*.5,skyBase(reflect(-V,normalize(vec3((n-.5)*.3,.1,1.)))),.35)*(.25+.5*st)+vec3(.05,.2,.22)*uPool*.25;gl_FragColor=vec4(applyFog(c*vec3(.7,1.,1.02),vW,cameraPosition),.34+.34*st);}` }); const fall = this.fall = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.43), fm); fall.position.set(-7, -.784, 12.69); fall.renderOrder = 4; scene.add(fall);
    const lm = new THREE.ShaderMaterial({ uniforms: G, vertexShader: WV, fragmentShader: `varying vec3 vW;${shaderHead}${NRM}
      void main(){vec3 v=cameraPosition-vW;float d=length(v);vec3 V=v/d;vec2 p=vW.xz;float t=uTime;float fl=exp(-d*.0016);vec2 g=gr(p*.022+t*.018)*.05+gr(p*.11+vec2(t*.07,-t*.04))*.040*mix(.35,1.,fl)+gr(p*.55-vec2(t*.20,t*.13))*.022*exp(-d*.006);g*=(.45+.6*uWind)*(1.-.5*uSnow);float calm=smoothstep(.42,.62,fbm3(p*.006+3.+t*.002));g*=mix(.45,1.15,calm);
       vec3 N=normalize(vec3(-g.x,1.,-g.y));float c=clamp(dot(N,V),0.,1.);float F=.02+.98*pow(1.-c,5.);F=min(F,.78);vec3 R=normalize(reflect(-V,N));R.y=abs(R.y);vec3 refl=skyFull(R,0.);
       float az=atan(R.x,R.z)*3.;float ridge=.10+.11*fbm3(vec2(az*1.3+4.,2.))+.03*fbm3(vec2(az*6.,7.));float hill=smoothstep(ridge+.03,ridge-.03,R.y);vec3 hc=mix(vec3(.022,.035,.024)*3.,vec3(.5,.55,.62),uSnow*.55)*(uSkyAmb+uSunCol*.10);hc=mix(hc,uFogCol,.28+.4*uMist);refl=mix(refl,hc,hill*.85);
       refl+=uSunCol*pow(max(dot(R,uSunDir),0.),420.)*5.*(1.-hill);vec3 deep=vec3(.010,.030,.034)*(uSkyAmb*1.6+uSunCol*max(uSunDir.y,0.)*.5);vec3 col=deep*(1.-F)+refl*F;gl_FragColor=vec4(applyFog(col,vW,cameraPosition),1.);}` });
    const lake = this.lake = new THREE.Mesh(new THREE.PlaneGeometry(14000, 7000, 1, 1), lm); lake.rotation.x = -Math.PI / 2; lake.position.set(0, -30, 3560); scene.add(lake); this.setPlanar(true);
  }
  setPlanar(on) { this.planar = on; this.pool.material.uniforms.uPlanar.value = on ? 1 : 0; this.pool.onBeforeRender = on ? this._orb : () => { }; }
  /** planar pass only when the pool can actually be seen from above */
  gate(cam, allow) { const d = cam.position.distanceTo(this.pool.position), on = allow && d < 70 && cam.position.y > 0; if (on !== this.planar) this.setPlanar(on); }
}
