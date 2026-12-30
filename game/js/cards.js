// Plants painted on flat cards with see-through edges: hanging vines, curtains of moss, broad leaves
// and spiky grass. All on one texture, painted when the game starts. The first three are grey, so the
// colour given to each card tints them; the grass has its own colours, with orange tips.
import * as THREE from 'three';

let tex = null;
export function cardTexture() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  let a = 4711; const R = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
  const tile = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 2) * 512 + 4, (i >> 1) * 512 + 4, 504, 504); g.clip(); g.translate((i % 2) * 512, (i >> 1) * 512); fn(); g.restore(); };
  const dab = (x, y, r, v, rot = R() * 3) => { g.fillStyle = grey(v); g.beginPath(); g.ellipse(x, y, r, r * 0.55, rot, 0, 7); g.fill(); };
  // 0: vines, thick at the top and ending in single strands
  tile(0, () => {
    const strands = [];
    for (let i = 0; i < 34; i++) strands.push([40 + R() * 430, 180 + R() * R() * 320]);
    for (let pass = 0; pass < 3; pass++) for (const [x, len] of strands) {
      let px = x;
      for (let y = 6; y < len; y += 9) { px += (R() - 0.5) * 7; const t = y / len; dab(px + (R() - 0.5) * 34 * (1 - t), y, 13 - t * 6, 90 + pass * 45 + R() * 45 - t * 30, 1.2 + (R() - 0.5)); }
    }
  });
  // 1: moss in ragged drips
  tile(1, () => {
    for (let i = 0; i < 26; i++) {
      const x = 14 + i * 19.5, len = 90 + R() * 380, w = 12 + R() * 12;
      const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, grey(120)); gr.addColorStop(0.7, grey(190 + R() * 40)); gr.addColorStop(1, grey(235));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 0); g.quadraticCurveTo(x - w * 0.5, len * 0.6, x + (R() - 0.5) * 10, len); g.quadraticCurveTo(x + w * 0.6, len * 0.5, x + w, 0); g.fill();
    }
  });
  // 2: one broad leaf with a pale rib
  tile(2, () => {
    const gr = g.createLinearGradient(0, 512, 0, 0); gr.addColorStop(0, grey(110)); gr.addColorStop(0.5, grey(200)); gr.addColorStop(1, grey(240));
    g.fillStyle = gr; g.beginPath(); g.moveTo(256, 506);
    for (let k = 0; k <= 12; k++) { const t = k / 12; g.lineTo(256 - Math.sin(Math.min(1, t * 1.05) * Math.PI) * 170 * (1 - t * 0.35) - (k % 2) * 14, 470 - t * 455); }
    for (let k = 12; k >= 0; k--) { const t = k / 12; g.lineTo(256 + Math.sin(Math.min(1, t * 1.05) * Math.PI) * 170 * (1 - t * 0.35) + (k % 2) * 14, 470 - t * 455); }
    g.fill();
    g.strokeStyle = grey(255); g.lineWidth = 9; g.beginPath(); g.moveTo(256, 500); g.lineTo(256, 40); g.stroke();
    g.strokeStyle = grey(140); g.lineWidth = 4;
    for (let k = 1; k < 9; k++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256, 480 - k * 48); g.lineTo(256 + s * 120, 420 - k * 48); g.stroke(); }
  });
  // 3: spiky grass, dark at the foot, green, with orange tips
  tile(3, () => {
    for (let i = 0; i < 26; i++) {
      const x = 256 + (R() - 0.5) * 90, tx = 256 + (i / 25 - 0.5) * 470 + (R() - 0.5) * 40, h = 230 + R() * 250 - Math.abs(tx - 256) * 0.35, w = 9 + R() * 8;
      const gr = g.createLinearGradient(0, 508, 0, 508 - h); gr.addColorStop(0, '#2c4a1c'); gr.addColorStop(0.45, '#6f9a2c'); gr.addColorStop(0.75, '#b6b83a'); gr.addColorStop(1, '#e07a2c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 508); g.quadraticCurveTo(x - w * 0.6 + (tx - x) * 0.2, 508 - h * 0.6, tx, 508 - h); g.quadraticCurveTo(x + w + (tx - x) * 0.3, 508 - h * 0.5, x + w, 508); g.fill();
    }
  });
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// A card showing tile i. It hangs from its top edge (vines, moss) or stands on its bottom edge.
export function cardGeo(i, hangs) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, hangs ? -0.5 : 0.5, 0);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 2) + 0.01 + uv.getX(k) * 0.98) / 2, 1 - ((i >> 1) + 0.01 + (1 - uv.getY(k)) * 0.98) / 2);
  if (!hangs) { const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 0.9, 0.44); }
  return g;
}
export const CARD = { vine: cardGeo(0, true), moss: cardGeo(1, true), leaf: cardGeo(2, false), spikes: cardGeo(3, false) };
