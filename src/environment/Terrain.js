import * as THREE from 'three';
import { patch } from '../shaders/patch.js';
export class Terrain {
  constructor(scene, gltf, colors, normals, height) {
    this.h = height; for (const t of [colors, normals]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } colors.colorSpace = THREE.SRGBColorSpace;
    const near = patch(new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .6 }), { baked: true, snow: 1.15, wet: 1, key: 'terrain', vertHead: 'attribute vec4 _mask;varying vec4 vMask;', vertBody: 'vMask=_mask;', fragHead: 'varying vec4 vMask;uniform sampler2DArray tC,tN;uniform float uAutumn,uSpring;vec4 gN;void lay(float w,float id,float sc,vec3 tint,inout vec3 c,inout vec4 n){if(w>.004){vec2 uv=vB.xy/sc;uv=mat2(cos(sc),sin(sc),-sin(sc),cos(sc))*uv;c=mix(c,texture(tC,vec3(uv,id)).rgb*tint,w);n=mix(n,texture(tN,vec3(uv,id)),w);}}',
      mapFragment: `vec3 tc=vec3(.1);gN=vec4(.5,.5,1.,.9);float n1=fbm5(vB.xy*.35),n2=fbm3(vB.xy*.8+9.),n3=fbm3(vB.xy*2.4+5.);
        vec3 gt=mix(vec3(1.),vec3(1.12,1.16,.95),uSpring);gt=mix(gt,vec3(1.25,.98,.62),uAutumn);lay(1.,0.,3.1,gt*(1.+.25*(n1-.5)),tc,gN);lay(smoothstep(.95,1.2,vMask.a+n1),1.,3.7,mix(vec3(1.),vec3(.96,1.05,.9),uSpring),tc,gN);
        float li=smoothstep(.72,1.0,vMask.b+n2);lay(li,2.,3.3,vec3(1.),tc,gN);lay(li*smoothstep(.45,.6,n1),3.,4.1,vec3(1.),tc,gN);lay(uAutumn*clamp(li*.75+smoothstep(.5,.62,n2)*.35,0.,1.)*(1.-smoothstep(.8,1.,vMask.r+n3*.3)),6.,2.6,vec3(1.),tc,gN);
        lay(smoothstep(.85,1.0,vMask.g+n2),4.,5.5,vec3(1.),tc,gN);lay(smoothstep(.88,1.03,vMask.r+n3*.62),5.,2.6,vec3(1.),tc,gN);float shore=smoothstep(-28.9,-30.1,vB.z);tc*=1.-.5*shore;diffuseColor.rgb=tc;`,
      roughFragment: 'roughnessFactor=clamp(gN.a,.25,1.);roughnessFactor=mix(roughnessFactor,.25,shore);', normalFragment: 'vec3 tn=gN.xyz*2.-1.;tn.xy*=1.-.8*max(gSnow,gWet);normal=normalize((viewMatrix*vec4(normalize(vWN+vec3(tn.x,0.,-tn.y)*.9),0.)).xyz);' });
    Object.assign(near.userData.u, { tC: { value: colors }, tN: { value: normals } });
    const far = patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .0 }), { key: 'far', vertHead: 'attribute vec4 _mask;varying vec4 vMask;', vertBody: 'vMask=_mask;', fragHead: 'varying vec4 vMask;uniform float uAutumn;', mapFragment: 'vec3 tc=vMask.rgb*vMask.rgb;float dn=fbm5(vB.xy*.03)*.7+fbm3(vB.xy*.11)*.3;tc*=.62+.76*dn;tc=mix(tc,tc*vec3(1.3,.98,.72),uAutumn*.35);float sn=uSnow*smoothstep(.35,.75,vWN.y+(dn-.5)*.6);float wood=smoothstep(.035,.012,tc.r);tc=mix(tc,vec3(.58,.63,.72),sn*(1.-.62*wood));diffuseColor.rgb=tc;', normalFragment: 'normal=normalize((viewMatrix*vec4(normalize(vWN+vec3(fbm3(vB.xy*.045)-.5,0.,fbm3(vB.yx*.045+9.)-.5)*.32),0.)).xyz);', lightFragment: 'irradiance+=uSkyAmb*(.55+.45*vWN.y)*PI;' });
    gltf.scene.traverse((o) => { if (o.isMesh) { const n = o.name.includes('near'); o.material = n ? near : far; o.receiveShadow = n; o.castShadow = false; this[n ? 'near' : 'far'] = o; } }); scene.add(gltf.scene);
  }
  /** ground height at a three.js x/z position (2 m grid, bilinear) */
  height(x, z) { const fx = Math.min(255.99, Math.max(0, (x + 256) / 2)), fy = Math.min(255.99, Math.max(0, (-z + 256) / 2)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, H = this.h, g = (a, b) => H[b * 257 + a] / 100; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }
}
