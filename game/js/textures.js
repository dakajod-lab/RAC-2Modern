// Textures painted on a canvas when the game starts, so no image files are needed.
import * as THREE from 'three';
import { rng } from './util.js';

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function nutIcon(g, x, y, r, fill, stroke) {
  g.save(); g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = r * 0.14; g.strokeStyle = stroke; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.42, 0, Math.PI * 2); g.fillStyle = stroke; g.fill();
  g.restore();
}

function crateFace(g, w, h, o) {
  const R = rng(o.seed || 1);
  g.fillStyle = o.base; g.fillRect(0, 0, w, h);
  if (o.planks) {
    for (let i = 0; i < 5; i++) {
      const y = (i * h) / 5;
      g.fillStyle = i % 2 ? o.plankA : o.plankB; g.fillRect(0, y, w, h / 5 - 3);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = 'rgba(60,30,10,0.25)'; g.lineWidth = 1.5;
        const yy = y + R() * (h / 5 - 4);
        g.beginPath(); g.moveTo(R() * w * 0.3, yy); g.bezierCurveTo(w * 0.3, yy + R() * 4 - 2, w * 0.6, yy + R() * 4 - 2, w - R() * w * 0.3, yy); g.stroke();
      }
    }
  }
  if (o.stripes) {
    g.save(); g.beginPath(); g.rect(0, h * 0.36, w, h * 0.28); g.clip();
    for (let x = -h; x < w + h; x += 40) { g.fillStyle = o.stripes; g.beginPath(); g.moveTo(x, h * 0.36); g.lineTo(x + 20, h * 0.36); g.lineTo(x + 20 + h * 0.28, h * 0.64); g.lineTo(x + h * 0.28, h * 0.64); g.fill(); }
    g.restore();
  }
  if (o.panels) {
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
    g.strokeRect(w * 0.18, h * 0.18, w * 0.64, h * 0.64);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(w * 0.18, h * 0.18, w * 0.64, h * 0.06);
  }
  // Frame
  const f = w * 0.12;
  g.fillStyle = o.frame;
  g.fillRect(0, 0, w, f); g.fillRect(0, h - f, w, f); g.fillRect(0, 0, f, h); g.fillRect(w - f, 0, f, h);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, w, f * 0.3);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, h - f * 0.3, w, f * 0.3);
  if (o.diag) {
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4);
    g.fillStyle = o.frame; g.fillRect(-w * 0.7, -f * 0.4, w * 1.4, f * 0.8); g.restore();
  }
  // Rivets
  g.fillStyle = o.rivet;
  for (const [x, y] of [[f / 2, f / 2], [w - f / 2, f / 2], [f / 2, h - f / 2], [w - f / 2, h - f / 2]]) {
    g.beginPath(); g.arc(x, y, f * 0.22, 0, Math.PI * 2); g.fill();
  }
  if (o.icon === 'nut') nutIcon(g, w / 2, h / 2, w * 0.17, o.iconFill, o.iconStroke);
  if (o.icon === 'boom') {
    g.fillStyle = '#ffd23c'; g.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? w * 0.1 : w * 0.22; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); }
    g.fill();
    g.fillStyle = '#2a0a06'; g.font = `bold ${w * 0.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', w / 2, h / 2 + 2);
  }
  if (o.icon === 'star') {
    g.fillStyle = '#fff6c8'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? w * 0.09 : w * 0.2; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); }
    g.fill();
  }
}

export function makeTextures() {
  const S = 256;
  return {
    wood: canvas(S, S, (g, w, h) => crateFace(g, w, h, { base: '#b87333', plankA: '#c98a45', plankB: '#b9783a', planks: true, frame: '#7a4a1f', rivet: '#d9d2c0', diag: true, icon: 'nut', iconFill: '#e9e3cf', iconStroke: '#7a4a1f', seed: 3 })),
    metal: canvas(S, S, (g, w, h) => crateFace(g, w, h, { base: '#6f8aa3', frame: '#3b4f66', rivet: '#e6eef5', panels: true, stripes: '#2f6fd1', icon: 'nut', iconFill: '#f2f6fa', iconStroke: '#3b4f66' })),
    boom: canvas(S, S, (g, w, h) => crateFace(g, w, h, { base: '#d7372b', frame: '#7d1610', rivet: '#ffd23c', stripes: '#ffd23c', icon: 'boom' })),
    gold: canvas(S, S, (g, w, h) => crateFace(g, w, h, { base: '#e8b53a', frame: '#9a6a10', rivet: '#fff3c4', panels: true, icon: 'star' })),
    water: canvas(512, 512, (g, w, h) => {
      const R = rng(7);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = `rgba(255,255,255,${0.2 + R() * 0.4})`; g.lineWidth = 1 + R() * 2.5;
        const x = R() * w, y = R() * h, l = 10 + R() * 40;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4 - R() * 4, x + l, y); g.stroke();
      }
      g.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 120; i++) {
        g.fillStyle = `rgba(150,170,190,${0.15 + R() * 0.2})`;
        g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 50, 8 + R() * 20, R() * 3, 0, Math.PI * 2); g.fill();
      }
    }),
    lava: canvas(512, 512, (g, w, h) => {
      const R = rng(11);
      g.fillStyle = '#ff5a10'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(${120 + R() * 60},${20 + R() * 20},10,${0.5 + R() * 0.4})`;
        g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 12 + R() * 30, R() * 3, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 160; i++) {
        g.fillStyle = `rgba(255,${200 + R() * 55},${80 + R() * 100},${0.4 + R() * 0.5})`;
        g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 5, 0, Math.PI * 2); g.fill();
      }
    }),
    cloud: canvas(256, 256, (g, w, h) => {
      const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    }),
    puff: canvas(256, 256, (g, w, h) => {
      // A soft cloud: many round puffs, lit from above.
      const R = rng(5);
      for (let i = 0; i < 26; i++) {
        const x = w * (0.2 + R() * 0.6), y = h * (0.35 + R() * 0.35), r = w * (0.08 + R() * 0.14);
        const grd = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(0.6, 'rgba(244,246,252,0.7)'); grd.addColorStop(1, 'rgba(225,230,245,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    }),
    waterNormal: (() => {
      // Ripples as a normal map, from a tiling height field.
      const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), img = g.createImageData(S, S), hgt = new Float32Array(S * S);
      const waves = []; const R = rng(9);
      for (let k = 0; k < 14; k++) waves.push([Math.floor(R() * 6) + 1, Math.floor(R() * 6) - 3, R() * 6.28, 0.3 + R() * 0.7]);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        let v = 0; for (const [a, b, ph, amp] of waves) v += Math.sin(((x * a + y * b) / S) * Math.PI * 2 + ph) * amp / (a + Math.abs(b));
        hgt[y * S + x] = v;
      }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x + S - 1) % S)];
        const dy = hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x];
        const nx = -dx * 2.5, ny = -dy * 2.5, nz = 1, l = Math.hypot(nx, ny, nz);
        const o = (y * S + x) * 4;
        img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    })(),
    portal: canvas(256, 256, (g, w, h) => {
      g.translate(w / 2, h / 2);
      for (let i = 0; i < 7; i++) {
        g.rotate(0.9);
        const grd = g.createLinearGradient(0, 0, w / 2, 0);
        grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(120,220,255,0)');
        g.fillStyle = grd; g.beginPath(); g.ellipse(w * 0.2, 0, w * 0.28, w * 0.05, 0.4, 0, Math.PI * 2); g.fill();
      }
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(160,240,255,0.7)'); grd.addColorStop(1, 'rgba(60,140,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, w / 2, 0, Math.PI * 2); g.fill();
    }),
    spark: canvas(64, 64, (g, w, h) => {
      const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    }),
  };
}
