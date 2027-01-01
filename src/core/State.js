// Central application state. UI, camera and scene all subscribe; nothing talks to anything else directly.
import { DEFAULTS, CATALOGUE } from '../materials/Library.js';
const KEY = 'habitat.config.v1';
export const HOME0 = { living: .85, kitchen: .85, bedroom: .8, bath: .8, garden: .9, facade: .85, pool: .8, fire: 1, curtains: 0, doors: 0, garage: 0, auto: true };
export class State {
  constructor() { this.s = { time: 17.75, weather: 'clear', season: 'summer', home: { ...HOME0 }, finishes: { ...DEFAULTS }, mode: 'orbit', scene: null, lapse: false, compare: false }; this.subs = new Map(); this.undoStack = []; this.restore(); }
  on(k, f, now) { for (const q of k.split(' ')) { if (!this.subs.has(q)) this.subs.set(q, new Set()); this.subs.get(q).add(f); } if (now) f(this.s); return f; }
  set(p) { const ch = []; for (const k in p) if (this.s[k] !== p[k]) { this.s[k] = p[k]; ch.push(k); } const seen = new Set(); for (const k of ch) for (const f of this.subs.get(k) || []) if (!seen.has(f)) { seen.add(f); f(this.s); } }
  home(p, scene = null) { this.set({ home: { ...this.s.home, ...p }, scene }); }
  finish(cat, id) { if (this.s.finishes[cat] === id) return; this.undoStack.push({ ...this.s.finishes }); this.set({ finishes: { ...this.s.finishes, [cat]: id }, compare: false }); this.save(); }
  resetFinishes(cats) { this.undoStack.push({ ...this.s.finishes }); const f = { ...this.s.finishes }; for (const c of cats || Object.keys(DEFAULTS)) f[c] = DEFAULTS[c]; this.set({ finishes: f, compare: false }); this.save(); }
  undo() { const p = this.undoStack.pop(); if (p) { this.set({ finishes: p, compare: false }); this.save(); } return !!p; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s.finishes)); } catch { } }
  restore() {
    const ok = (o) => { for (const c in o) if (CATALOGUE[c]?.options.some((x) => x[0] === o[c])) this.s.finishes[c] = o[c]; }; try { ok(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
    const q = new URLSearchParams(location.search); if (q.get('f')) ok(Object.fromEntries(q.get('f').split(',').map((x) => x.split('.')))); const t = parseFloat(q.get('t')); if (t >= 0 && t <= 24) this.s.time = t; if (['clear', 'partly', 'overcast', 'rain', 'mist', 'snow'].includes(q.get('w'))) this.s.weather = q.get('w'); if (['spring', 'summer', 'autumn', 'winter'].includes(q.get('s'))) this.s.season = q.get('s');
  }
  link() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('f', Object.entries(this.s.finishes).map((e) => e.join('.')).join(',')); u.searchParams.set('t', this.s.time.toFixed(2)); u.searchParams.set('w', this.s.weather); u.searchParams.set('s', this.s.season); return u.href.replaceAll('%2C', ','); }
}
