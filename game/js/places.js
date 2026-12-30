// Pieces for places people have built: gates with signs, halls to walk into, conveyor belts, presses,
// doors opened with the hammer, fans that lift, vehicles to ride, towers to climb round, and the heart
// of a place, which Nilo starts at the end. They are added to the Builder and used by stories.js.
import * as THREE from 'three';
import { V } from './builder.js';
import { fwd, mat, clamp } from './util.js';
import { geo, roundBox, slab } from './props.js';
import { cheapen } from './lod.js';
import { seeThrough } from './batch.js';

// A set of building colours. Every story brings its own.
export const PLAIN = { wall: 0x6a7686, wall2: 0x4a5462, beam: 0x2e3745, trim: 0xe2b041, glow: 0x9fe8ff, win: 'square', sign: ['#1c2438', '#ffe9b0'], roof: 0x55606e, glass: 0xbfe8f4,
  floor: { top: 0x7a8490, rock: 0x4a5462, under: 0x2e3540, trim: 0xe2b041, light: 0x9fe8ff, seams: 0x5c6672 }, belt: 0x2a2e38, mark: 0xffc845 };

// A frame on the ground: x across, y up, z along. Everything in it is given in metres.
export function frame(b, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), B = b.B, A = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const f = {
    A, yaw, at: (lx, ly, lz) => V(...A(lx, ly, lz)),
    box(col, w, h, d, lx, ly, lz, o = {}) { B.add(o.round ? roundBox(w, h, d, o.round) : geo.box, o.key || 'std', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], o.round ? 1 : [w, h, d]), col, o.jitter || 0); return f; },
    cyl(col, r, h, lx, ly, lz, o = {}) { B.add(o.lo ? geo.cyl : geo.cyl24, o.key || 'std', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], [r, h, o.r2 || r]), col); return f; },
    ball(col, r, lx, ly, lz, o = {}) { B.add(o.dome ? geo.dome : o.lo ? geo.sphereLo : geo.sphere, o.key || 'std', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], Array.isArray(r) ? r : [r, r, r]), col); return f; },
    ring(col, r, t, lx, ly, lz, o = {}) { B.add(new THREE.TorusGeometry(r, t, o.sides || 8, o.segs || 32, o.arc || 6.2832), o.key || 'metal', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], 1), col); return f; },
    cone(col, r, h, lx, ly, lz, o = {}) { B.add(geo.cone, o.key || 'std', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], [r, h, r]), col); return f; },
    tube(col, pts, r, o = {}) { B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V(...A(...q)))), o.segs || pts.length * 4, r, o.sides || 8, false), o.key || 'metal', null, col); return f; },
    lathe(col, pts, lx, ly, lz, o = {}) { B.add(new THREE.LatheGeometry((o.sharp ? pts : new THREE.SplineCurve(pts.map((q) => new THREE.Vector2(...q))).getPoints(pts.length * 4)).map((q) => (q.isVector2 ? q : new THREE.Vector2(...q))), o.segs || 30), o.key || 'std', mat(A(lx, ly, lz), [o.rx || 0, yaw + (o.ry || 0), o.rz || 0], o.s || 1), col); return f; },
    add(g, key, lx, ly, lz, rot = [0, 0, 0], sc = 1, col = 0xffffff) { B.add(g, key, mat(A(lx, ly, lz), [rot[0], yaw + rot[1], rot[2]], sc), col); return f; },
    solid(w, d, h, lx = 0, lz = 0, o = {}) { const p = A(lx, 0, lz); return b.world.box(p[0], p[2], w / 2, d / 2, yaw, y - 1, y + h, o); },
  };
  return f;
}

// A sign with text on both sides.
export function sign(b, text, small, x, y, z, yaw, w, h, [bg, ink]) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'), H = c.height;
  g.fillStyle = bg; g.fillRect(0, 0, 1024, H); g.strokeStyle = ink; g.lineWidth = 10; g.strokeRect(16, 16, 992, H - 32); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = H * (small ? 0.44 : 0.56); g.font = `700 ${size}px Fredoka, sans-serif`; while (g.measureText(text).width > 920 && size > 20) { size -= 4; g.font = `700 ${size}px Fredoka, sans-serif`; }
  g.fillText(text, 512, small ? H * 0.6 : H * 0.53); if (small) { g.font = `600 ${H * 0.17}px Fredoka, sans-serif`; g.fillText(small, 512, H * 0.24); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), seeThrough(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 })));
  m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; b.scene.add(m); return m;
}

// ---------- things that move with the place's power ----------
// b.power goes from a trickle to full when the heart starts. onPower(fn) hears of it.
export const withPower = (b, fn) => { b.live.push({ update: (dt) => fn(dt, b.power.v) }); };

let beltTex = null;
function beltMap(mark) {
  if (!beltTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 5); g.fillStyle = 'rgba(0,0,0,0.0)'; beltTex = c; }
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.drawImage(beltTex, 0, 0); g.fillStyle = mark; g.globalAlpha = 0.95; g.beginPath(); g.moveTo(24, 84); g.lineTo(64, 40); g.lineTo(104, 84); g.lineTo(104, 104); g.lineTo(64, 60); g.lineTo(24, 104); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// The moving surface of a belt, w wide and len long, from (0,0) forward in frame f. Runs at v.
export function beltTop(b, f, w, len, lx, ly, lz, v) {
  const st = b.st, tex = beltMap('#' + new THREE.Color(st.mark).getHexString()); tex.repeat.set(Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(len / 2.4)));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(st.belt).lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.8 }));
  m.position.set(...f.A(lx, ly, lz)); m.rotation.y = f.yaw; m.receiveShadow = true; b.scene.add(m);
  b.live.push({ update: (dt) => { tex.offset.y = (tex.offset.y - (v * dt) / (len / tex.repeat.y)) % 1; } }); return m;
}
// Goods riding on a belt that nobody walks on, beside the way. geos: list of [geometry, material].
export function goods(b, f, lx, ly, z0, z1, geos, gap, v) {
  const len = Math.abs(z1 - z0), n = Math.max(1, Math.floor(len / gap)), sets = geos.map(([g, m], k) => { const cnt = Math.ceil((n - k) / geos.length); const im = new THREE.InstancedMesh(g, m, Math.max(1, cnt)); im.count = Math.max(0, cnt); im.frustumCulled = false; im.castShadow = true; b.scene.add(im); return im; }), M = new THREE.Matrix4(); let s = 0;
  const mid = f.at(lx, ly, (z0 + z1) / 2), far = len / 2 + 70;
  const update = (dt) => { s = (s + v * dt) % len; const eye = b.eye; for (const im of sets) im.visible = !eye || eye.distanceTo(mid) < far; if (!sets[0].visible) return; for (let i = 0; i < n; i++) { const u = (((i * gap + s) % len) + len) % len, e = Math.min(1, u * 1.5, (len - u) * 1.5), im = sets[i % geos.length]; im.setMatrixAt(Math.floor(i / geos.length), M.copy(mat(f.A(lx, ly, z0 + (z1 > z0 ? u : -u)), [0, f.yaw + (i * 2.1) % 0.6 - 0.3, 0], Math.max(0.01, e)))); } for (const im of sets) im.instanceMatrix.needsUpdate = true; };
  update(0); b.live.push({ update });
}

export function installPlaces(Builder) {
  const P = Builder.prototype;
  Object.defineProperty(P, 'st', { get() { return this.biome.place?.style ? (this._st ||= { ...PLAIN, ...this.biome.place.style }) : PLAIN; } });
  // Small moving things are not drawn from far away. fn builds something at (x, z); d is how far it is seen.
  P.nearby = function (x, z, d, fn) {
    const n = this.scene.children.length; fn(); const list = this.scene.children.slice(n).filter((o) => !o.isInstancedMesh); if (!list.length) return; let k = n % 11;
    this.live.push({ update: () => { if (k++ % 11 || !this.eye) return; const on = Math.hypot(this.eye.x - x, this.eye.z - z) < d; for (const o of list) o.visible = on; } });
  };
  P.fr = function () { return frame(this, this.p.x, this.p.y, this.p.z, this.yaw); };
  P.clearCircle = function (c, r, skip = 2) { const n = this.capsules.length - skip; for (let i = 0; i < n; i++) { const q = this.capsules[i], ax = q.b.x - q.a.x, az = q.b.z - q.a.z, l = ax * ax + az * az, u = l ? clamp(((c.x - q.a.x) * ax + (c.z - q.a.z) * az) / l, 0, 1) : 0; if (Math.hypot(q.a.x + ax * u - c.x, q.a.z + az * u - c.z) < r + q.hw + 3) return false; } return true; };

  // Floor somebody laid: plates in the place's colours, on legs.
  P.floor = function (len, w = 7, opts = {}) { this.ground(len, w, { ...opts, built: true }); return this; };

  // The way into a new part of the place, with its name on a sign.
  P.gate = function (name, n, len = 9, w = 8) {
    this.floor(len, w, { kind: 'gate' }); const f = frame(this, ...this.at(-len * 0.45).toArray(), this.yaw), st = this.st, h = 6.6, W = w / 2 + 0.5;
    for (const s of [-1, 1]) { f.box(st.beam, 0.9, h, 0.9, s * W, h / 2 - 0.6, 0, { round: 0.12 }).box(st.trim, 1.15, 0.35, 1.15, s * W, 0.5, 0, { key: 'metal' }).box(st.trim, 1.15, 0.35, 1.15, s * W, h - 1.2, 0, { key: 'metal' }).ball(st.glow, 0.34, s * W, h - 0.25, 0, { key: 'glow' }); f.solid(0.9, 0.9, h, s * W, 0); }
    f.box(st.beam, W * 2 + 1.6, 0.5, 0.7, 0, h - 0.75, 0, { round: 0.1 }); f.tube(st.trim, [[-W, h - 0.5, 0], [-W * 0.5, h + 1.3, 0], [0, h + 1.8, 0], [W * 0.5, h + 1.3, 0], [W, h - 0.5, 0]], 0.16, { segs: 24 });
    const q = f.A(0, h + 0.25, 0); sign(this, name, 'DEL ' + n, q[0], q[1], q[2], this.yaw + Math.PI, W * 1.75, 1.7, st.sign); this.reserve(this.at(-len * 0.45), 2.5); this.reserve(this.at(-1), 2);
    return this;
  };

  // A hall round the way: walls with windows, a vaulted roof with a skylight, lamps. inside(f, len, w) furnishes it.
  P.hall = function (len, o = {}) {
    const w = o.w || 13, h = o.h || 8.5, p0 = this.p.clone(), st = this.st, f = frame(this, p0.x, p0.y, p0.z, this.yaw), W = w / 2 + 0.35, n = Math.max(2, Math.round(len / 5.5)), bay = len / n, rise = w * 0.24;
    this.floor(len, w, { hall: true });
    if (!o.open) for (const s of [-1, 1]) {
      this.world.box(...[f.A(s * W, 0, len / 2)].flatMap((q) => [q[0], q[2]]), 0.25, len / 2, this.yaw, p0.y - 1, p0.y + h);
      for (let i = 0; i < n; i++) {
        const z = (i + 0.5) * bay; f.box(st.wall2, 0.5, 1.5, bay, s * W, 0.55, z).box(st.wall, 0.4, h - 1.5, bay, s * W, 1.3 + (h - 1.5) / 2, z, { jitter: 0.03 }).box(st.trim, 0.62, 0.14, bay, s * W, 1.35, z, { key: 'metal' });
        const gk = (i + (s > 0 ? 1 : 0)) % 4 === 3 ? 'std' : 'glow', gc = gk === 'glow' ? st.glow : st.beam, wy = h * 0.58;
        if (st.win === 'round') f.cyl(st.trim, bay * 0.27, 0.62, s * W, wy, z, { rz: Math.PI / 2, key: 'metal' }).cyl(gc, bay * 0.22, 0.68, s * W, wy, z, { rz: Math.PI / 2, key: gk });
        else if (st.win === 'arch') { f.box(st.trim, 0.6, h * 0.36, bay * 0.5, s * W, wy - 0.4, z, { key: 'metal' }).cyl(st.trim, bay * 0.25, 0.6, s * W, wy - 0.4 + h * 0.18, z, { rz: Math.PI / 2, key: 'metal' }).box(gc, 0.66, h * 0.34, bay * 0.4, s * W, wy - 0.4, z, { key: gk }).cyl(gc, bay * 0.2, 0.66, s * W, wy - 0.4 + h * 0.17, z, { rz: Math.PI / 2, key: gk }); }
        else f.box(st.trim, 0.6, h * 0.3, bay * 0.72, s * W, wy, z, { key: 'metal' }).box(gc, 0.66, h * 0.25, bay * 0.66, s * W, wy, z, { key: gk }).box(st.trim, 0.7, h * 0.26, 0.1, s * W, wy, z, { key: 'metal' }).box(st.trim, 0.7, 0.1, bay * 0.66, s * W, wy, z, { key: 'metal' });
      }
    }
    for (let i = 0; i <= n; i++) {
      const z = clamp(i * bay, 0.3, len - 0.3), big = i === 0 || i === n, t = big ? 0.42 : 0.24;
      for (const s of [-1, 1]) f.box(st.beam, 0.9, h, big ? 1.1 : 0.7, s * W, h / 2 - 0.2, z, { round: 0.08 });
      f.tube(big ? st.trim : st.beam, Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (1 - k / 8); return [Math.cos(a) * W, h - 0.3 + Math.sin(a) * rise, z]; }), t, { segs: 20, sides: 7 });
      if (!big && !o.dark) f.cyl(st.beam, 0.04, 1.6, 0, h + rise - 1.1, z, { lo: true }).cone(st.trim, 0.55, 0.42, 0, h + rise - 1.95, z, { key: 'metal' }).ball(st.glow, 0.28, 0, h + rise - 2.2, z, { key: 'glow', lo: true });
    }
    const m = 8; for (let k = 0; k < m; k++) { const a = Math.PI * (1 - (k + 0.5) / m), x = Math.cos(a) * W, y = h - 0.25 + Math.sin(a) * rise, a0 = Math.PI * (1 - k / m), a1 = Math.PI * (1 - (k + 1) / m), dx = (Math.cos(a1) - Math.cos(a0)) * W, dy = (Math.sin(a1) - Math.sin(a0)) * rise, sky = k === 3 || k === 4; f.box(sky ? st.glass : st.roof, Math.hypot(dx, dy) + 0.06, 0.22, len, x, y, len / 2, { rz: Math.atan2(dy, dx), key: sky ? 'glass' : 'std', jitter: sky ? 0 : 0.02 }); }
    if (o.name) { const q = f.A(0, h + 0.1, -0.35); sign(this, o.name, '', q[0], q[1], q[2], this.yaw + Math.PI, Math.min(8, w * 0.6), 1.3, st.sign); }
    if (o.inside) { const m = f.A(0, 0, len / 2); this.nearby(m[0], m[2], len / 2 + 85, () => o.inside(this, f, len, w, h, this.deco)); } this.halls.push({ p: p0, yaw: this.yaw, len, w }); return this;
  };

  // A belt that carries you along (speed above 0) or holds you back.
  P.belt = function (len, speed = 3.2, w = 6) {
    const f = this.fr(), st = this.st, F = this.F(); this.floor(len, w, { belt: { x: F.x * speed, z: F.z * speed }, bare: true, kind: 'belt' });
    beltTop(this, f, w - 1.3, len, 0, 0.03, len / 2, speed); for (const s of [-1, 1]) { f.box(st.beam, 0.55, 0.42, len, s * (w / 2 - 0.3), 0.1, len / 2, { round: 0.08 }).box(st.mark, 0.57, 0.08, len, s * (w / 2 - 0.3), 0.33, len / 2, { key: 'glow' }); }
    for (const z of [0.1, len - 0.1]) f.cyl(st.trim, 0.3, w - 1.2, 0, -0.26, z, { rz: Math.PI / 2, key: 'metal' }); return this;
  };

  // Presses that shake, drop and rise again, one after the other.
  P.presses = function (n = 3, period = 3.0) {
    const st = this.st, step = 5.2, len = n * step + 3, f = this.fr(), w = 7; this.floor(len, w, { kind: 'press' });
    for (let i = 0; i < n; i++) {
      const z = 2.6 + step * (i + 0.5) - 1, top = 7.2; for (const s of [-1, 1]) f.box(st.beam, 0.7, top, 0.9, s * (w / 2 + 0.1), top / 2 - 0.4, z, { round: 0.08 }).box(st.trim, 0.8, 0.3, 1.0, s * (w / 2 + 0.1), 0.3, z, { key: 'metal' }); f.box(st.beam, w + 1.4, 1.1, 1.5, 0, top, z, { round: 0.12 }).box(st.mark, w * 0.7, 0.25, 1.56, 0, top, z, { key: 'glow' });
      const c = f.at(0, 0, z), root = new THREE.Group(); root.position.copy(c); root.rotation.y = this.yaw; const mt = (col, o = {}) => cheapen(new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.4, ...o }), seeThrough), add = (g, m, x, y, zz) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, zz); q.castShadow = true; q.receiveShadow = true; root.add(q); return q; };
      add(roundBox(w - 1.5, 1.7, 2.6, 0.18), mt(st.wall), 0, 0.85, 0); add(roundBox(w - 1.3, 0.35, 2.8, 0.1), mt(st.trim, { metalness: 0.7 }), 0, 0.18, 0); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.28, 0.28, 5, 12), mt(st.trim, { metalness: 0.8 }), s * 1.7, 4, 0); const lamp = add(new THREE.BoxGeometry(w - 2.2, 0.28, 2.66), new THREE.MeshBasicMaterial({ color: 0xffd070 }), 0, 1.15, 0); lamp.castShadow = false;
      // a painted warning under it
      for (let k = -3; k <= 3; k++) f.box(st.mark, 0.35, 0.03, 2.5, k * 0.75, 0.02, z, { ry: 0.5 });
      this.scene.add(root); this.out.presses.push({ root, lamp, c, yaw: this.yaw, hx: (w - 1.4) / 2, hz: 1.35, y: c.y, up: 4.4, phase: i * 0.36 * period, period, h: 4.4 });
    }
    return this;
  };

  // A big round button on a post, hit with the hammer.
  P.button = function (q, yaw, onHit, need = 1) {
    const st = this.st, root = new THREE.Group(); root.position.copy(q); root.rotation.y = yaw; const add = (g, m, x, y, z, rx = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.rotation.x = rx; k.castShadow = true; root.add(k); return k; }, M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3, ...o });
    add(new THREE.CylinderGeometry(0.3, 0.42, 0.8, 16), M(st.beam), 0, 0.4, 0); const head = new THREE.Group(); head.position.set(0, 1.05, 0); head.rotation.x = -0.35; root.add(head); const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.3, 28).rotateX(Math.PI / 2), M(st.trim, { metalness: 0.8 })); hb.castShadow = true; head.add(hb);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.47, 24, 12, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.75), new THREE.MeshStandardMaterial({ color: 0xff5a3a, emissive: 0xff3a1a, emissiveIntensity: 0.5, roughness: 0.25 })); cap.position.z = 0.14; cap.castShadow = true; head.add(cap);
    this.scene.add(root); this.world.cyl(q.x, q.z, 0.45, q.y, q.y + 1.3); this.reserve(q, 1.8); const s = { pos: q.clone(), root, cap, head, need, hits: 0, done: false, wob: 0, onHit }; this.out.switches.push(s); return s;
  };

  // A door across the way. Opens when its button is hit.
  P.door = function (w = 8) {
    const len = 9, st = this.st; this.floor(len, w, { kind: 'door' }); const f = frame(this, ...this.at(-1.6).toArray(), this.yaw), h = 5, W = w / 2;
    for (const s of [-1, 1]) f.box(st.beam, 1.0, h + 0.8, 1.2, s * (W + 0.1), h / 2, 0, { round: 0.12 }).ball(st.glow, 0.28, s * (W + 0.1), h + 0.7, 0, { key: 'glow' }); f.box(st.beam, W * 2 + 1.4, 1.0, 1.3, 0, h + 0.3, 0, { round: 0.12 }).box(st.trim, W * 1.6, 0.3, 1.36, 0, h + 0.3, 0, { key: 'metal' });
    const c = f.solid(w + 0.4, 0.5, h), leaves = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.copy(f.at(s * W * 0.5, 0, 0)); g.rotation.y = this.yaw; const M = (col, o = {}) => cheapen(new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.4, ...o }), seeThrough), add = (ge, m, x, y, z) => { const q = new THREE.Mesh(ge, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); };
      add(roundBox(W - 0.05, h, 0.4, 0.06), M(st.wall), 0, h / 2, 0); for (const y of [0.7, h - 0.8]) add(new THREE.BoxGeometry(W - 0.3, 0.3, 0.48), M(st.trim, { metalness: 0.7 }), 0, y, 0); add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 24).rotateX(Math.PI / 2), M(st.wall2), 0, h * 0.55, 0); add(new THREE.CylinderGeometry(0.44, 0.44, 0.54, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: st.glow }), 0, h * 0.55, 0); this.scene.add(g); return { g, s, home: g.position.clone() }; });
    const door = { c, leaves, open: 0, on: false, side: f.at(1, 0, 0).sub(f.at(0, 0, 0)), w: W }; const q = this.at(-4.6, w * 0.28); door.button = this.button(q, this.yaw + Math.PI, () => { door.on = true; c.dead = true; }); this.out.doors.push(door);
    this.route[this.route.length - 1].kind = 'door'; this.route[this.route.length - 1].button = door.button; return this;
  };

  // A fan in the floor. Jump and hold: the air lifts you to a ledge high above.
  P.lift = function (rise = 9) {
    const st = this.st; this.plat(5.4, { built: true }); const c = this.at(-2.7), f = frame(this, c.x, c.y, c.z, this.yaw), r = 2.1;
    f.cyl(st.beam, r + 0.25, 0.1, 0, 0.05, 0).ring(st.trim, r + 0.12, 0.13, 0, 0.12, 0, { rx: Math.PI / 2 }); for (let k = -2; k <= 2; k++) f.box(st.trim, 0.09, 0.08, Math.sqrt(r * r - (k * 0.75) ** 2) * 2, k * 0.75, 0.17, 0, { key: 'metal' });
    const fan = new THREE.Group(); fan.position.set(c.x, c.y + 0.1, c.z); const bm = new THREE.MeshStandardMaterial({ color: st.glow, roughness: 0.4 }); for (let k = 0; k < 5; k++) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, r * 0.9), bm), a = new THREE.Group(); g.position.z = r * 0.48; g.rotation.z = 0.4; a.rotation.y = k * 1.2566; a.add(g); fan.add(a); } this.scene.add(fan);
    // streaks of air
    const n = 26, gm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 1, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(st.glow).lerp(new THREE.Color(0xffffff), 0.5), transparent: true, opacity: 0.4, depthWrite: false }), n), M = new THREE.Matrix4(), H = rise + 3; gm.frustumCulled = false; this.scene.add(gm); let t = 0;
    this.live.push({ update: (dt) => { t += dt; fan.rotation.y += dt * 11; if (this.eye && Math.hypot(this.eye.x - c.x, this.eye.z - c.z) > 80) { gm.visible = false; return; } gm.visible = true; for (let i = 0; i < n; i++) { const u = (t * (0.5 + (i % 5) * 0.07) + i * 0.618) % 1, a = i * 2.4 + t * 0.5, rr = r * (0.25 + 0.7 * ((i * 0.37) % 1)), l = (0.6 + (i % 3) * 0.5) * Math.sin(u * Math.PI); M.makeScale(1, Math.max(0.01, l), 1).setPosition(c.x + Math.cos(a) * rr, c.y + 0.3 + u * H, c.z + Math.sin(a) * rr); gm.setMatrixAt(i, M); } gm.instanceMatrix.needsUpdate = true; } });
    this.world.winds.push({ x: c.x, z: c.z, r: r + 0.35, y0: c.y - 0.5, y1: c.y + rise + 2.6, v: 8.5 }); this.p = this.at(1.3, 0, rise); this._w = 3; this.mark('lift'); return this;
  };

  // A vehicle that waits for you, and leaves when you step on. make(group) builds it, 4.6 m square on top.
  P.ride = function (len, dy = 0, bend = 0, make = null, track = null) {
    const S = 4.6, y0 = this.p.y, a = S / 2 + 0.4, pt = (u) => { const e = u; return this_at(a + (len - 2 * a) * e, Math.sin(e * Math.PI) * bend, dy * (e * e * (3 - 2 * e)) + Math.sin(e * Math.PI) * Math.abs(len) * 0.02); }, base = this.p.clone(), F = this.F(), R = this.R(), this_at = (z, x, y) => base.clone().addScaledVector(F, z).addScaledVector(R, x).add(V(0, y, 0));
    const mesh = new THREE.Group(), body = new THREE.Group(); mesh.add(body); if (make) make(body, this); this.scene.add(mesh); const s = pt(0), c = this.world.box(s.x, s.z, S / 2, S / 2, this.yaw, s.y - 0.9, s.y, { unsafe: true, dx: 0, dy: 0, dz: 0 }), dur = len / 9.5 + 1.2, ride = { state: 'wait', u: 0, t: 0, c, mesh, end: null }; mesh.position.copy(s); mesh.rotation.y = this.yaw; ride.end = pt(1);
    const yaw = this.yaw, world = this.world; let lastYaw = 0;
    world.updaters.push((t, dt) => {
      const h = world.hero, on = h && h.groundC === c && h.grounded, ease = (q) => q * q * (3 - 2 * q); ride.t += dt;
      if (ride.state === 'wait') { if (on) { if (ride.t > 0.45) { ride.state = 'go'; ride.t = 0; ride.start?.(); } } else ride.t = 0; }
      else if (ride.state === 'go') { ride.u = Math.min(1, ride.t / dur); if (ride.u >= 1) { ride.state = 'there'; ride.t = 0; } else if (h && h.pos.distanceTo(mesh.position) > 14) { ride.state = 'back'; ride.t = 0; ride.from = ride.u; } }
      else if (ride.state === 'there') { if (on || (h && h.pos.distanceTo(mesh.position) < 7)) ride.t = 0; if (ride.t > 2) { ride.state = 'back'; ride.t = 0; ride.from = 1; } }
      else if (ride.state === 'back') { ride.u = Math.max(0, ride.from - ride.t / (dur * 0.45)); if (ride.u <= 0) { ride.state = 'wait'; ride.t = 0; } }
      const e = ease(ride.u), p = pt(e), q = pt(Math.min(1, e + 0.02)); c.dx = p.x - c.cx; c.dz = p.z - c.cz; c.dy = p.y - c.top; c.cx = p.x; c.cz = p.z; c.top = p.y; c.bottom = p.y - 0.9; mesh.position.copy(p); if (e < 0.98) { const w = Math.atan2(q.x - p.x, q.z - p.z) - yaw; lastYaw += (Math.atan2(Math.sin(w), Math.cos(w)) - lastYaw) * Math.min(1, dt * 4); } body.rotation.set(ride.state === 'go' ? Math.sin(ride.t * 3) * 0.012 : 0, lastYaw * 0.8, ride.state === 'go' ? Math.sin(ride.t * 2.2) * 0.02 : 0);
    });
    if (track) track(this, pt, y0, len); for (let i = 1; i < 8; i++) this.out.nuts.push(pt(i / 8).add(V(0, 1.2, 0))); this.out.rides.push(ride); this.reserve(base, 2); this.p = base.clone().addScaledVector(F, len).add(V(0, dy, 0)); this._w = 5 + Math.abs(bend) * 2; this.mark('ride'); this.route[this.route.length - 1].ride = ride; return this;
  };

  // Round and up a tower, then in to its top. tower(b, c, y0, y1) builds what stands in the middle.
  P.spiral = function ({ dir = 1, steps = 9, dy = 1.0, bounces = [4], tower, top = 14 } = {}) {
    const size = 6, g = 3.3, L = size + g, th = (Math.PI * 2 * 0.98) / steps, R = L / (2 * Math.sin(th / 2)), c = this.p.clone().add(V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(dir * R)), y0 = this.p.y; this.keep.push({ x: c.x, z: c.z, r: R - 3.6 });
    for (let i = 0; i < steps; i++) {
      this.yaw += (dir * th) / 2;
      if (bounces.includes(i)) { this._capKind = 'air'; this.gap(g, 0.3); this._capKind = 'air'; this.plat(size, { built: true }); this._capKind = 'air'; this.bounce(4.6); this._capKind = 'air'; this.plat(size - 1.2, { built: true }); }
      else { this._capKind = 'air'; this.gap(g, dy); this._capKind = 'air'; this.plat(size, { built: true }); if (i % 3 === 1) this.crates('w2'); }
      this.yaw += (dir * th) / 2;
    }
    // inwards along a bridge to the crown
    const d = c.clone().sub(this.p); this.yaw = Math.atan2(d.x, d.z); const len = Math.hypot(d.x, d.z) - top / 2; if (len > 0.5) { this._capKind = 'air'; this.floor(len, 5); } this._capKind = 'air'; this.plat(top, { built: true, noLeg: true }); this.crown = { c: V(c.x, this.p.y, c.z), y0, r: R - 3.6 }; if (tower) tower(this, c, y0, this.p.y); return this;
  };

  // The heart of the place, in the middle of the last piece of floor. Hit it three times.
  P.heart = function (look, view) {
    const a = this.last, q = V(a.cx, a.y, a.cz), root = new THREE.Group(); root.position.copy(q); root.rotation.y = this.yaw + Math.PI; this.scene.add(root); const st = this.st, M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3, ...o }), add = (g, m, x, y, z, p = root) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; p.add(k); return k; };
    add(new THREE.CylinderGeometry(1.7, 2.0, 0.5, 32), M(st.beam), 0, 0.25, 0); add(new THREE.TorusGeometry(1.7, 0.1, 8, 40).rotateX(Math.PI / 2), M(st.trim, { metalness: 0.85, roughness: 0.25 }), 0, 0.5, 0); const core = new THREE.Group(); core.position.y = 0.5; root.add(core); const lamps = [0, 1, 2].map((i) => add(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: 0x4a2a2a }), (i - 1) * 0.6, 0.42, 1.78)); lamps.forEach((l) => { l.castShadow = false; });
    look(core, this, { M, add: (g, m, x, y, z) => add(g, m, x, y, z, core) }); const h = this.button(q, 0, () => {}, 3); h.root.visible = false; h.heart = true; h.r = 1.6; this.world.cyl(q.x, q.z, 1.5, q.y, q.y + 2.6); this.reserve(q, 3.4); Object.assign(h, { core, lamps, base: root, view: view ? view(this, q) : null }); this.out.heart = h;
    this.route.push({ kind: 'heart', p: q.clone(), yaw: this.yaw, button: h }); return this;
  };
}
