import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/** model space (x east, y north, z up) to three.js */
export const B = (x, y, z) => new THREE.Vector3(x, z, -y);
export const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, easeIO = (t) => .5 - Math.cos(Math.PI * t) / 2;
export const mm2fov = (mm, aspect = 16 / 9) => 2 * Math.atan((36 / aspect) / (2 * mm)) * 180 / Math.PI;
