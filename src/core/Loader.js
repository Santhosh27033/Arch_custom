// Real byte-weighted progress through THREE.LoadingManager and streamed fetches, with retry.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const BASE = import.meta.env.BASE_URL;
export class Loader {
  constructor(renderer) { this.manager = new THREE.LoadingManager(); this.ktx = new KTX2Loader(this.manager).setTranscoderPath(BASE + 'decoders/').detectSupport(renderer); this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder); this.expect = new Map(); this.got = new Map(); this.onProgress = () => { }; this.bytes = 0; }
  plan(list) { for (const [u, kb] of list) this.expect.set(u, kb * 1024); }
  get progress() { let a = 0, b = 0; for (const [u, n] of this.expect) { b += n; a += Math.min(n, this.got.get(u) || 0); } return b ? a / b : 0; }
  async buffer(url, tries = 3) {
    for (let t = 1; ; t++) try {
      const r = await fetch(BASE + url); if (!r.ok) throw new Error(`${r.status} ${url}`); const rd = r.body.getReader(), ch = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; this.got.set(url, Math.min(n, (this.expect.get(url) || n) * .999)); this.onProgress(this.progress, url); }
      const o = new Uint8Array(n); let k = 0; for (const c of ch) { o.set(c, k); k += c.length; } this.got.set(url, this.expect.get(url) || n); this.bytes += n; this.onProgress(this.progress, url); return o.buffer;
    } catch (e) { if (t >= tries) throw e; await new Promise((r) => setTimeout(r, 400 * t)); }
  }
  async model(name) { const b = await this.buffer(`models/${name}.glb`); return new Promise((a, r) => this.gltf.parse(b, '', a, r)); }
  async tex(name) { const b = await this.buffer(`textures/${name}.ktx2`); return new Promise((a, r) => this.ktx.parse(b, a, r)); }
  async json(u) { return JSON.parse(new TextDecoder().decode(await this.buffer(u))); }
}
