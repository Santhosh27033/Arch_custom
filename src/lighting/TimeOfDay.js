// Continuous day cycle. Keyframes are colour-graded against the Cycles references; everything between is interpolated.
import * as THREE from 'three';
import { G } from '../core/uniforms.js';
import { lerp, smooth, clamp } from '../utils/math.js';
//        h      sun colour (radiance)   zenith            horizon           glow              ambient           exposure lamps stars
const K = [
  [0,     [.022,.030,.050],[.0038,.0072,.018],[.010,.017,.034],[0,0,0],       [.0095,.0145,.028],2.3,1,1],
  [4.6,   [.010,.014,.026],[.004,.008,.022],[.016,.020,.040],[.010,.006,.006],  [.009,.013,.027],2.25,1,.7],
  [5.5,   [.70,.34,.18],   [.060,.105,.22], [.34,.26,.27],   [.55,.26,.13],     [.14,.155,.21],  1.45,.75,.05],
  [6.4,   [1.55,1.0,.62],  [.10,.20,.43],   [.50,.47,.46],   [.42,.24,.13],     [.28,.32,.40],   1.18,.35,0],
  [8,     [2.35,1.95,1.52],[.12,.27,.60],   [.50,.60,.70],   [.20,.16,.11],     [.38,.46,.57],   1.0,.06,0],
  [12,    [2.75,2.55,2.28],[.11,.28,.66],   [.50,.64,.80],   [.12,.11,.09],     [.44,.52,.63],   .88,0,0],
  [16,    [2.55,2.1,1.62], [.12,.27,.59],   [.55,.61,.67],   [.24,.18,.12],     [.42,.47,.54],   .98,.1,0],
  [17.2,  [2.45,1.68,1.03],[.12,.235,.49],  [.62,.56,.51],   [.44,.26,.13],     [.40,.41,.45],   1.08,.45,0],
  [17.75, [2.25,1.32,.70], [.115,.21,.43],  [.66,.52,.42],   [.60,.31,.13],     [.37,.35,.375],  1.18,.72,0],
  [18.5,  [1.10,.46,.18],  [.080,.130,.30], [.50,.31,.26],   [.72,.27,.10],     [.19,.18,.235],  1.5,.95,.02],
  [19,    [.08,.05,.06],   [.030,.058,.16], [.150,.140,.21], [.18,.08,.055],    [.066,.088,.155],1.85,1,.25],
  [20,    [.012,.016,.03], [.006,.013,.036],[.022,.030,.060],[.012,.006,.008],  [.019,.028,.054],2.35,1,.8],
  [21,    [.022,.030,.050],[.0038,.0072,.018],[.010,.017,.034],[0,0,0],       [.0095,.0145,.028],2.3,1,1],
  [24,    [.022,.030,.050],[.0038,.0072,.018],[.010,.017,.034],[0,0,0],       [.0095,.0145,.028],2.3,1,1]];
// sun track: [hour, elevation, azimuth from south toward west]
const S = [[4.5,-10,-118],[5.5,3,-108],[8,26,-84],[12,54,-12],[16,29,42],[17.2,17,55],[17.75,11.5,61],[18.5,3.2,69],[19,-4,75],[20.5,-18,90]];
const A = new THREE.Color(), L = (a, b, t, o) => o.setRGB(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
export const PRESETS = [[5.5, 'Sunrise'], [8, 'Morning'], [12, 'Midday'], [16, 'Afternoon'], [17.75, 'Golden hour'], [18.5, 'Sunset'], [19, 'Blue hour'], [21, 'Night']];
export const clock = (h) => { const m = Math.round(((h % 24) + 24) % 24 * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const phase = (h) => { h = ((h % 24) + 24) % 24; return h < 4.8 || h >= 19.8 ? 'Night' : h < 6.5 ? 'Sunrise' : h < 10.5 ? 'Morning' : h < 14 ? 'Midday' : h < 17 ? 'Afternoon' : h < 18.1 ? 'Golden hour' : h < 18.75 ? 'Sunset' : 'Blue hour'; };
export class TimeOfDay {
  constructor(scene, quality) {
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(quality.shadow, quality.shadow); const c = s.camera; c.left = -46; c.right = 46; c.top = 40; c.bottom = -40; c.near = 10; c.far = 320; s.bias = -.00025; s.normalBias = .035; s.radius = 2.2; s.autoUpdate = false; s.needsUpdate = true;
    this.sun.target.position.set(1, 2, 1); scene.add(this.sun, this.sun.target); this.lamps = 1; this.exposure = 1; this.last = new THREE.Vector3();
  }
  /** h: hour, w: blended weather {cloud, dark, rain, snow, mist}, se: season weights */
  update(h, w, se) {
    h = ((h % 24) + 24) % 24; let i = 0; while (K[i + 1][0] < h) i++; const a = K[i], b = K[i + 1], t = smooth(0, 1, (h - a[0]) / (b[0] - a[0]));
    const gloom = clamp(w.dark), clear = 1 - gloom;
    L(a[1], b[1], t, G.uSunCol.value); L(a[2], b[2], t, G.uSkyZen.value); L(a[3], b[3], t, G.uSkyHor.value); L(a[4], b[4], t, G.uSkyGlow.value); L(a[5], b[5], t, G.uSkyAmb.value);
    const lum = (c) => c.r * .3 + c.g * .5 + c.b * .2, grey = (c, k, m) => { const l = lum(c) * m; c.setRGB(lerp(c.r, l * .97, k), lerp(c.g, l, k), lerp(c.b, l * 1.05, k)); };
    grey(G.uSkyZen.value, gloom * .92, 1.75); grey(G.uSkyHor.value, gloom * .9, .86); G.uSkyGlow.value.multiplyScalar(1 - gloom * .93); grey(G.uSkyAmb.value, gloom * .8, .92); G.uSunCol.value.multiplyScalar(Math.pow(clear, 1.6) * .985 + .015 * clear);
    if (se.winter) { A.setRGB(.93, 1, 1.1); G.uSkyAmb.value.lerp(A.multiply(G.uSkyAmb.value).multiplyScalar(1.16), se.winter); G.uSunCol.value.multiplyScalar(1 - .30 * se.winter); } if (se.autumn) { A.setRGB(1.06, .97, .86).multiply(G.uSunCol.value); G.uSunCol.value.lerp(A, se.autumn); } if (se.spring) { A.setRGB(.97, 1.01, 1.03).multiply(G.uSkyAmb.value); G.uSkyAmb.value.lerp(A, se.spring); }
    this.exposure = lerp(a[6], b[6], t) * (1 + gloom * .62 * smooth(4, 7, h) * smooth(20, 18, h)) * (1 - .24 * se.winter * smooth(5, 7, h) * smooth(19.2, 18, h)); this.lamps = Math.max(lerp(a[7], b[7], t), gloom * .55 * smooth(4, 7, h)); G.uStars.value = lerp(a[8], b[8], t) * clear; G.uCloud.value = w.cloud; G.uCloudDark.value = gloom;
    let j = 0, hh = h; const moon = hh < 4.5 || hh > 19.3; if (!moon) { while (j < S.length - 2 && S[j + 1][0] < hh) j++; } const p = S[j], q = S[j + 1], u = clamp((hh - p[0]) / (q[0] - p[0])); let el = moon ? 42 : lerp(p[1], q[1], u), az = moon ? -38 : lerp(p[2], q[2], u); if (!moon && el < 1.5) { G.uSunCol.value.multiplyScalar(smooth(-4, 1.5, el)); }
    const e = el * Math.PI / 180, z = az * Math.PI / 180, d = G.uSunDir.value.set(-Math.sin(z) * Math.cos(e), Math.sin(e), Math.cos(z) * Math.cos(e));
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 150); const m = Math.max(G.uSunCol.value.r, 1e-5); this.sun.color.setRGB(1, G.uSunCol.value.g / m, G.uSunCol.value.b / m); this.sun.intensity = G.uSunCol.value.r * Math.PI * (el > .4 || moon ? 1 : 0);
    // baked golden-hour bounce fades out as the sun climbs (less light reaches deep into the rooms) or sets
    const reach = moon ? .2 : lerp(1, .5, smooth(14, 50, el)); G.uBounce.value.copy(G.uSunCol.value).multiplyScalar(reach * 1.0);
    G.uFogCol.value.copy(G.uSkyHor.value).lerp(G.uSkyAmb.value, .35).multiplyScalar(.92); G.uFogDen.value = .00013 + w.mist * .0016 + w.rain * .0011 + w.snow * .0013 + gloom * .00012 + se.spring * .00003; G.uMist.value = clamp(w.mist * .95 + se.spring * .10 * smooth(10, 6, h) + .22 * smooth(7.5, 5.5, h) * smooth(3, 5, h) + w.rain * .12); G.uGroundCol.value.copy(G.uSkyAmb.value).multiplyScalar(.16 + .5 * se.winter);
    if (this.last.distanceToSquared(d) > 1e-7) { this.last.copy(d); this.sun.shadow.needsUpdate = true; this.moved = true; }
  }
}
