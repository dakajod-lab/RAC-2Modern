// The big ideas of the planets, each our own: pinwheel meadows and boats turned into homes, a dried-up
// sea with giant bones and shells, kettle houses in a lantern swamp, a frozen storm, a forge of gears,
// a reef where the fish swim in the air, a geode, and an orrery you walk around in.
// Still parts go into the level's batch. Moving ones are kept in b.live and updated every frame.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { fbm, mat, rng } from './util.js';
import { paint, seeThrough } from './batch.js';
import { cheapen } from './lod.js';
import { geo } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const at = (x, y, z, yaw) => (lx, ly, lz) => { const c = Math.cos(yaw), si = Math.sin(yaw); return [x + lx * c + lz * si, y + ly, z - lx * si + lz * c]; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const cache = new Map();
export const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// On the low setting curves get fewer points.
let LOW = false;
export const setLow = (v) => { LOW = v; };
const lathe = (k, pts, segs = 22) => once('l' + k + (LOW ? '-' : ''), () => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(Math.round(pts.length * (LOW ? 1.5 : 2.4))), LOW ? Math.max(7, Math.round(segs * 0.6)) : segs); g.computeVertexNormals(); return g; });

// A bent tube through points, thinner at the end. Colours can follow its length.
function limb(points, r0, r1, { segs = 10, sides = 7, color = null } = {}) {
  if (LOW) { segs = Math.max(2, Math.round(segs * 0.6)); sides = Math.max(3, Math.round(sides * 0.7)); }
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), g = new THREE.TubeGeometry(c, segs, 1, sides, false), P = g.attributes.position;
  for (let i = 0; i <= segs; i++) { const o = c.getPointAt(i / segs), w = r0 + (r1 - r0) * (i / segs); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; P.setXYZ(k, o.x + (P.getX(k) - o.x) * w, o.y + (P.getY(k) - o.y) * w, o.z + (P.getZ(k) - o.z) * w); } }
  g.computeVertexNormals();
  if (color) { const q = new Float32Array(P.count * 3), a = new THREE.Color(); for (let k = 0; k < P.count; k++) { color(a, Math.floor(k / (sides + 1)) / segs); q.set([a.r, a.g, a.b], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(q, 3)); }
  return g;
}

// ---------- moving things ----------
// Many copies of one shape, each turning around its own axis.
export class Turners {
  constructor(scene, g, material) { Object.assign(this, { scene, g, material, list: [] }); }
  add(matrix, speed, color = 0xffffff) { this.list.push({ matrix, speed, a: this.list.length * 1.3, color }); }
  build() {
    if (!this.list.length) return;
    this.m = new THREE.InstancedMesh(this.g, this.material, this.list.length); this.m.castShadow = true; this.m.receiveShadow = true; this.m.frustumCulled = false;
    const c = new THREE.Color(); this.list.forEach((q, i) => this.m.setColorAt(i, c.set(q.color))); this.scene.add(this.m); this.update(0);
  }
  update(dt) { if (!this.m) return; const r = new THREE.Matrix4(), o = new THREE.Matrix4(); this.list.forEach((q, i) => { q.a += q.speed * dt; this.m.setMatrixAt(i, o.multiplyMatrices(q.matrix, r.makeRotationZ(q.a))); }); this.m.instanceMatrix.needsUpdate = true; }
}
const vmat = (o = {}) => cheapen(seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...o })), seeThrough);
const live = (b, key, make) => { b.liveKeys ||= {}; if (!b.liveKeys[key]) { b.liveKeys[key] = make(); b.live.push(b.liveKeys[key]); } return b.liveKeys[key]; };

// Eight folded petals around a knob, like a paper windmill.
const rotorGeo = () => once('rotor', () => {
  const pos = [], col = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283, R = (r, d, z) => [Math.cos(a + d) * r, Math.sin(a + d) * r, z], c = k % 2 ? [1, 1, 1] : [1, 0.93, 0.8];
    const row = (r) => [R(r, 0, 0.02), R(r, 0.2 + r * 0.14, 0.1 + 0.2 * Math.sin(r * 3)), R(r, 0.5, 0.04 + r * 0.3)];
    const rs = [0.08, 0.35, 0.62, 0.86, 1.0]; for (let i = 0; i < 4; i++) { const p = row(rs[i]), q = row(rs[i + 1]); if (i === 3) q[2] = q[1]; for (let j = 0; j < 2; j++) { pos.push(...p[j], ...q[j], ...p[j + 1], ...p[j + 1], ...q[j], ...q[j + 1]); const s = j ? 0.72 : 1; for (let n = 0; n < 6; n++) col.push(c[0] * s, c[1] * s, c[2] * s); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const knob = paint(new THREE.IcosahedronGeometry(0.13, 1).translate(0, 0, 0.14), (c) => c.setRGB(1, 0.8, 0.3)); knob.deleteAttribute('uv');
  return mergeGeometries([g, knob]);
});
const WIND = [0xf2604a, 0xffb52e, 0x2fb8a8, 0xf58ab0, 0x5a7ae0, 0xf6efe0];
export function pinwheel(b, x, y, z, s, rnd, yaw = rnd() * 6.28) {
  const h = (3 + rnd() * 3) * s, bendX = (rnd() - 0.5) * 0.8 * s;
  b.B.add(limb([[x, y - 0.4, z], [x + bendX, y + h * 0.5, z], [x, y + h, z]], 0.14 * s, 0.07 * s, { sides: 6, segs: 6 }), 'std', null, 0x7a8a3a);
  for (const k of [0.3, 0.5]) b.B.add(geo.sphereLo, 'std', mat([x + bendX * 0.8 + Math.cos(k * 20) * 0.5 * s, y + h * k, z + Math.sin(k * 20) * 0.5 * s], [0.4, k * 20, 0.3], [0.55 * s, 0.07 * s, 0.22 * s]), 0x8a9c3e);
  live(b, 'wind', () => new Turners(b.scene, rotorGeo(), vmat())).add(new THREE.Matrix4().multiplyMatrices(mat([x + Math.sin(yaw) * 0.15 * s, y + h, z + Math.cos(yaw) * 0.15 * s], [-0.2, yaw, 0], s * (1.25 + rnd() * 0.5)), new THREE.Matrix4()), 0.8 + rnd() * 1.6, pick(rnd, WIND));
}

// A cog, lying in the xy plane.
export const gearGeo = (n = 14, hub = true) => once('gear' + n + hub, () => {
  const s = new THREE.Shape(); for (let i = 0; i < n * 4; i++) { const out = i % 4 === 1 || i % 4 === 2, r = out ? 1.14 : 0.95, a = ((i + (i % 4 === 1 ? 0.15 : i % 4 === 2 ? -0.15 : 0)) / (n * 4)) * 6.283; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (let k = 0; k < 5; k++) { const h = new THREE.Path(), a = k * 1.2566; const pts = []; for (let i = 0; i <= 5; i++) pts.push([a + 0.18 + (i / 5) * 0.9, 0.78]); for (let i = 5; i >= 0; i--) pts.push([a + 0.28 + (i / 5) * 0.7, 0.36]); pts.forEach(([q, r], i) => h[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r)); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, curveSegments: 6 }).toNonIndexed(); g.translate(0, 0, -0.1); g.deleteAttribute('uv');
  const list = [paint(g, (c, x, y, z, ny, i) => c.setScalar(Math.hypot(x, y) > 0.9 ? 1.05 : 0.86))];
  if (hub) { const c = new THREE.CylinderGeometry(0.2, 0.24, 0.42, 14).rotateX(Math.PI / 2).toNonIndexed(); c.deleteAttribute('uv'); list.push(paint(c, (q) => q.setRGB(0.5, 0.46, 0.44))); }
  return mergeGeometries(list);
});
export function bigGear(b, x, y, z, r, yaw, speed, color, tilt = 0) {
  live(b, 'gears', () => new Turners(b.scene, gearGeo(), vmat({ metalness: 0.65, roughness: 0.38 }))).add(mat([x, y, z], [tilt, yaw, 0], [r, r, r * 0.8]), speed, color);
}

// ---------- Vindhem: a windy meadow ----------
// A dandelion as tall as a house: a ball of seeds, each with its own little parasol.
const seedBall = (far) => once('seed' + far, () => {
  const pos = [], col = [], n = far ? 60 : 170;
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * r, y, Math.sin(a) * r), u = V(0, 1, 0.01).cross(d).normalize(), w = d.clone().cross(u), o = 0.92 + (i % 3) * 0.05;
    const p = (v, k) => { pos.push(v.x, v.y, v.z); col.push(...k); }, stem = [0.85, 0.7, 0.45], tip = [1.0, 0.97, 0.9];
    if (!far) { p(d.clone().multiplyScalar(0.15), stem); p(d.clone().multiplyScalar(o).addScaledVector(u, 0.012), tip); p(d.clone().multiplyScalar(o).addScaledVector(u, -0.012), tip); }
    const m = far ? 3 : 6, sz = far ? 0.32 : 0.17; for (let k = 0; k < m; k++) { const q = (k / m) * 6.283, q2 = q + 0.5, c = d.clone().multiplyScalar(o); p(c, [0.95, 0.85, 0.65]); p(c.clone().addScaledVector(u, Math.cos(q) * sz).addScaledVector(w, Math.sin(q) * sz).addScaledVector(d, 0.07), tip); p(c.clone().addScaledVector(u, Math.cos(q2) * sz).addScaledVector(w, Math.sin(q2) * sz).addScaledVector(d, 0.07), tip); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < N.count; i++) { const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)) || 1; N.setXYZ(i, P.getX(i) / l, P.getY(i) / l, P.getZ(i) / l); }
  return g;
});
export function dandelion(B, x, y, z, s, rnd) {
  const h = (2.8 + rnd() * 2.6) * s, bx = (rnd() - 0.5) * 1.6 * s, bz = (rnd() - 0.5) * 1.6 * s, r = (1.15 + rnd() * 0.4) * s;
  B.add(limb([[x, y - 0.4, z], [x + bx, y + h * 0.55, z + bz], [x + bx * 0.6, y + h, z + bz * 0.6]], 0.13 * s, 0.075 * s, { sides: 6, segs: B.far ? 3 : 7 }), 'std', null, 0x9aa24a);
  B.add(geo.sphereLo, 'std', mat([x + bx * 0.6, y + h, z + bz * 0.6], [0, 0, 0], r * 0.2), 0xc89a4a);
  B.add(seedBall(!!B.far), 'foliage', mat([x + bx * 0.6, y + h, z + bz * 0.6], [rnd(), rnd() * 6, 0], r), 0xfff6ea);
  if (!B.far) for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(); B.add(geo.sphereLo, 'std', mat([x + Math.cos(a) * 0.7 * s, y + 0.18 * s, z + Math.sin(a) * 0.7 * s], [0, -a, 0.25], [0.85 * s, 0.05 * s, 0.19 * s]), 0x7c8c34, 0.1); }
}
const hullGeo = () => once('hull', () => {
  // a round-bellied boat: sections along z, open on top
  const n = 16, m = 12, pos = [], idx = [], col = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = Math.pow(Math.sin(Math.min(1, t * 0.9 + 0.1) * Math.PI), 0.55) * 1.35, d = 0.4 + 0.9 * Math.sin((t * 0.85 + 0.1) * Math.PI), sheer = 0.75 * (t * 2 - 1) ** 2; for (let j = 0; j <= m; j++) { const a = (j / m - 0.5) * Math.PI; pos.push(Math.sin(a) * w, sheer - Math.cos(a) * d * (1 - 0.0) , (t - 0.5) * 6); const st = Math.floor((j / m) * 12) % 2 ? 0.86 : 1; const q = j < 2 || j > m - 2 ? [1, 0.93, 0.82] : [st * 0.92, st * 0.5, st * 0.4]; col.push(...q); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = i * (m + 1) + j; idx.push(o, o + m + 1, o + 1, o + 1, o + m + 1, o + m + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
const sailGeo = () => once('sail', () => { const g = new THREE.PlaneGeometry(1, 1, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, (u - 0.5) * (1.1 - v * 0.45), v, Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.2) * 0.38); } g.computeVertexNormals(); return g; });
// A boat hauled up on stilts and turned into a home, with its sails still up.
export function boatHouse(B, x, y, z, yaw, s, rnd, tint = null) {
  const A = at(x, y, z, yaw), c = tint ?? pick(rnd, [0xffffff, 0xd8f0ea, 0xffe6b8]), H = 2.6 * s;
  for (const [lx, lz] of [[-0.8, -1.5], [0.8, -1.5], [-0.8, 1.5], [0.8, 1.5]]) { const a = A(lx * 1.5 * s, -1.4, lz * 1.15 * s), d = A(lx * s, H - 0.5 * s, lz * s); B.add(limb([a, [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2], d], 0.14 * s, 0.11 * s, { sides: 6, segs: 3 }), 'std', null, 0x6e4a34); }
  B.add(hullGeo(), 'foliage', mat(A(0, H, 0), [0, yaw, 0], s), c, 0.04);
  B.add(geo.box, 'std', mat(A(0, H - 0.05 * s, 0), [0, yaw, 0], [2.2 * s, 0.12 * s, 4.4 * s]), 0xb98a5a, 0.05);
  // cabin with a barrel roof, round windows, a ladder and a lantern
  B.add(geo.box, 'std', mat(A(0, H + 0.6 * s, -0.5 * s), [0, yaw, 0], [1.7 * s, 1.3 * s, 2.3 * s]), 0xfbf0dc);
  B.add(geo.cyl24, 'std', mat(A(0, H + 1.2 * s, -0.5 * s), [Math.PI / 2, yaw, 0], [1.0 * s, 2.6 * s, 0.55 * s]), pick(rnd, [0x2f8f8c, 0xe07a3a, 0x4a62b8]));
  B.add(geo.box, 'std', mat(A(0, H + 0.5 * s, 0.67 * s), [0, yaw, 0], [0.7 * s, 1.1 * s, 0.08 * s]), 0x3a6a78);
  for (const sx of [-1, 1]) for (const lz of [-1.1, -0.1]) { B.add(geo.cyl, 'metal', mat(A(sx * 0.86 * s, H + 0.7 * s, lz * s), [0, yaw, Math.PI / 2], [0.27 * s, 0.08 * s, 0.27 * s]), 0xd8a850); B.add(geo.cyl, 'glow', mat(A(sx * 0.9 * s, H + 0.7 * s, lz * s), [0, yaw, Math.PI / 2], [0.19 * s, 0.05 * s, 0.19 * s]), 0xffd890); }
  for (let i = 0; i < 6; i++) B.add(geo.box, 'std', mat(A(1.55 * s, (0.2 + i * 0.42) * s, 0.9 * s), [0, yaw, 0.2], [0.08 * s, 0.07 * s, 0.7 * s]), 0x8a6040);
  const mh = 6.2 * s; B.add(geo.cyl, 'std', mat(A(0, H + mh / 2, 1.2 * s), [0, 0, 0], [0.09 * s, mh, 0.09 * s]), 0x7a5238);
  const sc = pick(rnd, [0xf2604a, 0xffb52e, 0x2fb8a8, 0xf58ab0]);
  B.add(sailGeo(), 'foliage', mat(A(0, H + 1.7 * s, 1.3 * s), [0, yaw, 0], [3.6 * s, 3.9 * s, 2.6 * s]), sc);
  B.add(sailGeo(), 'foliage', mat(A(0, H + 2.7 * s, 1.36 * s), [0, yaw, 0], [3.0 * s, 0.8 * s, 2.6 * s]), 0xfff4e0);
  for (const k of [1.7, 5.6]) B.add(geo.cyl6, 'std', mat(A(0, H + k * s, 1.25 * s), [0, yaw, Math.PI / 2], [0.055 * s, (k < 3 ? 4 : 2.4) * s, 0.055 * s]), 0x7a5238);
}

// ---------- Sandara: the sea that dried up ----------
export function ribs(B, x, y, z, yaw, s, rnd, n = 7) {
  const A = at(x, y, z, yaw), bone = 0xf2e4cc; const sp = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = (2.6 + Math.sin(t * Math.PI) * 2.4) * s, h = (4.2 + Math.sin(t * Math.PI) * 3.4) * s, lz = (t - 0.5) * n * 2.1 * s, tw = (rnd() - 0.5) * 0.4; sp.push(A(0, h * 0.99, lz)); if (i === n) break; for (const k of [-1, 1]) { if (rnd() < 0.12) continue; B.add(limb([A(k * 0.15 * s, h, lz), A(k * w * 0.8, h * 0.86, lz + tw), A(k * w * 1.08, h * 0.45, lz + tw), A(k * w * 0.72, -1, lz + tw * 1.5)], 0.4 * s, 0.15 * s, { sides: 7, segs: B.far ? 5 : 10 }), 'std', null, bone, 0.05); } }
  B.add(limb(sp, 0.42 * s, 0.24 * s, { segs: n * 2, sides: 7 }), 'std', null, bone); for (const p of sp) B.add(geo.sphereLo, 'std', mat(p, [0, yaw, 0], [0.62 * s, 0.55 * s, 0.4 * s]), 0xe4d2b4);
}
// A sea snail's shell: a tube winding round and growing.
const shellGeo = () => once('shell', () => {
  const pos = [], col = [], idx = [], n = 84, m = 13, turns = 3.6;
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.283, g = Math.pow(0.36, (1 - t) * turns), R = g * 0.62, r = g * 0.56, cy = (1 - g) * 1.35 + 0.0; for (let j = 0; j <= m; j++) { const q = (j / m) * 6.283, rr = r * (1 + 0.07 * Math.cos(a * 9)); pos.push(Math.cos(a) * (R + Math.cos(q) * rr), cy + Math.sin(q) * rr * 1.05, Math.sin(a) * (R + Math.cos(q) * rr)); const st = 0.5 + 0.5 * Math.sin(q * 3 + a * 0.5); col.push(1, 0.78 + st * 0.2, 0.66 + st * 0.3); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = i * (m + 1) + j; idx.push(o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
export function shellHouse(B, x, y, z, yaw, s, rnd, tint = null) {
  const A = at(x, y, z, yaw), c = tint ?? pick(rnd, [0xffffff, 0xffd8c8, 0xd8f0ee, 0xfff0c0]), k = 3.1 * s, y0 = 0.95 * s, spin = 0.3;
  B.add(shellGeo(), 'gloss', mat(A(0, y0, 0), [0, yaw + spin, 0], k), c);
  B.add(geo.cyl24, 'std', mat(A(0, -0.65, 0), [0, 0, 0], [3.9 * s, 1.5, 3.9 * s]), 0xb88a6c);
  // Where the outer whorl's wall is, in the direction a (local, 0 = the door).
  const wall = (a, lift = 0) => { const T = 3.6 * 6.283, q = Math.PI / 2 - (a - spin); let ang = q; while (ang < T - 6.283) ang += 6.283; while (ang > T) ang -= 6.283; const g = Math.pow(0.36, (1 - ang / T) * 3.6), R = g * 0.62, r = g * 0.56, cy = (1 - g) * 1.35, e = Math.asin(Math.max(-1, Math.min(1, lift))), o = (R + Math.cos(e) * r) * k; return A(Math.sin(a) * o, y0 + (cy + Math.sin(e) * r * 1.05) * k, Math.cos(a) * o); };
  const d = wall(-0.35), dy = y + 1.25 * s, da = yaw - 0.35;
  B.add(geo.cyl24, 'std', mat([d[0], dy, d[2]], [Math.PI / 2, da, 0], [1.0 * s, 0.9 * s, 1.3 * s]), 0x3f8f92); B.add(geo.cyl24, 'std', mat([d[0] + Math.sin(da) * 0.42 * s, dy, d[2] + Math.cos(da) * 0.42 * s], [Math.PI / 2, da, 0], [0.82 * s, 0.1 * s, 1.12 * s]), 0x24485a);
  B.add(geo.sphereLo, 'glow', mat([d[0] + Math.sin(da) * 0.5 * s + Math.cos(da) * 0.5 * s, dy, d[2] + Math.cos(da) * 0.5 * s - Math.sin(da) * 0.5 * s], [0, 0, 0], 0.08 * s), 0xffd890);
  for (const a of [0.55, 1.5, 2.5, -1.35, -2.3]) { const p = wall(a, 0.3); B.add(geo.torus, 'metal', mat(p, [0, yaw + a, 0], [0.42 * s, 0.42 * s, 0.9 * s]), 0xd8a850); B.add(geo.cyl, 'glow', mat(p, [Math.PI / 2, yaw + a, 0], [0.38 * s, 0.14 * s, 0.38 * s]), 0xffcf80); }
}
// Coral as big as a tree.
const coralGeo = (k, fine) => once('coral' + k + fine, () => {
  const R = rng(k * 77 + 5), out = [];
  const grow = (p, d, l, r, depth) => { const e = V(...p).addScaledVector(d, l), mid = V(...p).addScaledVector(d, l * 0.5).add(V((R() - 0.5) * l * 0.2, 0, (R() - 0.5) * l * 0.2)); out.push(limb([p, mid.toArray(), e.toArray()], r, r * 0.72, fine ? { sides: 7, segs: 4 } : { sides: 5, segs: 2 })); if (depth === 0) { const b = new THREE.IcosahedronGeometry(r * (fine ? 1.05 : 1.15), fine ? 1 : 0).translate(e.x, e.y, e.z); out.push(b); return; } const n = depth > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R(), sp = 0.55 + R() * 0.3; grow(e.toArray(), d.clone().add(V(Math.cos(a) * sp, 0.25, Math.sin(a) * sp)).normalize(), l * 0.72, r * 0.72, depth - 1); } };
  grow([0, -0.2, 0], V(0, 1, 0), 1.2, 0.26, 3);
  return paint(mergeGeometries(out.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; })), (c, x, y) => c.setScalar(0.62 + Math.min(1, y / 3.4) * 0.5));
});
export const CORALS = [0xf2705a, 0xf5a04a, 0xe86a9a, 0x9a6ad0, 0x35b0a8, 0xf6d060];
export function coralTree(B, x, y, z, s, rnd, colors = CORALS) {
  const c = pick(rnd, colors);
  if (B.far) { for (let i = 0; i < 4; i++) { const a = i * 1.57; B.add(geo.cone7, 'std', mat([x + Math.cos(a) * 0.5 * s, y + 1.3 * s, z + Math.sin(a) * 0.5 * s], [Math.sin(a) * 0.35 + Math.PI, 0, -Math.cos(a) * 0.35], [0.45 * s, 2.8 * s, 0.45 * s]), c); } return; }
  B.add(coralGeo(Math.floor(rnd() * 3), s > 2 && !LOW), 'std', mat([x, y, z], [0, rnd() * 6, 0], s * (0.85 + rnd() * 0.4)), c);
}
// A flat fan of coral, and a cluster of open tubes.
export function seaFan(B, x, y, z, s, rnd, color = pick(rnd, CORALS)) {
  const yaw = rnd() * 6, A = at(x, y, z, yaw), n = B.far ? 5 : 11;
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.1, l = (2.1 + Math.cos(a) * 1.1) * s; B.add(limb([A(0, -0.2, 0), A(Math.sin(a) * l * 0.4, Math.cos(a) * l * 0.55, 0.1), A(Math.sin(a) * l * 1.0, Math.cos(a) * l * 0.95 + 0.2, 0)], 0.1 * s, 0.05 * s, { sides: 5, segs: 5 }), 'std', null, color, 0.08); }
  if (!B.far) for (const k of [0.45, 0.72, 0.95]) B.add(limb(Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 2.0, l = (2.1 + Math.cos(a) * 1.1) * s * k; return A(Math.sin(a) * l, Math.cos(a) * l + 0.1, 0.04); }), 0.05 * s, 0.05 * s, { sides: 4, segs: 12 }), 'std', null, color);
}
export function tubes(B, x, y, z, s, rnd, color = pick(rnd, CORALS)) {
  const g = lathe('tube', [[0.1, 0], [0.16, 0.3], [0.17, 0.7], [0.24, 0.98], [0.2, 1.0], [0.12, 0.8], [0.0, 0.6]], 10), n = B.far ? 3 : 6;
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = i ? 0.5 * s : 0, h = (1.2 + rnd() * 1.9) * s; B.add(g, 'foliage', mat([x + Math.cos(a) * d, y - 0.15, z + Math.sin(a) * d], [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22], [1.7 * s, h, 1.7 * s]), color, 0.05); B.add(geo.cyl, 'std', mat([x + Math.cos(a) * d * 1.3, y - 0.15 + h * 0.8, z + Math.sin(a) * d * 1.3], [0, 0, 0], [0.24 * s, 0.05, 0.24 * s]), 0x3a2440); }
}

// ---------- Mossmyr: kettles and lanterns ----------
export function kettleHouse(B, x, y, z, yaw, s, rnd, tint = null) {
  const A = at(x, y, z, yaw), c = tint ?? pick(rnd, [0xc84a3a, 0x2f7f86, 0xd89a3a, 0x7a4a9a]), dark = 0x2a2230;
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; B.add(geo.sphere, 'metal', mat(A(Math.cos(a) * 2.1 * s, -0.1, Math.sin(a) * 2.1 * s), [0, 0, 0], [0.45 * s, 0.75 * s, 0.45 * s]), 0xb88a48); }
  B.add(lathe('kettle', [[0, 0.1], [0.75, 0.12], [1.0, 0.42], [0.97, 0.75], [0.72, 1.06], [0.46, 1.18], [0.0, 1.2]], 30), 'gloss', mat(A(0, 0, 0), [0, yaw, 0], [2.9 * s, 2.9 * s, 2.9 * s]), c);
  B.add(geo.torus, 'metal', mat(A(0, 1.25 * s, 0), [Math.PI / 2, 0, 0], [2.93 * s, 2.93 * s, 0.9 * s]), 0xd8a850);
  B.add(geo.dome, 'gloss', mat(A(0, 3.35 * s, 0), [0, 0, 0], [1.45 * s, 0.75 * s, 1.45 * s]), c); B.add(geo.torus, 'metal', mat(A(0, 3.38 * s, 0), [Math.PI / 2, 0, 0], [1.45 * s, 1.45 * s, 0.8 * s]), 0xd8a850); B.add(geo.sphereLo, 'metal', mat(A(0, 4.2 * s, 0), [0, 0, 0], 0.27 * s), 0xe8b858);
  // spout with steam, and a big handle over the top
  const tip = A(4.4 * s, 3.5 * s, 0); B.add(limb([A(2.3 * s, 1.2 * s, 0), A(3.5 * s, 1.5 * s, 0), A(3.7 * s, 2.7 * s, 0), tip], 0.62 * s, 0.26 * s, { sides: 12, segs: 12 }), 'gloss', null, c); B.add(geo.torus, 'metal', mat(tip, [Math.PI / 2, 0, -0.5], 0.3 * s), 0xd8a850); (B.smoke ||= []).push({ x: tip[0], y: tip[1] + 0.2, z: tip[2], s: 0.5 * s });
  B.add(limb([A(-2.0 * s, 2.8 * s, 0), A(-2.3 * s, 5 * s, 0), A(0, 6.1 * s, 0), A(2.3 * s, 5 * s, 0), A(2.0 * s, 2.8 * s, 0)], 0.13 * s, 0.13 * s, { sides: 8, segs: 20 }), 'metal', null, 0xb88a48); B.add(limb([A(-1.1 * s, 5.85 * s, 0), A(0, 6.1 * s, 0), A(1.1 * s, 5.85 * s, 0)], 0.24 * s, 0.24 * s, { sides: 8, segs: 6 }), 'std', null, dark);
  B.add(geo.torus, 'metal', mat(A(0, 1.1 * s, 2.78 * s), [-0.1, yaw, 0], [0.85 * s, 1.05 * s, 1 * s]), 0xd8a850); B.add(geo.cyl24, 'std', mat(A(0, 1.1 * s, 2.74 * s), [Math.PI / 2 - 0.1, yaw, 0], [0.82 * s, 0.22 * s, 1.0 * s]), 0x5a3a2a);
  for (const a of [0.85, -0.85, 1.9, -1.9, 3.14]) { const p = A(Math.sin(a) * 2.78 * s, 1.75 * s, Math.cos(a) * 2.78 * s); B.add(geo.torus, 'metal', mat(p, [-0.15, yaw + a, 0], [0.45 * s, 0.45 * s, 0.9 * s]), 0xd8a850); B.add(geo.cyl, 'glow', mat(p, [Math.PI / 2 - 0.15, yaw + a, 0], [0.41 * s, 0.14 * s, 0.41 * s]), 0xffb648); }
}
// A plant that hangs its lanterns over the water.
export const bulbGeo = () => lathe('bulb', [[0, 0], [0.32, 0.12], [0.5, 0.45], [0.42, 0.8], [0.2, 1.02], [0.0, 1.05]], 14);
export function lanternTree(B, x, y, z, s, rnd, light = pick(rnd, [0xffa838, 0xffc860, 0x58e8d8, 0xff7ab0])) {
  const n = B.far ? 2 : 3 + Math.floor(rnd() * 2), a0 = rnd() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.283, h = (4.4 + rnd() * 3) * s, r = (1.8 + rnd() * 1.4) * s, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, drop = h * (0.62 + rnd() * 0.12);
    B.add(limb([[x + Math.cos(a) * 0.3 * s, y - 0.4, z + Math.sin(a) * 0.3 * s], [x + Math.cos(a) * 0.15 * s, y + h * 0.6, z + Math.sin(a) * 0.15 * s], [x + Math.cos(a) * r * 0.55, y + h, z + Math.sin(a) * r * 0.55], [X, y + h * 0.93, Z], [X, y + drop, Z]], 0.24 * s, 0.05 * s, { sides: 6, segs: B.far ? 6 : 14 }), 'std', null, 0x34506a, 0.08);
    B.add(bulbGeo(), 'glow', mat([X, y + drop - 0.95 * s, Z], [0, 0, 0], 0.92 * s), light); if (B.far) continue;
    for (let k = 0; k < 5; k++) { const q = k * 1.2566; B.add(geo.sphereLo, 'std', mat([X + Math.cos(q) * 0.33 * s, y + drop - 0.08 * s, Z + Math.sin(q) * 0.33 * s], [0, -q, -0.75], [0.42 * s, 0.05 * s, 0.17 * s]), 0x3f7a78); }
  }
  if (!B.far) for (let i = 0; i < 6; i++) { const a = i * 1.05; B.add(geo.sphereLo, 'std', mat([x + Math.cos(a) * 0.9 * s, y + 0.25 * s, z + Math.sin(a) * 0.9 * s], [0, -a, 0.35], [1.1 * s, 0.06 * s, 0.3 * s]), i % 2 ? 0x3f7a78 : 0x5a4a8a); }
}
// Broad cups on stalks, holding water that shines.
export function cupFlower(B, x, y, z, s, rnd, color = 0x7a4a9a, light = 0x58e8d8) {
  const h = (0.7 + rnd() * 1.4) * s; B.add(geo.cyl6, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.13 * s, h + 0.4, 0.13 * s]), 0x3a5a6a);
  B.add(lathe('cup', [[0.1, 0], [0.5, 0.12], [0.85, 0.42], [1.0, 0.7], [0.92, 0.66], [0.7, 0.42], [0.0, 0.34]], B.far ? 10 : 18), 'foliage', mat([x, y + h - 0.1 * s, z], [0, 0, 0], s), color); B.add(geo.cyl, 'glow', mat([x, y + h + 0.36 * s, z], [0, 0, 0], [0.68 * s, 0.05, 0.68 * s]), light);
}

// ---------- Frostheim: a storm that froze ----------
// A breaking wave of ice with a curling crest.
const waveGeo = () => once('wave', () => {
  const prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; if (t < 0.42) { const k = t / 0.42; prof.push([-4.2 + k * 3.5, k ** 1.9 * 4.6]); } else { const k = (t - 0.42) / 0.58, a = 2.55 - k * 4.5, r = 2.2 * (1 - k * 0.42); prof.push([1.12 + Math.cos(a) * r, 3.35 + Math.sin(a) * r * 1.0]); } }
  const inner = [[0.9, 2.9], [0.2, 1.6], [0.6, 0.5], [2.2, -0.2]], all = prof.concat(inner), n = 22, pos = [], col = [], idx = [], m = all.length;
  for (let i = 0; i <= n; i++) { const u = i / n, e = Math.pow(Math.sin((u * 0.9 + 0.05) * Math.PI), 0.7); for (let j = 0; j < m; j++) { const [px, py] = all[j], w = fbm(u * 6 + 3, j * 0.35, 2) - 0.4; pos.push(px * (0.55 + e * 0.45) + w * 0.5, py * e - (1 - e) * 0.6 + w * 0.3, (u - 0.5) * 11 + Math.sin(j * 0.4 + u * 7) * 0.25); const crest = Math.max(0, 1 - Math.abs(j - 19) / 7), k = 0.45 + py / 6 * 0.45; const st = 0.8 * Math.max(0, Math.sin(j * 1.25 + fbm(u * 5, j * 0.2, 2) * 8)) ** 3 * (1 - crest); col.push(k * 0.16 + crest * 0.8 + st * 0.3, k * 0.62 + crest * 0.45 + st * 0.3, k * 0.78 + crest * 0.36 + st * 0.26); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const o = i * m + j; idx.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});
export function iceWave(B, x, y, z, s, yaw, rnd) {
  B.add(waveGeo(), 'ice', mat([x, y - 0.5 * s, z], [0, yaw, 0], [s, s * (0.9 + rnd() * 0.3), s]), 0xffffff);
  if (B.far) return; const A = at(x, y - 0.5 * s, z, yaw);
  for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, l = (0.6 + rnd() * 1.3) * s; B.add(geo.cone7, 'ice', mat(A((2.55 + Math.cos(u * 6) * 0.15) * s, (3.0 - u * u * 5) * s - l * 0.4, u * 8 * s), [Math.PI, 0, 0], [0.17 * s, l, 0.17 * s]), 0xd8fbff); }
  for (let i = 0; i < 8; i++) B.add(geo.ico, 'ice', mat(A((3.2 + rnd() * 1.6) * s, (3.4 + rnd() * 1.8) * s, (rnd() - 0.5) * 7 * s), [rnd() * 3, rnd() * 3, 0], (0.05 + rnd() * 0.08) * s), 0xffffff);
}
// A fat iron stove big enough to live in.
export function stoveHouse(B, x, y, z, yaw, s, rnd, tint = null) {
  const A = at(x, y, z, yaw), c = tint ?? pick(rnd, [0x3a4a5a, 0x7a3a34, 0x2f5f5a]);
  for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) B.add(limb([A(lx * s, 1.0 * s, lz * s), A(lx * 1.35 * s, 0.5 * s, lz * 1.35 * s), A(lx * 1.25 * s, -0.4, lz * 1.25 * s)], 0.28 * s, 0.2 * s, { sides: 7, segs: 6 }), 'metal', null, 0xb88a48);
  B.add(lathe('stove', [[0, 0.2], [0.8, 0.22], [0.94, 0.42], [1.0, 0.8], [0.93, 1.15], [0.78, 1.36], [0.84, 1.42], [0.8, 1.5], [0.0, 1.62]], 28), 'metal', mat(A(0, 0, 0), [0, yaw, 0], [2.5 * s, 2.7 * s, 2.5 * s]), c);
  for (const k of [1.3, 3.0]) B.add(geo.torus, 'metal', mat(A(0, k * s, 0), [Math.PI / 2, 0, 0], [2.5 * s, 2.5 * s, 1 * s]), 0xc89a52);
  B.add(geo.torus, 'metal', mat(A(0, 1.9 * s, 2.42 * s), [0, yaw, 0], [1.05 * s, 1.05 * s, 1.6 * s]), 0xc89a52); B.add(geo.cyl24, 'glow', mat(A(0, 1.9 * s, 2.4 * s), [Math.PI / 2, yaw, 0], [1.0 * s, 0.1 * s, 1.0 * s]), 0xff8a2a); for (const k of [-0.5, 0, 0.5]) B.add(geo.box, 'metal', mat(A(k * s, 1.9 * s, 2.52 * s), [0, yaw, 0], [0.13 * s, 1.8 * s, 0.08 * s]), 0x24282e);
  for (const a of [1.2, -1.2, 2.2, -2.2]) { const p = A(Math.sin(a) * 2.47 * s, 2.3 * s, Math.cos(a) * 2.47 * s); B.add(geo.cyl, 'glow', mat(p, [Math.PI / 2, yaw + a, 0], [0.36 * s, 0.12 * s, 0.36 * s]), 0xffc060); B.add(geo.torus, 'metal', mat(p, [0, yaw + a, 0], 0.38 * s), 0xc89a52); }
  const top = A(0.9 * s, 8.4 * s, -0.4 * s); B.add(limb([A(-0.3 * s, 4.0 * s, -0.4 * s), A(-0.4 * s, 5.4 * s, -0.4 * s), A(0.9 * s, 6.2 * s, -0.4 * s), top], 0.42 * s, 0.42 * s, { sides: 10, segs: 14 }), 'metal', null, c); B.add(geo.cone, 'metal', mat([top[0], top[1] + 0.55 * s, top[2]], [0, 0, 0], [0.85 * s, 0.5 * s, 0.85 * s]), 0xc89a52); (B.smoke ||= []).push({ x: top[0], y: top[1] + 0.4, z: top[2], s: 0.6 * s });
  B.add(geo.dome, 'std', mat(A(0.1 * s, 3.95 * s, 0.1 * s), [0, 0, 0], [2.1 * s, 0.75 * s, 2.0 * s]), 0xfaf6fa); B.add(geo.sphere, 'std', mat(A(0, -0.1, 0), [0, 0, 0], [3.4 * s, 0.6, 3.4 * s]), 0xf4f0f8);
}
export function snowPine(B, x, y, z, s, rnd) {
  const h = (3.4 + rnd() * 2.6) * s, n = B.far ? 2 : 4; B.add(geo.cyl6, 'std', mat([x, y + h * 0.15, z], [0, 0, 0], [0.17 * s, h * 0.4, 0.17 * s]), 0x6a4a58);
  for (let i = 0; i < n; i++) { const k = i / n, r = (1.5 - k * 1.05) * s, yy = y + h * (0.22 + k * 0.78); B.add(lathe('skirt', [[0.0, 1.0], [0.22, 0.62], [0.62, 0.2], [1.0, 0.0], [0.8, 0.02], [0.0, 0.2]], 11), 'foliage', mat([x, yy - 0.2 * s, z], [(rnd() - 0.5) * 0.12, rnd() * 6, 0], [r, h * 0.42, r]), i % 2 ? 0x8a5a8c : 0x74507e, 0.05); B.add(lathe('skirt', [], 11), 'foliage', mat([x, yy + 0.1 * s, z], [0, rnd() * 6, 0], [r * 0.72, h * 0.31, r * 0.72]), 0xfff4f6); }
}

// ---------- Glödverket: the forge ----------
export function basalt(B, x, y, z, s, rnd, color = 0x4a4c58, glow = 0) {
  const n = B.far ? 4 : 11; for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i) * 0.78 * s, h = Math.max(0.5, (4.6 - d * 1.0 / s + (rnd() - 0.5) * 2.4)) * s; B.add(geo.cyl6, 'flat', mat([x + Math.cos(a) * d, y + h / 2 - 1.2, z + Math.sin(a) * d], [0, 0.2, 0], [0.55 * s, h + 1.2, 0.55 * s]), color, 0.12); if (glow && rnd() < 0.25) B.add(geo.cyl6, 'glow', mat([x + Math.cos(a) * d, y + h - 0.6, z + Math.sin(a) * d], [0, 0.2, 0], [0.45 * s, 0.06, 0.45 * s]), glow); }
}
// A crucible on a gantry, tipped so that the metal runs out.
export function crucible(B, x, y, z, yaw, s, rnd) {
  const A = at(x, y, z, yaw), H = 7 * s;
  for (const k of [-1, 1]) { B.add(limb([A(k * 3.4 * s, -1, -1.6 * s), A(k * 2.9 * s, H, 0)], 0.3 * s, 0.24 * s, { sides: 6, segs: 2 }), 'metal', null, 0x3f5f5c); B.add(limb([A(k * 3.4 * s, -1, 1.6 * s), A(k * 2.9 * s, H, 0)], 0.3 * s, 0.24 * s, { sides: 6, segs: 2 }), 'metal', null, 0x3f5f5c); B.add(geo.cyl, 'metal', mat(A(k * 2.6 * s, H, 0), [0, yaw, Math.PI / 2], [0.55 * s, 0.6 * s, 0.55 * s]), 0xd08a48); }
  B.add(lathe('pot', [[0, 0], [0.6, 0.05], [0.92, 0.5], [1.0, 1.2], [1.1, 1.3], [0.98, 1.3], [0.86, 0.9], [0, 0.85]], 24), 'metal', mat(A(0, H - 1.6 * s, 0), [0.55, yaw, 0], 2.1 * s), 0xb06a3a); B.add(geo.cyl24, 'glow', mat(A(0, H + 0.65 * s, 1.25 * s), [0.55, yaw, 0], [1.75 * s, 0.1 * s, 1.75 * s]), 0xff8a24);
  B.add(limb([A(0, H - 0.1 * s, 2.7 * s), A(0, H - 1.6 * s, 3.4 * s), A(0, H * 0.3, 3.6 * s), A(0, -0.5, 3.6 * s)], 0.42 * s, 0.24 * s, { sides: 8, segs: 10 }), 'glow', null, 0xffa030); B.add(geo.cyl24, 'glow', mat(A(0, 0.05, 3.7 * s), [0, 0, 0], [1.5 * s, 0.12, 1.5 * s]), 0xff7a1c);
}
// A foundry hall like a beehive of copper plates, with a glowing mouth.
export function kiln(B, x, y, z, yaw, s, rnd) {
  const A = at(x, y, z, yaw), c = pick(rnd, [0xb8683c, 0x3f7f7a, 0x9a5a3a]);
  B.add(lathe('kiln', [[1.05, -0.3], [1.0, 0.2], [0.96, 0.6], [0.78, 1.05], [0.46, 1.4], [0.34, 1.6], [0.36, 2.0], [0.42, 2.06], [0.3, 2.06]], 24), 'metal', mat(A(0, 0, 0), [0, yaw, 0], 3.0 * s), c); for (const [k, r] of [[0.3, 1.0], [1.5, 0.99], [2.7, 0.88], [3.7, 0.62]]) B.add(geo.torus, 'metal', mat(A(0, k * s, 0), [Math.PI / 2, 0, 0], [3.02 * r * s, 3.02 * r * s, 0.9 * s]), 0x2e3640);
  B.add(geo.torus, 'metal', mat(A(0, 1.2 * s, 2.85 * s), [-0.05, yaw, 0], [1.15 * s, 1.35 * s, 1.8 * s]), 0x2e3640); B.add(geo.cyl24, 'glow', mat(A(0, 1.2 * s, 2.82 * s), [Math.PI / 2, yaw, 0], [1.05 * s, 0.2 * s, 1.25 * s]), 0xff7a1c); for (const a of [1.2, -1.2, 2.4, -2.4]) B.add(geo.box, 'glow', mat(A(Math.sin(a) * 2.95 * s, 1.7 * s, Math.cos(a) * 2.95 * s), [0, yaw + a, 0], [0.45 * s, 0.75 * s, 0.1 * s]), 0xffb050);
  const t = A(0, 6.2 * s, 0); (B.smoke ||= []).push({ x: t[0], y: t[1], z: t[2], s });
}

// ---------- Korallrev: a reef in the sky ----------
// Jellyfish the size of balloons, drifting and pulsing. The shader moves them.
export function jellyfish(b, list) {
  const g = (() => {
    const out = [], bell = new THREE.SphereGeometry(1, 20, 9, 0, 6.2832, 0, 1.75).toNonIndexed(); bell.deleteAttribute('uv'); out.push(paint(bell, (c, x, y, z) => { const st = Math.abs(Math.sin(Math.atan2(z, x) * 4)); c.setRGB(1, 0.86 + st * 0.14, 0.9 + st * 0.1).multiplyScalar(0.7 + Math.max(0, y) * 0.4); }));
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 0.82, l = 2.4 + (i % 3) * 0.9; const t = limb([[Math.cos(a) * r, -0.1, Math.sin(a) * r], [Math.cos(a + 0.2) * r * 0.9, -l * 0.5, Math.sin(a + 0.2) * r * 0.9], [Math.cos(a) * r * 0.6, -l, Math.sin(a) * r * 0.6]], 0.05, 0.015, { sides: 4, segs: 8 }).toNonIndexed(); t.deleteAttribute('uv'); out.push(paint(t, (c) => c.setRGB(1, 0.8, 0.86))); }
    for (let i = 0; i < 4; i++) { const a = i * 1.57; const t = limb([[Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2], [Math.cos(a + 0.7) * 0.4, -0.9, Math.sin(a + 0.7) * 0.4], [Math.cos(a + 1.6) * 0.25, -2.0, Math.sin(a + 1.6) * 0.25]], 0.17, 0.05, { sides: 5, segs: 8 }).toNonIndexed(); t.deleteAttribute('uv'); out.push(paint(t, (c) => c.setRGB(1, 0.94, 0.9))); }
    return mergeGeometries(out);
  })();
  const time = { value: 0 }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.86, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.16 });
  m.onBeforeCompile = (sh) => { sh.uniforms.jt = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float jt;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float jp = float(gl_InstanceID) * 1.7, ju = sin(jt * 1.6 + jp), jd = clamp(0.2 - position.y, 0.0, 4.0);
    transformed.xz *= 1.0 + ju * (0.13 - 0.05 * position.y); transformed.y += -ju * 0.09 * max(position.y, 0.0);
    transformed.x += sin(jt * 1.3 + jp + position.y * 1.1) * jd * 0.16; transformed.z += cos(jt * 1.1 + jp + position.y * 1.3) * jd * 0.14;`); };
  m.customProgramCacheKey = () => 'jelly'; seeThrough(m);
  const mesh = new THREE.InstancedMesh(g, cheapen(m, seeThrough), list.length), c = new THREE.Color(), M = new THREE.Matrix4(); mesh.frustumCulled = false; mesh.castShadow = true; list.forEach((q, i) => mesh.setColorAt(i, c.set(q.color))); b.scene.add(mesh);
  const update = (dt) => { time.value += dt; const t = time.value; list.forEach((q, i) => { mesh.setMatrixAt(i, M.copy(mat([q.x + Math.sin(t * 0.08 + i) * 6, q.y + Math.sin(t * 0.8 + i * 1.7) * 0.7 * q.s, q.z + Math.cos(t * 0.07 + i * 2) * 6], [Math.sin(t * 0.3 + i) * 0.15, i, Math.cos(t * 0.27 + i) * 0.15], q.s))); }); mesh.instanceMatrix.needsUpdate = true; }; update(0);
  b.live.push({ update });
}
// Shoals that swim through the air, round and round a big loop.
export function shoals(b, list) {
  const body = new THREE.SphereGeometry(1, 10, 7).scale(0.2, 0.42, 1).toNonIndexed(), tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.85, 0, 0.5, -1.5, 0, 0, -1.25, 0, 0, -0.85, 0, 0, -1.25, 0, -0.5, -1.5, 0, 0.35, 0.2, 0, 0.75, -0.45, 0, 0.25, -0.5], 3)); tail.computeVertexNormals(); body.deleteAttribute('uv');
  const g = mergeGeometries([paint(body, (c, x, y, z) => { const s = Math.abs(((z + 1) * 2.4) % 1 - 0.5) < 0.17 ? 1 : 0.62; c.setRGB(1, s === 1 ? 0.96 : 0.62, s === 1 ? 0.88 : 0.42); if (z > 0.62 && y > 0.02 && y < 0.17) c.setRGB(0.08, 0.06, 0.1); }), paint(tail, (c) => c.setRGB(1, 0.75, 0.5))]);
  const time = { value: 0 }, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 }); m.onBeforeCompile = (sh) => { sh.uniforms.jt = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float jt;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(jt * 9.0 + float(gl_InstanceID) * 2.1 - position.z * 2.2) * (0.6 - position.z) * 0.16;'); }; m.customProgramCacheKey = () => 'shoal'; seeThrough(m);
  const fish = []; for (const q of list) for (let i = 0; i < q.n; i++) { const a = i * 2.4, r = Math.sqrt(i / q.n) * q.w; fish.push({ q, a: Math.cos(a) * r, h: Math.sin(a) * r * 0.55, l: ((i * 7) % 13) / 13 * 0.34, s: q.s * (0.75 + (i % 5) * 0.1) }); }
  const mesh = new THREE.InstancedMesh(g, cheapen(m, seeThrough), fish.length), c = new THREE.Color(), M = new THREE.Matrix4(); mesh.frustumCulled = false; fish.forEach((f, i) => mesh.setColorAt(i, c.set(f.q.color))); b.scene.add(mesh);
  const P = (q, u) => [q.x + Math.cos(u) * q.rx, q.y + Math.sin(u * 2 + q.x) * q.up, q.z + Math.sin(u) * q.rz];
  const update = (dt) => { time.value += dt; fish.forEach((f, i) => { const q = f.q, u = (time.value * q.v) / Math.max(q.rx, q.rz) - f.l * q.w / 6 + q.x, p = P(q, u), n = P(q, u + 0.02), yaw = Math.atan2(n[0] - p[0], n[2] - p[2]), pitch = -Math.atan2(n[1] - p[1], Math.hypot(n[0] - p[0], n[2] - p[2])); mesh.setMatrixAt(i, M.copy(mat([p[0] + Math.cos(yaw) * f.a, p[1] + f.h + Math.sin(time.value * 2 + i) * 0.12, p[2] - Math.sin(yaw) * f.a], [pitch, yaw, 0], f.s))); }); mesh.instanceMatrix.needsUpdate = true; }; update(0);
  b.live.push({ update });
}
// A sea urchin to live in: a dome with bands of dots, spines on top, and round doors.
export function urchinHouse(B, x, y, z, yaw, s, rnd, tint = null) {
  const A = at(x, y, z, yaw), c = tint ?? pick(rnd, [0xe86a8a, 0x8a62c8, 0xf0904a, 0x2f9f9a]);
  B.add(lathe('urchin', [[0.7, -0.35], [0.94, 0.0], [1.0, 0.32], [0.88, 0.68], [0.55, 0.92], [0.16, 1.0], [0, 1.0]], 30), 'gloss', mat(A(0, 0, 0), [0, yaw, 0], [3 * s, 3.1 * s, 3 * s]), c);
  for (let i = 0; i < 10; i++) for (let k = 0; k < 4; k++) { const a = i / 10 * 6.283 + 0.31, e = 0.25 + k * 0.3, r = Math.cos(e) ** 0.7 * 3.0 * s; B.add(geo.sphereLo, 'gloss', mat(A(Math.sin(a) * r, Math.sin(e) * 3.1 * s + 0.15, Math.cos(a) * r), [0, 0, 0], (0.24 - k * 0.035) * s), 0xfff0e0); }
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.4 * s; B.add(geo.cone7, 'std', mat(A(Math.sin(a) * r * 1.5, 3.7 * s, Math.cos(a) * r * 1.5), [Math.cos(a) * r * 0.32 / s, yaw, -Math.sin(a) * r * 0.32 / s], [0.13 * s, 2.0 * s, 0.13 * s]), 0x4a2a5a); }
  B.add(geo.torus, 'std', mat(A(0, 0.95 * s, 2.98 * s), [0, yaw, 0], [0.9 * s, 1.1 * s, 1.5 * s]), 0xfff0e0); B.add(geo.cyl24, 'glow', mat(A(0, 0.95 * s, 2.92 * s), [Math.PI / 2, yaw, 0], [0.85 * s, 0.16 * s, 1.02 * s]), 0xffc070); for (const a of [1.0, -1.0]) B.add(geo.cyl, 'glow', mat(A(Math.sin(a) * 3.0 * s, 1.1 * s, Math.cos(a) * 3.0 * s), [Math.PI / 2, yaw + a, 0], [0.4 * s, 0.12 * s, 0.4 * s]), 0xffd890);
}
export function anemone(B, x, y, z, s, rnd, color = pick(rnd, CORALS)) {
  if (B.far) return; B.add(geo.cyl, 'std', mat([x, y + 0.35 * s, z], [0, 0, 0], [0.55 * s, 0.9 * s, 0.55 * s]), color);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i) * s, l = (0.75 + rnd() * 0.5) * s, o = 0.5 + r / s; B.add(limb([[x + Math.cos(a) * r, y + 0.75 * s, z + Math.sin(a) * r], [x + Math.cos(a) * (r + 0.1 * s), y + 0.75 * s + l * 0.6, z + Math.sin(a) * (r + 0.1 * s)], [x + Math.cos(a) * (r + l * o * 0.6), y + 0.75 * s + l, z + Math.sin(a) * (r + l * o * 0.6)]], 0.085 * s, 0.05 * s, { sides: 5, segs: 5, color: (c, t) => c.setRGB(1, 0.8 + t * 0.2, 0.7 + t * 0.3).multiplyScalar(0.8 + t * 0.5) }), 'std', null, color); }
}

// ---------- Kristallgrottan: inside a geode ----------
const shard = () => once('shard', () => { const g = new THREE.CylinderGeometry(0.72, 1, 1, 6, 1).translate(0, 0.5, 0), t = new THREE.ConeGeometry(0.72, 0.55, 6).translate(0, 1.275, 0); return paint(mergeGeometries([g.toNonIndexed(), t.toNonIndexed()]), (c, x, y, z, ny, i) => { const f = 0.75 + ((Math.floor(i / 6) * 37) % 7) * 0.06; c.setScalar(f * (0.6 + y * 0.42)); }); });
export function shards(B, x, y, z, s, rnd, color = 0xf0a83a, glow = 0xffd070) {
  const n = B.far ? 3 : 7; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(), t = i ? 0.25 + rnd() * 0.5 : 0.05, h = (i ? 1.1 + rnd() * 1.6 : 3.1) * s, w = (0.22 + rnd() * 0.18) * s * (i ? 1 : 1.5); B.add(shard(), i % 4 === 2 ? 'glow' : 'gem', mat([x + Math.cos(a) * 0.3 * s * (i ? 1 : 0), y - 0.3, z + Math.sin(a) * 0.3 * s * (i ? 1 : 0)], [Math.sin(a) * t, a, -Math.cos(a) * t], [w, h, w]), i % 4 === 2 ? glow : color, 0.1); }
}
// Half of a hollow stone, lined with crystals: a gate to walk past.
export function geode(B, x, y, z, s, yaw, rnd, rock = 0x35505a, color = 0xf0a83a, glow = 0xffd070) {
  const A = at(x, y, z, yaw), n = B.far ? 8 : 16; B.add(once('geo', () => paint(new THREE.TorusGeometry(1, 0.32, 9, 22, Math.PI * 1.25).rotateZ(-0.39), (c, px, py, pz) => c.setScalar(0.7 + fbm(px * 4 + 5, py * 4 + pz * 3 + 5, 3) * 0.7))), 'crag', mat(A(0, 2.6 * s, 0), [0, yaw, 0], [4.8 * s, 4.8 * s, 6.5 * s]), rock);
  for (let i = 0; i < n; i++) { const a = -0.3 + (i / (n - 1)) * 3.74, lz = (rnd() - 0.5) * 2.4 * s, r = 3.7 * s, h = (0.7 + rnd() * 1.1) * s, w = (0.2 + rnd() * 0.2) * s, m = new THREE.Matrix4().multiplyMatrices(mat(A(0, 2.6 * s, 0), [0, yaw, 0]), mat([Math.cos(a) * r, Math.sin(a) * r, lz], [(rnd() - 0.5) * 0.5, 0, a + Math.PI / 2 + (rnd() - 0.5) * 0.5], [w, h, w])); B.add(shard(), i % 4 === 1 ? 'glow' : 'gem', m, i % 4 === 1 ? glow : color, 0.1); }
}

// ---------- Stjärnstationen: the great orrery ----------
export function orrery(b, x, y, z, s, speed = 0.12) {
  const root = new THREE.Group(); root.position.set(x, y, z); const brass = once('brass', () => cheapen(new THREE.MeshStandardMaterial({ color: 0xe0a848, metalness: 0.85, roughness: 0.28 }))), arms = [];
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.5 * s, 28, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc860).multiplyScalar(1.7) })); root.add(sun); const ray = new THREE.Mesh(gearGeo(18, false), brass); ray.scale.set(2.1 * s, 2.1 * s, s); ray.rotation.x = Math.PI / 2; root.add(ray);
  const cols = [0xe86a5a, 0x4ab0c8, 0xf2e0b8, 0x9a7ae0, 0x5ac08a];
  for (let i = 0; i < 5; i++) {
    const r = (3.4 + i * 1.9) * s, g = new THREE.Group(); g.rotation.set((i % 2 ? 1 : -1) * 0.1 * i, i * 1.4, 0); root.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075 * s, 8, 90), brass); ring.rotation.x = Math.PI / 2; g.add(ring);
    const sp = new THREE.Group(); g.add(sp); const pr = (0.42 + (i * 37 % 5) * 0.13) * s, pl = new THREE.Mesh(new THREE.SphereGeometry(pr, 20, 14), once('planet' + i, () => cheapen(new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.45 })))); pl.position.x = r; pl.castShadow = true; sp.add(pl);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, r, 6).rotateZ(Math.PI / 2).translate(r / 2, 0, 0), brass); sp.add(arm); if (i % 2) { const q = new THREE.Mesh(new THREE.TorusGeometry(pr * 1.7, pr * 0.13, 5, 32), brass); q.position.x = r; q.rotation.x = 1.2; sp.add(q); } if (i === 1 || i === 4) { const mn = new THREE.Mesh(new THREE.SphereGeometry(pr * 0.3, 10, 8), brass); mn.position.set(r + pr * 1.9, pr * 0.4, 0); sp.add(mn); }
    arms.push([sp, speed * 7 / (1.5 + i)]);
  }
  root.traverse((o) => { if (o.isMesh && o !== sun) o.castShadow = true; }); b.scene.add(root); b.live.push({ update(dt) { ray.rotation.z += dt * speed; for (const [g, v] of arms) g.rotation.y += v * dt; } }); return root;
}
export function orreryStand(B, x, y, z, s) { B.add(lathe('stand', [[1.9, -0.6], [1.7, 0.1], [0.9, 0.5], [0.42, 1.4], [0.34, 4.0], [0.6, 5.0], [0.3, 5.6]], 20), 'metal', mat([x, y, z], [0, 0, 0], s), 0x3a4a78); B.add(geo.torus, 'metal', mat([x, y + 0.35 * s, z], [Math.PI / 2, 0, 0], [1.6 * s, 1.6 * s, s]), 0xe0a848); }
// An observatory: a drum with a split dome and a telescope looking out.
export function observatory(B, x, y, z, yaw, s, rnd) {
  const A = at(x, y, z, yaw), c = pick(rnd, [0x2f4478, 0x3f6a80, 0x5a4a88]), brass = 0xe0a848;
  B.add(geo.cyl24, 'std', mat(A(0, 1.0 * s, 0), [0, 0, 0], [2.9 * s, 2.8 * s, 2.9 * s]), 0xeee8e0); for (const k of [0.1, 2.35]) B.add(geo.cyl24, 'metal', mat(A(0, k * s, 0), [0, 0, 0], [3.05 * s, 0.22 * s, 3.05 * s]), brass);
  for (const k of [-1, 1]) B.add(once('split' + k, () => new THREE.SphereGeometry(1, 16, 9, k > 0 ? 0.22 : Math.PI + 0.22, Math.PI - 0.44, 0, Math.PI / 2)), 'foliage', mat(A(0, 2.45 * s, 0), [0, yaw + Math.PI / 2, 0], [2.95 * s, 2.9 * s, 2.95 * s]), c);
  const a = A(0, 2.7 * s, 0), d = A(0, 6.3 * s, 3.1 * s), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...d).sub(V(...a)).normalize()), tube = (t, r, l, col, key = 'metal') => B.add(geo.cyl24, key, new THREE.Matrix4().compose(V(...a).lerp(V(...d), t), q, V(r * s, l * s, r * s)), col); tube(0.3, 0.42, 2.8, 0x2a3458); tube(0.72, 0.55, 2.1, 0xeee8e0); tube(0.95, 0.66, 0.3, brass); tube(0.5, 0.58, 0.24, brass); tube(0.985, 0.55, 0.06, 0x9fe8ff, 'glow');
  B.add(geo.box, 'std', mat(A(0, 0.95 * s, 2.85 * s), [0, yaw, 0], [1.1 * s, 1.9 * s, 0.3 * s]), 0x2a3458); B.add(geo.sphereLo, 'glow', mat(A(0, 2.05 * s, 3.05 * s), [0, 0, 0], 0.14 * s), 0xffd890); for (const t of [1.1, -1.1, 2.2, -2.2]) B.add(geo.cyl, 'glow', mat(A(Math.sin(t) * 2.88 * s, 1.3 * s, Math.cos(t) * 2.88 * s), [Math.PI / 2, yaw + t, 0], [0.36 * s, 0.1 * s, 0.36 * s]), 0xffc870);
}
// Little brass stars on poles.
export function starLamp(B, x, y, z, s, light = 0xffd070, post = 0x2f3a5a) {
  B.add(geo.cyl, 'metal', mat([x, y + 1.35 * s, z], [0, 0, 0], [0.06 * s, 2.7 * s, 0.06 * s]), post); B.add(geo.cyl, 'metal', mat([x, y + 0.12, z], [0, 0, 0], [0.24 * s, 0.24, 0.24 * s]), post);
  for (const r of [[0, 0, 0], [0, 0, Math.PI / 2], [Math.PI / 2, 0, 0]]) B.add(geo.octa, 'glow', mat([x, y + 2.95 * s, z], r, [0.11 * s, 0.36 * s, 0.11 * s]), light); B.add(geo.torus, 'metal', mat([x, y + 2.95 * s, z], [0.4, 0.6, 0], [0.34 * s, 0.34 * s, 0.4 * s]), 0xe0a848);
}

// ---------- Aurelia: a painted cup with a saucer and a handle ----------
const cupGeo = () => once('teacup', () => paint(new THREE.LatheGeometry([[0.0, 0], [0.5, 0], [0.57, 0.04], [0.5, 0.08], [0.7, 0.22], [0.85, 0.45], [0.94, 0.72], [1, 1], [0.92, 1], [0.82, 0.86], [0, 0.84]].map(([a, h]) => new THREE.Vector2(a, h)), 22), (c, x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); if (y > 0.83 && r < 0.84) c.setRGB(0.3, 0.2, 0.14); else if (y > 0.97) c.setRGB(0.85, 0.62, 0.2); else if ((y > 0.5 && y < 0.62) || (y > 0.7 && y < 0.95 && Math.sin(a * 11) > 0.1)) c.setRGB(0.05, 0.1, 0.42); else c.setRGB(0.95, 0.92, 0.86); }));
export const cupBody = () => cupGeo();
export function cup(B, x, y, z, r, h, rnd) {
  B.add(cupGeo(), 'gloss', mat([x, y, z], [0, rnd() * 6, 0], [r, h, r]), 0xffffff); const a = rnd() * 6.283, p = (o, v) => [x + Math.sin(a) * o * r, y + v * h, z + Math.cos(a) * o * r];
  B.add(limb([p(0.84, 0.85), p(1.3, 0.84), p(1.4, 0.55), p(0.72, 0.26)], 0.1 * r, 0.09 * r, { segs: 8, sides: 5 }), 'gloss', null, 0x2747a6);
}

export { paint };
export const parts = { limb, at, live, Turners, seedBall, rotorGeo, sailGeo, hullGeo, shard, gearGeo, vmat, WIND };
