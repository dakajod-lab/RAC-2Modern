// A future city around the route, for the city planets: skyscrapers on a grid of lots, with window
// facades, neon signs, rooftop details, searchlights and lanes of flying traffic between the towers.
// The towers keep clear of the route, so it runs along walkways and rooftops through streets of towers.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { rng, clamp } from './util.js';

const LOT = 28;        // size of a city block
const CLEAR = 9;       // free space between the route and any tower
const MARGIN = 190;

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// One storey and one window bay per tile; the top-left corner is plain wall, used for roofs.
function facade(night, panel, glass, frame, seed) {
  const R = rng(seed);
  const map = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = panel; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const lit = R() < 0.38;
      if (night) {
        g.fillStyle = lit ? (R() < 0.65 ? '#ffd890' : '#8ff0ff') : '#10162a';
        g.fillRect(x * 64 + 16, y * 64 + 20, 32, 24);
        g.fillStyle = frame; g.fillRect(x * 64 + 31, y * 64 + 20, 2, 24);
      } else {
        g.fillStyle = glass; g.fillRect(x * 64 + 10, y * 64 + 14, 44, 38);
        g.fillStyle = frame; g.fillRect(x * 64 + 30, y * 64 + 14, 3, 38);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x * 64 + 12, y * 64 + 16, 14, 6);
      }
    }
    g.fillStyle = frame; g.fillRect(0, 60, w, 4); g.fillRect(0, 124, w, 4);
    g.fillStyle = panel; g.fillRect(0, 0, 8, 8);
  });
  let emissive = null;
  if (night) {
    const R2 = rng(seed);
    emissive = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        const lit = R2() < 0.38; const warm = R2() < 0.65;
        if (lit) { g.fillStyle = warm ? '#ffcf80' : '#7fe8ff'; g.fillRect(x * 64 + 16, y * 64 + 20, 32, 24); }
      }
    });
  }
  return { map, emissive };
}

// Invented shop names in neon, eight signs on one texture.
const SIGNS = ['KUGG', 'ZIPP', 'NOVA', 'TURBO', 'MUTTER', 'FIX', 'ROBO', 'SNABB'];
const NEON = ['#ff4fd8', '#4ff6ff', '#ffb02e', '#7cff6a', '#ff5a5a', '#b07cff', '#4ff6ff', '#ffd23c'];
function signAtlas() {
  return canvasTex(512, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      const x = (i % 4) * 128, y = Math.floor(i / 4) * 128;
      g.fillStyle = '#0a0a18'; g.fillRect(x + 4, y + 4, 120, 120);
      g.strokeStyle = NEON[i]; g.lineWidth = 6; g.shadowColor = NEON[i]; g.shadowBlur = 14;
      g.strokeRect(x + 12, y + 12, 104, 104);
      g.fillStyle = NEON[i]; g.font = `bold ${SIGNS[i].length > 4 ? 26 : 34}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(SIGNS[i], x + 64, y + 64);
      g.shadowBlur = 0;
    }
  }, false);
}

function streetGrid(night) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = night ? '#0a0c18' : '#5a6a74'; g.fillRect(0, 0, w, h);
    g.fillStyle = night ? '#1a2034' : '#7a8a92'; g.fillRect(30, 30, w - 60, h - 60);
    g.strokeStyle = night ? '#ffb040' : '#e8e0c8'; g.lineWidth = 3; g.setLineDash([12, 10]);
    g.beginPath(); g.moveTo(0, 15); g.lineTo(w, 15); g.moveTo(15, 0); g.lineTo(15, h); g.stroke();
    if (night) { for (let i = 0; i < 40; i++) { g.fillStyle = Math.random() < 0.5 ? '#ffe0a0' : '#8ff0ff'; g.fillRect(40 + Math.random() * 170, 40 + Math.random() * 170, 3, 3); } }
  });
}

// A box whose uvs count windows: 3.5 m per bay, 3.2 m per storey. Top and bottom use plain wall.
function towerBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const sizes = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [fw, fh] = sizes[f];
    if (!fw) { uv.setXY(i, 0.01, 0.99); continue; }
    uv.setXY(i, uv.getX(i) * fw / 7, uv.getY(i) * fh / 6.4);
  }
  return g;
}
function towerCyl(r, h) {
  const g = new THREE.CylinderGeometry(r, r, h, 20, 1);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.99);
    else uv.setXY(i, uv.getX(i) * (2 * Math.PI * r) / 7, uv.getY(i) * h / 6.4);
  }
  return g;
}

export function buildCity(b) {
  const L = b.biome, land = L.land, night = !!land.night, R = rng(L.seed * 31 + 7);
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
  x0 -= MARGIN; z0 -= MARGIN; x1 += MARGIN; z1 += MARGIN;
  const HC = 24, hash = new Map(), key = (i, j) => i * 100003 + j;
  for (const s of samples) { const k = key(Math.floor(s.x / HC), Math.floor(s.z / HC)); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(s); }
  // Clearance from a box (centre, half sizes) to the route, and the route's height nearby.
  const clearBox = (cx, cz, hx, hz, r = 40) => {
    let d = Infinity, y = null;
    const ri = Math.ceil((r + Math.max(hx, hz)) / HC), ci = Math.floor(cx / HC), cj = Math.floor(cz / HC);
    for (let i = ci - ri; i <= ci + ri; i++) for (let j = cj - ri; j <= cj + ri; j++) {
      const l = hash.get(key(i, j)); if (!l) continue;
      for (const s of l) {
        const dx = Math.max(0, Math.abs(s.x - cx) - hx), dz = Math.max(0, Math.abs(s.z - cz) - hz);
        const e = Math.hypot(dx, dz) - s.hw;
        if (e < d) { d = e; y = s.y; }
      }
    }
    return [d, y];
  };
  let ry = 0; for (const s of samples) ry += s.y; ry /= samples.length;

  const pal = night
    ? [['#2a3048', '#141a2c', '#3a4460'], ['#3a2a48', '#141a2c', '#5a3a70'], ['#1f3040', '#141a2c', '#2a5060']]
    : [['#f4efe4', '#5fc8c8', '#d8b860'], ['#e8e0d0', '#4ab0c8', '#c8a050'], ['#fbf6ec', '#78d0c0', '#e2b041']];
  const mats = pal.map((p, k) => {
    const f = facade(night, p[0], p[1], p[2], L.seed + k);
    return new THREE.MeshStandardMaterial({ map: f.map, emissive: f.emissive ? 0xffffff : 0x000000, emissiveMap: f.emissive, emissiveIntensity: night ? 1.0 : 0, roughness: night ? 0.6 : 0.45, metalness: night ? 0.3 : 0.15 });
  });
  const lists = mats.map(() => []);
  const trims = [], glows = [], signs = [];
  const box = new THREE.BoxGeometry(1, 1, 1);
  const put = (list, geo, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)));
    list.push(g);
  };
  const trimColor = new THREE.Color(night ? 0x4a5470 : 0xe2b041);
  const colored = (geo, color) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const c = new Float32Array(g.attributes.position.count * 3); const col = new THREE.Color(color);
    for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const base = b.floorY - 50;
  const solids = [];
  const towers = [];

  for (let lz = Math.floor(z0 / LOT); lz <= Math.ceil(z1 / LOT); lz++) {
    for (let lx = Math.floor(x0 / LOT); lx <= Math.ceil(x1 / LOT); lx++) {
      const cx = (lx + 0.5) * LOT + (R() - 0.5) * 4, cz = (lz + 0.5) * LOT + (R() - 0.5) * 4;
      let hx = LOT * (0.24 + R() * 0.14), hz = LOT * (0.24 + R() * 0.14);
      let [d, y] = clearBox(cx, cz, hx, hz);
      if (d < CLEAR) {
        // Shrink the tower to fit beside the route.
        const s = (d + Math.min(hx, hz) - CLEAR) / Math.min(hx, hz);
        if (s < 0.45) continue;
        hx *= s; hz *= s; [d, y] = clearBox(cx, cz, hx, hz);
        if (d < CLEAR) continue;
      }
      const nearRoute = d < 40;
      const ly = y ?? ry;
      const far = d > 90;
      if (far && R() < 0.35) continue;
      const top = ly + (nearRoute ? 8 + R() * 55 : -15 + R() * 85) + (R() < 0.08 ? 50 : 0);
      if (top < base + 10) continue;
      const m = Math.floor(R() * mats.length);
      const round = R() < 0.22;
      const h = top - base;
      if (round) {
        const r = Math.min(hx, hz);
        put(lists[m], towerCyl(r, h), cx, base + h / 2, cz);
        put(trims, colored(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.8, 20), trimColor), cx, top + 0.4, cz);
        put(glows, colored(new THREE.CylinderGeometry(r * 0.7, r * 0.9, 3, 16), night ? 0x4ff6ff : 0x8fe8e0), cx, top + 2, cz);
      } else {
        // Setbacks: up to three tiers.
        const tiers = R() < 0.6 ? 1 + Math.floor(R() * 3) : 1;
        let tb = base, th = h / tiers, sx = hx, sz = hz;
        for (let t = 0; t < tiers; t++) {
          const hh = t === tiers - 1 ? top - tb : th * (1.1 + R() * 0.2);
          put(lists[m], towerBox(sx * 2, hh, sz * 2), cx, tb + hh / 2, cz);
          put(trims, colored(new THREE.BoxGeometry(sx * 2 + 0.6, 0.7, sz * 2 + 0.6), trimColor), cx, tb + hh, cz);
          tb += hh; sx *= 0.72; sz *= 0.72;
        }
        // Rooftop: plant boxes, an antenna with a red light, sometimes a landing pad.
        put(trims, colored(new THREE.BoxGeometry(sx * 0.6, 1.6, sz * 0.5), night ? 0x2a3048 : 0xd8d0c0), cx + sx * 0.3, top + 0.8, cz - sz * 0.2);
        if (R() < 0.6) {
          put(trims, colored(new THREE.CylinderGeometry(0.15, 0.15, 8, 6), 0xc0c8d0), cx - sx * 0.4, top + 4, cz + sz * 0.3);
          put(glows, colored(new THREE.SphereGeometry(0.35, 8, 6), 0xff3040), cx - sx * 0.4, top + 8.2, cz + sz * 0.3);
        }
        if (R() < 0.25) put(glows, colored(new THREE.TorusGeometry(Math.min(sx, sz) * 0.6, 0.12, 6, 24).rotateX(Math.PI / 2), night ? 0xffb02e : 0xffd890), cx, top + 0.1, cz);
      }
      // Window light strips running up the corners at night.
      if (night && !round && R() < 0.5) for (const [ex, ez] of [[-1, -1], [1, 1]]) put(glows, colored(new THREE.BoxGeometry(0.25, h * 0.9, 0.25), NEON_HEX[Math.floor(R() * NEON_HEX.length)]), cx + ex * hx, base + h * 0.5, cz + ez * hz);
      // A neon sign on the side facing the route.
      if (nearRoute && R() < (night ? 0.85 : 0.35) && y !== null) {
        const k = Math.floor(R() * 8);
        const sy = clamp(ly + 4 + R() * 14, base + 4, top - 4);
        const sw = 6 + R() * 4;
        const faces = [[cx, cz - hz - 0.2, Math.PI], [cx, cz + hz + 0.2, 0], [cx - hx - 0.2, cz, -Math.PI / 2], [cx + hx + 0.2, cz, Math.PI / 2]];
        const f = faces[Math.floor(R() * 4)];
        const g = new THREE.PlaneGeometry(sw, sw);
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, (1 - Math.floor(k / 4) / 2) - (1 - uv.getY(i)) / 2);
        put(signs, g, f[0], sy, f[1], f[2]);
      }
      towers.push({ cx, cz, hx, hz, top });
      if (nearRoute && !round) solids.push([cx, cz, hx, hz, base, top]);
      else if (nearRoute) solids.push(['c', cx, cz, Math.min(hx, hz), base, top]);
    }
  }

  const group = new THREE.Group();
  lists.forEach((l, k) => {
    if (!l.length) return;
    const g = mergeGeometries(l.map((x) => (x.index ? x.toNonIndexed() : x)), false);
    const mesh = new THREE.Mesh(g, mats[k]); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  });
  if (trims.length) { const mesh = new THREE.Mesh(mergeGeometries(trims), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.3 })); mesh.castShadow = true; group.add(mesh); }
  if (glows.length) group.add(new THREE.Mesh(mergeGeometries(glows), new THREE.MeshBasicMaterial({ vertexColors: true })));
  if (signs.length) group.add(new THREE.Mesh(mergeGeometries(signs), new THREE.MeshBasicMaterial({ map: signAtlas(), side: THREE.DoubleSide, toneMapped: false })));
  // The streets far below.
  const sg = streetGrid(night); sg.repeat.set((x1 - x0) / LOT, (z1 - z0) / LOT); sg.offset.set(x0 / LOT, z0 / LOT);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: sg, emissive: night ? 0xffffff : 0x000000, emissiveMap: night ? sg : null, emissiveIntensity: 0.5, roughness: 0.9 }));
  street.rotation.x = -Math.PI / 2; street.position.set((x0 + x1) / 2, base, (z0 + z1) / 2);
  group.add(street);
  group.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  b.scene.add(group);
  for (const s of solids) {
    if (s[0] === 'c') b.world.cyl(s[1], s[2], s[3], s[4], s[5], { tower: true });
    else b.world.box(s[0], s[1], s[2], s[3], 0, s[4], s[5], { tower: true });
  }

  // Flying traffic along the streets between the blocks, at a few heights, kept away from the route.
  const lanes = [];
  const laneClear = (ax, az, bx, bz, y) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const l = hash.get(key(Math.floor(x / HC), Math.floor(z / HC))) || [];
      for (const k of [-1, 0, 1]) for (const m of [-1, 0, 1]) for (const s of hash.get(key(Math.floor(x / HC) + k, Math.floor(z / HC) + m)) || []) {
        if (Math.hypot(s.x - x, s.z - z) < s.hw + 7 && Math.abs(s.y - y) < 8) return false;
      }
      void l;
    }
    return true;
  };
  const count = night ? 44 : 24;
  for (let tries = 0; lanes.length < count && tries < count * 6; tries++) {
    const alongX = R() < 0.5;
    const y = ry + (R() - 0.3) * 50;
    if (alongX) { const z = Math.round((z0 + R() * (z1 - z0)) / LOT) * LOT; if (laneClear(x0, z, x1, z, y)) lanes.push({ a: new THREE.Vector3(x0, y, z), d: new THREE.Vector3(1, 0, 0), len: x1 - x0 }); }
    else { const x = Math.round((x0 + R() * (x1 - x0)) / LOT) * LOT; if (laneClear(x, z0, x, z1, y)) lanes.push({ a: new THREE.Vector3(x, y, z0), d: new THREE.Vector3(0, 0, 1), len: z1 - z0 }); }
  }
  const carGeo = mergeGeometries([
    colored(new THREE.CapsuleGeometry(0.9, 2.6, 3, 8).rotateX(Math.PI / 2), 0xffffff),
    colored(new THREE.SphereGeometry(0.75, 10, 6).translate(0, 0.55, 0.4), 0x9fe8ff),
  ]);
  const lightGeo = mergeGeometries([
    colored(new THREE.BoxGeometry(1.2, 0.25, 0.1).translate(0, 0, -2.25), 0xff3040),
    colored(new THREE.BoxGeometry(1.0, 0.25, 0.1).translate(0, 0, 2.25), 0xfff6d0),
    colored(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 12).translate(0, -0.75, 0), night ? 0x4ff6ff : 0x8fe8e0),
  ]);
  const cars = [];
  for (const lane of lanes) {
    const n = Math.round(lane.len / (night ? 45 : 70) * (0.7 + R() * 0.6));
    for (let i = 0; i < n; i++) cars.push({ lane, s: R() * lane.len, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 14), off: (R() < 0.5 ? -1 : 1) * 1.6 });
  }
  const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3 }), Math.max(1, cars.length));
  const lightMesh = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), Math.max(1, cars.length));
  const carColors = night ? [0xff4fd8, 0x4ff6ff, 0xffb02e, 0xe8e8f0, 0x7c5cff] : [0xff5a5a, 0x1fb5a8, 0xffd23c, 0xf4f4f4, 0x3a6ae8];
  cars.forEach((c, i) => carMesh.setColorAt(i, new THREE.Color(carColors[i % carColors.length])));
  carMesh.frustumCulled = false; lightMesh.frustumCulled = false; carMesh.castShadow = true;
  b.scene.add(carMesh); b.scene.add(lightMesh);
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
  };
  update(0);

  // Searchlights sweeping the sky at night.
  const beams = [];
  if (night) {
    const bm = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const tall = towers.filter((t) => t.top > ry + 30).slice(0, 10);
    for (const t of tall) {
      const g = new THREE.ConeGeometry(6, 160, 16, 1, true).translate(0, 80, 0);
      const mesh = new THREE.Mesh(g, bm); mesh.position.set(t.cx, t.top, t.cz); mesh.rotation.z = 0.35;
      const pivot = new THREE.Group(); pivot.position.set(t.cx, t.top, t.cz); mesh.position.set(0, 0, 0); pivot.add(mesh); b.scene.add(pivot);
      beams.push({ pivot, sp: (R() - 0.5) * 0.6 });
    }
  }
  return {
    towers: towers.length, cars: cars.length,
    update(dt) { update(dt); for (const bmx of beams) bmx.pivot.rotation.y += bmx.sp * dt; },
    clearance: (x, z) => clearBox(x, z, 0, 0)[0],
  };
}

const NEON_HEX = [0xff4fd8, 0x4ff6ff, 0xffb02e, 0x7cff6a, 0xb07cff];
