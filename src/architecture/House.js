// The residence: modular GLB groups, floor groups for the exploded view, moving parts.
import * as THREE from 'three';
import { G } from '../core/uniforms.js';
import { damp, B } from '../utils/math.js';
export const FILES = { essential: ['architecture', 'ground_floor', 'upper_floor', 'roof', 'interactive', 'interior_living', 'interior_kitchen', 'furniture'], later: ['interior_bedrooms', 'interior_others'] };
const LIFT = { s: 0, g: 0, u: 7.5, r: 15 };
export class House {
  constructor(scene, lib) { this.lib = lib; this.root = new THREE.Group(); this.root.name = 'THE_RIDGE_HOUSE'; scene.add(this.root); this.floors = {}; for (const k of ['s', 'g', 'u', 'r']) { const g = this.floors[k] = new THREE.Group(); g.name = { s: 'SITE', g: 'GROUND_FLOOR', u: 'UPPER_FLOOR', r: 'ROOF' }[k]; this.root.add(g); } this.parts = {}; this.target = { explode: 0, u: 1, r: 1, g: 1, struct: 0 }; this.ex = 0; this.vis = { g: 1, u: 1, r: 1 }; this.meshes = []; this.files = {}; }
  add(name, gltf) {
    const list = []; gltf.scene.traverse((o) => { if (o.isMesh) list.push(o); });
    for (const o of list) {
      const [head, mat] = o.name.split('__'); const inter = name === 'interactive'; const pv = inter ? o.position.clone() : null; o.material = this.lib.get(mat, pv); o.castShadow = !/Glass|Em_|leaves/.test(mat) || /leaves/.test(mat); if (mat === 'M_Curtain') o.castShadow = true; o.receiveShadow = !/Em_|Glass/.test(mat); if (/Glass/.test(mat)) o.renderOrder = 5; o.userData.mat = mat; o.userData.file = name;
      const fl = inter ? (pv.y > 3.5 ? 'u' : 'g') : head; if (inter) { const p = this.parts[head] ||= Object.assign(new THREE.Group(), { name: head }); if (!p.parent) { p.position.copy(pv); p.userData.home = pv.clone(); this.floors[fl].add(p); } o.position.set(0, 0, 0); p.add(o); } else this.floors[fl].add(o);
      o.matrixAutoUpdate = true; this.meshes.push(o); (this.files[name] ||= []).push(o);
    }
  }
  /** structural view hides furnishings and finishes; originals are only toggled, never removed */
  setStructure(on) { for (const o of this.meshes) if (/^interior|^furniture/.test(o.userData.file)) o.userData.hideS = on; this.refreshVis(); }
  setFloors({ g = 1, u = 1, r = 1 }) { Object.assign(this.vis, { g, u, r }); this.refreshVis(); }
  refreshVis() { for (const k of ['g', 'u', 'r']) this.floors[k].visible = !!this.vis[k]; for (const o of this.meshes) o.visible = !o.userData.hideS && !o.userData.hideC; }
  /** camera-based interior culling: far exterior views skip small interior files */
  cull(dist) { const far = dist > 130; for (const f of ['interior_bedrooms', 'interior_others']) for (const o of this.files[f] || []) o.userData.hideC = far; if (this._far !== far) { this._far = far; this.refreshVis(); } }
  highlight(room) { if (!room) { this.hi = 0; return; } this.hi = 1; G.uHiBox.value.set(room.x0 - .1, room.y0 - .1, room.x1 + .1, room.y1 + .1); G.uHi.value.y = room.floor ? 3.9 : -.1; G.uHi.value.z = room.floor ? 7.3 : (room.ceil > 5 ? 7 : 3.56); }
  /** returns true while something that casts shadows is moving */
  update(dt, home) {
    let mv = false; const go = (a, b, k = 3) => { const v = damp(a, b, k, dt); if (Math.abs(v - b) < .0006) return b; mv = true; return v; };
    G.uHi.value.x = damp(G.uHi.value.x, this.hi ? 1 : 0, 5, dt); if (G.uHi.value.x < .003) G.uHi.value.x = 0;
    const e = go(this.ex, this.target.explode, 2.6); if (e !== this.ex) { this.ex = e; for (const k in LIFT) this.floors[k].position.y = LIFT[k] * e; }      // absolute, so repeated toggling cannot drift
    const P = this.parts, sl = this.sl = go(this.sl ?? 0, home.doors, 2.2), cu = this.cu = go(this.cu ?? 0, home.curtains, 1.9), ga = this.ga = go(this.ga ?? 0, home.garage, 1.1), sx = (n, d) => { const p = P[n]; if (p) p.position.x = p.userData.home.x + d * sl; };
    sx('SLIDE_Living_A', -1.93); sx('SLIDE_Living_B', 1.93); sx('SLIDE_Dining', -1.9); sx('SLIDE_Bed2', -1.75); sx('SLIDE_Bed3', 1.72); sx('SLIDE_Master', -1.66);
    const cs = (n, open, closed, ax = 'x') => { const p = P[n]; if (p) p.scale[ax] = open + (closed - open) * cu; }; cs('CURTAIN_Living_S1', 1, 3.15); cs('CURTAIN_Living_S2', 1, 4.3); cs('CURTAIN_Living_W1', 1, 5.6, 'z'); for (const n of ['Master_1', 'Master_2']) cs('CURTAIN_' + n, 1, 3.35); for (const n of ['B2_1', 'B2_2', 'B3_1', 'B3_2']) cs('CURTAIN_' + n, 1, 3.5);
    for (let i = 0; i < 5; i++) { const p = P['GARAGE_Panel_' + i]; if (!p) continue; const h = .545, R = .32, top = 2.72; let s = i * h + ga * 2.75; /* arc length along the track: vertical, quarter bend, then under the ceiling */ let yy, zz, rx; if (s < top) { yy = s; zz = 0; rx = 0; } else if (s < top + R * Math.PI / 2) { const a = (s - top) / R; yy = top + Math.sin(a) * R; zz = (1 - Math.cos(a)) * R; rx = a; } else { yy = top + R; zz = R + (s - top - R * Math.PI / 2); rx = Math.PI / 2; } p.position.set(p.userData.home.x, yy, p.userData.home.z + zz); p.rotation.x = rx; }
    const fl = G.uFire.value > .02; for (const n of ['FLAME_Living', 'FLAME_Firepit']) if (P[n]) P[n].visible = fl; return mv;
  }
}
