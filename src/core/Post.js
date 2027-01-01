// HDR MSAA scene -> restrained bloom -> ACES filmic tone map, grade, vignette, optional depth of field.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
const FINAL = { name: 'Final', uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uExp: { value: 1 }, uVig: { value: .22 }, uFade: { value: 0 }, uDof: { value: 0 }, uFocus: { value: 10 }, uNF: { value: new THREE.Vector2(.1, 9000) }, uRes: { value: new THREE.Vector2(1, 1) }, uCool: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D tDiffuse,tDepth;uniform float uExp,uVig,uFade,uDof,uFocus,uCool;uniform vec2 uNF,uRes;varying vec2 vUv;
 vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
 vec3 aces(vec3 c){const mat3 A=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));const mat3 B=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));return clamp(B*rrt(A*(c/.6)),0.,1.);}
 float dist(vec2 u){float z=texture2D(tDepth,u).r;float n=uNF.x,f=uNF.y;return n*f/(f-z*(f-n));}
 void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(uDof>.001){float d=dist(vUv);float coc=clamp(abs(1./uFocus-1./d)*uDof*uFocus,0.,1.)*uRes.y*.012;vec3 s=c;float w=1.;for(int i=1;i<34;i++){float r=sqrt(float(i)/34.)*coc,a=float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*r/uRes;float d2=dist(vUv+o);float c2=clamp(abs(1./uFocus-1./d2)*uDof*uFocus,0.,1.)*uRes.y*.012;float k=(d2<d-.3&&c2<r*.6)?.05:1.;s+=min(texture2D(tDiffuse,vUv+o).rgb,vec3(6.))*k;w+=k;}c=s/w;}
 c*=uExp;c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.965);c=mix(c,c*vec3(1.012,1.,.982)+vec3(.004,.003,.006)*(1.-l),1.-uCool);vec2 q=vUv-.5;c*=1.-uVig*smoothstep(.25,.95,length(q*vec2(1.05,.95))*1.25);
 c=mix(pow(c,vec3(1./2.4))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c*(1.-uFade),1.);}` };
export class Post {
  constructor(renderer, scene, camera, q) { this.r = renderer; this.scene = scene; this.cam = camera; this.build(q); }
  build(q) { this.q = q; this.c?.dispose?.(); const s = this.r.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: q.msaa }); rt.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); const c = this.c = new EffectComposer(this.r, rt); c.setPixelRatio(1); c.setSize(s.x, s.y); c.renderTarget2.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); this.rp = new RenderPass(this.scene, this.cam); c.addPass(this.rp); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .16, .55, 1.6); this.bloom.enabled = q.bloom; c.addPass(this.bloom); this.fin = new ShaderPass(FINAL); this.fin.material.toneMapped = false; c.addPass(this.fin); this.u = this.fin.uniforms; }
  size(w, h) { this.c.setSize(w, h); this.u.uRes.value.set(w, h); }
  render(exp, cam) { const u = this.u; u.uExp.value = exp; u.uNF.value.set(cam.near, cam.far); u.tDepth.value = this.c.readBuffer.depthTexture; this.c.render(); }
}
