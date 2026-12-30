// Plants, rocks and buildings in the manner of the PS2-era Ratchet & Clank planets, all our own shapes:
// round trees and flat-topped trees, boulder cliffs with grass on top, stepped stone houses with
// metal domes, twin pipe towers, sail roofs, swamp trees with hanging moss, saucer lodges.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';
import { mergeVertices } from './addons/BufferGeometryUtils.js';
import { fbm, mat } from './util.js';
import { paint } from './batch.js';
import { geo, roundBox } from './props.js';
import { CARD } from './cards.js';

const at = (x, y, z, yaw) => (lx, ly, lz) => { const c = Math.cos(yaw), si = Math.sin(yaw); return [x + lx * c + lz * si, y + ly, z - lx * si + lz * c]; };
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];

// A clipped, rounded tree top: smooth, flat underneath.
const ball = (() => {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.94 + fbm(x * 2 + 9, z * 2 + y, 2) * 0.16;
    p.setXYZ(i, x * n, Math.max(y, -0.55) * n, z * n);
  }
  g.computeVertexNormals();
  return paint(g, (c, x, y) => { const t = (y + 0.55) / 1.55; c.setScalar(0.5 + Math.max(0, t) * 0.65); });
})();
const ballLo = (() => paint(new THREE.IcosahedronGeometry(1, 1), (c, x, y) => c.setScalar(0.55 + (y + 1) * 0.3)))();

// Tall boulders with rounded edges, three shapes.
const boulders = [0, 1, 2].map((k) => {
  const g = mergeVertices(new RoundedBoxGeometry(1, 1, 1, 3, 0.2).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * 2.2 + k * 11, z * 2.2 + y * 1.7, 3) - 0.45) * 0.42, tp = 1 - (y + 0.5) * 0.14;
    p.setXYZ(i, x * n * tp, y * (0.96 + n * 0.04), z * n * tp);
  }
  g.computeVertexNormals();
  return paint(g, (c, x, y) => c.setScalar(0.62 + (y + 0.5) * 0.5));
});

export function ballTree(B, x, y, z, s, rnd, pal = {}) {
  const h = (1.1 + rnd() * 0.8) * s, r = (1.15 + rnd() * 0.45) * s;
  B.add(geo.cyl6, 'std', mat([x, y + h / 2, z], [0, 0, 0], [0.2 * s, h, 0.2 * s]), pal.trunk ?? 0x8a7a5e, 0.1);
  B.add(B.far ? ballLo : ball, 'leaf', mat([x, y + h + r * 0.45, z], [0, rnd() * 6, 0], [r, r * 0.92, r]), pick(rnd, pal.leaves ?? [0x5f7f26, 0x6e8c2c, 0x4f7224]));
}
export function bush(B, x, y, z, s, rnd, colors = [0x4a7a2c, 0x5f8a34, 0x3c6a2a]) {
  const n = B.far ? 1 : 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) { const r = (0.55 + rnd() * 0.35) * s; B.add(ballLo, 'leaf', mat([x + (rnd() - 0.5) * s * 1.1, y + r * 0.45, z + (rnd() - 0.5) * s * 1.1], [0, rnd() * 6, 0], [r, r * 0.85, r]), pick(rnd, colors)); }
}
// A bent, pale trunk with wide, flat tree tops.
export function acacia(B, x, y, z, s, rnd, pal = {}) {
  const c = pal.trunk ?? 0xb09a86, dir = rnd() * 6.28, n = B.far ? 1 : 4;
  let px = x, py = y, pz = z;
  const top = (2.6 + rnd() * 1.4) * s;
  for (let i = 0; i < n; i++) {
    const a = dir + Math.sin(i * 2.1) * 1.4, l = top / n, lean = B.far ? 0 : 0.42 * l;
    const nx = px + Math.cos(a) * lean, nz = pz + Math.sin(a) * lean, ny = py + l, r = (0.3 - i * 0.045) * s;
    const A = new THREE.Vector3(px, py, pz), D = new THREE.Vector3(nx, ny, nz), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().sub(A).normalize());
    B.add(geo.cyl6, 'std', new THREE.Matrix4().compose(A.clone().add(D).multiplyScalar(0.5), q, new THREE.Vector3(r, A.distanceTo(D) * 1.12, r)), c, 0.08);
    px = nx; py = ny; pz = nz;
  }
  const cols = pal.leaves ?? [0x2f7a62, 0x3a8a5c, 0x4d8a3c], col = pick(rnd, cols);
  B.add(B.far ? ballLo : ball, 'leaf', mat([px, py, pz], [0, rnd() * 6, 0.06], [2.5 * s, 0.55 * s, 2.3 * s]), col);
  if (!B.far) B.add(ball, 'leaf', mat([px + Math.cos(dir) * 1.7 * s, py - 0.55 * s, pz + Math.sin(dir) * 1.7 * s], [0, rnd() * 6, 0], [1.4 * s, 0.36 * s, 1.3 * s]), col);
}
export function leafPlant(B, x, y, z, s, rnd, color = 0x7fc43a, stem = 0) {
  if (B.far) return bush(B, x, y, z, s, rnd);
  if (stem) B.add(geo.cyl6, 'std', mat([x, y + stem / 2, z], [0, 0, 0], [0.13 * s, stem, 0.13 * s]), 0x6a5a48);
  const n = 6;
  for (let i = 0; i < n; i++) B.add(CARD.leaf, 'card', mat([x, y + stem, z], [0.75 + rnd() * 0.55, (i / n) * 6.28 + rnd() * 0.4, 0], [0.75 * s, (1.3 + rnd() * 0.6) * s, 1]), color, 0.15);
}
export function spikes(B, x, y, z, s, rnd, color = 0xffffff) {
  if (B.far) return;
  const a = rnd() * 3;
  for (let i = 0; i < 2; i++) B.add(CARD.spikes, 'card', mat([x, y - 0.05, z], [0, a + i * 1.57, 0], [1.5 * s, 1.3 * s, 1]), color, 0.1);
}
export function pebbles(B, x, y, z, rnd, color = 0x9a8c78) {
  if (B.far) return;
  for (let i = 0; i < 4; i++) { const s = 0.07 + rnd() * 0.14; B.add(geo.dodeca, 'flat', mat([x + (rnd() - 0.5) * 2, y + s * 0.3, z + (rnd() - 0.5) * 2], [rnd(), rnd() * 6, 0], [s * 1.4, s * 0.7, s]), color, 0.15); }
}

// A cliff of boulders standing close together, with earth and grass hanging over the top.
export function crag(B, x, y, z, s, rnd, color = 0xcdbf9e, cap = null, slant = 0.06) {
  const n = B.far ? 2 : 4 + Math.floor(rnd() * 3), yaw = rnd() * 6.28, A = at(x, y, z, yaw);
  for (let i = 0; i < n; i++) {
    const w = (1.6 + rnd() * 1.1) * s, h = (2.4 + rnd() * 2.8) * s * (1 - Math.abs(i / (n - 1 || 1) - 0.45) * 0.7);
    const p = A((i - (n - 1) / 2) * 1.45 * s, h * 0.36, (rnd() - 0.5) * 1.3 * s);
    B.add(boulders[i % 3], 'crag', mat(p, [(rnd() - 0.5) * 0.16, yaw + (rnd() - 0.5) * 0.7, slant + (rnd() - 0.5) * 0.14], [w, h, w * 0.9]), color, 0.05);
    if (cap !== null && rnd() < 0.75) {
      B.add(ballLo, 'leaf', mat([p[0], p[1] + h * 0.47, p[2]], [0, rnd() * 6, 0], [w * 0.68, 0.3 * s, w * 0.62]), cap);
      if (!B.far && rnd() < 0.5) spikes(B, p[0], p[1] + h * 0.5 + 0.15, p[2], 0.6, rnd);
    }
  }
}

// Stone houses in steps, each storey smaller, with a dark steel ledge, small deep windows and a metal dome.
export function stepHouse(B, x, y, z, yaw, s, rnd, pal = {}) {
  const A = at(x, y, z, yaw), wall = pal.wall ?? 0xd2caa8, ledge = pal.ledge ?? 0x3c4448, win = pal.window ?? 0x2f8f8a;
  const tiers = pal.tiers ?? 2 + Math.floor(rnd() * 2);
  let w = 7 * s, yy = 0;
  B.add(geo.box, 'stone', mat(A(0, -2.4 * s, 0), [0, yaw, 0], [w * 1.04, 5 * s, w * 1.04]), 0xa8a088); // footing, for sloping ground
  for (let t = 0; t < tiers; t++) {
    const h = (t ? 1.9 : 2.8) * s;
    B.add(frustum, 'stone', mat(A(0, yy, 0), [0, yaw, 0], [w, h, w]), wall, 0.03);
    B.add(geo.box, 'std', mat(A(0, yy + h + 0.12 * s, 0), [0, yaw, 0], [w * 1.0, 0.34 * s, w * 1.0]), ledge);
    B.add(geo.box, 'std', mat(A(0, yy + h - 0.12 * s, 0), [0, yaw, 0], [w * 0.95, 0.14 * s, w * 0.95]), 0x6a7270);
    if (!B.far) {
      const n = t ? 2 : 3;
      for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) {
        if (t === 0 && f === 0 && i === 1) continue;
        const a = yaw + f * Math.PI / 2, F = at(x, y, z, a), lx = (i - (n - 1) / 2) * w * 0.27, d = w * 0.5 - 0.17 * s;
        B.add(geo.box, 'std', mat(F(lx, yy + h * 0.52, d), [-0.05, a, 0], [0.62 * s, 0.98 * s, 0.24 * s]), 0x33393a);
        B.add(geo.box, 'glow', mat(F(lx, yy + h * 0.52, d + 0.1 * s), [-0.05, a, 0], [0.36 * s, 0.7 * s, 0.1 * s]), win);
      }
    }
    yy += h + 0.29 * s; w *= 0.7;
  }
  // the door, with a stone frame and steps
  B.add(geo.box, 'std', mat(A(0, 1.0 * s, 3.45 * s), [0, yaw, 0], [1.9 * s, 2.1 * s, 0.6 * s]), ledge);
  B.add(geo.box, 'std', mat(A(0, 0.85 * s, 3.62 * s), [0, yaw, 0], [1.2 * s, 1.7 * s, 0.35 * s]), 0x20262a);
  for (let i = 0; i < 2; i++) B.add(geo.box, 'stone', mat(A(0, 0.14 * s * (2 - i) - 0.05, (4.0 + i * 0.4) * s), [0, yaw, 0], [2.2 * s, 0.28 * s * (2 - i), 0.5 * s]), 0xb8b096);
  // dome, collar and needles
  const r = w * 0.66, dc = pal.dome ?? 0xa0603a;
  B.add(geo.cyl24, 'stone', mat(A(0, yy + 0.35 * s, 0), [0, yaw, 0], [r * 1.02, 0.7 * s, r * 1.02]), wall);
  B.add(geo.cyl24, 'metal', mat(A(0, yy + 0.75 * s, 0), [0, yaw, 0], [r * 1.12, 0.18 * s, r * 1.12]), ledge);
  B.add(geo.dome, 'metal', mat(A(0, yy + 0.8 * s, 0), [0, yaw, 0], [r, r * 0.86, r]), dc, 0.04);
  B.add(geo.cone, 'metal', mat(A(0, yy + 0.8 * s + r * 1.2, 0), [0, 0, 0], [0.42 * s, 1.5 * s, 0.42 * s]), pal.spire ?? 0x4a8a7c);
  for (const [dx, l] of [[-0.3, 2.6], [0, 4], [0.3, 1.9]]) B.add(geo.cyl6, 'metal', mat(A(dx * s, yy + 0.6 * s + r * 0.86 + l * s * 0.5, 0.2 * s * dx), [0, 0, 0], [0.055 * s, l * s, 0.055 * s]), 0x3a4248);
}
const frustum = (() => {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.93, Math.SQRT1_2, 1, 4, 1, true).toNonIndexed().rotateY(Math.PI / 4).translate(0, 0.5, 0);
  g.computeVertexNormals(); return g;
})();

// Two tall copper pipes with a dark collar and a cap, on a sloping stone foot.
export function pipeTower(B, x, y, z, s, rnd, pal = {}) {
  const yaw = rnd() * 3, A = at(x, y, z, yaw), c = pal.pipe ?? 0x8e5640, h = 15 * s;
  B.add(frustum, 'stone', mat(A(0, -7 * s, 0), [0, yaw, 0], [5 * s, 13 * s, 4 * s]), pal.wall ?? 0x9aa49e);
  for (const sx of [-0.85, 0.85]) B.add(geo.cyl24, 'metal', mat(A(sx * s, h * 0.55, 0), [0, 0, 0], [0.8 * s, h * 0.9, 0.8 * s]), c, 0.05);
  B.add(geo.cyl24, 'metal', mat(A(0, h, 0), [0, 0, 0], [2.3 * s, 0.4 * s, 2.3 * s]), 0x343c42);
  if (rnd() < 0.5) B.add(geo.dome, 'metal', mat(A(0, h + 0.2 * s, 0), [0, 0, 0], [1.6 * s, 1.9 * s, 1.6 * s]), c);
  else { B.add(geo.cone, 'metal', mat(A(0, h + 2.4 * s, 0), [0, 0, 0], [0.8 * s, 5 * s, 0.8 * s]), 0x8c9694); B.add(geo.cyl6, 'metal', mat(A(0, h + 6 * s, 0), [0, 0, 0], [0.09 * s, 6 * s, 0.09 * s]), 0x3a4248); B.add(geo.cyl6, 'metal', mat(A(0.9 * s, h + 2 * s, 0), [0, 0, 0], [0.07 * s, 4 * s, 0.07 * s]), 0x3a4248); }
}

// Canvas sails stretched over leaning steel ribs.
export function sails(B, x, y, z, yaw, s, rnd, color = 0xd8822c) {
  const A = at(x, y, z, yaw), n = 3;
  for (let i = 0; i <= n; i++) for (const k of [-1, 1]) {
    const a = new THREE.Vector3(...A((i - n / 2) * 2.6 * s, 0, k * 2.4 * s)), b = new THREE.Vector3(...A((i - n / 2) * 2.0 * s, 4.6 * s, k * 0.3 * s));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    B.add(geo.cyl6, 'metal', new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(0.1 * s, a.distanceTo(b), 0.1 * s)), 0x5f7398);
  }
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) B.add(geo.dome, 'foliage', mat(A((i - (n - 1) / 2) * 2.3 * s, 2.0 * s, k * 1.15 * s), [k * 0.5, yaw, 0], [1.25 * s, 1.7 * s, 0.5 * s]), color, 0.06);
}

// A white hut like a cut cone, with teal glass between ribs and a flared funnel on some.
export function coneHut(B, x, y, z, s, rnd, pal = {}) {
  const wall = pal.wall ?? 0xd8dcd4, glass = pal.glass ?? 0x3f9a98;
  B.add(cone8, 'std', mat([x, y, z], [0, 0, 0], [3.4 * s, 2.8 * s, 3.4 * s]), wall, 0.03);
  for (let i = 0; i < 8; i += 2) { const a = i * Math.PI / 4 + Math.PI / 8; B.add(geo.box, 'metal', mat([x + Math.sin(a) * 2.62 * s, y + 1.35 * s, z + Math.cos(a) * 2.62 * s], [-0.36, a, 0], [1.3 * s, 1.5 * s, 0.12 * s]), glass); }
  B.add(geo.cyl24, 'metal', mat([x, y + 2.9 * s, z], [0, 0, 0], [2.15 * s, 0.3 * s, 2.15 * s]), 0x6a7478);
  if (rnd() < 0.5) B.add(cone8, 'metal', mat([x, y + 5.2 * s, z], [Math.PI, 0, 0], [2.3 * s, 2.2 * s, 2.3 * s]), 0x4e585c);
  else B.add(geo.dome, 'metal', mat([x, y + 3 * s, z], [0, 0, 0], [1.6 * s, 0.9 * s, 1.6 * s]), 0x8a9698);
  for (const a of [0.8, 3.9]) { B.add(geo.cyl, 'metal', mat([x + Math.sin(a) * 4 * s, y + 0.8 * s, z + Math.cos(a) * 4 * s], [0, 0, 0], [0.3 * s, 1.6 * s, 0.3 * s]), 0x7a8488); B.add(geo.cyl, 'glow', mat([x + Math.sin(a) * 4 * s, y + 1.75 * s, z + Math.cos(a) * 4 * s], [0, 0, 0], [0.22 * s, 0.3 * s, 0.22 * s]), 0x4ac8e0); }
}
const cone8 = new THREE.CylinderGeometry(0.62, 1, 1, 8).translate(0, 0.5, 0).toNonIndexed(); cone8.computeVertexNormals();

// A heavy, crooked swamp tree with a flat dark top and moss hanging down around it.
export function mossTree(B, x, y, z, s, rnd, pal = {}) {
  const h = (4.5 + rnd() * 2.5) * s, a0 = rnd() * 6.28, c = pal.trunk ?? 0x2c2a2a, leaf = pal.leaf ?? 0x1f5a44;
  let px = x, pz = z;
  const n = B.far ? 1 : 4;
  for (let i = 0; i < n; i++) { const l = h / n, a = a0 + i * 1.3, r = (0.62 - i * 0.1) * s, nx = px + Math.cos(a) * 0.4 * s, nz = pz + Math.sin(a) * 0.4 * s; B.add(geo.cyl6, 'std', mat([(px + nx) / 2, y + l * (i + 0.5), (pz + nz) / 2], [Math.sin(a) * 0.2, a0, -Math.cos(a) * 0.2], [r, l * 1.15, r]), c, 0.12); px = nx; pz = nz; }
  if (!B.far) for (let i = 0; i < 4; i++) { const a = a0 + i * 1.6; B.add(geo.cone7, 'std', mat([x + Math.cos(a) * 0.75 * s, y + 0.5 * s, z + Math.sin(a) * 0.75 * s], [Math.sin(a) * -0.5, 0, Math.cos(a) * 0.5], [0.4 * s, 1.8 * s, 0.4 * s]), c); }
  const r = (3.2 + rnd()) * s;
  B.add(B.far ? ballLo : ball, 'leaf', mat([px, y + h, pz], [0, rnd() * 6, 0], [r, r * 0.5, r]), leaf);
  if (B.far) return;
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; B.add(CARD.moss, 'card', mat([px + Math.cos(a) * r * 0.86, y + h - 0.1 * s, pz + Math.sin(a) * r * 0.86], [0, Math.PI / 2 - a, 0], [r * 0.74, (1.6 + rnd() * 1.6) * s, 1]), pal.moss ?? 0x2f8a62, 0.2); }
}
// Mossy rock in steps, like a stack of plates.
export function mossRock(B, x, y, z, s, rnd, rock = 0x2e2c26, moss = 0x4f7a26) {
  let r = 2.6 * s, yy = y - 0.4;
  for (let i = 0; i < 4; i++) { const h = (0.9 + rnd() * 0.7) * s; B.add(geo.cyl, 'crag', mat([x + (rnd() - 0.5) * 0.4 * s, yy + h / 2, z + (rnd() - 0.5) * 0.4 * s], [0, rnd() * 3, 0], [r, h, r * 0.92]), rock, 0.06); B.add(geo.cyl, 'leaf', mat([x, yy + h, z], [0, 0, 0], [r * 1.04, 0.22 * s, r * 0.96]), moss); yy += h; r *= 0.72; }
}

// A tall lamp post with bands, and a street lamp with a glass globe.
export function bandLamp(B, x, y, z, s, post = 0x2c3240, band = 0x3f7ac8, light = 0xf4f8ff) {
  B.add(geo.cyl, 'metal', mat([x, y + 0.5 * s, z], [0, 0, 0], [0.24 * s, 1.0 * s, 0.24 * s]), post);
  B.add(geo.cyl, 'metal', mat([x, y + 2.2 * s, z], [0, 0, 0], [0.13 * s, 3.4 * s, 0.13 * s]), post);
  for (const k of [1.0, 1.2, 3.3, 3.5]) B.add(geo.cyl, 'std', mat([x, y + k * s, z], [0, 0, 0], [0.2 * s, 0.1 * s, 0.2 * s]), band);
  B.add(geo.sphereLo, 'glow', mat([x, y + 4.1 * s, z], [0, 0, 0], 0.27 * s), light);
}
export function globeLamp(B, x, y, z, s) {
  B.add(geo.cyl, 'metal', mat([x, y + 0.15 * s, z], [0, 0, 0], [0.24 * s, 0.3 * s, 0.24 * s]), 0x2a2e2c);
  B.add(geo.cyl6, 'metal', mat([x, y + 1.3 * s, z], [0, 0, 0], [0.07 * s, 2.4 * s, 0.07 * s]), 0x2a2e2c);
  B.add(geo.cyl, 'metal', mat([x, y + 2.5 * s, z], [0, 0, 0], [0.16 * s, 0.14 * s, 0.16 * s]), 0x9a7a3a);
  B.add(geo.sphere, 'std', mat([x, y + 2.78 * s, z], [0, 0, 0], 0.26 * s), 0xf6f0dc);
}

// A round lodge under a wide saucer roof with a lit band.
export function saucer(B, x, y, z, s, rnd, pal = {}) {
  B.add(geo.cyl24, 'stone', mat([x, y + 1.2 * s, z], [0, 0, 0], [3 * s, 2.4 * s, 3 * s]), pal.wall ?? 0x7f8790);
  B.add(geo.cyl24, 'metal', mat([x, y + 2.7 * s, z], [0, 0, 0], [4.8 * s, 0.9 * s, 4.8 * s]), 0x3c4650);
  B.add(geo.band, 'metal', mat([x, y + 2.7 * s, z], [0, 0, 0], [4.86 * s, 0.6 * s, 4.86 * s]), pal.band ?? 0xb0683a);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; B.add(geo.box, 'glow', mat([x + Math.sin(a) * 4.88 * s, y + 2.7 * s, z + Math.cos(a) * 4.88 * s], [0, a, 0], [0.7 * s, 0.24 * s, 0.05]), pal.light ?? 0x4fc8c0); }
  B.add(geo.dome, 'metal', mat([x, y + 3.1 * s, z], [0, 0, 0], [4.4 * s, 1.5 * s, 4.4 * s]), pal.roof ?? 0x46606a);
  if (pal.snow) B.add(geo.dome, 'std', mat([x, y + 3.45 * s, z], [0, 0, 0], [3.7 * s, 1.35 * s, 3.7 * s]), pal.snow);
  for (const [dx, l] of [[-1, 4.6], [0, 5.6], [1, 4.2]]) B.add(geo.cyl, 'metal', mat([x + dx * s, y + (3.2 + l / 2) * s, z - 1.2 * s], [0, 0, 0], [0.32 * s, l * s, 0.32 * s]), 0x6a747c);
}

// Spiny orange gourds, and a thorn tree with curling red arms.
export function gourd(B, x, y, z, s, rnd) {
  B.add(B.far ? ballLo : ball, 'std', mat([x, y + 0.45 * s, z], [0, rnd() * 6, 0], [s, 0.8 * s, s]), pick(rnd, [0xe07a24, 0xd8662a, 0xe8963a]), 0.06);
  if (B.far) return;
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, e = 0.25 + (i % 3) * 0.35; B.add(geo.cone7, 'std', mat([x + Math.cos(a) * Math.cos(e) * s, y + (0.45 + Math.sin(e) * 0.8) * s, z + Math.sin(a) * Math.cos(e) * s], [Math.sin(a) * (1.4 - e), 0, -Math.cos(a) * (1.4 - e)], [0.09 * s, 0.5 * s, 0.09 * s]), 0x8a4a3a); }
}
export function thornTree(B, x, y, z, s, rnd) {
  const c = pick(rnd, [0x8a2a3e, 0xa03446, 0x70263c]), h = (3 + rnd() * 2) * s;
  B.add(geo.cone7, 'std', mat([x, y + h / 2, z], [0.08, 0, 0.1], [0.36 * s, h, 0.36 * s]), c, 0.1);
  for (let i = 0; i < (B.far ? 3 : 7); i++) { const a = i * 2.4, t = 0.4 + i * 0.08, l = (1.6 - i * 0.12) * s; B.add(geo.cone7, 'std', mat([x + Math.cos(a) * l * 0.42, y + h * t + l * 0.2, z + Math.sin(a) * l * 0.42], [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15], [0.16 * s, l, 0.16 * s]), i % 2 ? c : 0x5a2a4a, 0.1); }
}

// A round hotel tower with overhanging decks and gilded rims.
export function resort(B, x, y, z, s, rnd) {
  B.add(geo.cyl24, 'stone', mat([x, y + 1.6 * s, z], [0, 0, 0], [4 * s, 5 * s, 4 * s]), 0x8f9688);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; B.add(geo.cyl, 'metal', mat([x + Math.cos(a) * 4.1 * s, y + 1.8 * s, z + Math.sin(a) * 4.1 * s], [0, 0, 0], [0.42 * s, 4.4 * s, 0.42 * s]), 0x7a8488); }
  let yy = 4.3, r = 4.7;
  for (let i = 0; i < 3; i++) { B.add(geo.cyl24, 'std', mat([x, y + yy * s, z], [0, 0, 0], [r * s, 0.55 * s, r * s]), 0x5d6b70); B.add(geo.cyl24, 'metal', mat([x, y + (yy + 0.32) * s, z], [0, 0, 0], [r * 1.02 * s, 0.14 * s, r * 1.02 * s]), 0xc89a3a); B.add(geo.cyl24, 'metal', mat([x, y + (yy + 1.2) * s, z], [0, 0, 0], [r * 0.8 * s, 1.6 * s, r * 0.8 * s]), 0x3f8a90); yy += 2.2; r *= 0.76; }
  B.add(geo.dome, 'metal', mat([x, y + (yy - 0.2) * s, z], [0, 0, 0], [r * s, r * 0.6 * s, r * s]), 0x6a8a90);
  B.add(geo.cone, 'metal', mat([x, y + (yy + 2.6) * s, z], [0, 0, 0], [0.3 * s, 3.6 * s, 0.3 * s]), 0xc89a3a);
}
// A column of rock from a walkway down to the ground, wider at the foot.
export function rockColumn(B, x, z, r, yTop, yBottom, rock, seed) {
  const segs = 14, h = yTop - yBottom, n = Math.max(2, Math.round(h / 3)), pos = [], col = [], c = new THREE.Color(rock);
  const P = (i, k) => { const a = (i % segs) / segs * 6.2832, t = k / n, w = r * (0.9 + 0.32 * t * t) * (0.86 + fbm(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6 + t * h * 0.22, 3) * 0.36); return [x + Math.cos(a) * w, yTop - t * h, z + Math.sin(a) * w]; };
  for (let k = 0; k < n; k++) for (let i = 0; i < segs; i++) {
    const a = P(i, k), b = P(i + 1, k), d = P(i, k + 1), e = P(i + 1, k + 1), s0 = 0.95 - 0.3 * k / n, s1 = 0.95 - 0.3 * (k + 1) / n;
    for (const [q, s] of [[a, s0], [b, s0], [e, s1], [a, s0], [e, s1], [d, s1]]) { pos.push(...q); col.push(c.r * s, c.g * s, c.b * s); }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g = mergeVertices(g, 1e-3); g.computeVertexNormals();
  B.add(g, 'crag', null, 0xffffff);
}
export { frustum, ball, ballLo, boulders };
