// Scenery: floating islands, tech platforms and the props of each planet. Everything here is merged
// into the level's static batch.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';
import { fbm, mat } from './util.js';
import { paint } from './batch.js';
import { mergeVertices } from './addons/BufferGeometryUtils.js';

const C = new THREE.Color();
const mix = (a, b, t) => C.set(a).lerp(new THREE.Color(b), t);

const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl24: new THREE.CylinderGeometry(1, 1, 1, 24),
  band: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true),
  cone: new THREE.ConeGeometry(1, 1, 12),
  cone7: new THREE.ConeGeometry(1, 1, 7),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  sphereLo: new THREE.IcosahedronGeometry(1, 1),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.12, 8, 32),
  halfTorus: new THREE.TorusGeometry(1, 0.25, 10, 24, Math.PI),
  plane: new THREE.PlaneGeometry(1, 1),
  dome: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 10),
};
const roundBoxes = new Map();
function roundBox(w, h, d, r) {
  const k = [w, h, d, r].map((v) => v.toFixed(2)).join();
  if (!roundBoxes.has(k)) roundBoxes.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));
  return roundBoxes.get(k);
}
const prism = (() => {
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.5); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g;
})();
const tuft = (() => {
  const g = new THREE.BufferGeometry();
  const v = [], c = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + i, lean = 0.25 + (i % 3) * 0.12;
    const bx = Math.cos(a) * 0.12, bz = Math.sin(a) * 0.12, w = 0.06;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean, th = 0.75 + (i % 2) * 0.35;
    v.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, th, tz);
    c.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1.25, 1.25, 1.2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
})();

// Soft, lumpy shapes for tree tops and bushes: a few fixed variants, shaded darker underneath.
const blobs = [0, 1, 2].map((k) => {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * 1.8 + k * 5, z * 1.8 + y * 1.3, 3) - 0.5) * 0.45;
    p.setXYZ(i, x * n, y * n * 0.9, z * n);
  }
  g.computeVertexNormals();
  return paint(g, (col, x, y) => { const t = Math.min(1, Math.max(0, (y + 1) / 2)); col.setRGB(0.6 + t * 0.55, 0.6 + t * 0.55, 0.6 + t * 0.5); });
});
// Rounded rocks.
const stones = [0, 1, 2].map((k) => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * 2 + k * 7, z * 2 + y, 2) - 0.5) * 0.5;
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return paint(g, (col, x, y) => { const t = (y + 1) / 2; col.setRGB(0.7 + t * 0.4, 0.7 + t * 0.4, 0.7 + t * 0.4); });
});

// A floating island: flat top at y = 0, rock below, fringe of grass. Returns a coloured geometry.
export function islandGeo(r, depth, pal, seed = 1, segs = 22) {
  const rings = [
    [0, 1.0], [-0.22, 1.04], [-0.55, 0.98], [-depth * 0.4, 0.78], [-depth * 0.75, 0.45], [-depth, 0.08],
  ];
  const pos = [], col = [];
  const top = new THREE.Color(pal.top), top2 = new THREE.Color(pal.top2 || pal.top), edge = new THREE.Color(pal.edge || pal.top);
  const rock = new THREE.Color(pal.rock), rock2 = new THREE.Color(pal.rock2 || pal.rock);
  const ring = (k, i) => {
    const a = (i / segs) * Math.PI * 2;
    const n = fbm(Math.cos(a) * 1.7 + seed * 3.1, Math.sin(a) * 1.7 + k * 0.6 + seed, 3);
    const rr = r * rings[k][1] * (0.9 + n * 0.22) + (k > 2 ? (fbm(a * 3 + seed, k) - 0.5) * r * 0.15 : 0);
    return [Math.cos(a) * rr, rings[k][0], Math.sin(a) * rr];
  };
  const colorOf = (k, x, y, z) => {
    if (k === 0) return C.copy(top).lerp(top2, fbm(x * 0.35 + seed, z * 0.35, 3));
    if (k === 1) return C.copy(edge);
    const t = Math.min(1, -y / depth);
    return C.copy(rock).lerp(rock2, Math.min(1, t * 0.8 + fbm(x * 0.4, y * 1.3 + seed, 2) * 0.5)).multiplyScalar(1 - t * 0.35);
  };
  const tri = (a, b, c, ka, kb, kc) => {
    for (const [p, k] of [[a, ka], [b, kb], [c, kc]]) {
      pos.push(...p);
      const cc = colorOf(k, p[0], p[1], p[2]);
      col.push(cc.r, cc.g, cc.b);
    }
  };
  // top fan
  for (let i = 0; i < segs; i++) {
    const a = ring(0, i), b = ring(0, i + 1);
    tri([0, 0, 0], b, a, 0, 0, 0);
  }
  // sides
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < segs; i++) {
      const a = ring(k, i), b = ring(k, i + 1), c = ring(k + 1, i), d = ring(k + 1, i + 1);
      const ka = k === 0 ? 1 : k, kc = k + 1;
      tri(a, b, d, ka, ka, kc); tri(a, d, c, ka, kc, kc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function island(B, x, y, z, r, depth, pal, seed, rnd, far = false) {
  const g = islandGeo(r, depth, pal, seed, r > 6 ? 34 : 26);
  const m = mat([x, y, z], [0, seed * 1.7, 0]);
  // The top (first triangles of the fan, then the grass lip) is smooth, the cliffs below faceted.
  const segs = r > 6 ? 34 : 26, topCount = segs * 3 * 3;
  const pos = g.attributes.position.array, col = g.attributes.color.array;
  const top = new THREE.BufferGeometry(), side = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(0, topCount * 3), 3));
  top.setAttribute('color', new THREE.Float32BufferAttribute(col.slice(0, topCount * 3), 3));
  side.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(topCount * 3), 3));
  side.setAttribute('color', new THREE.Float32BufferAttribute(col.slice(topCount * 3), 3));
  const topS = mergeVertices(top, 1e-3); topS.computeVertexNormals(); side.computeVertexNormals();
  B.add(topS, 'ground', m, 0xffffff, 0.02);
  B.add(side, 'cliff', m, 0xffffff, 0.06);
  // grass tufts and flowers on top
  if (pal.tufts && !far) {
    const n = Math.floor(r * r * 0.75);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.94;
      const s = 0.16 + rnd() * 0.26;
      B.add(tuft, 'foliage', mat([x + Math.cos(a) * d, y, z + Math.sin(a) * d], [0, rnd() * 3, 0], [s, s * (0.8 + rnd() * 0.8), s]), rnd() < 0.5 ? pal.tufts : pal.top2 || pal.tufts, 0.2);
    }
  }
  if (pal.flowers && r > 2.5 && !far) {
    const n = Math.floor(r * 0.8);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = (0.5 + rnd() * 0.45) * r;
      flower(B, x + Math.cos(a) * d, y, z + Math.sin(a) * d, rnd, pal.flowers);
    }
  }
}

// A tech platform: rounded slab, coloured top, trim and lights along the edges.
export function slab(B, x, y, z, hx, hz, yaw, depth, pal, rnd) {
  const g = paint(roundBox(hx * 2, depth, hz * 2, 0.18).clone(), (c, px, py, pz, ny) => {
    if (ny > 0.7) c.set(pal.top); else if (ny < -0.7) c.set(pal.under || pal.rock); else c.set(pal.rock);
  });
  B.add(g, 'deck', mat([x, y - depth / 2, z], [0, yaw, 0]), 0xffffff, 0.03);
  const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const at = (lx, ly, lz) => [x + r.x * lx + f.x * lz, y + ly, z + r.z * lx + f.z * lz];
  // trim along both long sides
  for (const s of [-1, 1]) {
    const kerb = pal.kerb ?? 0;
    if (kerb) B.add(geo.box, 'std', mat(at(s * (hx - 0.35), 0.03, 0), [0, yaw, 0], [0.7, 0.14, hz * 2]), kerb, 0.03);
    else B.add(geo.box, 'metal', mat(at(s * (hx - 0.12), 0.04, 0), [0, yaw, 0], [0.24, 0.1, hz * 2 - 0.1]), pal.trim || 0xe2b041);
    if (kerb && pal.chevrons) for (let lz = -hz + 1.2; lz < hz - 0.6; lz += 2.4) B.add(geo.cyl, 'std', mat(at(s * (hx - 0.35), 0.1, lz), [0, yaw + (s > 0 ? 0 : Math.PI), 0], [0.3, 0.05, 0.42]), pal.chevrons);
    if (pal.light !== null) B.add(geo.box, 'glow', mat(at(s * (hx + 0.005), -0.25, 0), [0, yaw, 0], [0.04, 0.08, hz * 2 - 0.4]), pal.light || 0x7ff4ff);
  }
  // panel seams on top
  if (pal.seams) {
    for (let lz = -hz + 2; lz < hz - 0.5; lz += 2.5) B.add(geo.box, 'std', mat(at(0, 0.005, lz), [0, yaw, 0], [hx * 2 - 0.6, 0.02, 0.06]), pal.seams);
  }
}

export function flower(B, x, y, z, rnd, colors) {
  const c = colors[Math.floor(rnd() * colors.length)];
  const h = 0.25 + rnd() * 0.3;
  B.add(geo.cyl, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.02, h, 0.02]), 0x3f8f3a);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    B.add(geo.octa, 'std', mat([x + Math.cos(a) * 0.07, y + h, z + Math.sin(a) * 0.07], [0, a, 0], [0.07, 0.025, 0.05]), c);
  }
  B.add(geo.ico, 'std', mat([x, y + h + 0.01, z], [0, 0, 0], 0.045), 0xffe066);
}

export function tree(B, x, y, z, s, rnd, pal) {
  const h = (2.2 + rnd() * 1.4) * s;
  B.add(geo.cyl, 'std', mat([x, y + h / 2, z], [0, 0, (rnd() - 0.5) * 0.1], [0.18 * s, h, 0.18 * s]), pal.trunk || 0x7a5232, 0.1);
  const leaf = pal.leaves || [0x58b947, 0x3f9a3c, 0x7ccf52];
  if (B.far) {
    B.add(stones[0], 'std', mat([x, y + h + 0.2 * s, z], [0, rnd() * 3, 0], [1.5 * s, 1.3 * s, 1.5 * s]), leaf[0], 0.05);
    return;
  }
  B.add(blobs[0], 'std', mat([x, y + h + 0.2 * s, z], [0, rnd() * 3, 0], 1.25 * s), leaf[0], 0.03);
  for (let i = 0; i < 3; i++) {
    const r = (0.7 + rnd() * 0.35) * s, a = (i / 3) * Math.PI * 2 + rnd();
    B.add(blobs[(i + 1) % 3], 'std', mat([x + Math.cos(a) * 0.8 * s, y + h - 0.1 * s + rnd() * 0.6 * s, z + Math.sin(a) * 0.8 * s], [0, rnd() * 3, 0], r), leaf[(i + 1) % leaf.length], 0.03);
  }
}

export function pine(B, x, y, z, s, rnd, pal) {
  const h = (3 + rnd() * 2) * s;
  B.add(geo.cyl, 'std', mat([x, y + h * 0.2, z], [0, 0, 0], [0.16 * s, h * 0.4, 0.16 * s]), pal.trunk || 0x6a4a30);
  for (let i = 0; i < 3; i++) {
    const r = (1.3 - i * 0.3) * s, yy = y + h * (0.3 + i * 0.22);
    B.add(geo.cone7, 'flat', mat([x, yy + r * 0.6, z], [0, rnd() * 3, 0], [r, r * 1.3, r]), pal.pine || 0x2f7d55, 0.12);
    if (pal.snow) B.add(geo.cone7, 'flat', mat([x, yy + r * 1.02, z], [0, rnd() * 3, 0], [r * 0.55, r * 0.5, r * 0.55]), 0xf4fbff, 0.05);
  }
}

export function palm(B, x, y, z, s, rnd) {
  const n = B.far ? 3 : 6, lean = (rnd() - 0.5) * 0.5;
  if (B.far) s *= 1.4;
  let px = x, py = y, pz = z;
  const a = rnd() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const nx = px + Math.cos(a) * lean * 0.4 * s, nz = pz + Math.sin(a) * lean * 0.4 * s, ny = py + 0.7 * s;
    B.add(geo.cyl, 'std', mat([(px + nx) / 2, (py + ny) / 2, (pz + nz) / 2], [0, 0, 0], [0.2 * s * (1 - i * 0.07), 0.72 * s, 0.2 * s * (1 - i * 0.07)]), i % 2 ? 0x9c7346 : 0x86603a);
    px = nx; py = ny; pz = nz;
  }
  for (let i = 0, nl = B.far ? 5 : 7; i < nl; i++) {
    const b = (i / nl) * Math.PI * 2;
    B.add(geo.cone7, 'flat', mat([px + Math.cos(b) * 1.0 * s, py - 0.15 * s, pz + Math.sin(b) * 1.0 * s], [Math.PI / 2 + 0.35, -b + Math.PI / 2, 0], [0.32 * s, 2.2 * s, 0.06 * s]), 0x3fae4a, 0.15);
  }
  for (let i = 0; i < (B.far ? 0 : 3); i++) B.add(geo.sphereLo, 'std', mat([px + (rnd() - 0.5) * 0.4, py - 0.3 * s, pz + (rnd() - 0.5) * 0.4], [0, 0, 0], 0.16 * s), 0x8a5a2a);
}

export function rock(B, x, y, z, s, rnd, color) {
  B.add(stones[Math.floor(rnd() * 3)], 'flat', mat([x, y + s * 0.25, z], [0, rnd() * 6, 0], [s * (0.8 + rnd() * 0.5), s * (0.6 + rnd() * 0.3), s * (0.8 + rnd() * 0.5)]), color, 0.08);
}

export function mushroom(B, x, y, z, s, rnd, cap = 0xe5484d, stem = 0xf3ead2, spots = 0xffffff) {
  const h = (1.4 + rnd() * 1.2) * s;
  B.add(geo.cyl, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.28 * s, h, 0.28 * s]), stem, 0.05);
  B.add(geo.dome, 'std', mat([x, y + h - 0.1 * s, z], [0, 0, 0], [1.2 * s, 0.75 * s, 1.2 * s]), cap, 0.05);
  B.add(geo.cyl24, 'std', mat([x, y + h - 0.12 * s, z], [0, 0, 0], [1.18 * s, 0.04, 1.18 * s]), stem);
  for (let i = 0; i < (B.far ? 0 : 7); i++) {
    const a = rnd() * Math.PI * 2, el = 0.3 + rnd() * 0.9;
    B.add(geo.sphereLo, 'std', mat([x + Math.cos(a) * Math.cos(el) * 1.2 * s, y + h - 0.1 * s + Math.sin(el) * 0.75 * s, z + Math.sin(a) * Math.cos(el) * 1.2 * s], [0, 0, 0], 0.13 * s), spots);
  }
}

export function crystal(B, x, y, z, s, rnd, color, glowColor) {
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const h = (1 + rnd() * 1.6) * s, tilt = (rnd() - 0.5) * 0.8;
    B.add(geo.octa, i === 0 ? 'glow' : 'glass', mat([x + (rnd() - 0.5) * 0.7 * s, y + h * 0.4, z + (rnd() - 0.5) * 0.7 * s], [tilt, rnd() * 3, tilt], [0.32 * s, h, 0.32 * s]), i === 0 ? glowColor : color);
  }
}

export function cottage(B, x, y, z, yaw, s, rnd, pal) {
  const w = 3 * s, d = 2.6 * s, h = 2.2 * s;
  const R = (lx, ly, lz) => { const c = Math.cos(yaw), si = Math.sin(yaw); return [x + lx * c + lz * si, y + ly, z - lx * si + lz * c]; };
  B.add(geo.box, 'std', mat(R(0, h / 2, 0), [0, yaw, 0], [w, h, d]), pal.wall || 0xf6ecd6, 0.03);
  B.add(geo.box, 'std', mat(R(0, 0.2, 0), [0, yaw, 0], [w + 0.15, 0.4, d + 0.15]), pal.base || 0x9b8f80);
  B.add(prism, 'flat', mat(R(0, h, 0), [0, yaw + Math.PI / 2, 0], [d + 0.6, w * 1.0, w + 0.4]), pal.roof || 0xd2553f, 0.08);
  B.add(geo.box, 'std', mat(R(0.7 * s, h * 1.25, -0.4 * s), [0, yaw, 0], [0.4 * s, 1.2 * s, 0.4 * s]), 0x8d7a6a);
  B.add(geo.box, 'std', mat(R(0, 0.75 * s, d / 2 + 0.02), [0, yaw, 0], [0.7 * s, 1.4 * s, 0.06]), pal.door || 0x7a4a2a);
  for (const sx of [-0.9, 0.9]) {
    B.add(geo.box, 'glow', mat(R(sx * s, 1.3 * s, d / 2 + 0.03), [0, yaw, 0], [0.55 * s, 0.5 * s, 0.04]), 0xffe3a0);
    B.add(geo.box, 'std', mat(R(sx * s, 1.3 * s, d / 2 + 0.05), [0, yaw, 0], [0.6 * s, 0.06, 0.05]), 0x6b4a30);
  }
}

export function lamp(B, x, y, z, s, glowColor = 0xffe7a8, postColor = 0x2e3745) {
  B.add(geo.cyl, 'metal', mat([x, y + 1.2 * s, z], [0, 0, 0], [0.07 * s, 2.4 * s, 0.07 * s]), postColor);
  B.add(geo.cyl, 'metal', mat([x, y + 0.1, z], [0, 0, 0], [0.22 * s, 0.2, 0.22 * s]), postColor);
  B.add(geo.sphereLo, 'glow', mat([x, y + 2.55 * s, z], [0, 0, 0], 0.22 * s), glowColor);
  B.add(geo.cone, 'metal', mat([x, y + 2.85 * s, z], [0, 0, 0], [0.3 * s, 0.2 * s, 0.3 * s]), postColor);
}

export function cactus(B, x, y, z, s, rnd) {
  const h = (1.6 + rnd() * 1.4) * s, c = rnd() < 0.5 ? 0x4f9a4a : 0x5aa864;
  if (B.far) { B.add(geo.cyl6, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.4 * s, h, 0.4 * s]), c); return; }
  B.add(geo.capsule, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.5 * s, h * 0.55, 0.5 * s]), c, 0.1);
  for (const sd of [-1, 1]) {
    if (rnd() < 0.3) continue;
    const ah = h * (0.4 + rnd() * 0.3);
    B.add(geo.capsule, 'std', mat([x + sd * 0.45 * s, y + ah, z], [0, 0, sd * 1.57], [0.3 * s, 0.35 * s, 0.3 * s]), c);
    B.add(geo.capsule, 'std', mat([x + sd * 0.7 * s, y + ah + 0.35 * s, z], [0, 0, 0], [0.3 * s, 0.5 * s, 0.3 * s]), c);
  }
  if (rnd() < 0.5) B.add(geo.sphereLo, 'std', mat([x, y + h + 0.05, z], [0, 0, 0], 0.15 * s), 0xff6fa8);
}

export function stall(B, x, y, z, yaw, s, rnd, colors) {
  const c = colors[Math.floor(rnd() * colors.length)];
  const R = (lx, ly, lz) => { const co = Math.cos(yaw), si = Math.sin(yaw); return [x + lx * co + lz * si, y + ly, z - lx * si + lz * co]; };
  for (const [lx, lz] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]]) B.add(geo.cyl, 'std', mat(R(lx * s, 1.1 * s, lz * s), [0, 0, 0], [0.05 * s, 2.2 * s, 0.05 * s]), 0x8a6a48);
  B.add(geo.box, 'std', mat(R(0, 0.9 * s, 0.3 * s), [0, yaw, 0], [2.1 * s, 0.1, 0.9 * s]), 0xb98d5a);
  B.add(prism, 'foliage', mat(R(0, 2.2 * s, 0), [0, yaw, 0], [2.4 * s, 0.9 * s, 1.8 * s]), c, 0.05);
  for (let i = 0; i < 4; i++) B.add(geo.sphereLo, 'std', mat(R((i - 1.5) * 0.4 * s, 1.05 * s, 0.35 * s), [0, 0, 0], 0.13 * s), [0xff8a2a, 0xe8457f, 0xffd23c, 0x8bd450][i]);
}

export function iceSpike(B, x, y, z, s, rnd) {
  const n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const h = (1.2 + rnd() * 2) * s;
    B.add(geo.cone7, 'glass', mat([x + (rnd() - 0.5) * s, y + h / 2, z + (rnd() - 0.5) * s], [(rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4], [0.35 * s, h, 0.35 * s]), 0xbfefff);
  }
}

export function coral(B, x, y, z, s, rnd) {
  const c = [0xff6f61, 0xff9ac1, 0xffb347, 0xb084f5][Math.floor(rnd() * 4)];
  for (let i = 0; i < 5; i++) {
    const h = (0.6 + rnd() * 0.9) * s, a = rnd() * Math.PI * 2, t = 0.3 + rnd() * 0.4;
    B.add(geo.capsule, 'std', mat([x + Math.cos(a) * 0.2 * s, y + h * 0.45, z + Math.sin(a) * 0.2 * s], [Math.sin(a) * t, 0, Math.cos(a) * t], [0.16 * s, h * 0.6, 0.16 * s]), c, 0.1);
  }
}

export function tower(B, x, y, z, s, h, pal, rnd) {
  // A slender city tower: body, window bands, brass rings, a glass dome.
  const r = s;
  B.add(geo.cyl24, 'std', mat([x, y + h / 2, z], [0, 0, 0], [r, h, r]), pal.wall || 0xf4f1ea, 0.02);
  for (let k = 1.5; k < h - 1; k += 3.2) {
    B.add(geo.band, 'glow', mat([x, y + k, z], [0, 0, 0], [r * 1.005, 0.45, r * 1.005]), pal.window || 0x9feaff);
  }
  for (let k = 0; k < h; k += 6.6) B.add(geo.band, 'metal', mat([x, y + k + 0.1, z], [0, 0, 0], [r * 1.06, 0.22, r * 1.06]), pal.trim || 0xe2b041);
  B.add(geo.dome, 'glass', mat([x, y + h, z], [0, 0, 0], [r * 0.9, r * 0.9, r * 0.9]), pal.glass || 0x6fe0d6);
  B.add(geo.cyl, 'metal', mat([x, y + h + r * 0.9 + 1, z], [0, 0, 0], [0.06, 2, 0.06]), pal.trim || 0xe2b041);
  B.add(geo.sphereLo, 'glow', mat([x, y + h + r * 0.9 + 2.1, z], [0, 0, 0], 0.2), 0xff5a5a);
}

export function block(B, x, y, z, w, h, d, yaw, pal) {
  B.add(geo.box, 'std', mat([x, y + h / 2, z], [0, yaw, 0], [w, h, d]), pal.wall, 0.03);
  const co = Math.cos(yaw), si = Math.sin(yaw);
  for (let k = 1.5; k < h - 0.8; k += 2) {
    B.add(geo.box, 'glow', mat([x, y + k, z], [0, yaw, 0], [w + 0.04, 0.5, d + 0.04]), pal.window);
  }
  B.add(geo.box, 'metal', mat([x, y + h + 0.15, z], [0, yaw, 0], [w + 0.3, 0.3, d + 0.3]), pal.trim);
  void co; void si;
}

export function pipe(B, ax, ay, az, bx, by, bz, r, color) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(r, len, r));
  B.add(geo.cyl, 'metal', m, color);
  for (const p of [a, b]) B.add(geo.cyl, 'metal', new THREE.Matrix4().compose(p, q, new THREE.Vector3(r * 1.3, 0.3, r * 1.3)), 0x3a4452);
}

export function tank(B, x, y, z, s, color) {
  B.add(geo.cyl24, 'metal', mat([x, y + 2 * s, z], [0, 0, 0], [1.4 * s, 4 * s, 1.4 * s]), color);
  B.add(geo.dome, 'metal', mat([x, y + 4 * s, z], [0, 0, 0], [1.4 * s, 0.8 * s, 1.4 * s]), color);
  for (const k of [0.8, 2, 3.2]) B.add(geo.cyl24, 'metal', mat([x, y + k * s, z], [0, 0, 0], [1.45 * s, 0.15, 1.45 * s]), 0x3a4452);
  B.add(geo.box, 'glow', mat([x, y + 2.5 * s, z + 1.42 * s], [0, 0, 0], [0.5 * s, 1.4 * s, 0.05]), 0xffa040);
}

export function chimney(B, x, y, z, s, h) {
  (B.smoke ||= []).push({ x, y: y + h + 0.5, z, s });
  B.add(geo.cyl, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.9 * s, h, 0.9 * s]), 0x5a4a44, 0.05);
  for (let k = 2; k < h; k += 3) B.add(geo.cyl, 'std', mat([x, y + k, z], [0, 0, 0], [0.95 * s, 0.35, 0.95 * s]), 0x8a8274);
  B.add(geo.cyl, 'glow', mat([x, y + h + 0.05, z], [0, 0, 0], [0.7 * s, 0.1, 0.7 * s]), 0xff7a2a);
}

export function antenna(B, x, y, z, s) {
  B.add(geo.cyl, 'metal', mat([x, y + 2 * s, z], [0, 0, 0], [0.1 * s, 4 * s, 0.1 * s]), 0xc9d3de);
  B.add(geo.dome, 'metal', mat([x, y + 4 * s, z], [0.9, 0, 0], [1.3 * s, 0.5 * s, 1.3 * s]), 0xe9eef3);
  B.add(geo.sphereLo, 'glow', mat([x, y + 4.4 * s, z + 0.4 * s], [0, 0, 0], 0.12 * s), 0xff4d6d);
}

export function dome(B, x, y, z, r, pal) {
  B.add(geo.cyl24, 'metal', mat([x, y + 0.4, z], [0, 0, 0], [r, 0.8, r]), pal.trim || 0x8a98a8);
  B.add(geo.dome, 'glass', mat([x, y + 0.8, z], [0, 0, 0], r * 0.97), pal.glass || 0x8ff3ff);
  B.add(geo.cyl, 'glow', mat([x, y + 0.82, z], [0, 0, 0], [r * 0.5, 0.05, r * 0.5]), 0xfff1c4);
}

export function balloon(B, x, y, z, s, rnd) {
  const cs = [0xff5d73, 0xffc145, 0x4fc3f7, 0x9b6cf0, 0x5ed39a];
  const a = cs[Math.floor(rnd() * cs.length)], b = cs[Math.floor(rnd() * cs.length)];
  for (let i = 0; i < 8; i++) {
    B.add(geo.sphereLo, 'std', mat([x, y + 3 * s, z], [0, (i / 8) * Math.PI * 2, 0], [2.2 * s, 2.6 * s, 0.6 * s]), i % 2 ? a : b);
  }
  B.add(geo.box, 'std', mat([x, y, z], [0, 0, 0], [0.9 * s, 0.7 * s, 0.9 * s]), 0x8a6a48);
  for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) B.add(geo.cyl, 'std', mat([x + dx * s, y + 0.9 * s, z + dz * s], [0, 0, 0], [0.02, 1.4 * s, 0.02]), 0x5a4a3a);
}

export function cloud(B, x, y, z, s, rnd, color = 0xffffff) {
  (B.clouds ||= []).push({ x, y, z, s, color });
}

export function arch(B, x, y, z, s, yaw, color) {
  B.add(geo.halfTorus, 'flat', mat([x, y, z], [0, yaw, 0], [4 * s, 4 * s, 2.5 * s]), color, 0.12);
}

// Big background shapes.
export function spire(B, x, y, z, s, h, pal, rnd) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / n, r = s * (1 - t * 0.6);
    B.add(geo.cyl6, 'flat', mat([x + (rnd() - 0.5) * s * 0.3, y + h * (t + 0.5 / n), z + (rnd() - 0.5) * s * 0.3], [0, rnd() * 3, 0], [r, h / n + 0.5, r]), i % 2 ? pal.rock : pal.rock2 || pal.rock, 0.12);
  }
  B.add(geo.ico, 'flat', mat([x, y + h, z], [0, 0, 0], [s * 0.5, s * 0.35, s * 0.5]), pal.top, 0.1);
}

export function mesa(B, x, y, z, r, h, pal) {
  const bands = [pal.rock, pal.rock2 || pal.rock, pal.top2 || pal.rock];
  for (let i = 0; i < 5; i++) {
    B.add(geo.cyl6, 'flat', mat([x, y + (i + 0.5) * (h / 5), z], [0, i * 0.3, 0], [r * (1 - i * 0.04), h / 5 + 0.01, r * (1 - i * 0.04)]), bands[i % 3], 0.1);
  }
}

export function windmillBase(B, x, y, z, s, pal) {
  B.add(geo.cyl, 'std', mat([x, y + 3 * s, z], [0, 0, 0], [0.9 * s, 6 * s, 0.9 * s]), pal.wall || 0xf6ecd6, 0.03);
  B.add(geo.cone, 'flat', mat([x, y + 6.6 * s, z], [0, 0, 0], [1.2 * s, 1.4 * s, 1.2 * s]), pal.roof || 0xd2553f);
  B.add(geo.box, 'glow', mat([x, y + 3 * s, z + 0.88 * s], [0, 0, 0], [0.4 * s, 0.5 * s, 0.05]), 0xffe3a0);
}

export function fence(B, ax, az, bx, bz, y, color = 0xb08a5a) {
  const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
  const n = Math.max(1, Math.round(len / 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    B.add(geo.box, 'std', mat([ax + (bx - ax) * t, y + 0.45, az + (bz - az) * t], [0, yaw, 0], [0.12, 0.9, 0.12]), color);
  }
  for (const h of [0.35, 0.7]) B.add(geo.box, 'std', mat([(ax + bx) / 2, y + h, (az + bz) / 2], [0, yaw, 0], [0.06, 0.08, len]), color);
}

export function banner(B, x, y, z, yaw, s, color) {
  B.add(geo.cyl, 'metal', mat([x, y + 2 * s, z], [0, 0, 0], [0.06, 4 * s, 0.06]), 0xd9c38a);
  B.add(geo.box, 'foliage', mat([x + Math.cos(yaw) * 0.55 * s, y + 3.2 * s, z - Math.sin(yaw) * 0.55 * s], [0, yaw, 0], [1.1 * s, 1.4 * s, 0.03]), color);
}

export function kelp(B, x, y, z, s, rnd) {
  const h = (2 + rnd() * 3) * s;
  for (let i = 0; i < 5; i++) {
    B.add(geo.box, 'foliage', mat([x + Math.sin(i * 1.3) * 0.2, y + (i + 0.5) * (h / 5), z], [0, rnd() * 3, Math.sin(i) * 0.2], [0.35 * s, h / 5 + 0.05, 0.03]), 0x2f9a6a);
  }
}

export function lighthouse(B, x, y, z, s) {
  for (let i = 0; i < 5; i++) B.add(geo.cyl24, 'std', mat([x, y + (i + 0.5) * 1.6 * s, z], [0, 0, 0], [1.1 * s * (1 - i * 0.06), 1.6 * s, 1.1 * s * (1 - i * 0.06)]), i % 2 ? 0xd7372b : 0xf7f3ea);
  B.add(geo.cyl24, 'glow', mat([x, y + 8.6 * s, z], [0, 0, 0], [0.8 * s, 1.2 * s, 0.8 * s]), 0xfff1a8);
  B.add(geo.cone, 'std', mat([x, y + 9.8 * s, z], [0, 0, 0], [1.0 * s, 1.2 * s, 1.0 * s]), 0x2e3745);
}

export function boat(B, x, y, z, yaw, s) {
  B.add(geo.capsule, 'std', mat([x, y + 0.3 * s, z], [Math.PI / 2, yaw, 0], [1.2 * s, 2.2 * s, 0.7 * s]), 0xf7f3ea);
  B.add(geo.box, 'std', mat([x, y + 0.9 * s, z], [0, yaw, 0], [0.9 * s, 0.8 * s, 1.2 * s]), 0x1f9e94);
  B.add(geo.cyl, 'std', mat([x, y + 2.2 * s, z], [0, 0, 0], [0.05 * s, 3 * s, 0.05 * s]), 0x8a6a48);
}


// ---------- buildings for the nature planets: homes, outposts, masts, pads ----------
// R(x, y, z, yaw) turns a local offset into a world position.
const at = (x, y, z, yaw) => (lx, ly, lz) => { const c = Math.cos(yaw), si = Math.sin(yaw); return [x + lx * c + lz * si, y + ly, z - lx * si + lz * c]; };

// A round home with a domed roof, a ring of portholes, a door with an awning and an antenna.
export function domeHut(B, x, y, z, yaw, s, rnd, pal = {}) {
  const wall = pal.wall ?? 0xf0e0c0, roof = pal.roof ?? 0x2fb5a8, trim = pal.trim ?? 0xd8743a, win = pal.window ?? 0xbff4ff;
  const r = 2.6 * s, h = 2.6 * s, A = at(x, y, z, yaw);
  B.add(geo.cyl24, 'std', mat([x, y + h / 2, z], [0, 0, 0], [r, h, r]), wall, 0.04);
  B.add(geo.cyl24, 'std', mat([x, y + 0.25 * s, z], [0, 0, 0], [r * 1.06, 0.5 * s, r * 1.06]), pal.base ?? 0x8a7a6a);
  B.add(geo.cyl24, 'metal', mat([x, y + h, z], [0, 0, 0], [r * 1.1, 0.35 * s, r * 1.1]), trim);
  B.add(geo.dome, 'std', mat([x, y + h + 0.15 * s, z], [0, 0, 0], [r * 1.02, r * 0.78, r * 1.02]), roof, 0.03);
  B.add(geo.cyl24, 'metal', mat([x, y + h + r * 0.78, z], [0, 0, 0], [r * 0.32, 0.5 * s, r * 0.32]), trim);
  for (let i = 0; i < 5; i++) {
    const a = yaw + 0.9 + i * 1.08;
    B.add(geo.cyl, 'metal', mat([x + Math.sin(a) * r, y + h * 0.58, z + Math.cos(a) * r], [Math.PI / 2, a, 0], [0.45 * s, 0.16, 0.45 * s]), trim);
    B.add(geo.cyl, 'glow', mat([x + Math.sin(a) * (r + 0.07), y + h * 0.58, z + Math.cos(a) * (r + 0.07)], [Math.PI / 2, a, 0], [0.32 * s, 0.06, 0.32 * s]), win);
  }
  B.add(roundBox(1.2, 1.9, 0.4, 0.15), 'std', mat(A(0, 0.95 * s, r - 0.05), [0, yaw, 0], [s, s, s]), pal.door ?? 0x6a4a3a);
  B.add(geo.box, 'metal', mat(A(0, 2.05 * s, r + 0.35 * s), [0.25, yaw, 0], [1.8 * s, 0.1, 0.9 * s]), trim);
  B.add(geo.cyl, 'metal', mat(A(r * 0.4, h + r + 0.9 * s, 0), [0, 0, 0], [0.05 * s, 2 * s, 0.05 * s]), 0xc9d3de);
  B.add(geo.sphereLo, 'glow', mat(A(r * 0.4, h + r + 1.95 * s, 0), [0, 0, 0], 0.1 * s), 0xff4d6d);
}

// A metal outpost: a long rounded hall half sunk in the ground, with ribs, a round door, a vent and a mast.
export function outpost(B, x, y, z, yaw, s, rnd, pal = {}) {
  const body = pal.metal ?? 0xb8c0c8, rib = pal.trim ?? 0xe0a040, A = at(x, y, z, yaw), L = 9 * s, r = 2.4 * s;
  B.add(geo.capsule, 'metal', mat(A(0, r * 0.55, 0), [Math.PI / 2, yaw, 0], [r * 2, L * 0.75, r * 1.7]), body, 0.03);
  for (let k = -2; k <= 2; k++) B.add(geo.torus, 'metal', mat(A(0, r * 0.55, k * L * 0.17), [0, yaw, 0], [r * 1.02, r * 0.88, 1.4]), rib);
  B.add(geo.cyl24, 'metal', mat(A(0, r * 0.6, L * 0.52), [Math.PI / 2, yaw, 0], [r * 0.55, 0.2, r * 0.55]), 0x3a4452);
  B.add(geo.cyl24, 'glow', mat(A(0, r * 0.6, L * 0.53), [Math.PI / 2, yaw, 0], [r * 0.38, 0.1, r * 0.38]), pal.light ?? 0xffc845);
  for (let i = 0; i < 3; i++) B.add(geo.box, 'glow', mat(A(r * 0.97, r * 0.85, (i - 1) * L * 0.2), [0, yaw, 0.35], [0.06, 0.4 * s, 0.9 * s]), pal.window ?? 0x9feaff);
  B.add(geo.cyl, 'metal', mat(A(-r * 0.5, r * 1.6, -L * 0.25), [0, 0, 0], [0.35 * s, 1.6 * s, 0.35 * s]), 0x5a6270);
  B.add(geo.cone, 'metal', mat(A(-r * 0.5, r * 1.6 + 1.0 * s, -L * 0.25), [0, 0, 0], [0.55 * s, 0.4 * s, 0.55 * s]), 0x3a4452);
  antenna(B, ...A(r * 0.3, r * 1.4, L * 0.15), s * 0.9);
  for (let i = 0; i < 3; i++) B.add(roundBox(0.9, 0.9, 0.9, 0.08), 'std', mat(A(r * 1.6 + (i % 2) * 0.4, 0.45 + Math.floor(i / 2) * 0.9, -L * 0.3 + i * 1.0), [0, yaw + i, 0], [s, s, s]), [0xc98a45, 0x8a98a8, 0xd7372b][i]);
}

// A water tower: a round tank on four legs.
export function waterTower(B, x, y, z, s, pal = {}) {
  const c = pal.tank ?? 0xe8e0d0, leg = pal.metal ?? 0x5a6270, h = 6 * s;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; B.add(geo.cyl, 'metal', mat([x + Math.cos(a) * 1.4 * s, y + h / 2, z + Math.sin(a) * 1.4 * s], [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], [0.12 * s, h, 0.12 * s]), leg); }
  B.add(geo.cyl24, 'metal', mat([x, y + h * 0.55, z], [0, 0, 0], [1.5 * s, 0.12, 1.5 * s]), leg);
  B.add(geo.sphere, 'std', mat([x, y + h + 1.2 * s, z], [0, 0, 0], [2 * s, 1.7 * s, 2 * s]), c, 0.03);
  B.add(geo.cyl24, 'metal', mat([x, y + h + 1.2 * s, z], [0, 0, 0], [2.04 * s, 0.25, 2.04 * s]), pal.trim ?? 0xd8743a);
  B.add(geo.cone, 'metal', mat([x, y + h + 3.2 * s, z], [0, 0, 0], [0.5 * s, 0.6 * s, 0.5 * s]), pal.trim ?? 0xd8743a);
}

// A tall radio mast with a dish and a warning light.
export function mast(B, x, y, z, s, pal = {}) {
  const c = pal.metal ?? 0xc9d3de, h = 16 * s;
  for (let i = 0; i < 3; i++) { const a = i * 2.094; B.add(geo.cyl6, 'metal', mat([x + Math.cos(a) * 0.5 * s, y + h / 2, z + Math.sin(a) * 0.5 * s], [Math.sin(a) * 0.03, 0, -Math.cos(a) * 0.03], [0.07 * s, h, 0.07 * s]), c); }
  for (let k = 1; k < 8; k++) B.add(geo.torus, 'metal', mat([x, y + k * h / 8, z], [Math.PI / 2, 0, 0], [0.62 * s * (1 - k * 0.05), 0.62 * s * (1 - k * 0.05), 0.5]), pal.trim ?? 0xd8743a);
  B.add(geo.dome, 'metal', mat([x + 0.8 * s, y + h * 0.75, z], [Math.PI / 2 + 0.3, 1.2, 0], [1.6 * s, 0.5 * s, 1.6 * s]), 0xf2f4f6);
  B.add(geo.sphereLo, 'glow', mat([x, y + h + 0.2, z], [0, 0, 0], 0.22 * s), 0xff3a4a);
}

// A round landing pad on short legs, with a ring of lights and a little ship parked on it.
export function landingPad(B, x, y, z, yaw, s, rnd, pal = {}) {
  const r = 4.2 * s;
  B.add(geo.cyl24, 'metal', mat([x, y + 0.9 * s, z], [0, 0, 0], [r, 0.35 * s, r]), pal.metal ?? 0x8a96a6);
  B.add(geo.torus, 'glow', mat([x, y + 1.08 * s, z], [Math.PI / 2, 0, 0], [r * 0.88, r * 0.88, 0.6]), pal.light ?? 0xffc845);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; B.add(geo.cyl, 'metal', mat([x + Math.cos(a) * r * 0.7, y + 0.4 * s, z + Math.sin(a) * r * 0.7], [0, 0, 0], [0.25 * s, 0.9 * s, 0.25 * s]), 0x3a4452); }
  if (rnd() < 0.7) {
    const A = at(x, y + 1.1 * s, z, yaw), c = pal.ship ?? [0xff5a5a, 0x2fb5a8, 0xffc845][Math.floor(rnd() * 3)];
    B.add(geo.capsule, 'std', mat(A(0, 1.0 * s, 0), [Math.PI / 2, yaw, 0], [1.4 * s, 3.0 * s, 1.1 * s]), c, 0.03);
    B.add(geo.dome, 'glass', mat(A(0, 1.4 * s, 0.9 * s), [0, yaw, 0], [0.75 * s, 0.6 * s, 0.9 * s]), 0x9feaff);
    for (const sd of [-1, 1]) {
      B.add(geo.box, 'metal', mat(A(sd * 1.6 * s, 0.9 * s, -0.4 * s), [0, yaw, sd * 0.15], [2.2 * s, 0.12 * s, 1.3 * s]), 0xe8eef3);
      B.add(geo.cyl, 'metal', mat(A(sd * 0.6 * s, 0.9 * s, -1.9 * s), [Math.PI / 2, yaw, 0], [0.35 * s, 0.8 * s, 0.35 * s]), 0x3a4452);
      B.add(geo.cyl, 'glow', mat(A(sd * 0.6 * s, 0.9 * s, -2.3 * s), [Math.PI / 2, yaw, 0], [0.25 * s, 0.05, 0.25 * s]), 0x7ff4ff);
    }
  }
}

// A machine with a fan and blinking panel, and a few barrels.
export function generator(B, x, y, z, yaw, s, rnd, pal = {}) {
  const A = at(x, y, z, yaw);
  B.add(roundBox(2.4, 1.8, 1.6, 0.2), 'metal', mat(A(0, 0.9 * s, 0), [0, yaw, 0], [s, s, s]), pal.metal ?? 0x8a96a6);
  B.add(geo.cyl24, 'metal', mat(A(0, 1.85 * s, 0), [0, 0, 0], [0.6 * s, 0.15, 0.6 * s]), 0x3a4452);
  B.add(geo.box, 'glow', mat(A(0.5 * s, 1.1 * s, 0.81 * s), [0, yaw, 0], [0.7 * s, 0.4 * s, 0.03]), pal.light ?? 0x7cff6a);
  for (let i = 0; i < 3; i++) B.add(geo.cyl, 'metal', mat(A(-1.8 * s + (i % 2) * 0.5, 0.55 * s, -0.4 * s + i * 0.55), [0, 0, 0], [0.32 * s, 1.1 * s, 0.32 * s]), [0xd7372b, 0xffc845, 0x2fb5a8][i]);
  pipe(B, ...A(1.2 * s, 0.6 * s, 0), ...A(3.5 * s, 0.25 * s, 0.6 * s), 0.16 * s, 0x5a6270);
}

export { geo, tuft, prism, roundBox };
