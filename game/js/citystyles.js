// The looks of the two cities. Each style paints its facades and builds towers, roofs under the route,
// piers, bridges, flying cars and a train. city.js decides where everything stands.
// 'porcelain' (Aurelia): towers of stacked cups, jars and teapots, painted in cobalt and mended with gold.
// 'radio' (Neonia): glowing vacuum tubes, speaker stacks, amplifiers, radios and turning records.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { rng, mat as xf } from './util.js';
import { Turners } from './wonders.js';
import { cheapen, setGlow } from './lod.js';

export const TILE = 14;       // one facade texture covers 14 x 14 metres: 8 window columns, 4 storeys
const S = 512;

function canvasTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const shade = (css, l) => { const c = new THREE.Color(css); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); };

// Paints one facade; `lit(x, y, w, h, colour, round)` draws something that shines on both pictures.
function picture(draw, seed) {
  const lights = [], R = rng(seed);
  const map = canvasTex((g) => {
    const lit = (path, colour) => { g.fillStyle = colour; g.beginPath(); path(g); g.fill(); lights.push([path, colour]); };
    draw(g, R, lit);
  });
  const emissive = lights.length ? canvasTex((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (const [p, c] of lights) { g.fillStyle = c; g.beginPath(); p(g); g.fill(); } }) : null;
  return { map, emissive };
}

// ---------- shapes with facade uvs ----------
// v follows the world height, so storeys line up; u is rounded to whole tiles around.
export function latheGeo(profile, y0, segs) {
  const pos = [], uv = [], nrm = [], rm = Math.max(...profile.map((p) => p[0])), tiles = Math.max(1, Math.round((6.283 * rm) / TILE));
  const N = profile.map((p, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  const put = (i, j) => { const a = (j / segs) * 6.28319, [r, y] = profile[i]; pos.push(Math.sin(a) * r, y0 + y, Math.cos(a) * r); nrm.push(Math.sin(a) * N[i][0], N[i][1], Math.cos(a) * N[i][0]); uv.push((j / segs) * tiles, (y0 + y) / TILE); };
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < segs; j++) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
// A block on an outline of corners.
export function prismGeo(pts, y0, h, k = 1) {
  const pos = [], uv = [], n = pts.length, a0 = y0 / TILE, a1 = a0 + h / TILE;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], w = Math.hypot(bx - ax, bz - az), u = Math.max(0.125, Math.round(w / TILE * 8) / 8);
    const A = [ax, y0, az], B = [bx, y0, bz], C = [bx * k, y0 + h, bz * k], D = [ax * k, y0 + h, az * k];
    for (const [q, s, t] of [[A, 0, a0], [C, u, a1], [B, u, a0], [A, 0, a0], [D, 0, a1], [C, u, a1]]) { pos.push(...q); uv.push(s, t); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export const chamfer = (hx, hz, c) => [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];
const tube = (pts, r0, r1, segs = 10, sides = 6) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, segs, 1, sides, false), P = g.attributes.position, o = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) { c.getPointAt(i / segs, o); const w = r0 + (r1 - r0) * i / segs; for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; P.setXYZ(k, o.x + (P.getX(k) - o.x) * w, o.y + (P.getY(k) - o.y) * w, o.z + (P.getZ(k) - o.z) * w); } }
  g.computeVertexNormals(); return g;
};

// ---------- porcelain ----------
const CUP = [[0.5, 0], [0.57, 0.03], [0.5, 0.07], [0.68, 0.2], [0.84, 0.42], [0.93, 0.7], [0.97, 0.92], [1.0, 1.0], [0.94, 1.0], [0.88, 0.9]];
const JAR = [[0.6, 0], [0.7, 0.05], [0.92, 0.25], [1.0, 0.48], [0.95, 0.7], [0.74, 0.86], [0.56, 0.93], [0.62, 0.98], [0.6, 1.0], [0, 1.0]];
const GOURD = [[0.62, 0], [0.86, 0.12], [1.0, 0.3], [0.9, 0.48], [0.58, 0.6], [0.62, 0.72], [0.66, 0.82], [0.5, 0.94], [0.4, 1.0], [0, 1.0]];
const BOWL = [[0.42, 0], [0.48, 0.04], [0.44, 0.1], [0.7, 0.3], [0.92, 0.66], [1.02, 1.0], [0.96, 1.0], [0.86, 0.78]];
const VASE = [[0.55, 0], [0.75, 0.08], [0.92, 0.24], [0.94, 0.38], [0.74, 0.56], [0.42, 0.7], [0.33, 0.8], [0.36, 0.9], [0.56, 1.0], [0.52, 1.0], [0.3, 0.92]];
const TEAPOT = [[0.5, 0], [0.62, 0.06], [0.88, 0.24], [1.0, 0.5], [0.92, 0.76], [0.66, 0.94], [0.52, 1.0], [0, 1.0]];

function porcelainFacades(seed) {
  const W = '#f1ede4', C = '#2747a6', L = '#8ba4dc', G = '#d8a83c';
  const arch = (x, y, w, h) => (g) => { g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
  const disc = (x, y, r) => (g) => g.arc(x, y, r, 0, 7);
  const fill = (g, p, c) => { g.fillStyle = c; g.beginPath(); p(g); g.fill(); };
  const line = (g, w, c, p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); p(g); g.stroke(); };
  const wash = (g, R, base) => { g.fillStyle = base; g.fillRect(0, 0, S, S); for (let i = 0; i < 18; i++) { const x = R() * S, y = R() * S, r = 60 + R() * 90; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, R() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,80,140,0.05)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } };
  const pane = (g, R, lit, x, y, w, h, ink) => { fill(g, arch(x - 7, y - 8, w + 14, h + 12), ink); fill(g, arch(x - 3, y - 4, w + 6, h + 6), '#ffffff'); if (R() < 0.55) lit(arch(x, y, w, h), '#ffc96a'); else fill(g, arch(x, y, w, h), '#22366e'); line(g, 2, '#ffffff', (q) => { q.moveTo(x + w / 2, y); q.lineTo(x + w / 2, y + h); q.moveTo(x, y + h * 0.5); q.lineTo(x + w, y + h * 0.5); }); };
  const flower = (g, x, y, r, c, m) => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; fill(g, (q) => q.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.3, a, 0, 7), c); } fill(g, disc(x, y, r * 0.28), m); };
  const band = (g, y, h, c, dots) => { g.fillStyle = c; g.fillRect(0, y, S, h); if (dots) for (let x = 0; x < S; x += 32) fill(g, disc(x + 16, y + h / 2, h * 0.27), dots); };
  return [
    (g, R, lit) => { // rows of arched windows and a painted border on each floor
      wash(g, R, W); for (let r = 0; r < 4; r++) { const y = r * 128; band(g, y, 5, C); band(g, y + 9, 20, C, W); band(g, y + 33, 3, C); for (let c = 0; c < 8; c++) { if ((c + r * 3) % 4 === 3) { flower(g, c * 64 + 32, y + 82, 24, C, G); continue; } pane(g, R, lit, c * 64 + 20, y + 58, 24, 52, C); } } },
    (g, R, lit) => { // sea waves: scales in rows, with portholes
      wash(g, R, W); for (let r = 9; r >= -1; r--) for (let c = -1; c < 9; c++) { const x = c * 64 + (r % 2 ? 32 : 0), y = r * 32 * 2 / 1.25 + 40; g.save(); fill(g, disc(x, y, 33), W); for (const [k, w] of [[31, 5], [22, 4], [13, 4]]) line(g, w, k > 30 ? C : k > 20 ? '#4a6cc4' : L, (q) => q.arc(x, y, k, 0, 7)); g.restore(); }
      for (const [x, y] of [[96, 90], [352, 90], [224, 270], [480, 270], [96, 430], [352, 430]]) { fill(g, disc(x, y, 40), G); fill(g, disc(x, y, 34), W); (R() < 0.7 ? lit(disc(x, y, 28), '#ffc96a') : fill(g, disc(x, y, 28), '#22366e')); line(g, 3, '#fff', (q) => { q.moveTo(x - 28, y); q.lineTo(x + 28, y); q.moveTo(x, y - 28); q.lineTo(x, y + 28); }); } },
    (g, R, lit) => { // vines climbing between windows
      wash(g, R, W); for (let k = 0; k < 4; k++) { const x0 = k * 128 + 64; line(g, 6, C, (q) => { for (let y = 0; y <= S; y += 8) q[y ? 'lineTo' : 'moveTo'](x0 + Math.sin(y / S * 6.283 * 2 + k) * 26, y); }); for (let i = 0; i < 8; i++) { const y = i * 64 + 20, x = x0 + Math.sin(y / S * 6.283 * 2 + k) * 26, s = i % 2 ? 1 : -1; if (i % 4 === 1) flower(g, x + s * 18, y, 26, C, G); else fill(g, (q) => q.ellipse(x + s * 22, y - 6, 22, 9, s * -0.6, 0, 7), i % 3 ? C : L); } }
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) pane(g, R, lit, c * 128 - 11 + (c ? 0 : 1) * 0, r * 128 + 40, 24, 56, C); for (let r = 0; r < 4; r++) pane(g, R, lit, S - 11, r * 128 + 40, 24, 56, C); },
    (g, R, lit) => { // deep cobalt with gilded lines
      wash(g, R, '#2a4aa8'); for (let r = 0; r < 4; r++) { const y = r * 128; band(g, y, 6, G); band(g, y + 10, 3, '#8ba4dc'); for (let c = 0; c < 4; c++) { flower(g, c * 128 + 32, y + 72, 26, '#dfe6f8', G); pane(g, R, lit, c * 128 + 84, y + 42, 26, 62, G); } } },
    (g, R, lit) => { // pale jade glaze with raised petals
      wash(g, R, '#a9cdbb'); for (let r = 0; r < 4; r++) { const y = r * 128; for (let c = 0; c < 8; c++) { const x = c * 64 + 32; fill(g, (q) => { q.moveTo(x - 28, y + 122); q.quadraticCurveTo(x - 32, y + 40, x, y + 14); q.quadraticCurveTo(x + 32, y + 40, x + 28, y + 122); }, 'rgba(255,255,255,0.28)'); line(g, 3, 'rgba(40,96,84,0.55)', (q) => { q.moveTo(x - 28, y + 122); q.quadraticCurveTo(x - 32, y + 40, x, y + 14); q.quadraticCurveTo(x + 32, y + 40, x + 28, y + 122); }); if ((c + r) % 2) pane(g, R, lit, x - 11, y + 58, 22, 48, '#3f7f70'); } band(g, y + 122, 6, G); } },
    (g, R, lit) => { // coral glaze, white borders
      wash(g, R, '#e58d82'); for (let r = 0; r < 4; r++) { const y = r * 128; band(g, y, 26, W, '#d8604f'); band(g, y + 28, 3, G); for (let c = 0; c < 8; c++) if (c % 4 !== 3) pane(g, R, lit, c * 64 + 20, y + 54, 24, 56, '#a8463c'); else flower(g, c * 64 + 32, y + 80, 22, W, G); } },
  ].map((d, k) => picture(d, seed + k * 7));
}

export function porcelain(c) {
  const { put, tone, lists, gloss, metals, leaves, ground, R, pick, lowQ, SEG, base, b, G } = c, GOLD = 0xe0ac3c, WHITE = 0xf4f0e6, COBALT = 0x2747a6;
  const PINK = [0xf4a0bc, 0xf8bcd0, 0xec84a8, 0xfad0dc];
  const scaleP = (p, r, h) => p.map(([a, y]) => [a * r, y * h]);
  const fac = () => { const k = R(); return k < 0.26 ? 0 : k < 0.44 ? 1 : k < 0.64 ? 2 : k < 0.78 ? 3 : k < 0.9 ? 4 : 5; };
  let mid = false; // towers a street or two away get simpler shapes
  const cherry = (x, y, z, s) => { // a cherry tree in flower
    put(gloss, tone(G.cylLo, 0x5a3a3a), x, y + s * 0.5, z, 0.06, 0, 0.08, s * 0.14, s * 1.2, s * 0.14);
    for (let i = 0; i < (lowQ ? 1 : mid ? 2 : 4); i++) { const a = i * 1.7 + R(), d = i ? s * 0.72 : 0; put(leaves, tone(i || mid || lowQ ? G.ballLo : G.ball, pick(PINK)), x + Math.cos(a) * d, y + s * (i ? 1.15 + R() * 0.3 : 1.6), z + Math.sin(a) * d, 0, R() * 6, 0, s * (i ? 0.7 : 1), s * (i ? 0.52 : 0.74), s * (i ? 0.7 : 1)); }
  };
  const ringGold = (x, y, z, r, t = 0.28) => put(metals, tone(mid ? G.torusLo : G.torus, GOLD), x, y, z, 0, 0, 0, r, t / 0.06, r);
  // A handle on the side of a cup: a big ear.
  const ear = (x, y, z, a, r, h, col) => { const p = (o, v) => [Math.sin(a) * o, v, Math.cos(a) * o]; put(gloss, tone(tube([p(r * 0.86, h * 0.86), p(r * 1.22, h * 0.84), p(r * 1.34, h * 0.6), p(r * 1.12, h * 0.36), p(r * 0.74, h * 0.28)], r * 0.09, r * 0.07, lowQ || mid ? 7 : 12, lowQ || mid ? 4 : 6), col), x, y, z); };
  // Gold in the cracks: the city mends what breaks. Follows the outline of the piece.
  const cracks = (x, z, y0, prof, n) => {
    const h = prof[prof.length - 1][1], H = Math.max(...prof.map((p) => p[1])), rad = (y) => { for (let i = 0; i < prof.length - 1; i++) { const [r0, a] = prof[i], [r1, e] = prof[i + 1]; if (y >= a && y <= e && e > a) return r0 + (r1 - r0) * (y - a) / (e - a); } return prof[0][0]; }; void h;
    const run = (a, y, dir, left, t) => { for (let i = 0; i < left; i++) { const a2 = a + (R() - 0.5) * 0.24 + dir * 0.09, y2 = y + H * (0.04 + R() * 0.06); if (y2 > H * 0.88) return; const r = rad(y) + 0.06, r2 = rad(y2) + 0.06, P = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), Q = new THREE.Vector3(Math.sin(a2) * r2, y2, Math.cos(a2) * r2); const g = tube([P.toArray(), P.clone().lerp(Q, 0.5).toArray(), Q.toArray()], t, t * 0.9, 1, 4); put(metals, tone(g, GOLD), x, y0, z); if (R() < 0.3 && t > 0.12) run(a2, y2, R() < 0.5 ? -3 : 3, 3, t * 0.7); a = a2; y = y2; t *= 0.93; } };
    for (let i = 0; i < n; i++) run(R() * 6.283, H * (0.12 + R() * 0.2), (R() - 0.5) * 2, 11, 0.2);
  };
  const piece = (prof, x, y, z, r, h, near, far, f = fac()) => { let p = scaleP(prof, r, h); if (far || (mid && lowQ)) p = p.filter((_, i) => i % 2 === 0 || i === p.length - 1); const g = latheGeo(p, y, far ? 11 : lowQ || mid ? 14 : 24); put(lists[f], g, x, 0, z); if (near && !lowQ && r > 6 && R() < 0.75) cracks(x, z, y, p, 1); return f; };
  const plate = (x, y, z, r, far) => { put(gloss, tone(latheGeo([[r * 0.4, 0], [r * 0.7, 0.5], [r, 1.5], [r * 1.02, 1.8], [r * 0.95, 1.7], [r * 0.6, 0.9], [0, 0.9]], 0, far ? 12 : mid ? 14 : SEG + 6), WHITE), x, y, z); if (!far) { ringGold(x, y + 1.8, z, r * 1.01); if (!mid) put(gloss, tone(G.torus, COBALT), x, y + 1.36, z, 0, 0, 0, r * 0.84, 3, r * 0.84); } };
  const lid = (x, y, z, r, f) => { put(lists[f], latheGeo([[r * 1.08, 0], [r * 1.1, r * 0.06], [r * 0.9, r * 0.3], [r * 0.5, r * 0.5], [r * 0.16, r * 0.56], [0, r * 0.56]], y, SEG), x, 0, z); put(metals, tone(G.sphere, GOLD), x, y + r * 0.72, z, 0, 0, 0, r * 0.2, r * 0.22, r * 0.2); ringGold(x, y + r * 0.05, z, r * 1.08); };
  const teapot = (x, y, z, r, h, near, far) => {
    const f = piece(TEAPOT, x, y, z, r, h, near, far), a = R() * 6.283, p = (o, v) => [Math.sin(a) * o, v, Math.cos(a) * o]; lid(x, y + h, z, r * 0.5, f);
    put(gloss, tone(tube([p(r * 0.8, h * 0.3), p(r * 1.2, h * 0.42), p(r * 1.32, h * 0.8), p(r * 1.62, h * 1.05)], r * 0.24, r * 0.1, far ? 5 : 10, far ? 6 : 9), WHITE), x, y, z);
    ear(x, y, z, a + Math.PI, r, h * 1.02, f === 3 ? GOLD : COBALT);
    if (near && b.smoke) b.smoke.push({ x: x + Math.sin(a) * r * 1.7, y: y + h * 1.1, z: z + Math.cos(a) * r * 1.7, s: 1.6 });
  };
  const tower = (cx, cz, hx, hz, y0, top, near, far) => {
    mid = !near; let r = Math.min(hx, hz) * 0.94, y = y0, n = 0; const crown = 14 + r * 1.1;
    while (y < top - crown) {
      const left = top - crown - y, h = Math.min(left < 34 ? left : 16 + R() * 14, r * 2.9), q = R();
      if (h < 7) break;
      const prof = q < 0.5 ? CUP : q < 0.7 ? JAR : q < 0.84 ? GOURD : BOWL, f = piece(prof, cx, y, cz, r * (prof === CUP ? 0.9 : 0.95), h, near, far);
      if (prof === CUP) { if (!far) ringGold(cx, y + h, cz, r * 0.87); if (!far || R() < 0.5) ear(cx, y, cz, R() * 6.283, r * 0.88, h, f === 3 ? GOLD : WHITE); }
      if (prof === BOWL && !far) ringGold(cx, y + h, cz, r * 0.94);
      if (!far && prof === JAR) ringGold(cx, y + h * 0.95, cz, r * 0.6, 0.4);
      y += h; const cupLike = prof === CUP || prof === BOWL;
      if (cupLike) y -= h * 0.05;
      put(gloss, tone(G.cyl, WHITE), cx, y - 0.3, cz, 0, 0, 0, r * (cupLike ? 0.86 : 0.6), 0.6, r * (cupLike ? 0.86 : 0.6));
      if (!far && R() < 0.55) { plate(cx, y - 0.6, cz, r * 1.02, far); y += 0.4; if (near) for (let i = 0; i < (lowQ ? 2 : 5); i++) { const a = R() * 6.283; cherry(cx + Math.cos(a) * r * 0.78, y + 0.7, cz + Math.sin(a) * r * 0.78, 1.3 + R() * 0.8); } }
      r *= 0.86 + R() * 0.08; if (++n > 7) r = Math.max(r, 5);
    }
    // what stands on top: a teapot, a tall vase, a jar with a lid, or a cup with a tree in it
    const q = R();
    if (q < 0.36) teapot(cx, y, cz, r * 0.86, r * 1.35, near, far);
    else if (q < 0.62) { piece(VASE, cx, y, cz, r * 0.8, Math.max(16, r * 2.6), near, far); if (!far) { const h = Math.max(16, r * 2.6); ringGold(cx, y + h, cz, r * 0.44); if (near) for (let i = 0; i < 4; i++) { const a = i * 1.6 + R(); put(gloss, tone(tube([[0, 0, 0], [Math.cos(a) * 1.2, 3, Math.sin(a) * 1.2], [Math.cos(a) * 3, 5.5 + R() * 2, Math.sin(a) * 3]], 0.18, 0.08, 5, 5), 0x5a3a3a), cx, y + h - 1.5, cz); put(leaves, tone(G.ballLo, pick(PINK)), cx + Math.cos(a) * 3, y + h + 4.6, cz + Math.sin(a) * 3, 0, R() * 6, 0, 1.7, 1.3, 1.7); } } }
    else if (q < 0.8) { const h = r * 1.5, f = piece(JAR, cx, y, cz, r * 0.88, h, near, far); lid(cx, y + h, cz, r * 0.52, f); }
    else { const h = r * 1.25; piece(CUP, cx, y, cz, r * 0.86, h, near, far); if (!far) ringGold(cx, y + h, cz, r * 0.84); ear(cx, y, cz, R() * 6.283, r * 0.84, h, WHITE); put(gloss, tone(G.cyl, 0x6a8a3a), cx, y + h * 0.9, cz, 0, 0, 0, r * 0.76, 0.5, r * 0.76); cherry(cx, y + h * 0.9, cz, r * 0.62); }
  };
  // A cake stand under the route: a pond of tea with cherry trees round it, and a cup turned into a pavilion.
  const terrace = (cx, cz, hx, hz, top) => {
    mid = false; const r = Math.min(hx, hz), h = top - base, tea = pick([0xc8742a, 0x9fb84a, 0xb84a3a]);
    put(lists[fac()], latheGeo([[r * 0.7, 0], [r * 0.5, h * 0.12], [r * 0.3, h * 0.45], [r * 0.32, h * 0.7], [r * 0.5, h - 6], [r * 0.86, h - 1.6]], base, SEG), cx, 0, cz);
    put(gloss, tone(latheGeo([[r * 0.8, -1.8], [r * 1.0, -0.3], [r * 1.04, 0.7], [r * 0.99, 0.75], [r * 0.95, 0.1], [r * 0.66, 0], [r * 0.62, -0.25], [0, -0.25]], 0, lowQ ? 18 : 34), WHITE), cx, top, cz);
    ringGold(cx, top + 0.74, cz, r * 1.01, 0.34); put(gloss, tone(G.torus, COBALT), cx, top + 0.03, cz, 0, 0, 0, r * 0.88, 2.2, r * 0.88);
    put(gloss, tone(G.cyl, tea), cx, top - 0.15, cz, 0, 0, 0, r * 0.625, 0.1, r * 0.625); ringGold(cx, top + 0.02, cz, r * 0.645, 0.2);
    const n = lowQ ? 4 : 8, a0 = R() * 6; for (let i = 0; i < n; i++) { if (R() < 0.2) continue; const a = a0 + i / n * 6.283; cherry(cx + Math.cos(a) * r * 0.79, top, cz + Math.sin(a) * r * 0.79, 1.2 + R() * 0.9); }
    const q = R(); if (q < 0.35) teapot(cx, top - 0.2, cz, r * 0.34, r * 0.46, true, false);
    else if (q < 0.7) { const f = fac(); put(lists[f], latheGeo([...scaleP(CUP, r * 0.34, r * 0.5)].map(([a, y]) => [a, r * 0.5 - y]).reverse().slice(2), top - 0.1, SEG), cx, 0, cz); put(gloss, tone(G.cyl, WHITE), cx, top + r * 0.5 - 0.3, cz, 0, 0, 0, r * 0.19, 0.4, r * 0.19); for (let i = 0; i < 5; i++) { const a = i * 1.2566; put(metals, tone(G.box, 0xffcf80), cx + Math.sin(a) * r * 0.31, top + r * 0.13, cz + Math.cos(a) * r * 0.31, 0, a, 0, r * 0.12, r * 0.2, 0.3); } }
    else for (let i = 0; i < 3; i++) { const a = i * 2.1; put(gloss, tone(G.box, 0xfdfaf2), cx + Math.cos(a) * r * 0.2, top + 0.4, cz + Math.sin(a) * r * 0.2, 0.3 * i, a, 0.2, 2.4, 2.4, 2.4); } // sugar lumps
    void ground;
  };
  // Piers: cups stacked right up to the walkway.
  const pier = (x, z, w, top, yaw) => {
    const prof = [], H = top - base, n = Math.max(1, Math.round(H / (w * 3))), h = H / n; for (let i = 0; i < n; i++) for (const [a, y] of (lowQ ? [CUP[0], CUP[3], CUP[5], CUP[7]] : CUP.slice(0, 8))) prof.push([a * w * 0.86, i * h + y * h * 0.985]);
    put(lists[pick([0, 1, 2, 3])], latheGeo(prof, base, lowQ ? 10 : 18), x, 0, z);
    for (let i = 1; i <= Math.min(n, 5); i++) ringGold(x, base + H - (i - 1) * h - 0.1, z, w * 0.86, 0.2);
    if (!lowQ) for (let i = 0; i < 3; i++) ear(x, base + H - (i + 1) * h, z, yaw + i * 2.2 + 1, w * 0.86, h, WHITE);
  };
  // A bridge is a giant spoon laid across.
  const bridge = (x, y, z, a, len) => { put(gloss, tone(G.box, WHITE), x, y, z, 0, a, 0, 2.6, 0.7, len); put(metals, tone(G.box, GOLD), x, y + 0.4, z, 0, a, 0, 1.2, 0.12, len * 0.94); put(gloss, tone(G.sphere, WHITE), x + Math.sin(a) * len * 0.5, y - 0.4, z + Math.cos(a) * len * 0.5, 0, a, 0, 3.4, 1.3, 5); };
  // Cars: a cup on a saucer with small jets under it.
  const cupG = (r, h, segs = 11) => latheGeo(scaleP(CUP, r, h), 0, segs);
  const car = () => {
    const cobaltBand = (g, y0, y1) => { const q = tone(g, 0xffffff), p = q.attributes.position, k = q.attributes.color; for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; if (y > y0 && y < y1) for (let j = 0; j < 3; j++) k.setXYZ(i + j, 0.1, 0.18, 0.55); } return q; };
    const cup = cupG(1.45, 1.9); cup.translate(0, 0.25, 0); const saucer = latheGeo([[0.6, -0.3], [1.6, -0.1], [2.7, 0.3], [2.75, 0.42], [2.5, 0.36], [1.4, 0.12]], 0, 14);
    const tea = new THREE.CylinderGeometry(1.26, 1.26, 0.06, 11).translate(0, 1.95, 0), h = tube([[0, 1.85, -1.3], [0, 1.9, -2.1], [0, 1.2, -2.3], [0, 0.75, -1.15]], 0.15, 0.13, 6, 4);
    const jet = (a) => new THREE.CylinderGeometry(0.22, 0.34, 0.5, 6, 1, true).translate(Math.sin(a) * 1.1, -0.4, Math.cos(a) * 1.1);
    const paint = [cobaltBand(cup, 1.05, 1.9), cobaltBand(saucer, 0.28, 0.5), tone(tea, 0x9a4a1a), tone(h, 0xffffff), ...[0, 2.1, 4.2].map((a) => tone(jet(a), 0xc89a3c))];
    const fl = (a) => new THREE.ConeGeometry(0.2, 0.9, 7).rotateX(Math.PI).translate(Math.sin(a) * 1.1, -1.05, Math.cos(a) * 1.1);
    return { body: mergeGeometries(paint), lights: mergeGeometries([0, 2.1, 4.2].map((a) => tone(fl(a), 0x9fe0ff))), rough: 0.2, metal: 0.05 };
  };
  const trainCar = (k) => { // a teapot pulls a row of cups
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: c.facs[k % 2 ? 0 : 3].map, roughness: 0.2 }), au = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.3 }), wh = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.2 });
    const add = (geo, mm, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mm); q.position.set(0, y, z); g.add(q); };
    if (k === 4) { add(latheGeo(scaleP(TEAPOT, 2.4, 3.2), 0, 18), m, -1.4); add(new THREE.SphereGeometry(0.45, 10, 8), au, 2.2); add(tube([[0, 0, 1.8], [0, 0.4, 3], [0, 1.6, 3.3], [0, 2.3, 4]], 0.55, 0.25, 8, 8), wh, -1.2); }
    else { add(cupG(2.1, 2.9, 18), m, -1.4); add(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x9a4a1a, roughness: 0.1 }), 1.2); }
    add(new THREE.CylinderGeometry(2.6, 1.8, 0.4, 18), wh, -1.6); add(new THREE.BoxGeometry(0.4, 0.4, 6), au, -1.7, 4);
    return g;
  };
  return { tower, terrace, pier, bridge, car, trainCar, gap: 9, carColors: [0xffffff, 0xf4e8d8, 0xf6c4d0, 0xc8e4d8, 0xd4def8], metal: GOLD, update() {} };
}

// ---------- radio ----------
function radioFacades(seed) {
  const AMB = '#ffb648', CRE = '#ffe7b0', RED = '#ff5a34', TEA = '#58e0c8';
  const rr = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r), disc = (x, y, r) => (g) => g.arc(x, y, r, 0, 7);
  const fill = (g, p, c) => { g.fillStyle = c; g.beginPath(); p(g); g.fill(); };
  const line = (g, w, c, pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  const knob = (g, x, y, r, c, a) => { fill(g, disc(x + 3, y + 5, r), 'rgba(0,0,0,0.35)'); fill(g, disc(x, y, r), c); fill(g, disc(x, y, r * 0.72), shade(c, 0.1)); line(g, 4, '#2a2018', [[x, y], [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8]]); };
  const wood = (g, R, base) => { g.fillStyle = base; g.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { const x = R() * S, w = 1 + R() * 5, k = R() * 6; g.strokeStyle = R() < 0.5 ? 'rgba(40,14,4,0.16)' : 'rgba(255,190,120,0.12)'; g.lineWidth = w; for (const o of [-S, 0, S]) { g.beginPath(); for (let y = 0; y <= S; y += 32) g[y ? 'lineTo' : 'moveTo'](x + o + Math.sin(y / S * 6.283 + k) * 7, y); g.stroke(); } } };
  return [
    (g, R, lit) => { // an amplifier: two meters, a row of knobs, a row of lamp windows
      g.fillStyle = '#285058'; g.fillRect(0, 0, S, S); for (const y of [0, 256]) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, y, S, 5); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + 251, S, 5); }
      for (const x of [22, 278]) { fill(g, rr(x - 8, 26, 226, 142, 14), '#c88a4a'); fill(g, rr(x, 34, 210, 126, 8), '#181410'); lit(rr(x + 6, 40, 198, 114, 6), CRE); g.strokeStyle = '#5a2a14'; g.lineWidth = 5; g.beginPath(); g.arc(x + 105, 176, 106, -2.5, -0.64); g.stroke(); g.strokeStyle = '#d8402a'; g.lineWidth = 11; g.beginPath(); g.arc(x + 105, 176, 104, -1.12, -0.64); g.stroke(); for (let i = 0; i < 9; i++) { const a = -2.5 + i * 0.2325; line(g, 4, '#5a2a14', [[x + 105 + Math.cos(a) * 92, 176 + Math.sin(a) * 92], [x + 105 + Math.cos(a) * 106, 176 + Math.sin(a) * 106]]); } const a = -2.0 + R() * 1.0; line(g, 5, '#1c1410', [[x + 105, 152], [x + 105 + Math.cos(a) * 88, 176 + Math.sin(a) * 88]]); }
      for (let i = 0; i < 8; i++) knob(g, i * 64 + 32, 212, 20, i % 3 ? '#e8d4a8' : '#c88a4a', R() * 6); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const x = i * 64 + 14, y = 278 + r * 76; fill(g, rr(x - 4, y - 4, 44, 60, 8), '#16282c'); if (R() < 0.7) lit(rr(x, y, 36, 52, 6), [AMB, CRE, TEA][Math.floor(R() * R() * 3)]); } },
    (g, R, lit) => { // woven cloth behind cream slats
      g.fillStyle = '#8a5230'; g.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? 'rgba(255,214,150,0.22)' : 'rgba(40,12,0,0.22)'; g.fillRect(x, y, 7, 7); }
      for (let x = 0; x < S; x += 64) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 20, 0, 6, S); g.fillStyle = '#ecdcb6'; g.fillRect(x, 0, 20, S); g.fillStyle = '#fff4d8'; g.fillRect(x, 0, 5, S); } for (const y of [0, 256]) { g.fillStyle = '#ecdcb6'; g.fillRect(0, y, S, 34); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 34, S, 6); g.fillStyle = '#c88a4a'; g.fillRect(0, y + 13, S, 7); } for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) if (R() < 0.6) lit(rr(i * 64 + 30, r * 256 + 80 + Math.floor(R() * 2) * 80, 26, 56, 5), AMB); },
    (g, R, lit) => { // an equaliser: columns of small lamps
      g.fillStyle = '#20303c'; g.fillRect(0, 0, S, S); for (let c = 0; c < 8; c++) { const x = c * 64 + 10, n = 4 + Math.floor(R() * 11); fill(g, rr(x - 5, 14, 54, 484, 8), '#141c24'); for (let i = 0; i < 16; i++) { const y = 470 - i * 29, col = i > 12 ? RED : i > 8 ? AMB : TEA; if (i < n) lit(rr(x, y, 44, 20, 4), col); else fill(g, rr(x, y, 44, 20, 4), '#26343e'); } } },
    (g, R, lit) => { // walnut with brass lines and rows of windows
      wood(g, R, '#99552e'); for (let r = 0; r < 4; r++) { const y = r * 128; g.fillStyle = '#e0b060'; g.fillRect(0, y, S, 9); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 9, S, 5); for (let c = 0; c < 8; c++) { if (c % 4 === 3) continue; const x = c * 64 + 16; fill(g, rr(x - 5, y + 35, 42, 70, 21), '#e0b060'); if (R() < 0.65) lit(rr(x, y + 40, 32, 60, 16), R() < 0.8 ? AMB : CRE); else fill(g, rr(x, y + 40, 32, 60, 16), '#2c1a14'); } } },
    (g, R, lit) => { // ribbed bakelite with thin lamp slits
      g.fillStyle = '#4a2c28'; g.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 32) { const q = g.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, 'rgba(0,0,0,0.45)'); q.addColorStop(0.4, 'rgba(255,190,150,0.22)'); q.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = q; g.fillRect(x, 0, 32, S); } for (const y of [40, 296]) { g.fillStyle = '#c88a4a'; g.fillRect(0, y - 20, S, 10); for (let i = 0; i < 16; i++) if (R() < 0.6) lit(rr(i * 32 + 10, y + 14, 12, 90, 5), i % 5 ? AMB : RED); } },
    (g, R, lit) => { // a tuning dial wrapped round the house
      g.fillStyle = '#e6d5ae'; g.fillRect(0, 0, S, S); for (const y of [0, 256]) { g.fillStyle = '#3f8c88'; g.fillRect(0, y, S, 44); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 44, S, 6); fill(g, rr(0, y + 78, S, 110, 0), '#6a3a20'); lit(rr(0, y + 86, S, 94, 0), '#ffd88a'); for (let i = 0; i < 64; i++) line(g, i % 8 ? 2 : 5, '#5a2a14', [[i * 8 + 4, y + 96], [i * 8 + 4, y + (i % 8 ? 112 : 130)]]); line(g, 3, '#5a2a14', [[0, y + 140], [S, y + 140]]); for (let i = 0; i < 32; i++) if (i % 3) line(g, 5, '#5a2a14', [[i * 16 + 4, y + 158], [i * 16 + 10, y + 158]]); const nx = 60 + R() * 380; line(g, 7, '#e8321c', [[nx, y + 88], [nx, y + 178]]); for (let i = 0; i < 4; i++) knob(g, i * 128 + 64, y + 222, 22, '#b06a34', R() * 6); } },
  ].map((d, k) => picture(d, seed + k * 7));
}

export function radio(c) {
  const { put, tone, lists, gloss, metals, glows, glass, R, pick, lowQ, SEG, base, b, G } = c, COP = 0xd08a4c, DARK = 0x2c2220, CREAM = 0xecdcb6, TEAL = 0x3f8c88, WAL = 0x99552e;
  const cones = [], bars = [], heat = [0xff8a2a, 0xffa440, 0xff6a2a, 0x3fd8d0];
  let mid = false;
  const ring = (x, y, z, r, t, col = COP) => put(metals, tone(mid ? G.torusLo : G.torus, col), x, y, z, 0, 0, 0, r, t / 0.06, r);
  // A vacuum tube: glass around glowing wires, on a bakelite foot.
  const valve = (x, y, z, r, h, far) => {
    const hot = pick(heat), segs = far ? 10 : SEG;
    put(metals, tone(G.cyl, DARK), x, y + h * 0.03, z, 0, 0, 0, r * 0.98, h * 0.06, r * 0.98);
    if (!far) for (const k of [0.16, 0.82]) put(gloss, tone(G.cyl, 0xd8cdb8), x, y + h * k, z, 0, 0, 0, r * 0.66, h * 0.015, r * 0.66);
    put(metals, tone(latheGeo([[r * 0.42, 0], [r * 0.42, h * 0.26], [r * 0.36, h * 0.28], [r * 0.36, h * 0.3]], 0, segs), 0x5a565c), x, y + h * 0.2, z);
    put(glows, tone(G.cylLo, hot), x, y + h * 0.5, z, 0, 0, 0, r * 0.27, h * 0.58, r * 0.27);
    if (!far) { for (let i = 0; i < 6; i++) { const a = i * 1.047; put(i % 2 ? glows : metals, tone(G.cylLo, i % 2 ? hot : 0xb8b0a8), x + Math.sin(a) * r * 0.48, y + h * 0.5, z + Math.cos(a) * r * 0.48, 0, 0, 0, r * 0.045, h * 0.64, r * 0.045); } for (let i = 0; i < 5; i++) ring(x, y + h * (0.5 + i * 0.065), z, r * 0.36, r * 0.05, 0xc8c0b8); }
    const env = [[0.86, 0.02], [0.92, 0.1], [0.94, 0.4], [0.92, 0.66], [0.8, 0.8], [0.52, 0.92], [0.2, 0.985], [0, 1.0]].map(([a, v]) => [a * r, v * h]);
    put(glass, tone(latheGeo(env, 0, far ? 10 : segs), 0xffe2c0), x, y, z);
    put(metals, tone(latheGeo([[0.5, 0.925], [0.3, 0.968], [0, 0.99]].map(([a, v]) => [a * r, v * h]), 0, segs), 0xe8ecf0), x, y, z); // the silver spot at the top
    put(metals, tone(G.sphere, 0xd8d0c8), x, y + h, z, 0, 0, 0, r * 0.1, r * 0.16, r * 0.1);
  };
  const tubeTower = (cx, cz, hx, hz, y0, top, near, far) => {
    const r = Math.min(hx, hz) * 0.92, h = Math.min((top - y0) * 0.55, r * 3.6), fy = top - h; let y = y0;
    put(lists[4], latheGeo([[r, 0], [r, fy - y0 - 6], [r * 1.05, fy - y0 - 5], [r * 1.05, fy - y0 - 1], [r * 0.98, fy - y0]], y, far ? 12 : SEG + 4), cx, 0, cz);
    for (const k of [0, 7, 14, 40]) if (fy - k > y0) ring(cx, fy - k, cz, r * 1.03, 0.7);
    put(metals, tone(G.cyl, 0x3a2c28), cx, fy, cz, 0, 0, 0, r * 0.98, 0.6, r * 0.98); valve(cx, fy, cz, r * 0.94, h, far || (mid && lowQ));
  };
  // A speaker cone in a wall. The middle moves with the beat.
  const cone = (x, y, z, yaw, r) => { put(gloss, tone(new THREE.LatheGeometry([[1.1, 0.0], [1.12, 0.2], [1.06, 0.36], [0.96, 0.36], [0.95, 0.0]].map(([a, v]) => new THREE.Vector2(a, v)), mid ? 12 : 20).rotateX(Math.PI / 2), COP), x, y, z, 0, yaw, 0, r, r, r); cones.push({ x, y, z, yaw, r, far: mid }); };
  const boxAt = (cx, cz, hx, hz, y, h, f, trim) => { const k = Math.min(hx, hz) * 0.1; put(lists[f], prismGeo(chamfer(hx * 0.96, hz * 0.96, k), y, h), cx, 0, cz); for (const e of [y + 0.6, y + h - 0.6]) put(gloss, tone(prismGeo(chamfer(hx, hz, k), -0.6, 1.2), trim), cx, e, cz); put(gloss, tone(G.box, trim), cx, y + h - 0.2, cz, 0, 0, 0, hx * 1.86, 0.6, hz * 1.86); };
  const speakerTower = (cx, cz, hx, hz, y0, top, near, far) => {
    let y = y0, wx = hx, wz = hz; while (y < top - 5) {
      const h = Math.min(top - y, 17 + R() * 12), f = pick([3, 3, 1, 0]), trim = pick([CREAM, WAL, TEAL, COP]), big = Math.min(wx, wz, h * 0.42) * 0.74; boxAt(cx, cz, wx, wz, y, h, f, trim);
      if (h > 10 && (!far || R() < 0.5)) for (let s = 0; s < (far ? 2 : 4); s++) { const a = s * Math.PI / 2, o = (s % 2 ? wx : wz) * 0.97, sx = Math.sin(a), sz = Math.cos(a); if (R() < (mid ? 0.45 : 0.2)) continue; if (h > 23 && !far) { cone(cx + sx * o, y + h * 0.36, cz + sz * o, a, big * 0.95); cone(cx + sx * o, y + h * 0.78, cz + sz * o, a, big * 0.42); } else cone(cx + sx * o, y + h * 0.5, cz + sz * o, a, big * 0.95); }
      y += h; const s = 0.86 + R() * 0.14; wx *= s; wz *= s;
    }
    if (!far) { if (R() < 0.5) valveRow(cx, y, cz, wx, near); else aerial(cx, y, cz, wx); }
  };
  const valveRow = (cx, y, cz, w, near) => { for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; valve(cx + sx * w * 0.42, y + 0.1, cz + sz * w * 0.42, w * 0.26, w * (0.75 + R() * 0.35), !near || lowQ); } };
  const aerial = (cx, y, cz, w) => { let p = new THREE.Vector3(cx + w * 0.6, y, cz - w * 0.6); const d = new THREE.Vector3((R() - 0.5) * 0.7, 1, (R() - 0.5) * 0.7).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); for (let i = 0; i < 4; i++) { const l = 9 - i, g = new THREE.CylinderGeometry(0.34 - i * 0.07, 0.34 - i * 0.07, l, 6).translate(0, l / 2, 0).applyQuaternion(q); put(metals, tone(g, 0xd8d8dc), p.x, p.y, p.z); p.addScaledVector(d, l); } put(metals, tone(G.sphere, 0xe04a30), p.x, p.y, p.z, 0, 0, 0, 0.7, 0.7, 0.7); };
  const ampTower = (cx, cz, hx, hz, y0, top, near, far) => {
    boxAt(cx, cz, hx, hz, y0, top - y0, pick([0, 0, 2]), pick([CREAM, COP])); const w = Math.min(hx, hz);
    if (!far && R() < 0.5) valveRow(cx, top, cz, w, near);
    else { const n = far ? 4 : 7; for (let i = 0; i < n; i++) bars.push({ x: cx + (i / (n - 1) - 0.5) * w * 1.6, y: top + 0.2, z: cz, w: w * 1.1 / n, h: 9 + R() * 12, p: R() * 6, c: [0x58e0c8, 0xffb648, 0xff5a34][Math.min(2, Math.floor(Math.abs(i / (n - 1) - 0.5) * 5))] }); }
  };
  const radioTower = (cx, cz, hx, hz, y0, top, near, far) => {
    const f = pick([1, 5, 3]), r = hx * 0.96, h = top - y0 - r; if (h < 10) return ampTower(cx, cz, hx, hz, y0, top, near, far); boxAt(cx, cz, hx, hz, y0, h, f, pick([CREAM, WAL, TEAL]));
    const col = f === 1 ? CREAM : f === 5 ? TEAL : WAL; put(gloss, tone(new THREE.CylinderGeometry(r, r, hz * 1.9, far ? 14 : 26, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), col), cx, y0 + h, cz);
    for (const s of [-1, 1]) { const z = cz + s * hz * 0.955, y = y0 + h + r * 0.4; put(glows, tone(new THREE.CircleGeometry(1, far ? 14 : 26).rotateY(s < 0 ? Math.PI : 0), 0xd89a50), cx, y, z, 0, 0, 0, r * 0.42, r * 0.42, 1); if (far) continue; put(metals, tone(new THREE.TorusGeometry(1, 0.08, 6, 26), COP), cx, y, z, 0, 0, 0, r * 0.44, r * 0.44, 2); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; put(metals, tone(G.box, 0x4a2414), cx + Math.sin(a) * r * 0.34, y + Math.cos(a) * r * 0.34, z + s * 0.08, 0, 0, -a, 0.25, r * 0.09, 0.1); } put(metals, tone(G.box, 0xc83018), cx, y, z + s * 0.14, 0, 0, R() * 6, 0.3, r * 0.6, 0.12); }
    if (!far) aerial(cx, y0 + h + r * 0.75, cz, hx * 0.8);
  };
  const tower = (...a) => { mid = !a[6]; const q = R(); (q < 0.4 ? tubeTower : q < 0.68 ? speakerTower : q < 0.84 ? ampTower : radioTower)(...a); };
  // A record player for a roof: the record really turns.
  const recordGeo = (() => { const pos = [], col = [], rs = [0.03, 0.12, 0.3, 0.34, 0.5, 0.52, 0.72, 0.74, 0.95, 1.0], n = 40; for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < n; j++) { const a = j / n * 6.283, e = (j + 1) / n * 6.283, p = (r, q) => [Math.cos(q) * r, Math.sin(q) * r, 0]; pos.push(...p(rs[i], a), ...p(rs[i + 1], a), ...p(rs[i + 1], e), ...p(rs[i], a), ...p(rs[i + 1], e), ...p(rs[i], e)); const shine = Math.pow(Math.max(0, Math.cos((a - 0.4) * 2)), 14) * 0.22, k = i < 1 ? [0.9, 0.9, 0.9] : i < 2 ? (j % 20 < 10 ? [1, 1, 1] : [0.95, 0.86, 0.66]) : [1, 1, 1].map(() => (i % 2 ? 0.05 : 0.085) + shine); for (let v = 0; v < 6; v++) col.push(i < 2 ? k[0] : -1, k[1], k[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col.map((v, i) => (v === -1 ? col[i + 1] : v)), 3)); g.computeVertexNormals(); return g; })();
  const records = new Turners(b.scene, recordGeo, cheapen(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 }))); b.live.push(records);
  const label = (() => { const l = new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24).rotateX(Math.PI / 2).toNonIndexed(); l.deleteAttribute('uv'); return tone(l, 0xffffff); })(), labels = new Turners(b.scene, label, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); b.live.push(labels);
  const terrace = (cx, cz, hx, hz, top) => {
    boxAt(cx, cz, hx, hz, base, top - base, pick([3, 1, 0]), pick([WAL, CREAM, TEAL])); const r = Math.min(hx, hz) * 0.8, x = cx - hx * 0.1;
    put(metals, tone(G.cyl, 0xb8b4b0), x, top + 0.5, cz, 0, 0, 0, r * 1.03, 0.8, r * 1.03); records.add(xf([x, top + 0.98, cz], [-Math.PI / 2, 0, 0], r), 1.2, 0xffffff); labels.add(xf([x, top + 1.02, cz], [-Math.PI / 2, 0, 0], r), 1.2, pick([0xe0583a, 0x3f9c94, 0xe8b040])); put(metals, tone(G.cylLo, 0xe8e8ec), x, top + 1.5, cz, 0, 0, 0, 0.25, 1.2, 0.25);
    const ax = cx + hx * 0.78, az = cz - hz * 0.72; put(metals, tone(G.cyl, COP), ax, top + 1.2, az, 0, 0, 0, 1.3, 2.2, 1.3); put(metals, tone(tube([[ax, top + 2.4, az], [ax - 0.5, top + 2.5, cz], [ax - 2.5, top + 1.9, cz + hz * 0.42]], 0.26, 0.2, 8), 0xe8e8ec), 0, 0, 0); put(gloss, tone(G.box, DARK), ax - 3, top + 1.6, cz + hz * 0.47, 0, 0.8, 0, 1.1, 0.8, 2.2);
    for (let i = 0; i < 3; i++) put(metals, tone(G.cyl, i ? CREAM : 0xe0583a), cx + hx * 0.8, top + 0.7, cz + hz * (0.5 + i * 0.16), 0, 0, 0, 0.8, 1, 0.8);
  };
  // Piers: copper coils between collars.
  const pier = (x, z, w, top) => {
    const H = top - base, prof = []; const n = lowQ ? 1 : Math.round(26 / 1.3); put(gloss, tone(latheGeo([[w * 0.62, 0], [w * 0.62, H - 34]], 0, 12), DARK), x, base, z); prof.push([w * 0.5, H - 34]); for (let i = 0; i < n; i++) { const y = H - 32 + i * 26 / n, d = 26 / n; if (lowQ) prof.push([w * 0.66, y], [w * 0.66, y + d]); else prof.push([w * 0.58, y], [w * 0.7, y + d * 0.3], [w * 0.7, y + d * 0.7]); } prof.push([w * 0.5, H - 5.6]);
    put(metals, tone(latheGeo(prof, 0, lowQ ? 10 : 16), COP), x, base, z); for (const k of [33, 5.6]) put(gloss, tone(G.cyl, CREAM), x, top - k, z, 0, 0, 0, w * 0.86, 1.4, w * 0.86);
    put(gloss, tone(latheGeo([[w * 0.6, 0], [w * 0.7, 2.2], [w * 1.0, 5]], 0, 16), DARK), x, top - 5, z);
  };
  // Bridges are sagging cables with brass plugs.
  const bridge = (x, y, z, a, len) => { const dx = Math.sin(a), dz = Math.cos(a); for (let i = -1; i <= 1; i++) { const ox = dz * i * 2.1, oz = -dx * i * 2.1, sag = 4 + R() * 6, L = len * 0.54; put(gloss, tone(tube([[-dx * L, 0, -dz * L], [-dx * L * 0.5, -sag * 0.75, -dz * L * 0.5], [0, -sag, 0], [dx * L * 0.5, -sag * 0.75, dz * L * 0.5], [dx * L, 0, dz * L]], 0.5, 0.5, 12), [0xe0583a, 0x3f9c94, 0xe8b040][i + 1]), x + ox, y, z + oz); for (const s of [-1, 1]) put(metals, tone(G.cyl, COP), x + ox + dx * L * s, y, z + oz + dz * L * s, Math.PI / 2, a, 0, 0.95, 3.4, 0.95); } };
  // Cars: jack plugs, gold tip first.
  const car = () => {
    const cy = (r0, r1, l, z, col) => tone(new THREE.CylinderGeometry(r1, r0, l, 9).rotateX(Math.PI / 2).translate(0, 0, z), col), au = 0xe8b050;
    const body = [cy(1.0, 1.0, 3.2, -1.2, 0xffffff), cy(0.75, 1.0, 0.5, -3.0, 0xffffff), cy(0.72, 0.62, 0.9, 0.85, 0x6a6460), cy(0.62, 0.62, 1.1, 1.8, au), cy(0.64, 0.64, 0.2, 2.45, 0x1c1614), cy(0.6, 0.6, 0.6, 2.85, au), cy(0.42, 0.62, 0.35, 3.3, au), tone(new THREE.SphereGeometry(0.6, 8, 5).scale(1, 1, 1.2).translate(0, 0, 3.75), au), tone(new THREE.SphereGeometry(0.75, 8, 5).scale(0.9, 0.8, 1.5).translate(0, 0.72, -0.6), 0x2a4a50)];
    for (const s of [-1, 1]) body.push(tone(new THREE.BoxGeometry(1.3, 0.14, 1.2).translate(s * 1.4, 0, -2), 0xece0c8)); body.push(tone(tube([[0, 0, -3.2], [0, 0.3, -4.4], [0, -0.2, -5.4], [0, 0.1, -6.6]], 0.22, 0.12, 6, 4), 0x3a302c));
    const fl = (s) => new THREE.CylinderGeometry(0.28, 0.06, 1.0, 6).rotateX(-Math.PI / 2).translate(s * 1.4, 0, -3.0); return { body: mergeGeometries(body), lights: mergeGeometries([-1, 1].map((s) => tone(fl(s), 0xffc070))), rough: 0.3, metal: 0.35 };
  };
  const trainCar = (k) => { // batteries on a rail
    const g = new THREE.Group(), M = (color, metalness = 0.1, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, metalness, roughness }), cy = (r, l, z, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 20).rotateX(Math.PI / 2), m); q.position.z = z; g.add(q); };
    cy(1.7, 6.6, -0.6, M([0x3f9c94, 0xe0583a, 0xe8b040, 0x3f9c94, 0xe0583a][k])); cy(1.72, 1.6, 2.6, M(COP, 0.7, 0.3)); cy(0.6, 0.7, 3.9, M(0xe8e4dc, 0.7, 0.3)); cy(1.74, 0.5, -2.6, M(CREAM));
    const w = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xffc878 })); w.position.set(0, 0.5, -0.6); g.add(w); return g;
  };
  let t = 0, coneMesh, barMesh; const bpm = b.biome.music.bpm, m4 = new THREE.Matrix4();
  const start = () => {
    const pts = [[0.98, 0.3], [0.9, 0.36], [0.84, 0.28], [0.6, 0.17], [0.36, 0.07], [0.32, 0.15], [0.2, 0.24], [0, 0.28]].map(([a, v]) => new THREE.Vector2(a, v)), cg = new THREE.LatheGeometry(pts, lowQ ? 11 : 16).rotateX(Math.PI / 2).toNonIndexed(); cg.deleteAttribute('uv'); cg.computeVertexNormals();
    const p = cg.attributes.position, k = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const r = (Math.hypot(p.getX(i), p.getY(i)) + Math.hypot(p.getX(i + 1), p.getY(i + 1)) + Math.hypot(p.getX(i + 2), p.getY(i + 2))) / 3; for (let j = 0; j < 9; j += 3) k.set(r < 0.33 ? [0.95, 0.74, 0.4] : r > 0.82 ? [0.04, 0.03, 0.03] : [0.16, 0.1, 0.085], i * 3 + j); } cg.setAttribute('color', new THREE.BufferAttribute(k, 3));
    coneMesh = new THREE.InstancedMesh(cg, cheapen(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })), Math.max(1, cones.length)); coneMesh.count = cones.length; coneMesh.frustumCulled = false; coneMesh.receiveShadow = true; b.scene.add(coneMesh);
    barMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), Math.max(1, bars.length)); barMesh.count = bars.length; barMesh.frustumCulled = false; bars.forEach((q, i) => barMesh.setColorAt(i, new THREE.Color(q.c).multiplyScalar(1.25))); b.scene.add(barMesh);
  };
  // Everything follows the music: lamps breathe, cones push, bars jump. Slow enough to be easy on the eyes.
  const update = (dt) => {
    if (!coneMesh) start(); t += dt; const beat = Math.exp(-3.2 * ((t * bpm / 60 / 2) % 1)), off = Math.exp(-4 * ((t * bpm / 60) % 1));
    c.facs.forEach((f) => { if (f.material.emissiveMap) setGlow(f.material, 0.5 + beat * 0.22); }); c.glowMat.color.setScalar(1.5 + beat * 0.7);
    cones.forEach((q, i) => { const o = 0.05 + off * q.r * 0.07; coneMesh.setMatrixAt(i, xf([q.x + Math.sin(q.yaw) * o, q.y, q.z + Math.cos(q.yaw) * o], [0, q.yaw, 0], q.r).multiply(m4.identity())); }); coneMesh.instanceMatrix.needsUpdate = true;
    bars.forEach((q, i) => { const v = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.7 + q.p) * Math.sin(t * 2.9 + q.p * 2.3)) + 0.3 * off * (0.5 + 0.5 * Math.sin(q.p * 9)); barMesh.setMatrixAt(i, m4.makeScale(q.w, q.h * v, q.w).setPosition(q.x, q.y, q.z)); }); barMesh.instanceMatrix.needsUpdate = true;
  };
  return { tower, terrace, pier, bridge, car, trainCar, gap: 9, carColors: [0xe0583a, 0x3f9c94, 0xe8b040, 0x3a3430, 0xf0e4c8, 0x7a4a9a], metal: COP, update };
}
export const FACADES = { porcelain: porcelainFacades, radio: radioFacades };
