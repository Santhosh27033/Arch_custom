import './styles/main.css';
import { App } from './core/App.js';
const $ = (s) => document.querySelector(s), ok = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
async function boot() {
  if (!ok) { $('#loader').remove(); $('#fallback').hidden = false; return; } const q = new URLSearchParams(location.search), app = window.habitat = new App();
  try { await app.start(); $('#loader').classList.add('done'); setTimeout(() => $('#loader').remove(), 1500); $('#enter').onclick = () => app.enter(); document.body.classList.add('ready'); if (q.has('skip')) { app.rig.hero(0); app.enter(); } else setTimeout(() => app.intro(), 500); app.later(); } catch (e) { console.error(e); app.fail('Some of the residence could not be loaded. Check your connection and try again.'); }
}
$('#retry').onclick = () => location.reload(); boot();
