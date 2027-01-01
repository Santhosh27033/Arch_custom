// PBR library. Finishes are texture + colour + scale on shared materials, so a configurator change is instant and keeps UV scale and grain.
import * as THREE from 'three';
import { patch } from '../shaders/patch.js';
import { G } from '../core/uniforms.js';
// key: [colour tex, normal tex, metres per tile, linear tint (x brightness), roughness multiplier, normal strength]
const F = {
  concrete: ['concrete', 'concrete', 3, [1.075, 1.06, 1.04], 1, .6], concretedark: ['concretedark', 'concretedark', 3, [.71, .71, .71], 1, .4], stone: ['stone', 'stone', 2.7, [1.15, 1.10, 1.03], 1, 1], terrace: ['travertine', 'travertine', 2.4, [1.2, 1.18, 1.13], 1.25, .7],
  travertine: ['travertine', 'travertine', 2.4, [1.45, 1.39, 1.3], .9, .5], oakfloor: ['oakfloor', 'oakfloor', 2, [1.09, 1.07, 1.03], 1, .5], walnut: ['walnut', 'walnut', 1.6, [.78, .69, .6], 1, .4], timber: ['walnut', 'walnut', 1.6, [.96, .86, .74], 1.1, .6], deck: ['oak', 'oak', 1.6, [.83, .74, .62], 1.2, .6], oak: ['oak', 'oak', 1.6, [1.09, 1.03, .94], 1, .4],
  ivory: ['linen', 'linen', .55, [.88, .84, .76], 1, .8], linen: ['linen', 'linen', .55, [.92, .9, .85], 1, .6], throw: ['linen', 'linen', .4, [.4, .36, .28], 1, 1], olive: ['linen', 'linen', .55, [.28, .29, .19], 1, .8], charcoal: ['linen', 'linen', .55, [.085, .085, .09], 1, .8], boucle: ['linen', 'linen', .9, [.86, .81, .74], 1, 1], rug: ['linen', 'linen', 1.3, [.64, .58, .5], 1, 1], leather: ['leather', 'leather', .9, [1.15, .98, .8], 1, .7], tan: ['leather', 'leather', .9, [2.1, 1.75, 1.3], .9, .7],
  plaster: ['plaster', 'plaster', 3, [.91, .89, .85], 1, .18], sand: ['plaster', 'plaster', 3, [.66, .57, .45], 1, .22], ceiling: ['plaster', 'plaster', 3, [.95, .94, .9], 1, .1], gravel: ['gravel', 'gravel', 2, [.83, .78, .71], 1, 1], roofgravel: ['gravel', 'gravel', 1.5, [.63, .62, .6], 1, 1], limestone: ['limestone', 'limestone', 2.4, [1.0, 1.0, .99], .9, .5], polished: ['concretedark', 'concretedark', 3, [1.35, 1.34, 1.32], .55, .25],
  darkwalnut: ['walnut', 'walnut', 1.6, [.42, .35, .29], .9, .4], darktimber: ['walnut', 'walnut', 1.6, [.24, .21, .19], 1.1, .6], lightstone: ['travertine', 'travertine', 2.4, [1.5, 1.47, 1.4], 1.1, .6], marble: ['marble', 'plaster', 2, [1, 1, 1], .22, .05], marblewarm: ['marblewarm', 'plaster', 2, [1, 1, 1], .28, .05], granite: ['granite', 'plaster', 1, [1, 1, 1], .22, .04], quartz: ['quartz', 'plaster', 1, [1, 1, 1], .36, .06], mattblack: ['plaster', 'plaster', 3, [.028, .028, .03], .75, .06], warmwhite: ['plaster', 'plaster', 3, [.8, .77, .71], .55, .04], aluminium: ['plaster', 'plaster', 3, [.03, .03, .032], .5, .04],
};
/** configurator catalogue: category -> material slot + options [id, label, finish] */
export const CATALOGUE = {
  floor: { label: 'Flooring', slot: 'M_Floor', options: [['oak', 'Natural oak', 'oakfloor'], ['walnut', 'Dark walnut', 'darkwalnut'], ['travertine', 'Ivory travertine', 'travertine'], ['limestone', 'Grey limestone', 'limestone'], ['concrete', 'Polished concrete', 'polished']], view: 'living' },
  walls: { label: 'Walls', slot: 'M_Plaster', options: [['white', 'Warm white plaster', 'plaster'], ['sand', 'Sand beige', 'sand'], ['concrete', 'Exposed concrete', 'concrete'], ['walnut', 'Walnut panels', 'walnut'], ['stone', 'Natural stone', 'stone']], view: 'kitchen' },
  cabinets: { label: 'Kitchen cabinets', slot: 'M_Cabinet', options: [['walnut', 'American walnut', 'walnut'], ['black', 'Matte black', 'mattblack'], ['white', 'Warm white', 'warmwhite'], ['oak', 'Natural oak', 'oak']], view: 'kitchen' },
  counter: { label: 'Countertops', slot: 'M_Counter', options: [['marble', 'White marble', 'marble'], ['granite', 'Black granite', 'granite'], ['travertine', 'Natural travertine', 'travertine'], ['quartz', 'Grey quartz', 'quartz']], view: 'kitchen' },
  sofa: { label: 'Sofa', slot: 'M_Sofa', options: [['ivory', 'Ivory linen', 'ivory'], ['olive', 'Olive fabric', 'olive'], ['charcoal', 'Charcoal fabric', 'charcoal'], ['leather', 'Tan leather', 'tan']], view: 'living' },
  exterior: { label: 'Exterior screens', slot: 'M_Screen', options: [['timber', 'Natural timber', 'timber'], ['dark', 'Dark timber', 'darktimber'], ['stone', 'Light stone', 'lightstone'], ['concrete', 'Grey concrete', 'concrete'], ['black', 'Black aluminium', 'aluminium']], view: null },
};
export const DEFAULTS = Object.fromEntries(Object.entries(CATALOGUE).map(([k, c]) => [k, c.options[0][0]]));
/** which categories belong to a room, for "reset room" */
export const ROOM_CATS = { living: ['floor', 'walls', 'sofa'], kitchen: ['floor', 'walls', 'cabinets', 'counter'], dining: ['floor', 'walls'], exterior: ['exterior'] };
const SLOT = { // material -> [finish, flags]
  M_Concrete: ['concrete', { macro: 1, snow: 1, wet: 1 }], M_ConcreteDark: ['concretedark', { macro: 1 }], M_Stone: ['stone', { stone: 1, macro: 1, snow: .9, wet: 1 }], M_Terrace: ['terrace', { macro: 1, snow: 1, wet: 1 }], M_Travertine: ['travertine', { macro: 1 }], M_Floor: ['oakfloor', { macro: 1 }], M_Walnut: ['walnut', { macro: 1 }], M_Cabinet: ['walnut', {}], M_Timber: ['timber', { macro: 1, snow: .8, wet: 1 }], M_Screen: ['timber', { macro: 1, snow: .5, wet: 1 }], M_Oak: ['oak', {}],
  M_Sofa: ['ivory', {}], M_Linen: ['linen', { snow: .55 }], M_Throw: ['throw', {}], M_Olive: ['olive', {}], M_Boucle: ['boucle', {}], M_Rug: ['rug', {}], M_Leather: ['leather', {}], M_Plaster: ['plaster', { macro: 0 }], M_Ceiling: ['ceiling', {}], M_RoofGravel: ['roofgravel', { macro: 1, snow: 1, wet: 1 }], M_Counter: ['marble', {}], M_Marble: ['marblewarm', {}],
};
const FLAT = { // colour, roughness, metalness, flags
  M_Bronze: [[.47, .335, .205], .42, .55, { snow: .8 }], M_Frame: [[.055, .048, .042], .45, .3, {}], M_DarkMetal: [[.03, .03, .032], .45, .7, { snow: .5 }], M_Steel: [[.55, .55, .54], .28, 1, {}], M_Ceramic: [[.74, .72, .68], .3, 0, {}], M_CeramicDark: [[.06, .055, .05], .5, 0, {}], M_BlackGlass: [[.008, .008, .009], .08, 0, {}], M_Mirror: [[.9, .9, .9], .04, 1, {}], M_White: [[.8, .8, .79], .3, 0, {}], M_Rubber: [[.03, .03, .03], .85, 0, {}], M_ScreenFabric: [[.32, .32, .33], .9, 0, {}], M_Soil: [[.05, .035, .025], 1, 0, { snow: 1, wet: 1 }], M_PoolTile: [[.13, .25, .265], .3, 0, { caustic: 1 }],
  M_Book1: [[.55, .5, .42], .7, 0, {}], M_Book2: [[.16, .17, .15], .7, 0, {}], M_Book3: [[.36, .22, .13], .7, 0, {}], M_Book4: [[.7, .67, .6], .7, 0, {}], M_Book5: [[.1, .16, .14], .7, 0, {}],
};
const PROP = { potted_plant_01_leaves: 'plant1', potted_plant_02_leaves: 'plant2', potted_plant_01_pot: 'pot1', potted_plant_02_pot: 'pot2', mid_century_lounge_chair: 'lounge', wooden_bowl_01: 'bowl' };
const EM = { living: [1, .79, .56], kitchen: [1, .82, .62], bedroom: [1, .77, .54], bath: [1, .84, .66], facade: [1, .72, .42], garden: [1, .7, .38], pool: [.55, .85, .95] };
export class Library {
  constructor(loadTex, aniso) { this.load = loadTex; this.aniso = aniso; this.cache = new Map(); this.mats = new Map(); this.tex = new Map(); this.em = {}; this.finish = {}; }
  async texture(name, srgb) {
    const k = name + (srgb ? '_c' : '_n'); if (!this.tex.has(k)) this.tex.set(k, this.load(k).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.aniso; return t; })); return this.tex.get(k);
  }
  async applyFinish(m, id) {
    const [c, n, scale, tint, rough, ns] = F[id]; m.userData.finish = id; const [a, b] = await Promise.all([this.texture(c, true), this.texture(n, false)]); if (m.userData.finish !== id) return;
    const A = a.clone(), N = b.clone(); A.repeat.set(1 / scale, -1 / scale); N.repeat.set(1 / scale, -1 / scale); const first = !m.map; m.map = A; m.normalMap = N; m.color.setRGB(...tint); m.roughness = rough; m.normalScale.set(ns, -ns); if (first) m.needsUpdate = true;
  }
  /** returns the shared material for a GLB slot; pivot variants are made for moving objects */
  get(name, pivot) {
    const key = pivot ? `${name}@${pivot.toArray().map((v) => v.toFixed(2))}` : name; if (this.mats.has(key)) return this.mats.get(key); let m; const o = { baked: true, pivot };
    if (name.startsWith('M_Em_')) { const c = name.slice(5); m = c === 'fire' ? flame() : new THREE.MeshBasicMaterial({ fog: false }); if (c !== 'fire') { m.userData.base = new THREE.Color(...EM[c]); (this.em[c] ||= []).push(m); } }
    else if (name === 'M_Glass') m = glass(pivot);
    else if (name === 'M_Curtain') { m = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(.8, .77, .71), roughness: .95, side: THREE.DoubleSide, envMapIntensity: .2 }), { ...o, curtain: 1, lightFragment: 'irradiance+=vSky*uSkyAmb*1.6+uSunCol*max(dot(-vWN*(gl_FrontFacing?1.:-1.),uSunDir),0.)*.22*clamp(dot(vSky,vec3(1.))*1.5,0.,1.)*PI;' }); }
    else if (name === 'M_Art') m = patch(new THREE.MeshStandardMaterial({ roughness: .85 }), { ...o, key: 'art', mapFragment: 'vec2 ap=vec2(vB.x+vB.y,vB.z)*.62+2.3;float an=fbm3(ap+vec2(fbm3(ap*1.3+4.),fbm3(ap*1.2+9.))*1.5);vec3 ac=an<.40?vec3(.72,.66,.56):an<.47?vec3(.50,.40,.28):an<.56?vec3(.045,.09,.07):an<.66?vec3(.78,.73,.64):vec3(.30,.22,.14);diffuseColor.rgb=ac;' });
    else if (PROP[name]) { const leaf = name.includes('leaves'); m = new THREE.MeshStandardMaterial({ roughness: leaf ? .55 : .7, side: leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leaf ? .4 : 0 }); this.load(PROP[name]).then((t) => { t.colorSpace = THREE.SRGBColorSpace; m.map = t; m.needsUpdate = true; }); patch(m, o); }
    else if (SLOT[name]) { const [fin, fl] = SLOT[name]; m = patch(new THREE.MeshStandardMaterial({ envMapIntensity: 1 }), { ...o, ...fl, nr: 1 }); m.userData.slot = name; this.ready = (this.ready || []); this.ready.push(this.applyFinish(m, this.finish[name] || fin)); }
    else { const [c, r, me, fl] = FLAT[name] || [[.5, .5, .5], .6, 0, {}]; m = patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), roughness: r, metalness: me }), { ...o, ...fl }); }
    m.name = name; this.mats.set(key, m); return m;
  }
  /** configurator entry point */
  setFinish(slot, finish) { this.finish[slot] = finish; return Promise.all([...this.mats.values()].filter((m) => m.userData.slot === slot).map((m) => this.applyFinish(m, finish))); }
  setEmission(levels) { for (const c in this.em) for (const m of this.em[c]) m.color.copy(m.userData.base).multiplyScalar(.10 + levels[c] * (c === 'pool' ? 2 : c === 'garden' ? 3.4 : 5.2)); }
}
function glass(pivot) {
  const m = new THREE.MeshStandardMaterial({ color: 0, roughness: .02, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.premultipliedAlpha = true; m.userData.noShadow = true;
  return patch(m, { pivot, baked: true, key: 'glass', fragHead: 'uniform float uInside;', normalFragment: `
    normal=normalize(normal+(viewMatrix*vec4(vec3(vnoise(vB.xz*.9+vB.y)-.5,vnoise(vB.zx*.8+4.)-.5,vnoise(vB.xz*.7+8.)-.5)*.012,0.)).xyz);
    if(uRain>.02){vec2 q=vec2(vB.x+vB.y,vB.z)*vec2(26.,17.);vec2 i=floor(q);float h=h21(i);float sl=h>.86?uTime*(.5+h)*.9:0.;q.y+=sl;i=floor(q);vec2 o=fract(q)-.5-(vec2(h21(i),h21(i+4.))-.5)*.6;float r=length(o*vec2(1.,.8));float dr=smoothstep(.24*h21(i+9.),0.,r)*step(.45,h21(i+1.));normal=normalize(normal+(viewMatrix*vec4(o.x*3.,o.y*3.,0.,0.)).xyz*dr*uRain*1.3);}`,
    outFragment: 'float fr=.04+.96*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),5.); outgoingLight=(reflectedLight.directSpecular*.6+radiance*fr*mix(1.,.75,uInside))+vec3(.0025,.003,.003); diffuseColor.a=clamp(fr*.9+.035,0.,1.);' });
}
function flame() {
  return new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uTime,uFire;varying float vH;void main(){vec3 p=position;float b=p.z>5.?-.155:.59;float h=max(p.y-b,0.);vH=clamp(h*2.2,0.,1.);float s=p.x*7.+p.z*5.;p.x+=sin(uTime*6.+s)*.035*vH;p.z+=cos(uTime*5.2+s*1.3)*.03*vH;p.y=b+h*(.35+.65*uFire*(.8+.28*sin(uTime*8.+s*2.)));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float uFire;varying float vH;void main(){vec3 c=mix(vec3(3.2,1.25,.28),vec3(2.2,.34,.03),vH);gl_FragColor=vec4(c*uFire*(1.-vH*.6),1.);}' });
}
export { F as FINISHES };
