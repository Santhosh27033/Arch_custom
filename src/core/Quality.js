export const PRESETS = {
  ultra: { label: 'Ultra', dpr: 2, shadow: 4096, msaa: 4, bloom: true, planar: true, grass: 1, groundDist: 1, forest: 1, treeHome: 46, treeCam: 34, particles: 9000, aniso: 8 },
  balanced: { label: 'Balanced', dpr: 1.35, shadow: 2048, msaa: 4, bloom: true, planar: false, grass: .55, groundDist: .8, forest: .75, treeHome: 30, treeCam: 24, particles: 5000, aniso: 4 },
  mobile: { label: 'Mobile', dpr: 1, shadow: 1024, msaa: 2, bloom: false, planar: false, grass: .22, groundDist: .55, forest: .45, treeHome: 16, treeCam: 14, particles: 2200, aniso: 2 },
};
export function detect(gl) {
  const q = new URLSearchParams(location.search).get('q'); if (PRESETS[q]) return q; try { const s = localStorage.getItem('habitat.quality'); if (PRESETS[s]) return s; } catch { }
  const mob = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 600; if (mob) return 'mobile'; const e = gl.getExtension('WEBGL_debug_renderer_info'), r = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; if (/SwiftShader|llvmpipe|Basic Render/i.test(r)) return 'mobile'; return /RTX|RX [67-9]\d00|M[1-9] (Pro|Max|Ultra)|Arc/i.test(r) ? 'ultra' : 'balanced';
}
