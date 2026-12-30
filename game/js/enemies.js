// Small troublemakers of three kinds, each in the colours of its planet:
// Skramlaren, a wind-up tin beetle that takes aim, rushes, and gets dizzy when it bumps into something.
// Studsis, a pot on a spring that hops closer and sends a ring along the ground when it lands.
// Surran, a flyer with a drill that dives, and sticks in the ground if it misses.
// They keep to the piece of ground they were put on. Every movement is worked out here: getting ready,
// doing it, overshooting and settling, with springs for squash and for how parts trail behind.
import * as THREE from 'three';
import { sculpt, E, C, B } from './sculpt.js';
import { rim } from './models.js';
import { rng, clamp, lerp, angleDiff, fwd } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3, back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

// body, trim, belly
const COLORS = {
  vindhem: [0xf2b03a, 0x2f8f8c, 0xfff0d0], sandara: [0xe86a62, 0x4f3f78, 0xffe4c8], mossmyr: [0x8a5ac8, 0xffb648, 0xe8d8f8], frostheim: [0x4fa8d8, 0xd8503a, 0xf4f8ff],
  aurelia: [0xf6f2e8, 0x2747a6, 0xf4a0bc], glodverket: [0x55636c, 0xff8a2a, 0xd8a878], korallrev: [0x2fb0a8, 0xf0709a, 0xfff0d8], kristall: [0xe0983a, 0x2c5a68, 0xfff0cc],
  neonia: [0xe0583a, 0x3a2c28, 0xf0e0b8], station: [0x4a62b8, 0xe0ac3c, 0xeef0fa],
};
export const MAKERS = { skramla: makeSkramla, studsis: makeStudsis, surran: makeSurran };
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const pal = (id) => COLORS[id] || COLORS.vindhem;

const G = {
  ball: new THREE.SphereGeometry(1, 18, 12), lid: new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), torus: new THREE.TorusGeometry(1, 0.2, 7, 20),
  star: (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = i % 2 ? 0.42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }).translate(0, 0, -0.12); })(),
  ring: new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2),
};
const shadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), shadeGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const starMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd84a).multiplyScalar(1.4) });
const white = rim(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 }), 0xffffff, 0.2), black = new THREE.MeshStandardMaterial({ color: 0x14121c, roughness: 0.08 }), shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
let bang = null;
function bangMat() { // the "!" over a surprised head
  if (bang) return bang;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#e8402c'; g.beginPath(); g.moveTo(48, 22); g.lineTo(80, 22); g.lineTo(71, 78); g.lineTo(57, 78); g.closePath(); g.fill(); g.beginPath(); g.arc(64, 97, 11, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (bang = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
}

function part(parent, geo, mat, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(...s); m.castShadow = true; parent.add(m); return m;
}
const node = (parent, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g; };
// What every kind has: a skin that can flash, stars, "!", eyes with lids.
export const foeBody = (id) => { makeSkramla(id); return cache.get('skramla' + id).body; };
function base(id) {
  const root = new THREE.Group(), body = node(root), skin = rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 }), 0xfff4e8, 0.3), [a, b, c] = pal(id);
  const plain = (col, o = {}) => rim(new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, ...o }), 0xfff4e8, 0.25);
  const mats = { skin, lid: plain(b), trim: plain(b), metal: plain(0xe0ac4c, { metalness: 0.8, roughness: 0.28 }) };
  const stars = node(root); for (let i = 0; i < 3; i++) part(stars, G.star, starMat, [Math.cos(i * 2.094) * 0.5, 0, Math.sin(i * 2.094) * 0.5], 0.12).castShadow = false; stars.visible = false;
  const wow = new THREE.Sprite(bangMat()); wow.visible = false; wow.renderOrder = 20; root.add(wow);
  return { root, body, mats, stars, wow, eyes: [], colors: [a, b, c], t: Math.random() * 9, blink: Math.random() * 3, look: V(), s: {}, v: {} };
}
function eye(rig, parent, p, r, side, matLid = rig.mats.lid) {
  const g = node(parent, p), ball = node(g); part(ball, G.ball, white, [0, 0, 0], r); part(ball, G.ball, black, [0, 0, r * 0.52], [r * 0.56, r * 0.6, r * 0.52]); part(ball, G.ball, shineM, [r * 0.2, r * 0.26, r * 0.98], r * 0.13).castShadow = false;
  const lid = node(g); part(lid, G.lid, matLid, [0, 0, 0], r * 1.09); const low = node(g); part(low, G.lid, matLid, [0, 0, 0], r * 1.07); low.rotation.x = Math.PI + 0.75;
  const e = { g, ball, lid, low, side }; rig.eyes.push(e); return e;
}
// open 0..1.2, angry -1..1 tilts the lids
function setEyes(rig, dt, open, angry, yaw = 0, pitch = 0) {
  rig.blink -= dt; if (rig.blink < 0) rig.blink = 1.5 + Math.random() * 3; const k = rig.blink < 0.12 ? 0 : 1, o = spring(rig, 'open', open * k, 30, dt), an = spring(rig, 'angry', angry, 18, dt), y = spring(rig, 'ey', clamp(yaw, -0.6, 0.6), 16, dt), x = spring(rig, 'ex', clamp(pitch, -0.5, 0.5), 16, dt);
  for (const e of rig.eyes) { e.lid.rotation.set(lerp(0.9, -0.95, o), 0, -an * 0.45 * e.side, 'ZXY'); e.low.rotation.x = Math.PI + lerp(0.1, 0.95, o); e.ball.rotation.set(-x, y, 0); }
}
// A damped spring towards a target; z below 1 overshoots.
function spring(rig, k, want, rate, dt, z = 0.75) {
  if (rig.s[k] === undefined) { rig.s[k] = want; rig.v[k] = 0; } const n = Math.max(1, Math.ceil(dt * rate / 0.3)), h = dt / n;
  for (let i = 0; i < n; i++) { rig.v[k] += ((want - rig.s[k]) * rate * rate - rig.v[k] * 2 * z * rate) * h; rig.s[k] += rig.v[k] * h; } return rig.s[k];
}

// ---------- Skramlaren ----------
function makeSkramla(id) {
  const r = base(id), [a, b, c] = r.colors;
  const g = once('skramla' + id, () => ({
    body: sculpt([
      E([0, 0.12, -0.04], [0.46, 0.42, 0.5], a), E([0, -0.06, 0.08], [0.4, 0.28, 0.42], c, { k: 0.05 }), B([0, -0.16, 0.42], [0.3, 0.08, 0.13], 0.07, b, { k: 0.03 }), C([-0.27, 0.36, 0.3], [0.27, 0.36, 0.3], 0.06, 0.06, b, { k: 0.05 }),
      E([-0.12, -0.05, 0.545], [0.055, 0.07, 0.03], 0xfffaf0), E([0.12, -0.05, 0.545], [0.055, 0.07, 0.03], 0xfffaf0), C([0, 0.5, 0.05], [0, 0.42, -0.35], 0.05, 0.04, b, { k: 0.05 }),
    ], 0.034, (q, x, y, z) => { if (y > 0.02 && z < 0.24 && Math.abs(((z + 1) * 4.2) % 1 - 0.5) < 0.16 && Math.abs(x) > 0.07) q.multiplyScalar(0.72); }),
    foot: sculpt([E([0, 0.08, 0.05], [0.14, 0.1, 0.22], b), E([0, 0.12, 0.17], [0.1, 0.07, 0.08], c, { k: 0.04 }), C([0, 0.1, -0.02], [0, 0.26, -0.02], 0.055, 0.05, 0x5a5660, { k: 0.03 })], 0.034),
  }));
  r.hull = node(r.body, [0, 0.56, 0]); part(r.hull, g.body, r.mats.skin).receiveShadow = true;
  for (const s of [-1, 1]) eye(r, r.hull, [0.165 * s, 0.2, 0.37], 0.135, s);
  r.feet = [-1, 1].map((s) => { const f = node(r.body, [0.22 * s, 0, 0]); part(f, g.foot, r.mats.skin); return f; });
  r.key = node(r.hull, [0, 0.16, -0.52]); part(r.key, G.cyl, r.mats.metal, [0, 0, -0.08], [0.04, 0.24, 0.04], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) part(r.key, G.torus, r.mats.metal, [0.13 * s, 0, -0.2], [0.12, 0.14, 0.12]);
  r.ant = node(r.hull, [0, 0.5, 0.08]); part(r.ant, G.cyl, r.mats.metal, [0, 0.12, 0], [0.018, 0.24, 0.018]); r.bulb = part(r.ant, G.ball, new THREE.MeshBasicMaterial({ color: 0xffd070 }), [0, 0.27, 0], 0.06);
  r.high = 1.15; return r;
}
function poseSkramla(e, r, dt, w) {
  const S = e.state, k = e.st, walk = e.speed; r.step = (r.step || 0) + dt * (S === 'charge' ? 6.2 : walk * 1.35);
  let y = 0.56, rx = 0, rz = 0, ry = 0, z = 0, open = 0.85, angry = 0, keyV = 1.2, lift = 0, len = 0, shake = 0, ant = 0;
  const u = r.step * 6.283;
  if (S === 'idle') { rx = Math.sin(r.t * 2) * 0.03; ry = Math.sin(r.t * 0.9) * 0.35; y += Math.sin(r.t * 4) * 0.01; keyV = 0.5; }
  else if (S === 'patrol' || S === 'return') { rz = Math.sin(u) * 0.17; y += Math.abs(Math.cos(u)) * 0.06; ry = Math.sin(u) * 0.12; lift = 0.13; len = 0.17; keyV = 2.6; }
  else if (S === 'alert') { const q = clamp(k / 0.3, 0, 1); y += Math.sin(q * Math.PI) * 0.42; rx = -0.25 * Math.sin(q * Math.PI); open = 1.25; keyV = 0; ant = Math.sin(k * 60) * 0.3; }
  else if (S === 'wind') { const q = ease(clamp(k / 0.5, 0, 1)); rx = -0.34 * q; z = -0.3 * q; y -= 0.07 * q; angry = 1; keyV = 26 * q; shake = 0.018 * q; open = 0.7; lift = 0.1; len = -0.16; r.step += dt * 2.2 * q; }
  else if (S === 'charge') { rx = 0.3; y -= 0.03 - Math.abs(Math.cos(u)) * 0.05; rz = Math.sin(u) * 0.07; angry = 1; open = 0.75; lift = 0.2; len = 0.32; keyV = -16; ant = -0.9; }
  else if (S === 'dizzy') { const q = Math.max(0, 1 - k / e.dur); rz = Math.sin(k * 5) * 0.3 * q; rx = Math.cos(k * 4.2) * 0.18 * q - 0.12; y -= 0.1; open = 0.45; angry = -0.8; keyV = 0.3; }
  else if (S === 'hurt') { rx = -0.7 * (1 - k / 0.4); open = 1.2; angry = -1; }
  const q = clamp(spring(r, 'sq', 0, 24, dt, 0.32), -0.4, 0.4);
  r.hull.position.set((Math.random() - 0.5) * shake, spring(r, 'y', y, 26, dt, 0.6), spring(r, 'z', z, 20, dt)); r.hull.rotation.set(spring(r, 'rx', rx, 18, dt, 0.5), spring(r, 'ry', ry, 14, dt), spring(r, 'rz', rz, 24, dt, 0.7)); r.hull.scale.set(1 - q * 0.5, 1 + q, 1 - q * 0.5);
  r.feet.forEach((f, i) => { const c = u + i * Math.PI, up = Math.max(0, Math.sin(c)) * lift; f.position.y = up + (S === 'alert' ? Math.sin(clamp(k / 0.3, 0, 1) * Math.PI) * 0.36 : 0); f.position.z = -Math.cos(c) * len; f.rotation.x = up * 2.6 - (S === 'dizzy' ? 0.5 : 0); });
  r.key.rotation.z += keyV * dt; r.ant.rotation.x = spring(r, 'ant', ant - e.accel * 0.02, 22, dt, 0.18); r.bulb.material.color.setHex(S === 'wind' || S === 'charge' ? 0xff4a30 : 0xffd070).multiplyScalar(1.3);
  setEyes(r, dt, open, angry, S === 'dizzy' ? Math.sin(k * 8) * 0.6 : w.yaw, S === 'dizzy' ? Math.cos(k * 8) * 0.5 : w.pitch);
}

// ---------- Studsis ----------
const COILS = 5;
const coilGeo = () => once('coil', () => { const pts = []; for (let i = 0; i <= COILS * 12; i++) { const a = i / 12 * 6.283, t = i / (COILS * 12), rr = 0.17 - t * 0.02; pts.push(V(Math.cos(a) * rr, t, Math.sin(a) * rr)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), COILS * 14, 0.034, 6); });
function makeStudsis(id) {
  const r = base(id), [a, b, c] = r.colors;
  const g = once('studsis' + id, () => {
    const L = (pts, n = 26) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(30), n), col = (q, f) => { const p = q.attributes.position, k = new Float32Array(p.count * 3), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(t, p.getX(i), p.getY(i), p.getZ(i)); k.set([t.r, t.g, t.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(k, 3)); return q; };
    const A = new THREE.Color(a), Bc = new THREE.Color(b), Cc = new THREE.Color(c);
    return {
      pot: col(L([[0, 0], [0.24, 0.01], [0.36, 0.12], [0.47, 0.32], [0.45, 0.5], [0.4, 0.56], [0.44, 0.62], [0.42, 0.66], [0.36, 0.6], [0.34, 0.45]]), (t, x, y, z) => { const an = Math.atan2(x, z); t.copy(y > 0.57 ? Bc : y > 0.28 && y < 0.44 ? (Math.sin(an * 8) > 0 ? Bc : Cc) : A); }),
      lid: col(L([[0.46, 0], [0.47, 0.03], [0.36, 0.14], [0.16, 0.2], [0.07, 0.22], [0.06, 0.27], [0.1, 0.32], [0.06, 0.38], [0, 0.39]]), (t, x, y) => t.copy(y > 0.24 || y < 0.04 ? Bc : A)),
      foot: sculpt([E([0, 0.06, 0], [0.24, 0.075, 0.24], b), E([0, 0.02, 0.05], [0.26, 0.05, 0.27], b, { k: 0.04 })], 0.034),
    };
  });
  r.mats.skin.side = THREE.DoubleSide; r.foot = node(r.body); part(r.foot, g.foot, r.mats.skin); r.coil = part(r.body, coilGeo(), r.mats.metal, [0, 0.08, 0]);
  r.hull = node(r.body, [0, 0.45, 0]); part(r.hull, g.pot, r.mats.skin); part(r.hull, G.cyl, new THREE.MeshBasicMaterial({ color: 0x120c18 }), [0, 0.47, 0], [0.35, 0.02, 0.35]);
  r.face = node(r.hull, [0, 0.62, 0.1]); for (const s of [-1, 1]) eye(r, r.face, [0.15 * s, 0, 0.12], 0.13, s); r.lid = node(r.hull, [0, 0.66, -0.34]); part(r.lid, g.lid, r.mats.skin, [0, 0, 0.34]);
  r.arms = [-1, 1].map((s) => { const m = node(r.hull, [0.44 * s, 0.4, 0]); part(m, G.torus, r.mats.trim, [0.07 * s, 0, 0], [0.11, 0.13, 0.11]); return m; });
  r.high = 1.35; return r;
}
function poseStudsis(e, r, dt, w) {
  const S = e.state, k = e.st; let leg = 0.42, lid = 0.1, face = -0.12, tx = 0, tz = 0, open = 0.8, angry = 0, foot = 0, rate = 20;
  if (S === 'idle') { const p = Math.sin(r.t * 0.8) > 0.2 ? 1 : 0; leg += Math.sin(r.t * 2.4) * 0.03; lid = 0.08 + p * 0.3; face = -0.16 + p * 0.17; tz = Math.sin(r.t * 1.2) * 0.05; open = p ? 1 : 0.25; }
  else if (S === 'alert') { const q = Math.sin(clamp(k / 0.32, 0, 1) * Math.PI); leg = 0.42 + q * 0.45; lid = 0.2 + q * 1.2; face = q * 0.16; open = 1.25; foot = q * 0.12; }
  else if (S === 'crouch') { const q = ease(clamp(k / e.dur, 0, 1)); leg = lerp(0.42, 0.11, q); lid = 0.06; face = -0.1; angry = 1; open = 0.65; tx = -0.16 * q; rate = 30; }
  else if (S === 'air') { const q = clamp(k / e.dur, 0, 1), up = 1 - q * 2; leg = q < 0.16 ? 0.85 : lerp(0.3, 0.62, ease(clamp((q - 0.3) / 0.6, 0, 1))); lid = 0.2 + Math.max(0, -up) * 1.3 + 0.2; face = 0.1; tx = up * 0.35; angry = 0.8; open = 1; rate = 24; }
  else if (S === 'rest') { leg = 0.42; lid = 0.12; angry = 0.3; open = 0.75; }
  else if (S === 'hurt') { leg = 0.18; lid = 1.4; tx = -0.6 * (1 - k / 0.4); open = 1.25; angry = -1; face = 0.16; }
  const L = Math.max(0.07, spring(r, 'leg', leg, rate, dt, 0.26)), q = clamp(spring(r, 'sq', 0, 24, dt, 0.3), -0.35, 0.35);
  r.foot.position.y = foot; r.coil.position.y = 0.08 + foot; r.coil.scale.set(1 + (0.42 - L) * 0.5, L, 1 + (0.42 - L) * 0.5); r.hull.position.set(0, 0.05 + foot + L, 0); r.hull.rotation.set(spring(r, 'tx', tx, 14, dt, 0.4), 0, spring(r, 'tz', tz, 12, dt, 0.4)); r.hull.scale.set(1 - q * 0.6, 1 + q, 1 - q * 0.6);
  r.lid.rotation.x = -Math.max(0.0, spring(r, 'lid', lid, 20, dt, 0.24)); r.face.position.y = 0.62 + spring(r, 'face', face, 18, dt, 0.5); r.arms.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * (spring(r, 'arm' + i, S === 'air' ? 0.8 : 0, 16, dt, 0.25)); });
  setEyes(r, dt, open, angry, w.yaw, w.pitch);
}

// ---------- Surran ----------
const wingGeo = () => once('wing', () => { const s = new THREE.Shape(); s.moveTo(0, 0.05); s.bezierCurveTo(0.2, 0.34, 0.75, 0.42, 0.86, 0.14); s.bezierCurveTo(0.9, -0.1, 0.6, -0.2, 0.44, -0.16); s.bezierCurveTo(0.4, -0.36, 0.1, -0.34, 0, -0.06); const g = new THREE.ShapeGeometry(s, 8); g.rotateX(-Math.PI / 2); return g; });
function makeSurran(id) {
  const r = base(id), [a, b, c] = r.colors;
  const g = once('surran' + id, () => ({
    body: sculpt([E([0, 0, 0], [0.32, 0.31, 0.36], a), E([0, -0.06, 0.1], [0.26, 0.22, 0.26], c, { k: 0.04 }), E([0, -0.05, -0.32], [0.2, 0.19, 0.26], b, { k: 0.08 }), C([0, 0.24, 0.12], [0, 0.18, -0.3], 0.07, 0.03, b, { k: 0.06 }), E([0, -0.17, 0.3], [0.09, 0.05, 0.05], b)], 0.03, (q, x, y, z) => { if (z < -0.12 && Math.abs(((z + 1) * 6) % 1 - 0.5) < 0.2) q.lerp(new THREE.Color(c), 0.6); }),
    leg: sculpt([C([0, 0, 0], [0, -0.12, 0.03], 0.035, 0.03, 0x4a4450), E([0, -0.15, 0.05], [0.05, 0.035, 0.075], b)], 0.022),
    drill: (() => { const m = new THREE.ConeGeometry(0.11, 0.42, 14, 14), p = m.attributes.position; for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getX(i), p.getZ(i)), rr = 1 + 0.22 * Math.sin(an * 2 + p.getY(i) * 34); p.setX(i, p.getX(i) * rr); p.setZ(i, p.getZ(i) * rr); } m.rotateX(Math.PI / 2); m.translate(0, 0, 0.21); m.computeVertexNormals(); return m; })(),
  }));
  r.hull = node(r.body); part(r.hull, g.body, r.mats.skin); for (const s of [-1, 1]) eye(r, r.hull, [0.125 * s, 0.09, 0.25], 0.115, s);
  const wm = r.mats.wing = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(b), 0.15), roughness: 0.3, side: THREE.DoubleSide, transparent: true, opacity: 0.82 });
  r.wings = [-1, 1].map((s) => { const n = node(r.hull, [0.15 * s, 0.2, -0.05]), w1 = part(n, wingGeo(), wm, [0, 0, 0], [s, 1, 1]), hind = node(r.hull, [0.13 * s, 0.13, -0.2]); part(hind, wingGeo(), wm, [0, 0, 0], [s * 0.66, 1, 0.7]); void w1; return { n, hind, s }; });
  r.drill = node(r.hull, [0, -0.1, 0.33]); part(r.drill, g.drill, r.mats.metal);
  r.legs = [[-0.14, 0.05], [0.14, 0.05], [-0.13, -0.16], [0.13, -0.16]].map(([x, z]) => { const n = node(r.hull, [x, -0.24, z]); part(n, g.leg, r.mats.skin); return n; });
  r.ants = [-1, 1].map((s) => { const n = node(r.hull, [0.1 * s, 0.27, 0.16]); part(n, G.cyl, r.mats.trim, [0.03 * s, 0.11, 0.03], [0.012, 0.24, 0.012], [0.2, 0, -0.25 * s]); part(n, G.ball, r.mats.metal, [0.06 * s, 0.23, 0.055], 0.04); return n; });
  r.high = 0.5; return r;
}
function poseSurran(e, r, dt, w) {
  const S = e.state, k = e.st, t = r.t; let px = 0, rz = clamp(-e.turn * 0.12, -0.6, 0.6), flap = 15, amp = 0.75, mid = 0.25, sweep = 0, drill = 2, open = 0.9, angry = 0, leg = 0.35, dy = Math.sin(t * 3.1) * 0.09, shake = 0;
  if (S === 'fly') px = clamp(e.speed * 0.07, 0, 0.45);
  else if (S === 'alert') { px = -0.35; open = 1.25; flap = 24; dy += Math.sin(clamp(k / 0.3, 0, 1) * Math.PI) * 0.3; }
  else if (S === 'hover') { angry = 0.7; flap = 19; drill = 8; }
  else if (S === 'aim') { const q = ease(clamp(k / e.dur, 0, 1)); px = -0.5 * q; angry = 1; flap = 30; amp = 0.5; drill = 10 + 34 * q; shake = 0.03 * q; mid = 0.6; leg = 0.8; open = 0.7; }
  else if (S === 'dive') { px = e.pitch; flap = 0; amp = 0; mid = -0.1; sweep = 1.15; drill = 48; angry = 1; leg = 1.3; dy = 0; open = 0.6; }
  else if (S === 'stuck') { px = 1.35; const q = Math.max(0, 1 - k / e.dur); rz = Math.sin(k * 17) * 0.24; flap = 26; amp = 0.55 * (0.4 + 0.6 * Math.abs(Math.sin(k * 5))); drill = 0; dy = Math.abs(Math.sin(k * 8.5)) * 0.05; leg = Math.sin(k * 24) * 0.7; open = 1.2; angry = -0.8; void q; }
  else if (S === 'rise') { px = -0.3; flap = 26; }
  else if (S === 'hurt') { px = -0.8; rz = Math.sin(k * 30) * 0.5; flap = 34; angry = -1; open = 1.25; }
  const q = clamp(spring(r, 'sq', 0, 24, dt, 0.3), -0.35, 0.35); r.beat = (r.beat || 0) + flap * dt; const f = Math.sin(r.beat * 6.283 * 0.5), f2 = Math.sin(r.beat * 6.283 * 0.5 - 0.9);
  r.hull.position.set((Math.random() - 0.5) * shake, dy + (S === 'dive' || S === 'stuck' ? 0 : -f * 0.025), (Math.random() - 0.5) * shake); r.hull.rotation.set(spring(r, 'px', px, S === 'dive' ? 34 : 11, dt, 0.6), 0, spring(r, 'rz', rz, 10, dt, 0.5)); r.hull.scale.set(1 - q * 0.5, 1 + q, 1 - q * 0.5);
  const sw = spring(r, 'sweep', sweep, 22, dt, 0.7), md = spring(r, 'mid', mid, 16, dt, 0.6); for (const n of r.wings) { n.n.rotation.set(0, n.s * sw, n.s * (md + f * amp), 'YXZ'); n.hind.rotation.set(0, n.s * (0.35 + sw * 0.7), n.s * (md * 0.6 + f2 * amp * 0.8), 'YXZ'); }
  r.drill.rotation.z += drill * dt; r.legs.forEach((n, i) => { n.rotation.x = spring(r, 'leg' + i, leg + e.speed * 0.05 + Math.sin(t * 5 + i * 1.7) * 0.12, 13, dt, 0.3); }); r.ants.forEach((n, i) => { n.rotation.x = spring(r, 'an' + i, -clamp(e.speed * 0.08, 0, 1) - (S === 'dive' ? 0.6 : 0) + Math.sin(t * 6 + i) * 0.08, 15, dt, 0.2); });
  setEyes(r, dt, open, angry, w.yaw, w.pitch);
}

const KIND = {
  skramla: { r: 0.5, h: 1.05, hp: 1, pose: poseSkramla, nuts: 6 },
  studsis: { r: 0.48, h: 1.25, hp: 2, pose: poseStudsis, nuts: 8 },
  surran: { r: 0.42, h: 0.45, hp: 1, pose: poseSurran, nuts: 8 },
};

export class Enemies {
  // fx: spark, dust, burst(pos), drop(pos, nuts), sound(name), hurt(from) for when the hero is hit
  constructor(scene, b, L, i, fx) {
    this.scene = scene; this.world = b.world; this.fx = fx; this.list = []; this.id = L.id; this.gravity = 24 * (0.5 + 0.5 * L.gravity);
    this.place(b, rng(L.seed * 97 + 5), i);
  }
  // Spread along the route on pieces of ground with room to move, away from landings that matter.
  place(b, rnd, i) {
    const out_ = b.out, far = (x, z, p, d) => !p || Math.hypot(p.x - x, p.z - z) > d, want = 10 + Math.round(i * 1.4), spots = [];
    for (const a of b.areas) {
      if (a.kind !== 'ground' || a.hx < (a.round ? 4 : 2.9) || a.hz < 3.6) continue;
      for (let t = 0; t < 8; t++) {
        const lx = (rnd() - 0.5) * a.hx * 0.9, lz = (rnd() - 0.5) * 2 * Math.max(0.5, a.hz - (a.round ? a.hz * 0.5 : 2)), c = Math.cos(a.yaw), s = Math.sin(a.yaw), x = a.cx + lx * c + lz * s, z = a.cz - lx * s + lz * c;
        if (!far(x, z, out_.start?.pos, 24) || !far(x, z, out_.goal?.pos, 9) || !far(x, z, out_.gear?.pos, 4) || out_.checkpoints.some((q) => !far(x, z, q.trigger || q.pos, 6)) || out_.crates.some((q) => !far(x, z, q.pos, 1.7)) || out_.rings.some((q) => !far(x, z, q.pos, 3) && Math.abs(q.pos.y - a.y) < 4)) continue;
        if (!this.floor(x, z, a.y, 1.2)) continue;
        spots.push({ x, z, a, size: a.hx * a.hz }); break;
      }
    }
    // evenly along the way, at least fourteen metres apart
    const pickN = Math.min(want, spots.length), kinds = i === 0 ? ['skramla'] : i === 1 ? ['skramla', 'studsis'] : ['skramla', 'studsis', 'surran', 'surran', 'skramla'];
    for (let k = 0, n = 0; k < pickN * 3 && n < pickN; k++) {
      const s = spots[Math.floor(((k * 0.618) % 1) * spots.length)]; if (!s || s.used || this.list.some((e) => Math.hypot(e.home.x - s.x, e.home.z - s.z) < 14)) continue; s.used = true;
      this.add(kinds[n % kinds.length], V(s.x, s.a.y, s.z), s.a, rnd() * 6.283); n++;
    }
  }
  floor(x, z, y, r) { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const g = this.world.ground(x + a, z + b, y + 0.4, 0); if (Math.abs(g[0] - y) > 0.3 || g[1]?.crate) return false; } return true; }
  add(kind, pos, area, yaw = 0) {
    const K = KIND[kind], rig = MAKERS[kind](this.id), e = { kind, K, rig, pos: pos.clone(), home: pos.clone(), area, floorY: pos.y, yaw, state: kind === 'surran' ? 'fly' : 'idle', st: 0, dur: 1, hp: K.hp, vel: V(), speed: 0, turn: 0, accel: 0, cool: 0.5 + Math.random(), goal: null, flash: 0, dead: false, pitch: 0, asleep: true };
    if (kind === 'surran') e.pos.y += 1.9; if (kind === 'studsis') { e.ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(pal(this.id)[1]).lerp(new THREE.Color(0xffffff), 0.4).multiplyScalar(1.4), transparent: true, depthWrite: false, side: THREE.DoubleSide })); e.ring.visible = false; this.scene.add(e.ring); }
    e.shade = new THREE.Mesh(shadeGeo, shadeMat); this.scene.add(e.shade);
    rig.root.position.copy(e.pos); rig.root.rotation.y = yaw; this.scene.add(rig.root); this.list.push(e); return e;
  }
  set(e, state, dur = 1) { e.state = state; e.st = 0; e.dur = dur; }

  // One step on the ground. Stops at edges, crates and walls, and says so.
  walk(e, dx, dz) {
    const x = e.pos.x + dx, z = e.pos.z + dz, l = Math.hypot(dx, dz) || 1, r = e.K.r;
    if (Math.abs(this.world.ground(x + (dx / l) * r, z + (dz / l) * r, e.floorY + 0.5, 0)[0] - e.floorY) > 0.35) return 'edge';
    const [px, pz] = this.world.pushOut(x, z, r, e.floorY, 1, 0.3), off = Math.hypot(px - x, pz - z);
    if (Math.abs(this.world.ground(px, pz, e.floorY + 0.5, 0)[0] - e.floorY) > 0.35) return 'edge';
    e.pos.x = px; e.pos.z = pz; return off > 0.02 ? 'wall' : null;
  }
  face(e, yaw, rate, dt) { const d = angleDiff(e.yaw, yaw) * Math.min(1, dt * rate); e.yaw += d; e.turn = lerp(e.turn, d / Math.max(dt, 1e-3), Math.min(1, dt * 8)); }

  // Hit by the hammer, the slam or a blast. Returns how many were hit.
  hit(center, radius, power = 1, from = center) {
    let n = 0; for (const e of this.list) { if (e.dead || e.state === 'die') continue; const dy = e.pos.y - center.y; if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) < radius + e.K.r * 0.8 && dy > -1.5 && dy < 2.6) { this.damage(e, power, from); n++; } } return n;
  }
  damage(e, n, from) {
    if (e.dead || e.state === 'die' || (e.state === 'hurt' && e.st < 0.18)) return; if (e.bubble) { n += 1; this.fx.freed(e); } e.hp -= n; e.flash = 1; e.rig.v.sq = (e.rig.v.sq || 0) - 7; const d = V(e.pos.x - from.x, 0, e.pos.z - from.z); if (d.lengthSq() < 0.01) d.set(Math.sin(e.yaw + 3.14), 0, Math.cos(e.yaw + 3.14)); d.normalize();
    this.fx.spark(e.pos.clone().add(V(0, 0.6, 0)), 0xffffff, 1.1); this.fx.sound('clank'); if (e.ring) e.ring.visible = false;
    if (e.hp <= 0) { this.set(e, 'die', 0.42); e.vel.set(d.x * 7, 8.5, d.z * 7); e.spin = 9 + Math.random() * 6; } else { this.set(e, 'hurt', 0.4); e.vel.set(d.x * 6, 0, d.z * 6); }
  }

  // A rivet: chips a little and nudges, without stopping what it does.
  chip(e, n, from) {
    if (e.dead || e.state === 'die') return; if (e.hp - n <= 0.001) { e.hp = 0; if (e.state === 'hurt') e.st = 1; this.damage(e, 0, from); return; }
    e.hp -= n; e.flash = Math.max(e.flash, 0.7); e.rig.v.sq = (e.rig.v.sq || 0) - 2.2; const dx = e.pos.x - from.x, dz = e.pos.z - from.z, l = Math.hypot(dx, dz) || 1; if (!e.bubble && e.kind !== 'surran' && e.state !== 'drop') this.walk(e, dx / l * 0.05, dz / l * 0.05); this.fx.sound('chip');
  }
  // Caught in a bubble: someone else moves it.
  hold(e) { this.set(e, 'held'); e.vel.set(0, 0, 0); e.speed = 0; if (e.ring) e.ring.visible = false; }
  // Left hanging at a point. With floor close by it lands there, dizzy, and lives on; over a pit it falls.
  drop(e, at) {
    e.pos.copy(at); e.vel.set(0, 0, 0); e.rig.body.rotation.set(0, 0, 0); if (e.ring) e.ring.visible = false; this.set(e, 'drop'); const [gy, c] = this.world.ground(at.x, at.z, at.y + 0.4, 0.15);
    e.from = at.y; e.ghost = false; e.deep = !(gy > at.y - 4.5) || !!(c && (c.dx !== undefined || c.spin)); e.hang = e.deep ? 0.55 : 0; e.spin = 0; if (e.deep) this.fx.sound('uhoh');
  }
  fall(e, dt, r) {
    if (e.hang > 0) { e.hang -= dt; r.body.rotation.z = Math.sin(e.st * 34) * 0.22; r.v.sq = Math.sin(e.st * 40) * 2; return; }
    e.vel.y = Math.max(-26, e.vel.y - this.gravity * dt); const y0 = e.pos.y; e.pos.y += e.vel.y * dt; if (e.deep) { r.body.rotation.x += dt * 7; r.body.rotation.z *= 0.95; }
    const [gy, c] = this.world.ground(e.pos.x, e.pos.z, y0 + 0.35, 0.15), foot = e.kind === 'surran' ? 0.42 : 0;
    if (!e.ghost && e.pos.y - foot <= gy) {
      if (c && (c.dx !== undefined || c.spin)) { e.ghost = true; e.vel.y = 7; this.fx.sound('bonk'); return; } // slips off things that move
      if (e.from - gy > 4.5) return this.gone(e);
      r.body.rotation.set(0, 0, 0); e.floorY = gy; e.pos.y = gy + foot; e.home.set(e.pos.x, gy, e.pos.z); e.area = { cx: e.pos.x, cz: e.pos.z, y: gy, yaw: 0, hx: 3, hz: 3, round: true }; r.v.sq = -8; this.fx.dust(e.pos, 5); this.fx.sound('bonk'); this.set(e, e.kind === 'surran' ? 'stuck' : e.kind === 'studsis' ? 'rest' : 'dizzy', 1.6); e.big = false; e.cool = 1;
    } else if (e.from - e.pos.y > 20 || e.pos.y < this.world.killY) this.gone(e);
  }
  gone(e) { this.fx.burst(e.pos.clone().add(V(0, 0.4, 0)), pal(this.id)); this.fx.drop(this.hero.pos.clone().add(V(0, 1.4, 0)), e.K.nuts); e.dead = true; this.scene.remove(e.rig.root); this.scene.remove(e.shade); }

  update(dt, hero) {
    this.hero = hero;
    for (const e of this.list) {
      if (e.dead) continue; const dx = hero.pos.x - e.pos.x, dz = hero.pos.z - e.pos.z, d = Math.hypot(dx, dz), dyH = hero.pos.y - e.floorY;
      e.asleep = d > 48; e.rig.root.visible = e.shade.visible = d < 70; if (e.asleep) continue;
      const r = e.rig, sees = !this.calm && hero.alive && dyH > -1.5 && dyH < 5, to = Math.atan2(dx, dz), old = V().copy(e.pos), oldSpeed = e.speed; r.t += dt; e.st += dt; e.cool -= dt; e.turn *= Math.exp(-dt * 6);
      if (e.state === 'hurt') { e.vel.multiplyScalar(Math.exp(-dt * 6)); if (e.kind === 'surran') { e.pos.addScaledVector(e.vel, dt); } else { this.walk(e, e.vel.x * dt, e.vel.z * dt); e.pos.y = lerp(e.pos.y, e.floorY, Math.min(1, dt * 14)); } if (e.st > 0.4) { this.set(e, e.kind === 'surran' ? 'rise' : 'idle'); e.cool = 0.4; } }
      else if (e.state === 'die') { e.vel.y -= this.gravity * dt; e.pos.addScaledVector(e.vel, dt); r.body.rotation.x -= e.spin * dt; if (e.st > e.dur) { this.fx.burst(e.pos.clone().add(V(0, 0.4, 0)), pal(this.id)); this.fx.drop(e.pos.clone().add(V(0, 0.5, 0)), e.K.nuts); e.dead = true; this.scene.remove(r.root); this.scene.remove(e.shade); continue; } }
      else if (e.state === 'held') { /* the bubble moves it */ }
      else if (e.state === 'drop') { this.fall(e, dt, r); if (e.dead) continue; }
      else this[e.kind](e, dt, { d, to, sees, hero, dx, dz });
      // stepped on
      if (!e.dead && !['die', 'held', 'drop'].includes(e.state) && hero.alive && hero.vel.y < -1.5 && !hero.grounded && hero.state === 'normal' && d < e.K.r + 0.42) { const top = e.pos.y + e.K.h; if (hero.pos.y < top + 0.3 && hero.pos.y > top - 0.75) { hero.vel.y = 11; hero.jumps = 1; hero.bounced = true; this.fx.sound('bounce'); this.damage(e, 1, hero.pos); } }
      // touching a rushing or diving one hurts
      if ((e.state === 'charge' || e.state === 'dive') && hero.alive) { const dy = hero.pos.y + 0.8 - (e.pos.y + (e.kind === 'surran' ? 0 : 0.5)); if (d < e.K.r + 0.5 && Math.abs(dy) < 1.1) { if (this.fx.hurt(e.pos)) { if (e.kind === 'skramla') { this.set(e, 'dizzy', 1.1); r.v.sq = -5; } else this.set(e, 'rise', 1); } } }
      // keep out of each other's feet when nobody is attacking
      if (hero.grounded && d < e.K.r + 0.42 && d > 0.01 && ['idle', 'patrol', 'return', 'dizzy', 'rest', 'stuck'].includes(e.state) && e.kind !== 'surran') this.walk(e, (-dx / d) * dt * 3.5, (-dz / d) * dt * 3.5);
      const v = Math.hypot(e.pos.x - old.x, e.pos.z - old.z) / Math.max(dt, 1e-3); e.speed = lerp(e.speed, v, Math.min(1, dt * 12)); e.accel = lerp(e.accel, (e.speed - oldSpeed) / Math.max(dt, 1e-3), Math.min(1, dt * 10));
      r.root.position.copy(e.pos); r.root.rotation.y = e.yaw; { const h = Math.max(0, e.pos.y - e.floorY); e.shade.position.set(e.pos.x, e.floorY + 0.065, e.pos.z); e.shade.scale.setScalar(e.K.r * 1.15 * Math.max(0.45, 1 - h * 0.16)); } const rel = angleDiff(e.yaw, to), near = d < 14 && sees; e.K.pose(e, r, dt, { yaw: near ? clamp(rel, -0.7, 0.7) : Math.sin(r.t * 0.7) * 0.4, pitch: near ? clamp((hero.pos.y + 1 - e.pos.y - 0.8) / Math.max(1.5, d), -0.5, 0.5) : 0 });
      if (e.flash > 0) { e.flash = Math.max(0, e.flash - dt * 5); r.mats.skin.emissive.setScalar(e.flash * 0.9); }
      r.stars.visible = ['dizzy', 'stuck', 'held'].includes(e.state); e.shade.visible = !(e.state === 'drop' && e.deep); if (r.stars.visible) { const y = e.kind === 'surran' ? 0.85 : r.high + 0.15; r.stars.position.y = y + Math.sin(r.t * 5) * 0.04; r.stars.rotation.y += dt * 5; r.stars.children.forEach((c, i) => { c.rotation.y = -r.stars.rotation.y * 2 + i; }); }
      r.wow.visible = e.state === 'alert' && e.st < 0.6; if (r.wow.visible) { const q = back(clamp(e.st / 0.18, 0, 1)); r.wow.position.y = r.high + 0.55 + (e.kind === 'surran' ? 0.25 : 0); r.wow.scale.setScalar(0.5 * Math.max(0.01, q)); }
      if (e.ring?.visible) { e.ringT += dt; const q = e.ringT / 0.45; e.ring.scale.setScalar(0.3 + out(clamp(q, 0, 1)) * 1.9); e.ring.material.opacity = 0.85 * (1 - q); if (q >= 1) e.ring.visible = false; }
    }
  }

  skramla(e, dt, w) {
    const S = e.state;
    if ((S === 'idle' || S === 'patrol' || S === 'return') && w.sees && w.d < 9.5 && e.cool <= 0) { this.set(e, 'alert', 0.5); this.fx.sound('alert'); }
    else if (S === 'idle') { if (e.st > e.dur) { const a = Math.random() * 6.283, q = 1.5 + Math.random() * 2.5; e.goal = V(e.home.x + Math.sin(a) * q, 0, e.home.z + Math.cos(a) * q); this.set(e, 'patrol', 3.2); } }
    else if (S === 'patrol' || S === 'return') { const gx = e.goal.x - e.pos.x, gz = e.goal.z - e.pos.z; this.face(e, Math.atan2(gx, gz), 5, dt); const f = fwd(e.yaw), stop = this.walk(e, f.x * 1.5 * dt, f.z * 1.5 * dt); if (stop || Math.hypot(gx, gz) < 0.4 || e.st > e.dur) this.set(e, 'idle', 0.8 + Math.random() * 1.6); }
    else if (S === 'alert') { this.face(e, w.to, 12, dt); if (e.st > e.dur) { this.set(e, 'wind', 0.55); this.fx.sound('wind'); } }
    else if (S === 'wind') { this.face(e, w.to, 7, dt); if (Math.random() < dt * 14) this.fx.dust(e.pos.clone().addScaledVector(fwd(e.yaw), -0.6), 1); if (e.st > e.dur) { this.set(e, 'charge', 1.05); } }
    else if (S === 'charge') { if (e.st < 0.35) this.face(e, w.to, 2.2, dt); const v = 9.2 * Math.min(1, 0.3 + e.st * 4), f = fwd(e.yaw), stop = this.walk(e, f.x * v * dt, f.z * v * dt); if (Math.random() < dt * 18) this.fx.dust(e.pos, 1); if (stop) { e.rig.v.sq = -8; e.rig.v.rx = stop === 'wall' ? -9 : 7; this.set(e, 'dizzy', stop === 'wall' ? 1.9 : 1.3); this.fx.sound(stop === 'wall' ? 'bonk' : 'skid'); } else if (e.st > e.dur) this.set(e, 'dizzy', 0.9); }
    else if (S === 'dizzy') { if (e.st > e.dur) { e.goal = e.home.clone(); this.set(e, 'return', 3); e.cool = 0.9 + Math.random() * 0.8; } }
  }
  studsis(e, dt, w) {
    const S = e.state;
    if (S === 'idle') { if (w.sees && w.d < 11 && e.cool <= 0) { this.set(e, 'alert', 0.45); this.fx.sound('alert'); } else if (e.st > e.dur + 1.6) { e.aimYaw = Math.atan2(e.home.x - e.pos.x, e.home.z - e.pos.z) + (Math.random() - 0.5) * 3; e.leap = 0.9; this.set(e, 'crouch', 0.3); } }
    else if (S === 'alert') { this.face(e, w.to, 12, dt); if (e.st > e.dur) { e.aimYaw = null; e.leap = 3.3; this.set(e, 'crouch', 0.42); } }
    else if (S === 'crouch') { this.face(e, e.aimYaw ?? w.to, 9, dt); if (e.st > e.dur) { e.go = e.aimYaw === null ? Math.min(e.leap, Math.max(0.6, w.d - 0.2)) : e.leap; e.big = e.aimYaw === null; this.set(e, 'air', e.big ? 0.66 : 0.4); e.rig.v.sq = 5; this.fx.sound('spring'); if (e.big) this.fx.dust(e.pos, 3); } }
    else if (S === 'air') { const q = clamp(e.st / e.dur, 0, 1), f = fwd(e.yaw); this.walk(e, f.x * e.go * dt / e.dur, f.z * e.go * dt / e.dur); e.pos.y = e.floorY + Math.sin(q * Math.PI) * (e.big ? 1.75 : 0.45);
      if (q >= 1) { e.pos.y = e.floorY; e.rig.v.sq = -7; e.rig.v.leg = -9; this.fx.sound('land'); if (e.big) { this.fx.dust(e.pos, 6); e.ring.position.set(e.pos.x, e.floorY + 0.09, e.pos.z); e.ring.visible = true; e.ringT = 0; const h = w.hero; if (h.alive && Math.hypot(h.pos.x - e.pos.x, h.pos.z - e.pos.z) < 1.75 && h.pos.y - e.floorY < 0.7) this.fx.hurt(e.pos); } this.set(e, 'rest', e.big ? 0.65 : 0.3); } }
    else if (S === 'rest') { if (e.st > e.dur) { if (w.sees && w.d < 13 && e.big) { e.aimYaw = null; e.leap = 3.3; this.set(e, 'crouch', 0.4); } else { this.set(e, 'idle', 0.5 + Math.random() * 2); } } }
  }
  surran(e, dt, w) {
    const S = e.state, base_ = e.floorY + 1.9, go = (x, y, z, v, k) => { const t = V(x - e.pos.x, y - e.pos.y, z - e.pos.z), l = t.length(); t.multiplyScalar(Math.min(v, l * 2.5) / (l || 1)); e.vel.lerp(t, Math.min(1, dt * k)); e.pos.addScaledVector(e.vel, dt); e.pos.y = Math.max(e.floorY + 0.35, e.pos.y); };
    if (S === 'fly') { const a = e.rig.t * 0.55, R = Math.min(3.2, e.area.hx * 0.75); go(e.home.x + Math.sin(a) * R, base_ + Math.sin(a * 2.3) * 0.35, e.home.z + Math.sin(a * 2) * R * 0.6, 2.4, 2.5); if (e.vel.lengthSq() > 0.1) this.face(e, Math.atan2(e.vel.x, e.vel.z), 4, dt); if (w.sees && w.d < 11.5 && e.cool <= 0) { this.set(e, 'alert', 0.45); this.fx.sound('alert'); } }
    else if (S === 'alert') { e.vel.multiplyScalar(Math.exp(-dt * 6)); this.face(e, w.to, 12, dt); if (e.st > e.dur) this.set(e, 'hover', 1.1 + Math.random() * 0.6); }
    else if (S === 'hover') { const s = e.st * 1.4 + e.home.x, h = w.hero.pos, x = h.x - Math.sin(w.to + Math.sin(s) * 0.5) * 4.3, z = h.z - Math.cos(w.to + Math.sin(s) * 0.5) * 4.3; const k = Math.hypot(x - e.home.x, z - e.home.z), m = Math.min(1, 9 / (k || 1)); go(e.home.x + (x - e.home.x) * m, Math.max(base_, h.y + 2.1), e.home.z + (z - e.home.z) * m, 4.5, 4); this.face(e, w.to, 9, dt); if (!w.sees || w.d > 16) { this.set(e, 'fly'); e.cool = 0.5; } else if (e.st > e.dur) { this.set(e, 'aim', 0.55); this.fx.sound('drill'); } }
    else if (S === 'aim') { this.face(e, w.to, 9, dt); const f = fwd(e.yaw); e.vel.lerp(V(-f.x * 1.3, 0.8, -f.z * 1.3), Math.min(1, dt * 6)); e.pos.addScaledVector(e.vel, dt); if (e.st > e.dur) { const h = w.hero.pos, t = V(h.x + w.hero.vel.x * 0.12 - e.pos.x, h.y + 0.5 - e.pos.y, h.z + w.hero.vel.z * 0.12 - e.pos.z).normalize(); t.y = Math.min(t.y, -0.22); t.normalize(); e.vel.copy(t).multiplyScalar(13); e.yaw = Math.atan2(t.x, t.z); e.pitch = Math.asin(-t.y); this.set(e, 'dive', 0.8); this.fx.sound('dive'); } }
    else if (S === 'dive') { e.pos.addScaledVector(e.vel, dt); const [gy] = this.world.ground(e.pos.x, e.pos.z, e.pos.y + 0.8, 0); if (gy > -Infinity && e.pos.y < gy + 0.42 && gy > e.floorY - 2) { e.pos.y = gy + 0.42; e.vel.set(0, 0, 0); e.rig.v.sq = -7; this.set(e, 'stuck', 1.5); this.fx.dust(e.pos.clone().add(V(0, -0.3, 0)), 5); this.fx.sound('bonk'); } else if (e.st > e.dur) this.set(e, 'rise', 1); }
    else if (S === 'stuck') { if (e.st > e.dur) { this.set(e, 'rise', 1); e.vel.set(0, 6, 0); e.rig.v.sq = 6; this.fx.sound('spring'); this.fx.dust(e.pos.clone().add(V(0, -0.3, 0)), 3); } }
    else if (S === 'rise') { go(lerp(e.pos.x, e.home.x, 0.4), base_ + 0.5, lerp(e.pos.z, e.home.z, 0.4), 5, 3); if (e.st > 1) { e.cool = 0.8 + Math.random(); this.set(e, 'fly'); } }
  }
}
