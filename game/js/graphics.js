// How much the picture may cost. Five levels, from very light to everything on. On 'auto' the game
// measures how fast frames come and moves up or down until play is smooth, and remembers the level.

// px: how many pixels are drawn (the browser scales up the rest). msaa: the finest smooth edges, which
// cost more than anything else; without it edges are smoothed afterwards. every: how often
// shadows are redrawn. full: how far out the finest materials go. reach: how far scenery is drawn.
// small: how far away crates and nuts are drawn. fine: detailed shapes when a planet loads.
export const LEVELS5 = [
  { name: 'lägst', px: 0.42e6, post: false, msaa: 0, shadow: 0, every: 1, full: 0, reach: 170, small: 60, fine: false, fur: 0 },
  { name: 'låg', px: 0.8e6, post: false, msaa: 0, shadow: 1024, every: 3, full: 0, reach: 280, small: 80, fine: false, fur: 4 },
  { name: 'mellan', px: 1.1e6, post: true, msaa: 0, shadow: 1024, every: 2, full: 0, reach: 460, small: 110, fine: false, fur: 6 },
  { name: 'hög', px: 1.7e6, post: true, msaa: 0, shadow: 2048, every: 2, full: 12, reach: 900, small: 140, fine: true, fur: 8 },
  { name: 'högst', px: 2.4e6, post: true, msaa: 4, shadow: 2048, every: 1, full: 30, reach: 4000, small: 170, fine: true, fur: 10 },
];

export function gpuName(gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
}
export const isSoftware = (name) => /swiftshader|llvmpipe|software|basic render|softpipe/i.test(name);
export function guessLevel(name, mobile) {
  if (isSoftware(name)) return 0;
  if (mobile) return 1;
  if (/nvidia|geforce|rtx|radeon (rx|pro)|apple m\d|arc/i.test(name)) return 3; // climbs by itself if there is time to spare
  return 2; // built-in graphics
}

// Watches the time between frames and suggests another level.
export class AutoLevel {
  constructor(level, failed = []) { this.level = level; this.failed = new Set(failed); this.times = []; this.good = 0; this.bad = 0; this.last = null; this.useless = 0; this.locked = false; this.fps = 0; this.rest = 1; }
  // Skip what comes right after a planet loads or the level changes: shaders are being built then.
  settle(windows = 1) { this.times.length = 0; this.rest = windows; this.good = this.bad = 0; }
  // ms: the last frame. Returns a new level, or null.
  frame(ms) {
    if (ms > 400) { this.times.length = 0; return null; } // the tab was hidden, or something loaded
    this.times.push(ms); if (this.times.length < 40) return null;
    const m = this.times.sort((a, b) => a - b)[20]; this.times = []; this.fps = 1000 / m;
    if (this.rest > 0) { this.rest--; return null; }
    if (this.locked) return null;
    if (this.last) { // did the last step down help? if not, something else sets the pace
      const { from, was } = this.last; this.last = null;
      if (m > was * 0.93) { if (++this.useless >= 2) { this.locked = true; this.level = Math.min(from + 1, 4); this.settle(); return this.level; } } else this.useless = 0;
    }
    if (m > 21) { this.good = 0; this.bad++; if ((this.bad >= 2 || m > 40) && this.level > 0) { this.failed.add(this.level); this.last = { from: this.level, was: m }; this.level = Math.max(0, this.level - (m > 50 ? 2 : 1)); this.settle(); return this.level; } }
    else if (m < 17.6) { this.bad = 0; if (++this.good >= 8 && this.level < 4 && !this.failed.has(this.level + 1)) { this.level++; this.settle(); return this.level; } }
    else { this.bad = 0; this.good = 0; }
    return null;
  }
}

// Pixel ratio that keeps the picture within its budget.
export const ratioFor = (w, h, px) => Math.max(0.45, Math.min(window.devicePixelRatio || 1, Math.sqrt(px / Math.max(1, w * h))));
export function setSamples(composer, n) { for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } }
