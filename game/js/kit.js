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

export function bush(B, x, y, z, s, rnd, colors = [0x4a7a2c, 0x5f8a34, 0x3c6a2a]) {
  const n = B.far ? 1 : 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) { const r = (0.55 + rnd() * 0.35) * s; B.add(ballLo, 'leaf', mat([x + (rnd() - 0.5) * s * 1.1, y + r * 0.45, z + (rnd() - 0.5) * s * 1.1], [0, rnd() * 6, 0], [r, r * 0.85, r]), pick(rnd, colors)); }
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

const frustum = (() => {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.93, Math.SQRT1_2, 1, 4, 1, true).toNonIndexed().rotateY(Math.PI / 4).translate(0, 0.5, 0);
  g.computeVertexNormals(); return g;
})();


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

const cone8 = new THREE.CylinderGeometry(0.62, 1, 1, 8).translate(0, 0.5, 0).toNonIndexed(); cone8.computeVertexNormals();


// A tall lamp post with bands, and a street lamp with a glass globe.
export function bandLamp(B, x, y, z, s, post = 0x2c3240, band = 0x3f7ac8, light = 0xf4f8ff) {
  B.add(geo.cyl, 'metal', mat([x, y + 0.5 * s, z], [0, 0, 0], [0.24 * s, 1.0 * s, 0.24 * s]), post);
  B.add(geo.cyl, 'metal', mat([x, y + 2.2 * s, z], [0, 0, 0], [0.13 * s, 3.4 * s, 0.13 * s]), post);
  for (const k of [1.0, 1.2, 3.3, 3.5]) B.add(geo.cyl, 'std', mat([x, y + k * s, z], [0, 0, 0], [0.2 * s, 0.1 * s, 0.2 * s]), band);
  B.add(geo.sphereLo, 'glow', mat([x, y + 4.1 * s, z], [0, 0, 0], 0.27 * s), light);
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
