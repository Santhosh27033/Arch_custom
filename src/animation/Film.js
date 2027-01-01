// Plays shot lists for the opening film and the showcase. Shots are separated by short dips; exit restores the exact previous camera.
import { B, clamp, lerp, easeIO } from '../utils/math.js';
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3();
export class Film {
  constructor(rig, hooks) { this.rig = rig; this.h = hooks; }
  play(shots, { restore = false, onEnd } = {}) { this.shots = shots.map((s) => ({ ...s, A: B(...s.a), At: B(...s.at), Bp: B(...s.b), Bt: B(...s.bt) })); this.saved = restore ? this.rig.save() : null; this.i = -1; this.onEnd = onEnd; this.paused = false; this.on = true; this.rig.fly = this.rig.path = null; this.rig.mode = 'film'; this.total = shots.reduce((t, s) => t + s.d, 0); this.done = 0; this.next(); }
  next() { if (this.i >= 0) this.done += this.shots[this.i].d; this.i++; if (this.i >= this.shots.length) return this.stop(true); this.t = 0; this.h.shot?.(this.shots[this.i], this.i, this.shots.length); }
  stop(finished) { if (!this.on) return; this.on = false; this.h.fade(0); if (this.saved) this.rig.load(this.saved); this.h.end?.(finished); this.onEnd?.(finished); }
  update(dt) {
    if (!this.on) return; const s = this.shots[this.i]; if (!this.paused) this.t += dt; const u = clamp(this.t / s.d), last = this.i === this.shots.length - 1, e = last && !this.saved ? 1 - Math.pow(1 - u, 2.2) : lerp(u, easeIO(u), .55), c = this.rig.cam; c.position.lerpVectors(s.A, s.Bp, e); const h = this.rig.ground(c.position.x, c.position.z) + .9; if (c.position.y < h && !this.rig.solid(c.position)) c.position.y = h; a.copy(s.At).lerp(s.Bt, e); if (last && !this.saved) { const p = b.copy(s.Bp), t = s.Bt.clone(); this.rig.portrait(p, t); c.position.lerp(p, e); } c.lookAt(a); this.rig.setFov(this.rig.lens(s.mm));
    const f = .5, inn = this.i === 0 ? 1 - clamp(this.t / 1.2) : 1 - clamp(this.t / f), out = last && !this.saved ? 0 : clamp((this.t - (s.d - f)) / f); this.h.fade(Math.max(inn, out) ** 1.2); this.h.progress?.((this.done + this.t) / this.total); if (this.t >= s.d && !this.paused) this.next();
  }
}
