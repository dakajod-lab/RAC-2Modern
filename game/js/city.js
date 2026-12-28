// A future city around the route, for the city planets, built the way the Ratchet & Clank cities
// look: rounded, retro-futuristic towers (stacked drums with collars, rounded slabs with setbacks,
// towers of pods), crowned with domes, saucers and spires, with gardens on the ledges, landing pads,
// skybridges, billboards, a grav-train and lanes of flying traffic. The city sinks into haze below,
// and a skyline of giant towers stands all around. The towers keep clear of the route.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { rng, clamp } from './util.js';

const LOT = 32;        // size of a city block
const CLEAR = 10;      // free space between the route and any tower
const MARGIN = 200;
const BAY = 7, STOREY = 6.4; // one facade tile: two window bays across, two storeys up

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Facades: bands of glass between bands of wall, windows in frames, or glass between tall fins.
// At dusk some windows are lit, in an emissive map.
function facade(style, wall, band, glass, dusk, seed) {
  const R = rng(seed), lit = [];
  const S = 256, ST = 128;
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, S, S);
    for (let st = 0; st < 2; st++) {
      const y0 = st * ST;
      if (style === 'ribbon') {
        g.fillStyle = band; g.fillRect(0, y0 + 96, S, 32);
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y0 + 94, S, 3);
        const gr = g.createLinearGradient(0, y0 + 22, 0, y0 + 92);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.12, glass); gr.addColorStop(1, shade(glass, -0.35));
        g.fillStyle = gr; g.fillRect(0, y0 + 22, S, 70);
        for (let x = 0; x < S; x += 32) {
          g.fillStyle = shade(band, -0.25); g.fillRect(x, y0 + 22, 3, 70);
          lit.push([x + 3, y0 + 22, 29, 70, R()]);
        }
      } else if (style === 'grid') {
        g.fillStyle = band; g.fillRect(0, y0 + 112, S, 16);
        for (let x = 0; x < S; x += 64) {
          g.fillStyle = shade(wall, -0.18); g.fillRect(x + 8, y0 + 18, 48, 80);
          const gr = g.createLinearGradient(0, y0 + 22, 0, y0 + 94);
          gr.addColorStop(0, shade(glass, 0.35)); gr.addColorStop(0.3, glass); gr.addColorStop(1, shade(glass, -0.3));
          g.fillStyle = gr; g.fillRect(x + 12, y0 + 22, 40, 72);
          g.fillStyle = shade(wall, -0.18); g.fillRect(x + 30, y0 + 22, 4, 72);
          lit.push([x + 12, y0 + 22, 40, 72, R()]);
        }
      } else { // fins
        const gr = g.createLinearGradient(0, y0, 0, y0 + ST);
        gr.addColorStop(0, shade(glass, 0.25)); gr.addColorStop(1, shade(glass, -0.3));
        g.fillStyle = gr; g.fillRect(0, y0, S, ST);
        g.fillStyle = band; g.fillRect(0, y0 + 116, S, 12);
        for (let x = 0; x < S; x += 43) {
          g.fillStyle = wall; g.fillRect(x, y0, 12, ST);
          g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, y0, 3, ST);
          lit.push([x + 12, y0 + 4, 31, 110, R()]);
        }
      }
    }
  });
  let emissive = null;
  if (dusk) {
    emissive = canvasTex(S, S, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
      for (const [x, y, w, h, r] of lit) {
        if (r > 0.42) continue;
        const gr = g.createLinearGradient(0, y, 0, y + h);
        const c = r < 0.25 ? '#ffc878' : r < 0.36 ? '#ffe0b0' : '#8fe8ff';
        gr.addColorStop(0, shade(c, -0.25)); gr.addColorStop(1, c);
        g.fillStyle = gr; g.fillRect(x, y, w, h);
      }
    });
  }
  return { map, emissive };
}
function shade(css, l) { const c = new THREE.Color(css); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); }

// Invented brands for billboards, four on one texture.
const ADS = [['TURBOLAX', '#ff5a8a', '#ffd23c'], ['KUGGEN', '#2fd0c0', '#ffffff'], ['ZIPP!', '#7c5cff', '#4ff6ff'], ['ROBOMAT', '#ffb02e', '#3a1a4a']];
function adAtlas() {
  return canvasTex(512, 512, (g) => {
    ADS.forEach(([word, bg, fg], i) => {
      const x = (i % 2) * 256, y = Math.floor(i / 2) * 256;
      const gr = g.createLinearGradient(x, y, x + 256, y + 256); gr.addColorStop(0, bg); gr.addColorStop(1, shade(bg, -0.2));
      g.fillStyle = gr; g.fillRect(x + 4, y + 36, 248, 184);
      g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(x + 12, y + 44, 232, 168);
      g.fillStyle = fg; g.beginPath(); g.arc(x + 128, y + 100, 34, 0, 7); g.fill();
      g.fillStyle = bg; g.beginPath(); g.moveTo(x + 118, y + 78); g.lineTo(x + 146, y + 100); g.lineTo(x + 118, y + 122); g.fill();
      g.fillStyle = fg; g.font = `bold ${word.length > 6 ? 34 : 42}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(word, x + 128, y + 178);
    });
  }, false);
}

// ---------- geometry with facade uvs: u counts window bays, v counts storeys from the world height ----------
function drumGeo(r0, r1, y0, h, segs) {
  const g = new THREE.CylinderGeometry(r1, r0, h, segs, 1, true);
  const uv = g.attributes.uv, p = g.attributes.position;
  const tiles = Math.max(1, Math.round((Math.PI * (r0 + r1)) / BAY));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tiles, (y0 + h / 2 + p.getY(i)) / STOREY);
  g.translate(0, y0 + h / 2, 0);
  return g;
}
function podGeo(r, y0, h, segs) {
  const g = new THREE.SphereGeometry(1, segs, 10);
  g.scale(r, h / 2, r);
  const uv = g.attributes.uv, p = g.attributes.position;
  const tiles = Math.max(1, Math.round((2 * Math.PI * r) / BAY));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tiles, (y0 + h / 2 + p.getY(i)) / STOREY);
  g.translate(0, y0 + h / 2, 0);
  return g;
}
// The outline of a rectangle with rounded corners, with outward normals.
function rrRing(w, d, rad, cs) {
  const hx = w / 2 - rad, hz = d / 2 - rad, out = [];
  const corners = [[hx, hz, 0], [-hx, hz, Math.PI / 2], [-hx, -hz, Math.PI], [hx, -hz, Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) for (let k = 0; k <= cs; k++) {
    const a = a0 + (k / cs) * Math.PI / 2;
    out.push([cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, Math.cos(a), Math.sin(a)]);
  }
  out.push(out[0]);
  return out;
}
function rrPrismGeo(w, d, rad, y0, h, cs) {
  const ring = rrRing(w, d, rad, cs);
  let per = 0; const s = [0];
  for (let i = 1; i < ring.length; i++) { per += Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]); s.push(per); }
  const tiles = Math.max(1, Math.round(per / BAY));
  const pos = [], nrm = [], uv = [];
  const v0 = y0 / STOREY, v1 = (y0 + h) / STOREY;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1], ua = (s[i] / per) * tiles, ub = (s[i + 1] / per) * tiles;
    const quad = [[a, ua, y0, v0], [b, ub, y0, v0], [b, ub, y0 + h, v1], [a, ua, y0, v0], [b, ub, y0 + h, v1], [a, ua, y0 + h, v1]];
    for (const [q, u, y, v] of quad) { pos.push(q[0], y, q[1]); nrm.push(q[2], 0, q[3]); uv.push(u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// A flat cap or slab on a rounded rectangle, as a fan (no uvs: used with vertex colours).
function rrCapGeo(w, d, rad, y, cs, thick = 0) {
  const ring = rrRing(w, d, rad, cs), pos = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    pos.push(0, y, 0, b[0], y, b[1], a[0], y, a[1]);
    if (thick) {
      pos.push(a[0], y, a[1], b[0], y, b[1], b[0], y - thick, b[1]);
      pos.push(a[0], y, a[1], b[0], y - thick, b[1], a[0], y - thick, a[1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function buildCity(b) {
  const L = b.biome, land = L.land, dusk = !!land.night, R = rng(L.seed * 31 + 7);
  const lowQ = b.quality !== 'high';
  const SEG = lowQ ? 12 : 20, CS = lowQ ? 2 : 4;
  const samples = [];
  for (const c of b.capsules) {
    const n = Math.max(1, Math.ceil(c.a.distanceTo(c.b) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      samples.push({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, y: c.a.y + (c.b.y - c.a.y) * t, hw: Math.max(c.hw, 2) });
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

  // Palettes: warm cream and teal by day; violet, slate and plum with lit windows at dusk.
  const P = dusk ? {
    walls: [['#8c82b0', '#4e4672', '#3a4a86'], ['#7c92b8', '#3e4e74', '#2e3c70'], ['#c4a88e', '#6a5468', '#3a3a7a']],
    trim: [0xffb02e, 0x4ff6ff, 0xff6ad8, 0xd8d0f0], dome: [0x46d8c8, 0xff9a4a, 0xa08aff, 0xffd060],
    leaf: [0x3fae7c, 0x2f8f6a, 0x62c890], roof: 0x524a74, metal: 0x6a6a8a, glowA: 0x4ff6ff, glowB: 0xffb02e,
  } : {
    walls: [['#f4ecdc', '#d6c4a2', '#3fb0b4'], ['#eef2f4', '#bccad4', '#4a92c4'], ['#f6e4c8', '#dcb88c', '#2fb8a6']],
    trim: [0xe0a040, 0xd8743a, 0x2fb5a8, 0xf8f4ec], dome: [0x2fb5a8, 0x62d4c4, 0xe2a03a, 0x4a92c4],
    leaf: [0x5aa83a, 0x3f8f3a, 0x82c44a], roof: 0xc8b8a0, metal: 0xb8b0a4, glowA: 0x8fe8e0, glowB: 0xffd890,
  };
  const styles = ['ribbon', 'grid', 'fins'];
  const mats = P.walls.map((w, k) => {
    const f = facade(styles[k], w[0], w[1], w[2], dusk, L.seed + k * 7);
    return new THREE.MeshStandardMaterial({ map: f.map, emissive: f.emissive ? 0xffffff : 0x000000, emissiveMap: f.emissive, emissiveIntensity: dusk ? 1.6 : 0, roughness: 0.45, metalness: 0.15 });
  });
  const lists = mats.map(() => []);
  const trims = [], domes = [], glows = [], leaves = [], ads = [];
  const colored = (geo, color) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    const c = new Float32Array(g.attributes.position.count * 3); const col = new THREE.Color(color);
    for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
  const put = (list, geo, x, y, z, rx = 0, ryy = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.clone();
    g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ryy, rz, 'YXZ')), S3.set(sx, sy, sz)));
    list.push(g.index ? g.toNonIndexed() : g);
  };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const G = {
    cyl: new THREE.CylinderGeometry(1, 1, 1, SEG), cone: new THREE.ConeGeometry(1, 1, SEG), sphere: new THREE.SphereGeometry(1, SEG, 8),
    dome: new THREE.SphereGeometry(1, SEG, 5, 0, Math.PI * 2, 0, Math.PI / 2), torus: new THREE.TorusGeometry(1, 0.06, 3, SEG).rotateX(Math.PI / 2),
    box: new THREE.BoxGeometry(1, 1, 1), blob: new THREE.IcosahedronGeometry(1, 0), bulb: new THREE.IcosahedronGeometry(1, 1),
  };
  const tone = (geo, color) => colored(geo.clone(), color);
  const lightTone = (geo, color) => { const g = colored(geo.clone(), color); const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= 1.9; return g; };
  const base = b.floorY - 50;
  const solids = [], towers = [];

  // Crowns for the top of a tower.
  const crown = (cx, top, cz, r, kind) => {
    const dc = pick(P.dome), tc = pick(P.trim);
    if (kind === 0) { // glass dome with a ring
      put(domes, tone(G.dome, dc), cx, top, cz, 0, 0, 0, r * 0.95, r * 0.7, r * 0.95);
      put(trims, tone(G.cyl, tc), cx, top + 0.3, cz, 0, 0, 0, r * 1.02, 0.6, r * 1.02);
    } else if (kind === 1) { // saucer
      put(trims, tone(G.cyl, P.metal), cx, top + 2, cz, 0, 0, 0, r * 0.35, 4, r * 0.35);
      put(trims, tone(G.sphere, tc), cx, top + 4.5, cz, 0, 0, 0, r * 1.5, r * 0.22, r * 1.5);
      put(domes, tone(G.dome, dc), cx, top + 4.8, cz, 0, 0, 0, r * 0.6, r * 0.42, r * 0.6);
      put(glows, lightTone(G.torus, P.glowA), cx, top + 4.4, cz, 0, 0, 0, r * 1.48, 1, r * 1.48);
    } else if (kind === 2) { // spire
      put(trims, tone(G.cone, tc), cx, top + r * 1.6, cz, 0, 0, 0, r * 0.8, r * 3.2, r * 0.8);
      put(trims, tone(G.cyl, P.metal), cx, top + r * 3.2 + 4, cz, 0, 0, 0, 0.2, 8, 0.2);
      put(glows, lightTone(G.bulb, 0xff3040), cx, top + r * 3.2 + 8.2, cz, 0, 0, 0, 0.45, 0.45, 0.45);
    } else if (kind === 3) { // rooftop garden
      put(trims, tone(G.cyl, P.roof), cx, top + 0.4, cz, 0, 0, 0, r * 0.98, 0.8, r * 0.98);
      for (let i = 0; i < 6; i++) {
        const a = R() * 6.28, d = R() * r * 0.7, s = 1.2 + R() * 1.6;
        put(leaves, tone(G.blob, pick(P.leaf)), cx + Math.cos(a) * d, top + 0.8 + s * 0.6, cz + Math.sin(a) * d, R(), R(), 0, s, s * 0.8, s);
      }
      put(domes, tone(G.cyl, 0x4fe0f0), cx + r * 0.3, top + 0.85, cz, 0, 0, 0, r * 0.3, 0.12, r * 0.3);
    } else { // antenna mast and dish
      put(trims, tone(G.cyl, P.roof), cx, top + 0.4, cz, 0, 0, 0, r * 0.98, 0.8, r * 0.98);
      put(trims, tone(G.cyl, P.metal), cx, top + 7, cz, 0, 0, 0, 0.25, 14, 0.25);
      put(glows, lightTone(G.bulb, 0xff3040), cx, top + 14.3, cz, 0, 0, 0, 0.45, 0.45, 0.45);
      put(trims, tone(G.dome, 0xe8e8f0), cx + r * 0.45, top + 2, cz, Math.PI * 0.75, 0, 0, 2, 0.7, 2);
    }
  };
  // A collar around a tower, with a lit underside and maybe plants.
  const collar = (cx, y, cz, r, plants) => {
    put(trims, tone(G.cyl, pick(P.trim)), cx, y, cz, 0, 0, 0, r * 1.16, 1.1, r * 1.16);
    put(glows, lightTone(G.torus, R() < 0.5 ? P.glowA : P.glowB), cx, y - 0.62, cz, 0, 0, 0, r * 1.1, 1, r * 1.1);
    if (plants && !lowQ) {
      const n = Math.max(4, Math.round(r * 1.4));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + R() * 0.4, s = 0.9 + R() * 0.9;
        put(leaves, tone(G.blob, pick(P.leaf)), cx + Math.cos(a) * r * 1.08, y + 0.5 + s * 0.4, cz + Math.sin(a) * r * 1.08, R(), R(), 0, s, s * 0.7, s);
        if (R() < 0.35) put(leaves, tone(G.box, pick(P.leaf)), cx + Math.cos(a) * r * 1.13, y - 2.5 - R() * 2, cz + Math.sin(a) * r * 1.13, 0, -a, 0, 0.3, 4 + R() * 4, 0.9);
      }
    }
  };

  for (let lz = Math.floor(z0 / LOT); lz <= Math.ceil(z1 / LOT); lz++) {
    for (let lx = Math.floor(x0 / LOT); lx <= Math.ceil(x1 / LOT); lx++) {
      const cx = (lx + 0.5) * LOT + (R() - 0.5) * 3, cz = (lz + 0.5) * LOT + (R() - 0.5) * 3;
      let hx = LOT * (0.18 + R() * 0.13), hz = LOT * (0.18 + R() * 0.13);
      let [d, y] = clearBox(cx, cz, hx, hz);
      if (d < CLEAR) {
        // Shrink the tower to fit beside the route.
        const s = (d + Math.min(hx, hz) - CLEAR) / Math.min(hx, hz);
        if (s < 0.5) continue;
        hx *= s; hz *= s; [d, y] = clearBox(cx, cz, hx, hz);
        if (d < CLEAR) continue;
      }
      const nearRoute = d < 40, far = d > 100;
      if (far && R() < 0.5) continue;
      const segs = far ? Math.max(10, SEG >> 1) : SEG;
      const ly = y ?? ry;
      // Near the route some towers end below it, so there are roofs to look down on.
      let top;
      if (nearRoute) top = R() < 0.35 ? ly - 6 - R() * 26 : ly + 10 + R() * 60;
      else top = ly - 30 + R() * 120;
      if (R() < 0.06) top += 60;
      if (top < base + 12) continue;
      const m = Math.floor(R() * mats.length);
      const h = top - base, r = Math.min(hx, hz) * 0.92;
      const kind = R();
      let footR = r * 1.16;
      if (kind < 0.42) {
        // Stacked drums, each narrower, with collars between.
        const n = h > 70 ? 2 + Math.floor(R() * 3) : 1 + Math.floor(R() * 2);
        let y0 = base, rr = r;
        const share = [0.55, 0.25, 0.12, 0.08];
        for (let i = 0; i < n; i++) {
          const sh = i === n - 1 ? top - y0 : h * share[i] * (0.9 + R() * 0.2);
          const r1 = rr * (0.94 + R() * 0.04);
          put(lists[m], drumGeo(rr, r1, y0, sh, segs), cx, 0, cz);
          y0 += sh;
          if (i < n - 1) { collar(cx, y0, cz, r1, R() < 0.55); rr = r1 * (0.7 + R() * 0.12); }
        }
        crown(cx, top, cz, rr, Math.floor(R() * 5));
      } else if (kind < 0.8) {
        // A slab with rounded corners and up to three setbacks.
        const tiers = R() < 0.65 ? 1 + Math.floor(R() * 3) : 1;
        let tb = base, sx = hx * 1.9, sz = hz * 1.9;
        const rad = Math.min(sx, sz) * (0.2 + R() * 0.25);
        footR = Math.hypot(hx, hz);
        for (let t = 0; t < tiers; t++) {
          const hh = t === tiers - 1 ? top - tb : (h / tiers) * (1.05 + R() * 0.2);
          const k = Math.pow(0.78, t);
          put(lists[m], rrPrismGeo(sx * k, sz * k, rad * k, tb, hh, far ? 2 : CS), cx, 0, cz);
          put(trims, tone(rrCapGeo(sx * k + 0.8, sz * k + 0.8, rad * k + 0.4, tb + hh + 0.5, CS, 1.0), pick(P.trim)), cx, 0, cz);
          // a garden on the ledge of each setback
          if (t < tiers - 1 && !lowQ && R() < 0.6) {
            for (let i = 0; i < 8; i++) {
              const a = R() * 6.28, s = 1 + R() * 1.4;
              put(leaves, tone(G.blob, pick(P.leaf)), cx + Math.cos(a) * sx * k * 0.44, tb + hh + 0.8 + s * 0.4, cz + Math.sin(a) * sz * k * 0.44, R(), R(), 0, s, s * 0.8, s);
            }
          }
          tb += hh;
        }
        const k = Math.pow(0.78, tiers - 1);
        crown(cx, top + 0.5, cz, Math.min(sx, sz) * k * 0.42, 2 + Math.floor(R() * 3));
      } else {
        // A core with pods.
        const core = r * 0.38;
        put(trims, tone(G.cyl, P.metal), cx, base + h / 2, cz, 0, 0, 0, core, h, core);
        const n = 1 + Math.floor(R() * 3);
        for (let i = 0; i < n; i++) {
          const ph = 10 + R() * 8, py = top - ph - i * (ph + 8 + R() * 10);
          if (py < base + 10) break;
          put(lists[m], podGeo(r * (0.85 + R() * 0.15), py, ph, segs), cx, 0, cz);
          put(glows, lightTone(G.torus, i % 2 ? P.glowA : P.glowB), cx, py + ph / 2, cz, 0, 0, 0, r * 0.98, 1, r * 0.98);
        }
        crown(cx, top, cz, core * 1.4, 2);
      }
      // Billboards near the route, facing it.
      if (nearRoute && y !== null && R() < 0.22) {
        const [, , sx2, sz2] = clearBox(cx, cz, 0, 0);
        const a = Math.atan2(sx2 - cx, sz2 - cz);
        const k = Math.floor(R() * 4), bw = 9 + R() * 4;
        const by = clamp(ly + 6 + R() * 12, base + 10, top - 2);
        const g = new THREE.PlaneGeometry(bw, bw * 0.75);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 2) + uv.getX(i)) / 2, 1 - (Math.floor(k / 2) + 0.141 + (1 - uv.getY(i)) * 0.719) / 2);
        const off = footR + 1.2;
        put(ads, g, cx + Math.sin(a) * off, by, cz + Math.cos(a) * off, 0, a, 0);
        put(trims, tone(G.box, P.roof), cx + Math.sin(a) * (off - 0.2), by, cz + Math.cos(a) * (off - 0.2), 0, a, 0, bw + 0.4, bw * 0.75 + 0.4, 0.3);
        put(trims, tone(G.box, P.metal), cx + Math.sin(a) * (off - 0.9), by, cz + Math.cos(a) * (off - 0.9), 0, a, 0, bw * 0.5, 0.5, 1.4);
      }
      // Landing pads on the sides of towers, away from the route.
      if (!far && R() < 0.3 && h > 40) {
        const a = R() * 6.28, pr = 3.2 + R();
        const px = cx + Math.cos(a) * (footR + pr), pz = cz + Math.sin(a) * (footR + pr);
        const py = clamp(ly - 25 + R() * 50, base + 20, top - 6);
        const [pd, pyy] = clearBox(px, pz, pr, pr);
        if (pd > 14 || (pyy !== null && Math.abs(pyy - py) > 10)) {
          put(trims, tone(G.cyl, P.roof), px, py, pz, 0, 0, 0, pr, 0.5, pr);
          put(glows, lightTone(G.torus, P.glowB), px, py + 0.27, pz, 0, 0, 0, pr * 0.92, 1, pr * 0.92);
          put(trims, tone(G.cone, P.metal), px - Math.cos(a) * pr * 0.4, py - 2.5, pz - Math.sin(a) * pr * 0.4, Math.PI, 0, 0, pr * 0.6, 4.5, pr * 0.6);
        }
      }
      towers.push({ cx, cz, r: footR, top, lx, lz });
      if (nearRoute) {
        if (kind >= 0.42 && kind < 0.8) solids.push([cx, cz, hx * 0.95 + 0.4, hz * 0.95 + 0.4, base, top]);
        else solids.push(['c', cx, cz, footR, base, top]);
      }
    }
  }

  // Skybridges between neighbouring towers, away from the route.
  const byLot = new Map(towers.map((t) => [t.lx * 1000 + t.lz, t]));
  for (const t of towers) {
    if (R() > 0.12) continue;
    const n = byLot.get((t.lx + 1) * 1000 + t.lz) || byLot.get(t.lx * 1000 + t.lz + 1);
    if (!n) continue;
    const by = Math.min(t.top, n.top) - 8 - R() * 20;
    if (by < base + 20) continue;
    const mx = (t.cx + n.cx) / 2, mz = (t.cz + n.cz) / 2, len = Math.hypot(n.cx - t.cx, n.cz - t.cz);
    const [bd, byy] = clearBox(mx, mz, len / 2, len / 2);
    if (bd < 6 && byy !== null && Math.abs(byy - by) < 12) continue;
    const a = Math.atan2(n.cx - t.cx, n.cz - t.cz);
    put(domes, tone(G.cyl, P.dome[1]), mx, by, mz, Math.PI / 2, a, 0, 1.6, len, 1.6);
    put(trims, tone(G.box, pick(P.trim)), mx, by - 1.7, mz, 0, a, 0, 1.2, 0.5, len);
  }

  // A skyline of giant towers all around, far out in the haze.
  const skyN = lowQ ? 40 : 70;
  for (let i = 0; i < skyN; i++) {
    const a = (i / skyN) * Math.PI * 2 + R() * 0.08, dist = span + MARGIN + 60 + R() * 260;
    const sx = cxm + Math.cos(a) * dist, sz = czm + Math.sin(a) * dist;
    const r = 10 + R() * 16, top = ry + 40 + R() * 220, m = Math.floor(R() * mats.length);
    if (R() < 0.5) {
      put(lists[m], drumGeo(r, r * 0.9, base, top - base, SEG), sx, 0, sz);
      crown(sx, top, sz, r * 0.9, [0, 1, 2][Math.floor(R() * 3)]);
    } else {
      put(lists[m], rrPrismGeo(r * 2, r * 1.6, r * 0.5, base, top - base, CS), sx, 0, sz);
      crown(sx, top, sz, r * 0.6, 2);
    }
  }

  const group = new THREE.Group();
  lists.forEach((l, k) => {
    if (!l.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(l, false), mats[k]); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  });
  const addMerged = (list, mat, shadow = true) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh);
  };
  addMerged(trims, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 }));
  addMerged(domes, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.12, envMapIntensity: 1.4 }));
  addMerged(leaves, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
  addMerged(glows, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
  if (ads.length) group.add(new THREE.Mesh(mergeGeometries(ads), new THREE.MeshBasicMaterial({ map: adAtlas(), toneMapped: false })));

  // Pylons under the walkways, down into the haze, so they stand on something.
  const pylons = [];
  for (const a of b.areas) {
    if (a.kind === 'ramp') continue;
    const f = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw));
    if (!a.round && a.hz < 3) continue;
    const spots = !a.round && a.hz > 9 ? [[0, -a.hz * 0.55], [0, a.hz * 0.55]] : [[0, 0]];
    for (const [, dz] of spots) {
      const px = a.cx + f.x * dz, pz = a.cz + f.z * dz;
      // skip if any other part of the route passes underneath
      const under = samples.some((s) => s.y < a.y - 3 && Math.hypot(s.x - px, s.z - pz) < s.hw + 2.5);
      if (under) continue;
      const top = a.y - 1.4, len = top - (base + 10);
      put(pylons, tone(G.cyl, P.metal), px, top - len / 2, pz, 0, 0, 0, 1.1, len, 1.1);
      put(pylons, tone(G.cone, pick(P.trim)), px, top - 2, pz, Math.PI, 0, 0, 3, 4, 3);
      put(pylons, tone(G.cyl, P.roof), px, top - 9, pz, 0, 0, 0, 1.5, 2.2, 1.5);
      put(glows, lightTone(G.torus, P.glowA), px, top - 7.8, pz, 0, 0, 0, 1.45, 1, 1.45);
    }
  }
  addMerged(pylons, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 }));
  group.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  b.scene.add(group);
  for (const s of solids) {
    if (s[0] === 'c') b.world.cyl(s[1], s[2], s[3], s[4], s[5], { tower: true });
    else b.world.box(s[0], s[1], s[2], s[3], 0, s[4], s[5], { tower: true });
  }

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
  const count = lowQ ? 34 : 56;
  for (let tries = 0; lanes.length < count && tries < count * 8; tries++) {
    const alongX = R() < 0.5;
    // half the lanes run close to the route's height, so the traffic is seen up close
    const y = R() < 0.5 ? ry + (R() - 0.5) * 24 : ry + (R() - 0.4) * 70;
    if (alongX) { const z = Math.round((z0 + R() * (z1 - z0)) / LOT) * LOT; if (laneClear(x0, z, x1, z, y)) lanes.push({ a: new THREE.Vector3(x0, y, z), d: new THREE.Vector3(1, 0, 0), len: x1 - x0 }); }
    else { const x = Math.round((x0 + R() * (x1 - x0)) / LOT) * LOT; if (laneClear(x, z0, x, z1, y)) lanes.push({ a: new THREE.Vector3(x, y, z0), d: new THREE.Vector3(0, 0, 1), len: z1 - z0 }); }
  }
  const carGeo = mergeGeometries([
    colored(new THREE.CapsuleGeometry(1.1, 3.0, 2, 8).rotateX(Math.PI / 2), 0xffffff),
    colored(new THREE.SphereGeometry(0.9, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.5, 0.5), 0x9fe8ff),
    colored(new THREE.BoxGeometry(3.4, 0.18, 1.0).translate(0, -0.1, -1.4), 0xdddddd),
    colored(new THREE.BoxGeometry(0.16, 0.9, 1.0).translate(0, 0.7, -2.0), 0xdddddd),
  ]);
  const lightGeo = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.45, 0.6, 0.3, 6).rotateX(Math.PI / 2).translate(-0.6, 0, -2.6), 0xff6a3a),
    colored(new THREE.CylinderGeometry(0.45, 0.6, 0.3, 6).rotateX(Math.PI / 2).translate(0.6, 0, -2.6), 0xff6a3a),
    colored(new THREE.BoxGeometry(1.2, 0.22, 0.1).translate(0, 0, 2.62), 0xfff6d0),
    colored(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 8).translate(0, -1.0, 0), P.glowA),
  ]);
  const cars = [];
  for (const lane of lanes) {
    const n = Math.round(lane.len / (lowQ ? 90 : 60) * (0.7 + R() * 0.6));
    for (let i = 0; i < n; i++) cars.push({ lane, s: R() * lane.len, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 14), off: (R() < 0.5 ? -1 : 1) * 1.8 });
  }
  const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.28 }), Math.max(1, cars.length));
  const lightMesh = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), Math.max(1, cars.length));
  const carColors = dusk ? [0xff4fd8, 0x4ff6ff, 0xffb02e, 0xe8e8f0, 0x7c5cff, 0xff5a5a] : [0xff5a5a, 0x1fb5a8, 0xffd23c, 0xf4f4f4, 0x3a6ae8, 0xff8a2a];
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
    put(glows, lightTone(G.box, P.glowB), a.x + d.x * len / 2, y - 1.58, a.z + d.z * len / 2, 0, alongX ? Math.PI / 2 : 0, 0, 0.3, 0.06, len);
    for (let s = 20; s < len; s += 60) put(track, tone(G.cyl, P.metal), a.x + d.x * s, (y - 2.4 + base) / 2, a.z + d.z * s, 0, 0, 0, 0.9, y - 2.4 - base, 0.9);
    const tm = new THREE.Mesh(mergeGeometries(track), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 }));
    tm.matrixAutoUpdate = false; tm.updateMatrix(); b.scene.add(tm);
    const train = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: dusk ? 0xd8d0f0 : 0xf4f0e8, metalness: 0.5, roughness: 0.25 });
    const winMat = new THREE.MeshBasicMaterial({ color: dusk ? 0xffd890 : 0x4ab8c8, toneMapped: false });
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

  // Searchlights sweeping the sky at dusk.
  const beams = [];
  if (dusk) {
    const bm = new THREE.MeshBasicMaterial({ color: 0xffd8c0, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const tall = towers.filter((t) => t.top > ry + 30).slice(0, 8);
    for (const t of tall) {
      const g = new THREE.ConeGeometry(6, 160, 16, 1, true).translate(0, 80, 0);
      const mesh = new THREE.Mesh(g, bm); mesh.rotation.z = 0.35;
      const pivot = new THREE.Group(); pivot.position.set(t.cx, t.top, t.cz); pivot.add(mesh); b.scene.add(pivot);
      beams.push({ pivot, sp: (R() - 0.5) * 0.6 });
    }
  }
  return {
    towers: towers.length, cars: cars.length, trains: trains.length,
    update(dt) { update(dt); for (const bmx of beams) bmx.pivot.rotation.y += bmx.sp * dt; },
    clearance: (x, z) => clearBox(x, z, 0, 0)[0],
  };
}
