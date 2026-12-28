// The land the route runs through: a height field around the whole planet. Next to the route the
// ground is a flat shoulder at the route's height, then either a cliff up to a plateau or a drop into
// a ravine. Under every gap, rail, ring and moving platform the land is cut away, so the route's jumps
// stay jumps. Far from the route it becomes open country: hills, plateaus, valleys and lakes.
import * as THREE from 'three';
import { fbm, clamp, smooth } from './util.js';

const WALK = new Set(['start', 'ground', 'plat', 'corner', 'stairs', 'ramp']);
const SHOULDER = 3.5;   // flat ground beside a walkway
const DROP = 16;        // how deep a ravine is below the route
const CUT = 10;         // half width of the cut under a gap
const MARGIN = 170;     // land beyond the route

export function makeTerrain(b, quality = 'high') {
  const L = b.biome, land = L.land || {};
  const cell = quality === 'high' ? 4 : 6;
  // Samples along the route, every 2 m.
  const samples = [];
  for (const c of b.capsules) {
    const n = Math.max(1, Math.ceil(c.a.distanceTo(c.b) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      samples.push({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, y: c.a.y + (c.b.y - c.a.y) * t, hw: c.hw, walk: WALK.has(c.kind) });
    }
  }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of samples) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  x0 -= MARGIN; z0 -= MARGIN; x1 += MARGIN; z1 += MARGIN;
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;

  // Spatial hash of samples.
  const HC = 24, hash = new Map();
  const key = (i, j) => i * 100003 + j;
  for (const s of samples) {
    const k = key(Math.floor(s.x / HC), Math.floor(s.z / HC));
    if (!hash.has(k)) hash.set(k, []);
    hash.get(k).push(s);
  }
  const near = (x, z, r) => {
    const out = [], ri = Math.ceil(r / HC), ci = Math.floor(x / HC), cj = Math.floor(z / HC);
    for (let i = ci - ri; i <= ci + ri; i++) for (let j = cj - ri; j <= cj + ri; j++) { const l = hash.get(key(i, j)); if (l) out.push(...l); }
    return out;
  };

  // The route's height spread out smoothly over the whole map, on a coarse grid.
  const RC = 40, rnx = Math.ceil((x1 - x0) / RC) + 1, rnz = Math.ceil((z1 - z0) / RC) + 1;
  const rh = new Float32Array(rnx * rnz);
  const step = Math.max(1, Math.floor(samples.length / 400));
  for (let j = 0; j < rnz; j++) for (let i = 0; i < rnx; i++) {
    const x = x0 + i * RC, z = z0 + j * RC;
    let sw = 0, sy = 0;
    for (let k = 0; k < samples.length; k += step) { const s = samples[k]; const w = 1 / ((s.x - x) ** 2 + (s.z - z) ** 2 + 900); sw += w; sy += w * s.y; }
    rh[j * rnx + i] = sy / sw;
  }
  const routeH = (x, z) => {
    const fx = clamp((x - x0) / RC, 0, rnx - 1.001), fz = clamp((z - z0) / RC, 0, rnz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = rh[j * rnx + i], bb = rh[j * rnx + i + 1], c = rh[(j + 1) * rnx + i], d = rh[(j + 1) * rnx + i + 1];
    return (a * (1 - u) + bb * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };

  const seed = L.seed * 0.37;
  const relief = land.relief ?? 1;
  const natural = (x, z) => {
    const r = routeH(x, z);
    const n = fbm(x / 160 + seed, z / 160 - seed, 4);
    const ridge = 1 - Math.abs(fbm(x / 70 - seed, z / 70 + seed, 3) * 2 - 1);
    return r + (land.base ?? 6) + (n - 0.42) * 70 * relief + ridge * ridge * 18 * relief;
  };

  const h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * cell, z = z0 + j * cell;
      let H = natural(x, z);
      const list = near(x, z, 56);
      let dw = Infinity, yw = 0, da = Infinity, ya = 0;
      for (const s of list) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (s.walk) { const e = d - s.hw; if (e < dw) { dw = e; yw = s.y; } }
        else if (d < da) { da = d; ya = s.y; }
      }
      if (dw < 55) {
        let hn;
        if (dw < SHOULDER) hn = yw;
        else {
          const up = fbm(x / 55 + seed * 2, z / 55, 2) > (land.upBias ?? 0.55);
          const k = (dw - SHOULDER) * 2.6;
          hn = up ? yw + Math.min(9 + fbm(x / 30, z / 30, 2) * 18, k) : yw - Math.min(DROP, k);
        }
        H = dw < 25 ? hn : hn + (H - hn) * smooth(clamp((dw - 25) / 30, 0, 1));
      }
      if (da < CUT + 8) {
        const cap = da < CUT ? ya - DROP : ya - DROP + ((da - CUT) / 8) ** 2 * 45;
        H = Math.min(H, cap);
      }
      h[j * nx + i] = H;
    }
  }

  // Mesh, coloured by height and steepness.
  const geo = new THREE.PlaneGeometry((nx - 1) * cell, (nz - 1) * cell, nx - 1, nz - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  // After the rotation, row j of the plane runs along x at increasing z, facing up.
  for (let k = 0; k < pos.count; k++) {
    const i = k % nx, j = Math.floor(k / nx);
    pos.setXYZ(k, x0 + i * cell, h[j * nx + i], z0 + j * cell);
  }
  geo.computeVertexNormals();
  const col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const top = new THREE.Color(land.top ?? L.pal.top), top2 = new THREE.Color(land.top2 ?? L.pal.top2 ?? L.pal.top);
  const cliff = new THREE.Color(land.cliff ?? L.pal.rock), cliff2 = new THREE.Color(land.cliff2 ?? L.pal.rock2 ?? L.pal.rock);
  const low = new THREE.Color(land.low ?? L.pal.rock2 ?? L.pal.rock);
  const nrm = geo.attributes.normal;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), ny = nrm.getY(k);
    const n = fbm(x * 0.05, z * 0.05, 3);
    if (ny > 0.8) c.copy(top).lerp(top2, n);
    else {
      const band = 0.5 + 0.5 * Math.sin(y * 0.9 + n * 4);
      c.copy(cliff).lerp(cliff2, band * 0.7);
      if (ny > 0.62) c.lerp(top, (ny - 0.62) / 0.18);
    }
    if (y < b.floorY + 1.5) c.lerp(low, clamp((b.floorY + 1.5 - y) / 4, 0, 1));
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.receiveShadow = true; mesh.castShadow = quality === 'high';
  mesh.matrixAutoUpdate = false; mesh.updateMatrix();

  const height = (x, z) => {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return -Infinity;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    // Same triangles as the mesh.
    const a = h[j * nx + i], bb = h[j * nx + i + 1], cc = h[(j + 1) * nx + i], d = h[(j + 1) * nx + i + 1];
    return (a * (1 - u) + bb * u) * (1 - v) + (cc * (1 - u) + d * u) * v;
  };
  // Distance from (x, z) to the nearest walkway edge, and to the nearest cut, for placing scenery.
  const clearance = (x, z) => {
    let d = Infinity;
    for (const s of near(x, z, 30)) d = Math.min(d, Math.hypot(s.x - x, s.z - z) - (s.walk ? s.hw : CUT));
    return d;
  };
  return { mesh, height, clearance, routeH, x0, z0, x1, z1, cell, nx, nz };
}
