// A future city around the route, for the city planets, in one of two building styles.
// 'deco': pale stone towers with sloping walls, buttresses, tall arches and brass domes, vines
// hanging from every ledge, round trees and lawns on the terraces.
// 'steel': wide round towers of brushed steel, dark blue and white bands with red lamps, and grey
// blocks with green windows, in pale blue haze.
// The blocks stand close to the route, with lower roofs and gardens under it.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { rng, clamp, mat as xf } from './util.js';
import { ball, ballLo } from './kit.js';
import { CARD } from './cards.js';

const LOT = 36;        // size of a city block, street included
const CLEAR = 5.5;     // free space between the route and any tower
const MARGIN = 170;
const TILE = 14;       // one facade texture covers 14 x 14 metres: 8 window columns, 4 storeys

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function shade(css, l) { const c = new THREE.Color(css); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); }

// Paints one facade. Returns the picture and, if something on it shines, a picture of the lights.
function facade(kind, wall, trim, glass, seed) {
  const R = rng(seed), S = 512, lights = [];
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, S, S);
    const stains = (n, a) => { for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, r = 40 + R() * 110, d = R() < 0.55; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, d ? `rgba(30,34,30,${a})` : `rgba(255,248,220,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } };
    const joints = (h) => { g.fillStyle = 'rgba(20,22,20,0.10)'; for (let y = 0; y < S; y += h) { g.fillRect(0, y, S, 2); for (let x = (y / h) % 2 ? 64 : 0; x < S; x += 128) g.fillRect(x, y, 2, h); } };
    const pane = (x, y, w, h, c) => { const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h); gr.addColorStop(0, shade(c, 0.1)); gr.addColorStop(0.5, c); gr.addColorStop(1, shade(c, -0.07)); g.fillStyle = gr; g.fillRect(x, y, w, h); };
    if (kind === 'windows') {           // stone with rows of small, dark, deep-set windows between piers
      stains(26, 0.10); joints(64);
      for (let x = 0; x < S; x += 256) { g.fillStyle = shade(wall, 0.045); g.fillRect(x - 30, 0, 60, S); g.fillRect(x + S - 30, 0, 60, S); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 30, 0, 6, S); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x - 3, 0, 6, S); }
      g.fillStyle = shade(wall, 0.05); g.fillRect(0, 0, S, 14); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 14, S, 5);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
        if (c % 4 === 0) continue; // a plain pier between each group of three
        const x = c * 64 - 14, y = r * 128 + 34;
        g.fillStyle = shade(wall, 0.09); g.fillRect(x - 4, y + 66, 34, 6);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 3, y - 4, 32, 72); pane(x, y, 26, 64, glass);
      }
    } else if (kind === 'slits') {      // plain stone with tall, thin, lit slits in pairs
      stains(26, 0.10); joints(64);
      g.fillStyle = shade(wall, 0.06); g.fillRect(0, 0, S, 26); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 26, S, 6);
      for (let c = 0; c < 4; c++) {
        const x = c * 128 + 64;
        g.fillStyle = shade(wall, -0.09); g.fillRect(x - 40, 70, 80, 390);
        g.fillStyle = shade(wall, 0.05); g.fillRect(x - 40, 70, 4, 390); g.fillRect(x - 5, 70, 10, 390);
        for (const d of [-26, 12]) { pane(x + d, 92, 14, 346, c % 2 ? glass : '#26302e'); if (c % 2) lights.push([x + d, 92, 14, 346, glass]); }
      }
    } else if (kind === 'arches') {     // two tall arches with a gilded edge, windows inside
      stains(26, 0.10); joints(64);
      const arch = (x, w, y, h) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
      for (const x0 of [0, 256]) {
        g.fillStyle = trim; arch(x0 + 38, 180, 44, 430); g.fill();
        g.fillStyle = shade(wall, -0.16); arch(x0 + 48, 160, 54, 420); g.fill();
        g.save(); arch(x0 + 48, 160, 54, 420); g.clip();
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 + 48, 40, 16, 460);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) pane(x0 + 74 + c * 42, 138 + r * 112, 26, 80, glass);
        g.restore();
      }
      g.fillStyle = shade(wall, 0.08); g.fillRect(0, 474, S, 38); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 506, S, 6);
    } else if (kind === 'steel') {      // brushed steel in big sheets, with soft upright reflections
      for (let x = 0; x < S; x++) { const v = Math.sin(x / S * 6.283 * 2) * 0.09 + Math.sin(x / S * 6.283 * 5 + 1) * 0.05 + (R() - 0.5) * 0.03; g.fillStyle = shade(wall, v); g.fillRect(x, 0, 1, S); }
      g.fillStyle = 'rgba(20,24,34,0.55)'; for (const y of [0, 256]) g.fillRect(0, y, S, 4); g.fillRect(0, 0, 4, S); g.fillRect(256, 0, 4, S);
      g.fillStyle = 'rgba(255,255,255,0.4)'; for (const y of [4, 260]) g.fillRect(0, y, S, 3);
      for (const x of [40, 216, 296, 472]) for (const y of [130, 386]) { g.fillStyle = '#4c4440'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
    } else if (kind === 'navy') {       // dark blue, ribbed, with a white band and red lamp slots
      for (let y = 0; y < S; y += 32) { g.fillStyle = shade(wall, y % 64 ? 0.03 : -0.02); g.fillRect(0, y, S, 32); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, y, S, 4); g.fillStyle = 'rgba(150,170,220,0.22)'; g.fillRect(0, y + 4, S, 2); }
      g.fillStyle = trim; g.fillRect(0, 300, S, 120); g.fillStyle = shade(trim, -0.2); g.fillRect(0, 412, S, 8);
      for (const x of [64, 192, 320, 448]) { g.fillStyle = '#171a26'; g.beginPath(); g.roundRect(x - 22, 120, 44, 112, 12); g.fill(); for (let k = 0; k < 6; k++) { g.fillStyle = glass; g.fillRect(x - 13, 131 + k * 16, 26, 10); lights.push([x - 13, 131 + k * 16, 26, 10, glass]); } }
    } else if (kind === 'green') {      // warm grey concrete, dark bands, groups of green windows
      stains(14, 0.07);
      for (const y0 of [0, 256]) {
        g.fillStyle = trim; g.fillRect(0, y0, S, 56); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, y0 + 56, S, 4);
        for (const x of [40, 296]) for (const yy of [92, 170]) { g.fillStyle = shade(wall, -0.22); g.fillRect(x - 6, y0 + yy - 6, 188, 62); for (let c = 0; c < 3; c++) for (let r = 0; r < 2; r++) pane(x + c * 60, y0 + yy + r * 26, 54, 22, R() < 0.25 ? '#20302c' : glass); }
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(238, y0 + 60, 4, 196); g.fillRect(494, y0 + 60, 4, 196);
      }
    } else {                            // 'cells': a pale frame filled with narrow plum-dark windows
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { const x = c * 64, y = r * 128; pane(x + 8, y + 10, 22, 84, R() < 0.2 ? shade(glass, 0.2) : glass); pane(x + 34, y + 10, 22, 84, R() < 0.2 ? shade(glass, 0.2) : glass); g.fillStyle = shade(wall, -0.18); g.fillRect(x, y + 102, 64, 26); g.fillStyle = shade(wall, 0.06); g.fillRect(x, y + 100, 64, 5); }
      g.fillStyle = shade(wall, -0.3); for (const x of [0, 256]) g.fillRect(x - 2, 0, 5, S);
    }
  });
  const emissive = lights.length ? canvasTex(S, S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (const [x, y, w, h, c] of lights) { g.fillStyle = c; g.fillRect(x, y, w, h); } }) : null;
  return { map, emissive };
}

// ---------- shapes with facade uvs ----------
// v follows the world height, so storeys line up; u is rounded to whole windows on each side.
function drumGeo(r0, r1, y0, h, segs) {
  const g = new THREE.CylinderGeometry(r1, r0, h, segs, 1, true).toNonIndexed();
  const uv = g.attributes.uv, p = g.attributes.position, tiles = Math.max(1, Math.round((Math.PI * (r0 + r1)) / TILE));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tiles, (y0 + h / 2 + p.getY(i)) / TILE);
  g.translate(0, y0 + h / 2, 0);
  return g;
}
// A block on an outline of corners, narrowing to k at the top.
function prismGeo(pts, k, y0, h, v0 = null) {
  const pos = [], uv = [], n = pts.length, a0 = v0 === null ? y0 / TILE : v0, a1 = a0 + h / TILE;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], w = Math.hypot(bx - ax, bz - az), u = Math.max(0.125, Math.round(w / TILE * 8) / 8);
    const A = [ax, y0, az], B = [bx, y0, bz], C = [bx * k, y0 + h, bz * k], D = [ax * k, y0 + h, az * k];
    for (const [q, s, t] of [[A, 0, a0], [C, u, a1], [B, u, a0], [A, 0, a0], [D, 0, a1], [C, u, a1]]) { pos.push(...q); uv.push(s, t); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
const rect = (hx, hz) => [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
const chamfer = (hx, hz, c) => [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];

export function buildCity(b) {
  const L = b.biome, deco = L.land.style !== 'steel', R = rng(L.seed * 31 + 7);
  const lowQ = b.quality !== 'high';
  const SEG = lowQ ? 12 : 20;
  const samples = [];
  for (const c of b.capsules) {
    const n = Math.max(1, Math.ceil(c.a.distanceTo(c.b) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      samples.push({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, y: c.a.y + (c.b.y - c.a.y) * t, hw: Math.max(c.hw, c.kind === 'rail' ? 9 : 2) });
    }
  }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of samples) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, span = Math.max(x1 - x0, z1 - z0) / 2;
  x0 -= MARGIN; z0 -= MARGIN; x1 += MARGIN; z1 += MARGIN;
  const HC = 24, hash = new Map(), key = (i, j) => i * 100003 + j;
  for (const s of samples) { const k = key(Math.floor(s.x / HC), Math.floor(s.z / HC)); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(s); }
  // Clearance from a box (centre, half sizes) to the route, and the route's height nearby.
  const clearBox = (cx, cz, hx, hz, r = 40) => {
    let d = Infinity, y = null, sx = 0, sz = 0;
    const ri = Math.ceil((r + Math.max(hx, hz)) / HC), ci = Math.floor(cx / HC), cj = Math.floor(cz / HC);
    for (let i = ci - ri; i <= ci + ri; i++) for (let j = cj - ri; j <= cj + ri; j++) {
      const l = hash.get(key(i, j)); if (!l) continue;
      for (const s of l) {
        const dx = Math.max(0, Math.abs(s.x - cx) - hx), dz = Math.max(0, Math.abs(s.z - cz) - hz);
        const e = Math.hypot(dx, dz) - s.hw;
        if (e < d) { d = e; y = s.y; sx = s.x; sz = s.z; }
      }
    }
    return [d, y, sx, sz];
  };
  let ry = 0; for (const s of samples) ry += s.y; ry /= samples.length;

  const P = deco ? {
    fac: [['windows', '#b3a688', '#b08a3c', '#23292c'], ['windows', '#87968a', '#b08a3c', '#1f2a2c'], ['slits', '#97a198', '#b08a3c', '#48a48c'], ['arches', '#bcae90', '#b8923e', '#263034'], ['arches', '#a98f78', '#b8923e', '#252a2c'], ['slits', '#7f8c94', '#b08a3c', '#48a48c']],
    ledge: [0xc2b797, 0x9aa498, 0xa9ad9c, 0xcabd9c, 0xb9a288, 0x949ea2], dome: [0x9a7a3a, 0x7f6a34, 0x4f7a6c, 0x8a5a38], gold: 0xb08c3c, metal: 0x5a5e58, glow: 0x7fd8c0,
    leaf: [0x6c8a24, 0x5c7c20, 0x7c962c, 0x4c6e20], cars: [0x8a1f24, 0x4a2a78, 0x23262e, 0xb8861e, 0x7a1a2a, 0x2f5a54],
  } : {
    fac: [['steel', '#a9b0ba', '#d8dce4', '#e8402c'], ['navy', '#2a3050', '#ced2de', '#f04a30'], ['green', '#857d74', '#2c2b32', '#3f8a66'], ['cells', '#a4a4b4', '#2c2b32', '#4a3f5a'], ['green', '#6e7078', '#24262e', '#3a7f78'], ['cells', '#8f95a4', '#24262e', '#33405c']],
    ledge: [0x5a3a34, 0x23283c, 0x2c2b32, 0x8a8c9a, 0x24262e, 0x4a5060], dome: [0x6a7484, 0x3a4054, 0xc89a2c, 0x8a94a4], gold: 0xd8a42c, metal: 0x3a4050, glow: 0x9fd8ff,
    leaf: [0x4f7a4a, 0x5a8a50, 0x446a44], cars: [0xb03a24, 0xd8a42c, 0xd8dce4, 0x3a4a8a, 0x3f8a7a, 0x23262e],
  };
  const mats = P.fac.map(([kind, w, t, g], k) => {
    const f = facade(kind, w, t, g, L.seed + k * 7), metal = kind === 'steel' ? 0.55 : kind === 'navy' ? 0.35 : 0;
    return new THREE.MeshStandardMaterial({ map: f.map, emissive: f.emissive ? 0xffffff : 0x000000, emissiveMap: f.emissive, emissiveIntensity: deco ? 0.35 : 1.3, roughness: metal ? 0.38 : 0.92, metalness: metal });
  });
  const lists = mats.map(() => []);
  const solidsL = [], metals = [], leaves = [], cards = [], lawns = [];
  const colored = (geo, color, mul = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(color).multiplyScalar(mul), src = g.attributes.color?.array;
    for (let i = 0; i < c.length; i += 3) { c[i] = col.r * (src ? src[i] : 1); c[i + 1] = col.g * (src ? src[i + 1] : 1); c[i + 2] = col.b * (src ? src[i + 2] : 1); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const tone = colored;
  const put = (list, geo, x, y, z, rx = 0, ry_ = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.clone(); g.applyMatrix4(xf([x, y, z], [rx, ry_, rz], [sx, sy, sz])); list.push(g);
  };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const G = {
    cyl: new THREE.CylinderGeometry(1, 1, 1, SEG), cylLo: new THREE.CylinderGeometry(1, 1, 1, 8), cone: new THREE.ConeGeometry(1, 1, 10), sphere: new THREE.SphereGeometry(1, 12, 8),
    dome: new THREE.SphereGeometry(1, SEG, 6, 0, Math.PI * 2, 0, Math.PI / 2), torus: new THREE.TorusGeometry(1, 0.06, 4, SEG).rotateX(Math.PI / 2),
    box: new THREE.BoxGeometry(1, 1, 1), rib: new THREE.TorusGeometry(1, 0.035, 4, 10, Math.PI / 2),
    half: new THREE.TorusGeometry(1, 0.05, 4, 14, Math.PI), disc: new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2),
    pier: (() => { const g = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.7, Math.SQRT1_2, 1, 4).toNonIndexed().rotateY(Math.PI / 4); g.computeVertexNormals(); return g; })(),
  };
  const base = b.floorY - (deco ? 6 : 70);
  const solids = [], towers = [];

  // Plants: a round tree, a hedge, a curtain of vines on a wall.
  const treeAt = (x, y, z, s) => { put(leaves, tone(lowQ ? ballLo : ball, pick(P.leaf)), x, y + s * 1.05, z, 0, R() * 6, 0, s, s * 0.95, s); put(solidsL, tone(G.cylLo, 0x7a6a50), x, y + s * 0.25, z, 0, 0, 0, s * 0.13, s * 0.7, s * 0.13); };
  const vine = (x, y, z, yaw, w, h) => { const g = CARD.vine.toNonIndexed(), c = new Float32Array(18), col = new THREE.Color(pick(P.leaf)).multiplyScalar(1.5 + R() * 0.5); for (let i = 0; i < 18; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); put(cards, g, x, y, z, 0.03, yaw, 0, w, h, 1); };
  // Vines and round trees along the four edges of a ledge.
  const greenLedge = (cx, cz, y, hx, hz, amount) => {
    for (let f = 0; f < 4; f++) {
      const yaw = f * Math.PI / 2, along = f % 2 ? hz : hx, out = f % 2 ? hx : hz, dx = Math.sin(yaw), dz = Math.cos(yaw), tx = Math.cos(yaw), tz = -Math.sin(yaw);
      for (let i = 0; i < Math.round(along * 0.45 * amount); i++) { const t = (R() - 0.5) * 2 * (along - 1.2), w = 2.6 + R() * 3; vine(cx + dx * (out + 0.12) + tx * t, y + 0.2, cz + dz * (out + 0.12) + tz * t, yaw, w, 3.5 + R() * 7); if (R() < 0.6) put(leaves, tone(ballLo, pick(P.leaf)), cx + dx * (out - 0.3) + tx * t, y + 0.25, cz + dz * (out - 0.3) + tz * t, 0, R() * 6, 0, w * 0.55, 0.75, 0.9); }
    }
  };

  // Domes: ribbed metal on a stone drum, with a lantern and a needle; some with horns.
  const domeTop = (cx, y, cz, r, near) => {
    const dc = pick(P.dome);
    put(solidsL, tone(G.cyl, pick(P.ledge)), cx, y + r * 0.22, cz, 0, 0, 0, r, r * 0.44, r);
    if (near && !lowQ) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; put(solidsL, tone(G.box, 0x2a3032), cx + Math.sin(a) * r, y + r * 0.22, cz + Math.cos(a) * r, 0, a, 0, r * 0.2, r * 0.3, 0.12); }
    put(metals, tone(G.cyl, P.gold), cx, y + r * 0.47, cz, 0, 0, 0, r * 1.1, r * 0.08, r * 1.1);
    put(metals, tone(G.dome, dc), cx, y + r * 0.5, cz, 0, 0, 0, r * 0.98, r * 1.05, r * 0.98);
    if (near) for (let i = 0; i < 6; i++) put(metals, tone(G.rib, P.gold), cx, y + r * 0.5, cz, 0, i / 6 * 6.283, 0, r * 1.0, r * 1.07, r * 1.0);
    put(metals, tone(G.cylLo, P.gold), cx, y + r * 1.66, cz, 0, 0, 0, r * 0.16, r * 0.3, r * 0.16);
    put(metals, tone(G.cone, 0x6a6e66), cx, y + r * 2.7, cz, 0, 0, 0, r * 0.08, r * 2, r * 0.08);
    if (R() < 0.3) for (const s of [-1, 1]) put(metals, tone(G.cone, dc), cx + s * r * 0.75, y + r * 1.45, cz, 0, 0, -s * 0.75, r * 0.08, r * 1.0, r * 0.08);
  };

  // A stone tower: steps that lean inwards, ledges, buttresses, and a dome, a peak or a garden on top.
  const stoneTower = (cx, cz, hx, hz, y0, top, near, far) => {
    const H = top - y0, nT = far ? 2 : 2 + Math.floor(R() * 3), share = [0.52, 0.27, 0.13, 0.08], sum = share.slice(0, nT).reduce((a, c) => a + c, 0);
    let y = y0, wx = hx, wz = hz, m = Math.floor(R() * mats.length); const lc = P.ledge[m];
    const gardens = R() < 0.8, arched = R() < 0.55;
    for (let t = 0; t < nT; t++) {
      const h = H * share[t] / sum, k = far ? 0.9 : t ? 0.88 + R() * 0.06 : 0.8 + R() * 0.08;
      put(lists[t && R() < 0.4 ? (m = Math.floor(R() * mats.length)) : m], prismGeo(rect(wx, wz), k, y, h), cx, 0, cz);
      y += h;
      const ex = wx * k, ez = wz * k;
      put(solidsL, tone(G.box, lc), cx, y + 0.1, cz, 0, 0, 0, ex * 2 + 1.3, 1.1, ez * 2 + 1.3);
      put(solidsL, tone(G.box, lc, 0.72), cx, y - 0.7, cz, 0, 0, 0, ex * 2 + 0.7, 0.5, ez * 2 + 0.7);
      if (!far && t === 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // corner buttresses that rise past the ledge
        const bh = h * 0.75 + 5;
        put(solidsL, tone(G.pier, lc, 0.94), cx + sx * wx * 0.93, y - bh / 2 + 4.5, cz + sz * wz * 0.93, 0, 0, 0, wx * 0.3, bh, wz * 0.3);
        put(metals, tone(G.cone, P.gold), cx + sx * wx * 0.93, y + 5.4, cz + sz * wz * 0.93, 0, 0, 0, 0.35, 2.2, 0.35);
      }
      if (!far) for (let f = 0; f < 4; f++) { // tall fins up each side, and a great arch on some
        const yaw = f * Math.PI / 2, along = f % 2 ? wz : wx, out = f % 2 ? wx : wz, dx = Math.sin(yaw), dz = Math.cos(yaw), tx = Math.cos(yaw), tz = -Math.sin(yaw), lean = Math.atan2(out * (1 - k), h), mo = out * (1 + k) / 2;
        for (const u of [-0.42, 0.42]) put(solidsL, tone(G.box, lc, 0.97), cx + dx * (mo + 0.1) + tx * along * u * (1 + k) / 2, y - h / 2 + 1.2, cz + dz * (mo + 0.1) + tz * along * u * (1 + k) / 2, -lean, yaw, 0, along * 0.13, h + 3.5, 1.5);
        if (near && t === 0 && arched && along > 7) {
          const ah = Math.min(h * 0.5, 17), aw = along * 0.3, ay = y - Math.min(h * 0.52, 20), so = out * (1 - (1 - k) * (ay - y + h) / h);
          put(solidsL, tone(G.box, 0x2c3638), cx + dx * (so + 0.05), ay, cz + dz * (so + 0.05), -lean, yaw, 0, aw * 2, ah, 0.5);
          put(solidsL, tone(G.disc, 0x2c3638), cx + dx * (so - lean * ah / 2 + 0.06), ay + ah / 2, cz + dz * (so - lean * ah / 2 + 0.06), -lean, yaw, 0, aw, aw, 0.5);
          put(metals, tone(G.half, P.gold), cx + dx * (so - lean * ah / 2 + 0.3), ay + ah / 2, cz + dz * (so - lean * ah / 2 + 0.3), -lean, yaw, 0, aw * 1.06, aw * 1.06, 4);
          for (const e of [-1, 1]) put(metals, tone(G.box, P.gold), cx + dx * (so + 0.3) + tx * e * aw * 1.06, ay, cz + dz * (so + 0.3) + tz * e * aw * 1.06, -lean, yaw, 0, 0.3, ah, 0.5);
          for (let i = -1; i <= 1; i++) put(metals, tone(G.box, 0x4f9a86, 1.2), cx + dx * (so + 0.33) + tx * i * aw * 0.55, ay - ah * 0.05, cz + dz * (so + 0.33) + tz * i * aw * 0.55, -lean, yaw, 0, aw * 0.16, ah * 0.86, 0.2);
        }
      }
      if (gardens && !far) greenLedge(cx, cz, y + 0.65, ex + 0.65, ez + 0.65, near ? (lowQ ? 0.5 : 1) : lowQ ? 0 : 0.35);
      const s = 0.62 + R() * 0.12;
      if (gardens && near && t < nT - 1) for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; if (R() < 0.7) treeAt(cx + sx * ex * (1 + s) / 2 * (0.6 + R() * 0.4), y + 0.6, cz + sz * ez * (1 + s) / 2, 1.3 + R() * 0.7); }
      if (t < nT - 1) { wx = ex * s; wz = ez * s; } else { wx = ex; wz = ez; }
    }
    const r = Math.min(wx, wz) * 0.86, q = R();
    if (q < 0.72) domeTop(cx, y + 0.6, cz, r, near || !far);
    else if (q < 0.9) { put(solidsL, tone(G.pier, lc), cx, y + r * 1.1, cz, 0, 0, 0, r * 1.7, r * 2.2, r * 1.7); put(metals, tone(G.cone, pick(P.dome)), cx, y + r * 3.2, cz, 0, 0, 0, r * 0.6, r * 2.2, r * 0.6); put(metals, tone(G.cylLo, 0x6a6e66), cx, y + r * 5, cz, 0, 0, 0, 0.12, r * 2.4, 0.12); }
    else { for (let i = 0; i < 4; i++) treeAt(cx + (R() - 0.5) * wx * 1.3, y + 0.6, cz + (R() - 0.5) * wz * 1.3, 1.6 + R()); }
  };

  // Steel: a fat round tower in bands, or a grey block with dark collars and glass tubes.
  const steelTower = (cx, cz, hx, hz, y0, top, near, far) => {
    const r = Math.min(hx, hz), q = R(), segs = far ? 12 : SEG;
    if (q < 0.45) {
      let y = y0 + (R() * 10), rr = r;
      put(lists[3], drumGeo(r * 0.96, r * 0.96, y0, y - y0 + 0.1, segs), cx, 0, cz);
      while (y < top - 4) {
        const h1 = Math.min(top - y, 12 + R() * 12);
        put(lists[0], drumGeo(rr * 0.97, rr * 0.97, y, h1, segs), cx, 0, cz);
        for (const yy of [y, y + h1]) put(metals, tone(G.cyl, 0x5e3c34), cx, yy, cz, 0, 0, 0, rr * 1.015, 1.7, rr * 1.015);
        if (!far) { // a dark ribbed shaft up the side
          const a = R() * 6.28; for (let i = -3; i <= 3; i++) put(metals, tone(G.box, i % 2 ? 0x2c3144 : 0x14161f), cx + Math.sin(a + i * 0.09) * rr * 0.99, y + h1 / 2, cz + Math.cos(a + i * 0.09) * rr * 0.99, 0, a + i * 0.09, 0, rr * 0.09, h1, i % 2 ? 0.9 : 0.5);
        }
        y += h1; if (y > top - 8) break;
        const h2 = 14; put(lists[1], drumGeo(rr * 1.0, rr * 1.0, y, Math.min(h2, top - y), segs), cx, 0, cz); y += h2;
        if (R() < 0.35) { put(metals, tone(G.cyl, 0xc6cad6), cx, y, cz, 0, 0, 0, rr * 1.06, 0.7, rr * 1.06); rr *= 0.8; }
      }
      top = Math.min(top, y);
      put(metals, tone(G.cyl, 0x2a2e3e), cx, top + 0.4, cz, 0, 0, 0, rr * 1.03, 1.2, rr * 1.03);
      if (R() < 0.5) { put(metals, tone(G.dome, pick(P.dome)), cx, top + 1, cz, 0, 0, 0, rr * 0.7, rr * 0.4, rr * 0.7); }
      else for (let i = 0; i < (far ? 2 : 6); i++) put(metals, tone(G.torus, i % 2 ? 0x6a7280 : 0x3a4050), cx, top + 1.6 + i * 1.3, cz, 0, 0, 0, rr * 0.45, 4, rr * 0.45);
      put(metals, tone(G.cylLo, 0x4a5060), cx, top + 7, cz, 0, 0, 0, 0.3, 14, 0.3);
    } else {
      const m = q < 0.75 ? (R() < 0.6 ? 2 : 4) : (R() < 0.6 ? 3 : 5), c = Math.min(hx, hz) * 0.28, parts = far ? 1 : 1 + Math.floor(R() * 2);
      for (let k = 0; k < parts; k++) {
        const s = k ? 0.62 : 1, ox = k ? (R() < 0.5 ? -1 : 1) * hx * 0.36 : 0, oz = k ? (R() < 0.5 ? -1 : 1) * hz * 0.36 : 0, tp = k ? top + 8 + R() * 16 : top;
        put(lists[m], prismGeo(chamfer(hx * s * 0.95, hz * s * 0.95, c * s), 1, y0, tp - y0), cx + ox, 0, cz + oz);
        for (let y = Math.ceil(y0 / TILE) * TILE; y < tp; y += TILE * (m === 2 || m === 4 ? 1 : 2)) { const g = prismGeo(chamfer(hx * s, hz * s, c * s), 1, y - (m === 2 || m === 4 ? 0.8 : 0.5), m === 2 || m === 4 ? 1.7 : 1.1); put(solidsL, tone(g, P.ledge[m]), cx + ox, 0, cz + oz); }
        put(metals, tone(prismGeo(chamfer(hx * s * 1.02, hz * s * 1.02, c * s), 0.9, tp, 2.4), 0x3a3e4c), cx + ox, 0, cz + oz);
        put(metals, tone(G.box, 0x4a4e5c), cx + ox, tp + 2.2, cz + oz, 0, 0, 0, hx * s * 1.6, 0.4, hz * s * 1.6);
        if (!far) { for (let i = 0; i < 3; i++) put(metals, tone(G.box, [0x6a7080, 0x3a4050, 0x8a8f9c][i]), cx + ox + (R() - 0.5) * hx * s, tp + 3.2, cz + oz + (R() - 0.5) * hz * s, 0, 0, 0, 2 + R() * 2, 2, 2 + R() * 2); put(metals, tone(G.cylLo, 0x4a5060), cx + ox, tp + 8, cz + oz, 0, 0, 0, 0.2, 12, 0.2); }
      }
      if (!far && R() < 0.6) { // a green glass tube up one corner
        const sx = R() < 0.5 ? -1 : 1, sz = R() < 0.5 ? -1 : 1, tx = cx + sx * hx * 0.93, tz = cz + sz * hz * 0.93;
        put(metals, tone(G.cyl, 0x3f8068), tx, (y0 + top - 3) / 2, tz, 0, 0, 0, 1.5, top - 3 - y0, 1.5);
        for (let y = top - 3; y > y0 + 4 && y > top - 90; y -= 4.6) put(metals, tone(G.cylLo, 0x23262e), tx, y, tz, 0, 0, 0, 1.72, 0.45, 1.72);
      }
    }
  };

  // A low roof under or beside the route: a garden terrace, or a pale plaza with a yellow rail.
  const terrace = (cx, cz, hx, hz, top) => {
    const m = deco ? 3 : 4;
    put(lists[m], prismGeo(rect(hx, hz), 1, base, top - base, -(top - base) / TILE), cx, 0, cz);
    put(solidsL, tone(G.box, P.ledge[m]), cx, top - 0.1, cz, 0, 0, 0, hx * 2 + 1.4, 1.2, hz * 2 + 1.4);
    if (deco) {
      put(lawns, tone(G.box, 0x66782c), cx, top + 0.55, cz, 0, 0, 0, hx * 2 - 1.2, 0.2, hz * 2 - 1.2);
      put(lawns, tone(G.box, 0xa08a64), cx, top + 0.6, cz, 0, 0, 0, R() < 0.5 ? 3 : hx * 2 - 1.2, 0.2, R() < 0.5 ? 3 : hz * 2 - 1.2);
      greenLedge(cx, cz, top + 0.4, hx + 0.7, hz + 0.7, lowQ ? 0.35 : 0.8);
      for (let i = 0; i < (lowQ ? 3 : 7); i++) treeAt(cx + (R() < 0.5 ? -1 : 1) * hx * (0.35 + R() * 0.5), top + 0.6, cz + (R() < 0.5 ? -1 : 1) * hz * (0.35 + R() * 0.5), 1.3 + R() * 1.1);
      if (R() < 0.45) domeTop(cx, top + 0.4, cz, 3 + R() * 1.6, true);
    } else {
      put(lawns, tone(G.box, 0xb9c8bc), cx, top + 0.55, cz, 0, 0, 0, hx * 2 - 1, 0.2, hz * 2 - 1);
      for (const [dx, dz, w, d] of [[0, hz, hx * 2, 0.35], [0, -hz, hx * 2, 0.35], [hx, 0, 0.35, hz * 2], [-hx, 0, 0.35, hz * 2]]) put(metals, tone(G.box, 0xd8a42c), cx + dx, top + 1.7, cz + dz, 0, 0, 0, w, 0.35, d);
      for (let i = 0; i < 4; i++) put(metals, tone(i % 2 ? G.cyl : G.box, [0x8a92a0, 0x2a3050, 0xb0b6c2, 0x5e3c34][i]), cx + (R() - 0.5) * hx * 1.4, top + 2, cz + (R() - 0.5) * hz * 1.4, 0, 0, 0, 1.5 + R(), 3 + R() * 2, 1.5 + R());
      if (R() < 0.5) { put(metals, tone(G.cyl, 0x2a3050), cx, top + 2.2, cz, 0, 0, 0, 4.4, 3.4, 4.4); put(metals, tone(G.dome, 0xc89a2c), cx, top + 3.9, cz, 0, 0, 0, 4, 1.8, 4); }
    }
  };
  const lowestNear = (cx, cz, hx, hz) => { let m = Infinity; for (const s of samples) if (Math.abs(s.x - cx) < hx + s.hw + 3 && Math.abs(s.z - cz) < hz + s.hw + 3) m = Math.min(m, s.y); return m; };

  for (let lz = Math.floor(z0 / LOT); lz <= Math.ceil(z1 / LOT); lz++) {
    for (let lx = Math.floor(x0 / LOT); lx <= Math.ceil(x1 / LOT); lx++) {
      const cx0 = (lx + 0.5) * LOT, cz0 = (lz + 0.5) * LOT;
      let cx = cx0, cz = cz0, hx = 11 + R() * 2.6, hz = 11 + R() * 2.6, [d, y] = clearBox(cx, cz, hx, hz);
      if (d < CLEAR + 3) {
        // The route passes over or close by: a low roof underneath, and a tower only where it fits.
        const m = lowestNear(cx, cz, 14, 14);
        if (m < Infinity && m - 15 > b.floorY + 3) terrace(cx, cz, 13.4, 13.4, m - 15 - R() * 5);
        if (d < CLEAR) {
          let ok = null;
          for (const [ox, oz] of [[0, 0], [-7, -7], [7, 7], [-7, 7], [7, -7]]) { const s = 6.2; const [e, yy] = clearBox(cx + ox, cz + oz, s, s); if (e > CLEAR && (!ok || e > ok[0])) ok = [e, yy, ox, oz]; }
          if (!ok) continue;
          [d, y] = ok; cx += ok[2]; cz += ok[3]; hx = hz = 6.2;
        }
      }
      const near = d < 34, far = d > 95;
      if (far && R() < 0.3) continue;
      const ly = y ?? ry;
      // Beside the route some buildings end below it, so there are roofs and gardens to look down on.
      let top = near ? (R() < 0.3 ? ly - 14 - R() * 10 : ly + 14 + R() * 46) : ly - 6 + R() * 85;
      if (!near && R() < 0.1) top += 55;
      if (top < base + 14) continue;
      if (near && top < ly) terrace(cx, cz, hx, hz, top);
      else (deco ? stoneTower : steelTower)(cx, cz, hx, hz, base, top, near, far);
      towers.push({ cx, cz, r: Math.max(hx, hz) + 1, top, lx, lz });
      if (near) solids.push([cx, cz, hx + 0.6, hz + 0.6, base, top]);
    }
  }

  // Bridges between neighbouring towers, away from the route.
  const byLot = new Map(towers.map((t) => [t.lx * 1000 + t.lz, t]));
  for (const t of towers) {
    if (R() > 0.2) continue;
    const alongX = R() < 0.5, n = byLot.get(alongX ? (t.lx + 1) * 1000 + t.lz : t.lx * 1000 + t.lz + 1);
    if (!n) continue;
    const by = Math.min(t.top, n.top) - 10 - R() * 18, mx = (t.cx + n.cx) / 2, mz = (t.cz + n.cz) / 2, len = LOT - 16;
    if (by < b.floorY + 12) continue;
    const [bd, byy] = clearBox(mx, mz, len / 2, len / 2);
    if (bd < 8 && byy !== null && Math.abs(byy - by) < 16) continue;
    const a = alongX ? Math.PI / 2 : 0;
    if (deco) { put(solidsL, tone(G.box, 0xaca48c), mx, by, mz, 0, a, 0, 4.4, 1.2, len); put(solidsL, tone(G.half, 0x9a9480), mx, by - len * 0.32, mz, 0, a + Math.PI / 2, 0, len * 0.42, len * 0.32, 26); for (const s of [-1, 1]) put(solidsL, tone(G.box, 0xc2b797), mx + (alongX ? 0 : s * 2.1), by + 1, mz + (alongX ? s * 2.1 : 0), 0, a, 0, 0.4, 0.9, len); }
    else { put(metals, tone(G.cyl, 0x5a6478), mx, by, mz, Math.PI / 2, a, 0, 2, len, 2); for (const s of [-0.3, 0, 0.3]) put(metals, tone(G.cyl, 0xd8a42c), mx + (alongX ? s * len : 0), by, mz + (alongX ? 0 : s * len), Math.PI / 2, a, 0, 2.2, 0.6, 2.2); }
  }

  // A skyline of giants all around, far out in the haze.
  const skyN = lowQ ? 44 : 80;
  for (let i = 0; i < skyN; i++) {
    const a = (i / skyN) * Math.PI * 2 + R() * 0.08, dist = span + MARGIN + 50 + R() * 230, r = 13 + R() * 17;
    (deco ? stoneTower : steelTower)(cxm + Math.cos(a) * dist, czm + Math.sin(a) * dist, r, r * (0.8 + R() * 0.3), base, ry + 30 + R() * 170, false, true);
  }

  // Under the walkways: stone piers with a ledge, or round steel columns with gold collars.
  for (const a of b.areas) {
    if (a.kind === 'ramp' || (!a.round && a.hz < 3)) continue;
    const f = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw));
    for (const dz of !a.round && a.hz > 9 ? [-a.hz * 0.55, a.hz * 0.55] : [0]) {
      const px = a.cx + f.x * dz, pz = a.cz + f.z * dz, w = Math.min(a.hx, a.round ? a.hx * 0.9 : 3.4);
      if (samples.some((s) => s.y < a.y - 3 && Math.hypot(s.x - px, s.z - pz) < s.hw + w + 1)) continue;
      const top = a.y - 1.3, len = top - base;
      if (deco) {
        put(lists[2], prismGeo(rect(w * 0.86, w * 0.86), 0.8, base, len, -len / TILE), px, 0, pz, 0, a.yaw, 0);
        put(solidsL, tone(G.box, 0xc2b797), px, top - 0.4, pz, 0, a.yaw, 0, w * 1.9, 0.9, w * 1.9); put(solidsL, tone(G.box, 0x9a9480), px, top - 1.2, pz, 0, a.yaw, 0, w * 1.6, 0.8, w * 1.6);
        if (!lowQ) for (let i = 0; i < 4; i++) { const yw = a.yaw + i * Math.PI / 2; if (R() < 0.7) vine(px + Math.sin(yw) * w * 0.97, top - 0.3, pz + Math.cos(yw) * w * 0.97, yw, w * (0.8 + R() * 0.6), 4 + R() * 6); }
      } else {
        put(lists[0], drumGeo(w * 0.6, w * 0.6, base, len, 16), px, 0, pz);
        put(metals, tone(G.cone, 0x3a4050), px, top - 1.6, pz, Math.PI, 0, 0, w * 1.05, 3.2, w * 1.05);
        for (const k of [5, 6.6, 8.2]) put(metals, tone(G.cylLo, P.gold), px, top - k, pz, 0, 0, 0, w * 0.7, 0.9, w * 0.7);
      }
    }
  }

  const group = new THREE.Group();
  const addMerged = (list, m, shadow = true) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), m); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh);
  };
  lists.forEach((l, k) => addMerged(l, mats[k]));
  addMerged(solidsL, deco ? b.mats.stone : b.mats.std);
  addMerged(metals, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.42 }));
  addMerged(leaves, b.mats.leaf);
  addMerged(lawns, b.mats.path);
  addMerged(cards, b.mats.card);
  b.scene.add(group);
  for (const s of solids) b.world.box(s[0], s[1], s[2], s[3], 0, s[4], s[5], { tower: true });

  // Flying traffic along the streets between the blocks, at a few heights, kept away from the route.
  const laneClear = (ax, az, bx, bz, y, room = 7) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (let k = -1; k <= 1; k++) for (let m2 = -1; m2 <= 1; m2++) for (const s of hash.get(key(Math.floor(x / HC) + k, Math.floor(z / HC) + m2)) || []) {
        if (Math.hypot(s.x - x, s.z - z) < s.hw + room && Math.abs(s.y - y) < 8) return false;
      }
    }
    return true;
  };
  const lanes = [];
  const count = lowQ ? 30 : 60;
  for (let tries = 0; lanes.length < count && tries < count * 8; tries++) {
    const alongX = R() < 0.5;
    // half the lanes run close to the route's height, so the traffic is seen up close
    const y = R() < 0.5 ? ry + (R() - 0.5) * 24 : ry + (R() - 0.4) * 70;
    if (alongX) { const z = Math.round((z0 + R() * (z1 - z0)) / LOT) * LOT; if (laneClear(x0, z, x1, z, y)) lanes.push({ a: new THREE.Vector3(x0, y, z), d: new THREE.Vector3(1, 0, 0), len: x1 - x0 }); }
    else { const x = Math.round((x0 + R() * (x1 - x0)) / LOT) * LOT; if (laneClear(x, z0, x, z1, y)) lanes.push({ a: new THREE.Vector3(x, y, z0), d: new THREE.Vector3(0, 0, 1), len: z1 - z0 }); }
  }
  // Long, torpedo-shaped cars with fins, a small canopy and two engines.
  const bodyG = new THREE.SphereGeometry(1, 10, 6).scale(1.05, 0.72, 3.4), canopy = new THREE.SphereGeometry(0.62, 8, 5).scale(0.9, 0.7, 1.5).translate(0, 0.5, 0.7);
  const pod = (s) => new THREE.CylinderGeometry(0.42, 0.3, 2.4, 7).rotateX(Math.PI / 2).translate(s * 1.25, -0.1, -1.6);
  const carGeo = mergeGeometries([colored(bodyG, 0xffffff), colored(canopy, 0x3a4a54), colored(pod(-1), 0x8a8a88), colored(pod(1), 0x8a8a88),
    colored(new THREE.BoxGeometry(3.6, 0.12, 1.1).translate(0, -0.05, -1.5), 0xb8b0a0), colored(new THREE.BoxGeometry(0.12, 1.3, 1.1).translate(0, 0.75, -2.5), 0xffffff)]);
  const flame = (s) => new THREE.CylinderGeometry(0.3, 0.05, 0.9, 6).rotateX(-Math.PI / 2).translate(s * 1.25, -0.1, -3.2);
  const lightGeo = mergeGeometries([colored(flame(-1), 0xffd8a0), colored(flame(1), 0xffd8a0)]);
  const cars = [];
  for (const lane of lanes) {
    const n = Math.round(lane.len / (lowQ ? 100 : 80) * (0.7 + R() * 0.6));
    for (let i = 0; i < n; i++) cars.push({ lane, s: R() * lane.len, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 14), off: (R() < 0.5 ? -1 : 1) * 1.8 });
  }
  const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.28 }), Math.max(1, cars.length));
  const lightMesh = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), Math.max(1, cars.length));
  const carColors = P.cars;
  cars.forEach((c, i) => carMesh.setColorAt(i, new THREE.Color(carColors[i % carColors.length])));
  carMesh.frustumCulled = false; lightMesh.frustumCulled = false; carMesh.castShadow = true;
  b.scene.add(carMesh); b.scene.add(lightMesh);

  // A grav-train on a track across the city.
  const trains = [];
  for (let tries = 0; trains.length < 2 && tries < 40; tries++) {
    const alongX = R() < 0.5, y = ry - 14 + R() * 40;
    const c = Math.round(((alongX ? z0 : x0) + R() * ((alongX ? z1 - z0 : x1 - x0))) / LOT) * LOT;
    const a = alongX ? new THREE.Vector3(x0, y, c) : new THREE.Vector3(c, y, z0), d = alongX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const len = alongX ? x1 - x0 : z1 - z0;
    const e = a.clone().addScaledVector(d, len);
    if (!laneClear(a.x, a.z, e.x, e.z, y, 9)) continue;
    // keep the track out of the towers: skip lines that run through one
    if (towers.some((t) => { const px = alongX ? t.cz - c : t.cx - c; return Math.abs(px) < t.r + 2 && t.top > y - 3; })) continue;
    const track = [];
    put(track, tone(G.box, P.metal), a.x + d.x * len / 2, y - 2.0, a.z + d.z * len / 2, 0, alongX ? Math.PI / 2 : 0, 0, 1.6, 0.8, len);
    put(track, tone(G.box, P.gold), a.x + d.x * len / 2, y - 1.58, a.z + d.z * len / 2, 0, alongX ? Math.PI / 2 : 0, 0, 0.4, 0.1, len);
    for (let s = 20; s < len; s += 60) put(track, tone(G.cyl, P.metal), a.x + d.x * s, (y - 2.4 + base) / 2, a.z + d.z * s, 0, 0, 0, 0.9, y - 2.4 - base, 0.9);
    const tm = new THREE.Mesh(mergeGeometries(track), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 }));
    tm.matrixAutoUpdate = false; tm.updateMatrix(); b.scene.add(tm);
    const train = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: deco ? 0xa88c50 : 0xc4cad4, metalness: 0.5, roughness: 0.25 });
    const winMat = new THREE.MeshBasicMaterial({ color: deco ? 0x24383a : 0x2a3c50 });
    for (let k = 0; k < 5; k++) {
      const car = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 7, 4, 12).rotateX(Math.PI / 2), bodyMat); car.position.z = k * 10.5; train.add(car);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.7, 6.4), winMat); win.position.set(0, 0.35, k * 10.5); train.add(win);
    }
    b.scene.add(train);
    trains.push({ g: train, a, d, len, s: R() * len, v: 22 });
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const update = (dt) => {
    cars.forEach((c, i) => {
      c.s = (c.s + c.v * dt + c.lane.len) % c.lane.len;
      const side = new THREE.Vector3(c.lane.d.z, 0, -c.lane.d.x);
      p.copy(c.lane.a).addScaledVector(c.lane.d, c.s).addScaledVector(side, c.off * Math.sign(c.v));
      q.setFromAxisAngle(up, Math.atan2(c.lane.d.x * Math.sign(c.v), c.lane.d.z * Math.sign(c.v)));
      m4.compose(p, q, one); carMesh.setMatrixAt(i, m4); lightMesh.setMatrixAt(i, m4);
    });
    carMesh.instanceMatrix.needsUpdate = true; lightMesh.instanceMatrix.needsUpdate = true;
    for (const t of trains) {
      t.s = (t.s + t.v * dt) % (t.len + 60);
      t.g.position.copy(t.a).addScaledVector(t.d, t.s - 50);
      t.g.rotation.y = Math.atan2(t.d.x, t.d.z);
    }
  };
  update(0);

  return {
    towers: towers.length, cars: cars.length, trains: trains.length,
    update,
    clearance: (x, z) => clearBox(x, z, 0, 0)[0],
  };
}
