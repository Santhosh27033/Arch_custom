// One uniform block shared by reference across every material: time of day, weather and season changes are a handful of writes, never a recompile.
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), c = (x = 0) => ({ value: new THREE.Color(x, x, x) }), f = (x = 0) => ({ value: x });
export const G = {
  uTime: f(), uSunDir: v3(0, 1, 0), uSunCol: c(1), uSkyZen: c(.3), uSkyHor: c(.5), uSkyGlow: c(0), uFogCol: c(.5), uGroundCol: c(.1), uSkyAmb: c(.4), uFogDen: f(.0001), uMist: f(), uCloud: f(.3), uCloudDark: f(), uStars: f(),
  uSnow: f(), uWet: f(), uRain: f(), uWind: f(1), uAutumn: f(), uSpring: f(), uBare: f(),
  uCirc: { value: [1, 1, 1, 1] }, uExt: f(1), uFire: f(1), uPool: f(1), uBounce: c(0), uSunOn: f(1), uInside: f(0), uCut: f(0), uMaxA: v3(1, 1, 1), uMaxB: v3(1, 1, 1), uHi: v3(), uHiBox: { value: new THREE.Vector4() },
};
