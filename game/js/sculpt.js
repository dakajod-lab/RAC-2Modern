// Soft sculpted shapes: a form is described as a few overlapping blobs, melted together, and turned
// into one smooth skin (surface nets over a distance field). Each blob brings its own colour.
import * as THREE from 'three';

const len = Math.hypot;
const inv = (rot) => (rot ? new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).invert()).elements : null);

// Blobs: E ellipsoid, C a tapered limb from a to b, B a rounded box. k is how softly it melts into
// the rest; cut makes it carve instead.
export const E = (p, r, c, o = {}) => ({ t: 0, p, r, c: new THREE.Color(c), k: 0.04, m: inv(o.rot), reach: Math.max(...r), ...o });
export const C = (a, b, ra, rb, c, o = {}) => ({ t: 1, a, b, ra, rb, c: new THREE.Color(c), k: 0.04, ...o });
export const B = (p, h, round, c, o = {}) => ({ t: 2, p, h, round, c: new THREE.Color(c), k: 0.02, m: inv(o.rot), reach: len(...h), ...o });

function dist(q, x, y, z) {
  if (q.t === 1) {
    const { a, b } = q, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    return len(px - bx * h, py - by * h, pz - bz * h) - (q.ra + (q.rb - q.ra) * h);
  }
  let px = x - q.p[0], py = y - q.p[1], pz = z - q.p[2];
  if (q.m) { const m = q.m, a = m[0] * px + m[3] * py + m[6] * pz, b = m[1] * px + m[4] * py + m[7] * pz, c = m[2] * px + m[5] * py + m[8] * pz; px = a; py = b; pz = c; }
  if (q.t === 0) {
    const [rx, ry, rz] = q.r, k0 = len(px / rx, py / ry, pz / rz), k1 = len(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  }
  const dx = Math.abs(px) - q.h[0] + q.round, dy = Math.abs(py) - q.h[1] + q.round, dz = Math.abs(pz) - q.h[2] + q.round;
  return len(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - q.round;
}

export function sculpt(blobs, cell = 0.02, paint = null) {
  const field = (x, y, z) => {
    let d = 1e9;
    for (const q of blobs) {
      const e = dist(q, x, y, z);
      if (q.cut) { const h = Math.max(q.k - Math.abs(-e - d), 0) / q.k; d = Math.max(d, -e) + h * h * q.k * 0.25; }
      else { const h = Math.max(q.k - Math.abs(e - d), 0) / q.k; d = Math.min(d, e) - h * h * q.k * 0.25; }
    }
    return d;
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of blobs) if (!q.cut) for (let i = 0; i < 3; i++) {
    const a = q.t === 1 ? Math.min(q.a[i] - q.ra, q.b[i] - q.rb) : q.p[i] - q.reach, b = q.t === 1 ? Math.max(q.a[i] + q.ra, q.b[i] + q.rb) : q.p[i] + q.reach;
    lo[i] = Math.min(lo[i], a - cell * 2.5); hi[i] = Math.max(hi[i], b + cell * 2.5);
  }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; const v = [];
    for (let c = 0; c < 8; c++) { v[c] = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (!mask || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) {
      const b = a | (1 << ax); if (b === a || (v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + (ax === 0 ? t : 0); sy += ((a >> 1) & 1) + (ax === 1 ? t : 0); sz += (a >> 2) + (ax === 2 ? t : 0); m++;
    }
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
  }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), a = F[o] < 0;
    for (let ax = 0; ax < 3; ax++) {
      if (a === F[o + step[ax]] < 0) continue;
      const u = step[(ax + 1) % 3], w = step[(ax + 2) % 3], q = [vert[o], vert[o - u], vert[o - u - w], vert[o - w]];
      if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const N = pos.length / 3, nrm = new Float32Array(N * 3), col = new Float32Array(N * 3), e = cell * 0.7, c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), l = len(gx, gy, gz) || 1;
    nrm.set([gx / l, gy / l, gz / l], i * 3);
    let r = 0, g = 0, b = 0, w = 0;
    for (const q of blobs) { if (q.cut && !q.tint) continue; const k = Math.exp(-Math.abs(dist(q, x, y, z)) / (q.soft ?? 0.012)); r += q.c.r * k; g += q.c.g * k; b += q.c.b * k; w += k; }
    c.setRGB(r / w, g / w, b / w);
    if (paint) paint(c, x, y, z, gx / l, gy / l, gz / l);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// Fur: the skin is drawn again in thin layers further and further out, each keeping fewer hairs.
// rest is where a point sat before anything moved, so the hairs follow the skin.
const shells = [], furN = { value: 10 };
// Fewer layers on the low setting.
export function setFurLayers(n) { furN.value = n; for (const s of shells) s.count = n; }
export function furMaterial(length, density = 95, layers = 10, droop = 0.4) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.furN = furN;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float furN; attribute vec3 rest; attribute float fur; varying vec3 vRest; varying float vLayer; varying float vFur;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = rest; vFur = fur; vLayer = float(gl_InstanceID + 1) / furN;
        transformed += normalize(objectNormal + vec3(0.0, -${droop.toFixed(2)} * vLayer, -${(droop * 0.7).toFixed(2)} * vLayer)) * fur * vLayer * ${length.toFixed(4)};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying float vLayer; varying float vFur;
        float fh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fq = vRest * ${density.toFixed(1)}, fi = floor(fq); vec3 ff = fract(fq) - 0.5;
        float hgt = fh(fi) * 0.75 + 0.25;
        if (vFur < 0.05 || vLayer > hgt || length(ff) > 0.72 * (1.0 - vLayer / hgt * 0.75)) discard;
        diffuseColor.rgb *= (0.62 + vLayer * 0.62) * (0.88 + 0.24 * fh(fi + 7.0));`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb += vec3(0.62, 0.72, 1.0) * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0) * 0.16;`);
  };
  m.customProgramCacheKey = () => `fur${length}${density}${layers}${droop}`;
  return m;
}
// Layers of fur over a skin. fur says how long it is at each point (0 to 1).
export function addFur(mesh, geo, material, layers, fur = () => 1) {
  if (!geo.attributes.rest) {
    const p = geo.attributes.position, f = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) f[i] = fur(p.getX(i), p.getY(i), p.getZ(i));
    geo.setAttribute('rest', new THREE.BufferAttribute(p.array.slice(), 3));
    geo.setAttribute('fur', new THREE.BufferAttribute(f, 1));
  }
  const s = new THREE.InstancedMesh(geo, material, layers), id = new THREE.Matrix4();
  for (let i = 0; i < layers; i++) s.setMatrixAt(i, id);
  s.receiveShadow = true; s.frustumCulled = false;
  shells.push(s); mesh.add(s);
  return s;
}
