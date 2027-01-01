import * as THREE from 'three';
import { shaderHead } from '../shaders/patch.js';
import { G } from '../core/uniforms.js';
const vs = 'varying vec3 vD;void main(){vD=normalize(position);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
export class Sky {
  constructor(renderer, scene) {
    this.scene = scene; const geo = new THREE.SphereGeometry(50, 48, 32), mk = (sharp) => new THREE.ShaderMaterial({ uniforms: G, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: vs, fragmentShader: `varying vec3 vD;${shaderHead}void main(){vec3 d=normalize(vD);vec3 c=skyFull(d,${sharp});c=mix(c,${sharp === '1.' ? 'uFogCol' : 'uGroundCol'},smoothstep(.0,-.06,d.y));c=mix(c,uFogCol,uMist*.55*exp(-max(d.y,0.)*9.));gl_FragColor=vec4(c,1.);}` });
    this.dome = new THREE.Mesh(geo, mk('1.')); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(geo, mk('0.'))); this.pmrem = new THREE.PMREMGenerator(renderer); this.t = 0;
  }
  /** re-filters the environment map; throttled because it follows the time slider */
  refresh(now, force) { if (!force && now - this.t < .18) return false; this.t = now; const rt = this.pmrem.fromScene(this.envScene, 0, .1, 200); this.scene.environment = rt.texture; this.rt?.dispose(); this.rt = rt; return true; }
}
