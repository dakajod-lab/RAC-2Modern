// A future city around the route, for the city planets. The blocks stand close to the route, with lower
// roofs under it. How the houses look is up to the style: see citystyles.js.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { rng, mat as xf } from './util.js';
import { ball, ballLo } from './kit.js';
import { mergeByPlace, cheapen } from './lod.js';
import { FACADES, porcelain, radio } from './citystyles.js';

const LOT = 36;        // size of a city block, street included
const CLEAR = 5.5;     // free space between the route and any tower
const MARGIN = 170;

export function buildCity(b) {
  const L = b.biome, china = L.land.style === 'porcelain', R = rng(L.seed * 31 + 7);
  const lowQ = b.quality !== 'high';
  const SEG = lowQ ? 12 : 18;
  const samples = [];
  for (const c of b.capsules) {
    const n = Math.max(1, Math.ceil(c.a.distanceTo(c.b) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      samples.push({ x: c.a.x + (c.b.x - c.a.x) * t, z: c.a.z + (c.b.z - c.a.z) * t, y: c.a.y + (c.b.y - c.a.y) * t, hw: Math.max(c.hw, c.kind === 'rail' ? 9 : 2) });
    }
  }
  // what the story keeps free for its own towers
  for (const k of b.keep) samples.push({ x: k.x, z: k.z, y: b.p.y, hw: k.r });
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

  const facs = FACADES[L.land.style](L.seed);
  for (const f of facs) f.material = new THREE.MeshStandardMaterial({ map: f.map, emissive: f.emissive ? 0xffffff : 0x000000, emissiveMap: f.emissive, emissiveIntensity: china ? 0.45 : 1, roughness: china ? 0.24 : 0.55, metalness: 0.03, side: THREE.DoubleSide });
  const lists = facs.map(() => []);
  const gloss = [], metals = [], leaves = [], ground = [], glows = [], glass = [];
  const tone = (geo, color, mul = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(color).multiplyScalar(mul), src = g.attributes.color?.array;
    for (let i = 0; i < c.length; i += 3) { c[i] = col.r * (src ? src[i] : 1); c[i + 1] = col.g * (src ? src[i + 1] : 1); c[i + 2] = col.b * (src ? src[i + 2] : 1); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const put = (list, geo, x, y, z, rx = 0, ry_ = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.clone(); g.applyMatrix4(xf([x, y, z], [rx, ry_, rz], [sx, sy, sz])); list.push(g);
  };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const G = {
    cyl: new THREE.CylinderGeometry(1, 1, 1, SEG), cylLo: new THREE.CylinderGeometry(1, 1, 1, 8), sphere: new THREE.SphereGeometry(1, 12, 8),
    torus: new THREE.TorusGeometry(1, 0.06, 4, SEG + 6).rotateX(Math.PI / 2), torusLo: new THREE.TorusGeometry(1, 0.06, 3, 14).rotateX(Math.PI / 2), box: new THREE.BoxGeometry(1, 1, 1), ball, ballLo,
  };
  const base = b.floorY - (china ? 6 : 70);
  const solids = [], towers = [];
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const look = (china ? porcelain : radio)({ put, tone, lists, gloss, metals, leaves, ground, glows, glass, R, pick, lowQ, SEG, base, b, G, facs, glowMat });
  const lowestNear = (cx, cz, hx, hz) => { let m = Infinity; for (const s of samples) if (Math.abs(s.x - cx) < hx + s.hw + 3 && Math.abs(s.z - cz) < hz + s.hw + 3) m = Math.min(m, s.y); return m; };

  for (let lz = Math.floor(z0 / LOT); lz <= Math.ceil(z1 / LOT); lz++) {
    for (let lx = Math.floor(x0 / LOT); lx <= Math.ceil(x1 / LOT); lx++) {
      const cx0 = (lx + 0.5) * LOT, cz0 = (lz + 0.5) * LOT;
      let cx = cx0, cz = cz0, hx = 11 + R() * 2.6, hz = 11 + R() * 2.6, [d, y] = clearBox(cx, cz, hx, hz);
      if (d < CLEAR + 3) {
        // The route passes over or close by: a low roof underneath, and a tower only where it fits.
        const m = lowestNear(cx, cz, 14, 14);
        if (m < Infinity && m - 15 > b.floorY + 3) look.terrace(cx, cz, 13.4, 13.4, m - 15 - R() * 5);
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
      if (near && top < ly) look.terrace(cx, cz, hx, hz, top);
      else look.tower(cx, cz, hx, hz, base, top, near, far);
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
    look.bridge(mx, by, mz, a, len);
  }

  // A skyline of giants all around, far out in the haze.
  const skyN = lowQ ? 44 : 80;
  for (let i = 0; i < skyN; i++) {
    const a = (i / skyN) * Math.PI * 2 + R() * 0.08, dist = span + MARGIN + 50 + R() * 230, r = 13 + R() * 17;
    look.tower(cxm + Math.cos(a) * dist, czm + Math.sin(a) * dist, r, r * (0.8 + R() * 0.3), base, ry + 30 + R() * 170, false, true);
  }

  // Under the walkways: piers.
  for (const a of b.areas) {
    if (a.kind === 'ramp' || (!a.round && a.hz < 3)) continue;
    const f = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw));
    for (const dz of !a.round && a.hz > 9 ? [-a.hz * 0.55, a.hz * 0.55] : [0]) {
      const px = a.cx + f.x * dz, pz = a.cz + f.z * dz, w = Math.min(a.hx, a.round ? a.hx * 0.9 : 3.4);
      if (samples.some((s) => s.y < a.y - 3 && Math.hypot(s.x - px, s.z - pz) < s.hw + w + 1)) continue;
      const top = a.y - 1.3;
      look.pier(px, pz, w, top + 0.3, a.yaw);
    }
  }

  const group = new THREE.Group();
  const addMerged = (list, m, shadow = true) => {
    if (!list.length) return;
for (const cell of mergeByPlace(list)) b.lod.add(group, cell, m, { cast: shadow });
  };
  lists.forEach((l, k) => addMerged(l, facs[k].material));
  addMerged(gloss, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: china ? 0.2 : 0.42, side: THREE.DoubleSide }));
  addMerged(metals, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.34 }));
  addMerged(leaves, b.mats.leaf);
  addMerged(glows, glowMat, false);
  addMerged(glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 2.2, emissive: 0xff8a30, emissiveIntensity: 0.35 }), false);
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
  const model = look.car(), carGeo = model.body, lightGeo = model.lights;
  const cars = [];
  for (const lane of lanes) {
    const n = Math.round(lane.len / (lowQ ? 100 : 80) * (0.7 + R() * 0.6));
    for (let i = 0; i < n; i++) cars.push({ lane, s: R() * lane.len, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 14), off: (R() < 0.5 ? -1 : 1) * 1.8 });
  }
  const carMesh = new THREE.InstancedMesh(carGeo, cheapen(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: model.metal, roughness: model.rough })), Math.max(1, cars.length));
  const lightMesh = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), Math.max(1, cars.length));
  if (cars.length) carMesh.setColorAt(0, new THREE.Color(0xffffff));
  carMesh.frustumCulled = false; lightMesh.frustumCulled = false; carMesh.castShadow = false;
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
    put(track, tone(G.box, 0x4a4450), a.x + d.x * len / 2, y - 2.0, a.z + d.z * len / 2, 0, alongX ? Math.PI / 2 : 0, 0, 1.6, 0.8, len);
    put(track, tone(G.box, look.metal), a.x + d.x * len / 2, y - 1.58, a.z + d.z * len / 2, 0, alongX ? Math.PI / 2 : 0, 0, 0.4, 0.1, len);
    for (let s = 20; s < len; s += 60) put(track, tone(G.cyl, 0x4a4450), a.x + d.x * s, (y - 2.4 + base) / 2, a.z + d.z * s, 0, 0, 0, 0.9, y - 2.4 - base, 0.9);
    const tm = new THREE.Mesh(mergeGeometries(track), cheapen(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.35 })));
    tm.matrixAutoUpdate = false; tm.updateMatrix(); b.scene.add(tm);
    const train = new THREE.Group();
    for (let k = 0; k < 5; k++) { const car = look.trainCar(k); car.position.z = k * look.gap; train.add(car); }
    b.scene.add(train);
    trains.push({ g: train, a, d, len, s: R() * len, v: 22 });
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  // Only cars near enough to be seen are drawn.
  const tint = cars.map((c, i) => new THREE.Color(look.carColors[i % look.carColors.length])), side = new THREE.Vector3();
  const update = (dt, eye = null) => {
    look.update(dt);
    let n = 0;
    cars.forEach((c, i) => {
      c.s = (c.s + c.v * dt + c.lane.len) % c.lane.len;
      side.set(c.lane.d.z, 0, -c.lane.d.x);
      p.copy(c.lane.a).addScaledVector(c.lane.d, c.s).addScaledVector(side, c.off * Math.sign(c.v));
      if (eye && Math.hypot(p.x - eye.x, p.z - eye.z) > (lowQ ? 200 : 300)) return;
      q.setFromAxisAngle(up, Math.atan2(c.lane.d.x * Math.sign(c.v), c.lane.d.z * Math.sign(c.v)));
      m4.compose(p, q, one); carMesh.setMatrixAt(n, m4); lightMesh.setMatrixAt(n, m4); carMesh.setColorAt(n, tint[i]); n++;
    });
    carMesh.count = lightMesh.count = n; if (n) carMesh.instanceColor.needsUpdate = true;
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
