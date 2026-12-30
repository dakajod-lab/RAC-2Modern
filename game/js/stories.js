// Ten places, each with a job it has stopped doing. A story gives the place its building colours, four
// parts with their own plan (what you go through, in order), what stands beside the way, what fills the
// halls, what you ride in, and a heart to start at the end with something large that then happens.
// Words in a plan are explained in generator.js.
import * as THREE from 'three';
import * as K from './works.js';
import * as W from './wonders.js';
import { frame, withPower, goods } from './places.js';
import { geo, roundBox } from './props.js';

const { mesh, group, M, VC, screen } = K, V = (x, y, z) => new THREE.Vector3(x, y, z);
const GEAR = 0xe0ac3c;

// ---------- vehicles: 4.6 m square on top, with something around the edges ----------
const deck = (g, col, trim, r = 0) => { mesh(g, r ? new THREE.CylinderGeometry(2.55, 2.3, 0.35, 32) : roundBox(4.6, 0.35, 4.6, 0.1), M(col), 0, -0.175, 0); if (r) mesh(g, new THREE.TorusGeometry(2.55, 0.1, 8, 40).rotateX(Math.PI / 2), M(trim, { metalness: 0.7 }), 0, -0.02, 0); else for (const s of [-1, 1]) { mesh(g, new THREE.BoxGeometry(0.16, 0.12, 4.6), M(trim, { metalness: 0.7 }), s * 2.25, 0.04, 0); } };
const rail = (g, trim, h = 0.95) => { for (const s of [-1, 1]) { mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8).rotateX(Math.PI / 2), M(trim, { metalness: 0.7 }), s * 2.2, h, 0); for (const z of [-2, 0, 2]) mesh(g, new THREE.CylinderGeometry(0.05, 0.05, h, 6), M(trim, { metalness: 0.7 }), s * 2.2, h / 2, z); } };
const RIDES = {
  boat(g, b) { deck(g, 0xb98a5a, GEAR); const h = mesh(g, W.parts.hullGeo(), VC({ side: THREE.DoubleSide }), 0, -0.35, 0); h.scale.set(1.95, 1.2, 1.15); for (const [x, z] of [[-2.1, -2.2], [2.1, -2.2], [-2.1, 2.2], [2.1, 2.2]]) mesh(g, new THREE.CylinderGeometry(0.035, 0.035, 9, 5).translate(0, 4.5, 0), M(0xd8c08a), x, 0, z).rotation.set(-z * 0.055, 0, x * 0.055); const p = mesh(g, W.parts.seedBall(false), VC({ side: THREE.DoubleSide }), 0, 11, 0); p.scale.setScalar(3.4); void b; },
  sled(g) { deck(g, 0x7a8692, 0x58e8e0); for (const s of [-1, 1]) { const e = mesh(g, new THREE.CapsuleGeometry(0.42, 3.8, 6, 14).rotateX(Math.PI / 2), M(0xc86a48), s * 2.6, -0.3, 0); void e; mesh(g, new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshBasicMaterial({ color: 0x7ff4e8 }), s * 2.6, -0.3, -2.3, false); } mesh(g, new THREE.BoxGeometry(3.6, 0.05, 3.6), new THREE.MeshBasicMaterial({ color: 0x58e8e0 }), 0, -0.4, 0, false); },
  kettle(g) { deck(g, 0x5a4468, GEAR, 1); mesh(g, new THREE.LatheGeometry(new THREE.SplineCurve([[2.5, -0.2], [2.4, -1.2], [1.5, -2.1], [0, -2.3]].map((q) => new THREE.Vector2(...q))).getPoints(16), 30), M(0xc84a3a, { side: THREE.DoubleSide, roughness: 0.25 })); mesh(g, new THREE.TorusGeometry(2.7, 0.13, 8, 40, Math.PI), M(GEAR, { metalness: 0.8 }), 0, 0, 0); mesh(g, W.bulbGeo(), new THREE.MeshBasicMaterial({ color: 0xffc860 }), 0, 2.1, 0, false).scale.setScalar(0.5); },
  gondola(g) { deck(g, 0xf4f0f4, 0xc89a52); rail(g, 0xd8503a); for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.1, 0.1, 5.4, 8).translate(0, 2.7, 0), M(0xc89a52, { metalness: 0.7 }), s * 2.25, 0, 0).rotation.z = s * 0.4; mesh(g, roundBox(1.4, 0.5, 0.5, 0.1), M(0x3a4a58), 0, 5.1, 0); },
  cup(g) { deck(g, 0xc8742a, GEAR, 1); const c = mesh(g, new THREE.LatheGeometry([[0.9, -2.3], [1.2, -2.2], [1.9, -1.4], [2.5, -0.5], [2.75, 0.25], [2.62, 0.25], [2.5, -0.1]].map((q) => new THREE.Vector2(...q)), 34), M(0xf6f2e8, { side: THREE.DoubleSide, roughness: 0.2 })); void c; mesh(g, new THREE.TorusGeometry(2.7, 0.09, 8, 40).rotateX(Math.PI / 2), M(GEAR, { metalness: 0.8 }), 0, 0.27, 0); mesh(g, new THREE.TorusGeometry(2.45, 0.16, 6, 36).rotateX(Math.PI / 2), M(0x2747a6), 0, -0.75, 0); mesh(g, new THREE.TorusGeometry(0.85, 0.17, 8, 24), M(0x2747a6), 0, -0.6, -3.1).rotation.y = Math.PI / 2; mesh(g, new THREE.CylinderGeometry(3.3, 2.2, 0.3, 34), M(0xf6f2e8, { roughness: 0.2 }), 0, -2.45, 0); },
  tray(g) { deck(g, 0x4a7a78, 0xd08a48); for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) { const c = mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 6, 6).translate(0, 3, 0), M(0x2e323c), x, 0, z); c.rotation.set(-z * 0.13, 0, x * 0.13); } mesh(g, roundBox(1.6, 0.7, 1.6, 0.15), M(0xd08a48, { metalness: 0.6 }), 0, 5.9, 0); },
  raft(g) { deck(g, 0xfdf0e0, 0x2f9f9a, 1); for (let i = 0; i < 10; i++) { const a = i * 0.628; mesh(g, new THREE.SphereGeometry(0.55, 14, 10), M([0xf0705a, 0xfdf6ec][i % 2], { roughness: 0.25 }), Math.cos(a) * 2.75, -0.2, Math.sin(a) * 2.75); } const j = mesh(g, new THREE.SphereGeometry(2.5, 24, 10, 0, 6.2832, 0, 1.7), M(0xffa8c0, { transparent: true, opacity: 0.85, emissive: 0xff80a0, emissiveIntensity: 0.25 }), 0, -1.9, 0); j.scale.y = 0.6; for (let i = 0; i < 8; i++) mesh(g, new THREE.CylinderGeometry(0.09, 0.02, 4, 5).translate(0, -2, 0), M(0xffc0d0), Math.cos(i * 0.785) * 1.6, -2.2, Math.sin(i * 0.785) * 1.6); },
  cart(g) { deck(g, 0x5a4a40, GEAR); for (const s of [-1, 1]) { mesh(g, roundBox(0.2, 0.7, 4.6, 0.05), M(0x8a5a3c), s * 2.35, 0.2, 0); for (const z of [-1.6, 1.6]) mesh(g, new THREE.CylinderGeometry(0.55, 0.55, 0.22, 20).rotateZ(Math.PI / 2), M(GEAR, { metalness: 0.8 }), s * 1.7, -0.65, z); } for (const s of [-1, 1]) { const q = mesh(g, new THREE.SphereGeometry(0.24, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), s * 1.7, 0.45, 2.35, false); void q; } },
  record(g, b) { const d = mesh(g, new THREE.CylinderGeometry(3.2, 3.2, 0.16, 48), M(0x1a1618, { roughness: 0.25 }), 0, -0.09, 0); void d; const l = mesh(g, new THREE.CylinderGeometry(1.1, 1.1, 0.18, 30), M(0xe0583a), 0, -0.08, 0); for (const r of [1.5, 2, 2.5, 3]) mesh(g, new THREE.TorusGeometry(r, 0.025, 4, 60).rotateX(Math.PI / 2), M(0x4a4244), 0, 0, 0, false); mesh(g, new THREE.CylinderGeometry(1.4, 0.8, 0.7, 24), M(0xd08a4c, { metalness: 0.7 }), 0, -0.55, 0); withPower(b, (dt) => { l.rotation.y += dt; }); },
  tram(g) { deck(g, 0xeee8e0, 0xe0ac3c); rail(g, 0xe0ac3c); for (const s of [-1, 1]) { mesh(g, new THREE.CapsuleGeometry(0.34, 3.6, 6, 14).rotateX(Math.PI / 2), M(0x3a4a78), s * 2.4, -0.35, 0); mesh(g, new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8ae8ff }), s * 2.4, -0.35, 2.2, false); } },
};
const TRACKS = {
  rails: (b, pt) => { const st = b.st, g = []; for (const s of [-1.2, 1.2]) { const p = []; for (let i = 0; i <= 16; i++) { const q = pt(i / 16), n = pt(Math.min(1, i / 16 + 0.02)), a = pt(Math.max(0, i / 16 - 0.02)), t = n.clone().sub(a).normalize(); p.push(V(q.x + t.z * s, q.y - 1.25, q.z - t.x * s)); } g.push(p); b.B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.12, 6), 'metal', null, st.trim); } for (let i = 0; i <= 32; i++) { const q = pt(i / 32), n = pt(Math.min(1, i / 32 + 0.02)), a = pt(Math.max(0, i / 32 - 0.02)), yaw = Math.atan2(n.x - a.x, n.z - a.z), f = frame(b, q.x, q.y - 1.42, q.z, yaw); f.box(st.beam, 3.2, 0.16, 0.34, 0, 0, 0); if (i % 4 === 2) f.box(st.beam, 0.5, 26, 0.5, -1, -13, 0).box(st.beam, 0.5, 26, 0.5, 1, -13, 0).box(st.trim, 2.8, 0.4, 0.6, 0, -0.4, 0, { key: 'metal' }); } },
  cable: (b, pt) => { const st = b.st, p = Array.from({ length: 12 }, (_, i) => pt(i / 11).add(V(0, 5.3 - Math.sin(i / 11 * 9.4) ** 2 * 0.2, 0))); b.B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.08, 6), 'metal', null, 0x22262e); for (const u of [0.02, 0.34, 0.67, 0.98]) { const q = pt(u), n = pt(Math.min(1, u + 0.02)), a = pt(Math.max(0, u - 0.02)), f = frame(b, q.x, q.y, q.z, Math.atan2(n.x - a.x, n.z - a.z)); for (const s of [-1, 1]) f.tube(st.beam, [[s * 5.2, -22, 0], [s * 3.6, 4, 0], [s * 1.6, 6.6, 0]], 0.3, { segs: 8 }); f.box(st.trim, 4.2, 0.4, 0.5, 0, 6.6, 0, { key: 'metal' }).ball(st.glow, 0.3, 0, 7.1, 0, { key: 'glow', lo: true }); } },
};

// ---------- hearts: what stands on the plinth ----------
const wheelHeart = (cols) => (g, b, { M: m, add }) => { add(new THREE.CylinderGeometry(0.55, 0.8, 1.4, 24), m(cols[0]), 0, 0.7, 0); const w = new THREE.Group(); w.position.set(0, 1.9, 0); g.add(w); mesh(w, new THREE.TorusGeometry(0.9, 0.13, 10, 36), m(cols[1], { metalness: 0.8 })); for (let i = 0; i < 6; i++) { const q = mesh(w, new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6).translate(0, 0.45, 0), m(cols[1], { metalness: 0.8 })); q.rotation.z = i * 1.047; } mesh(w, new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: cols[2] }), 0, 0, 0, false); let v0 = 0; withPower(b, (dt, v) => { v0 += ((v > 0.3 ? 9 : 0.4) - v0) * dt * 2; w.rotation.z += v0 * dt; }); };
const consoleHeart = (cols) => (g, b, { M: m, add }) => { add(roundBox(2.6, 1.1, 1.1, 0.15), m(cols[0]), 0, 0.6, 0); const t = add(roundBox(2.6, 0.18, 1.1, 0.06), m(cols[1], { metalness: 0.6 }), 0, 1.2, 0.05); t.rotation.x = 0.35; for (let i = 0; i < 8; i++) add(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: [0xff6a4a, 0x7ff4c8, 0xffd070][i % 3] }), -1 + (i % 4) * 0.66, 1.42 - (i > 3 ? 0.12 : 0), 0.05 + (i > 3 ? 0.35 : 0)); const s = add(roundBox(2.2, 1.3, 0.14, 0.06), m(0x22262e), 0, 2.1, -0.35), l = add(new THREE.PlaneGeometry(2, 1.1), new THREE.MeshBasicMaterial({ color: 0x401818 }), 0, 2.1, -0.27); void s; const a = new THREE.Color(0x5a2020), z = new THREE.Color(cols[2]); withPower(b, (dt, v) => { l.material.color.copy(a).lerp(z, v); }); };
const gemHeart = (cols) => (g, b, { M: m, add }) => { for (let i = 0; i < 3; i++) { const q = add(new THREE.CylinderGeometry(0.08, 0.14, 1.7, 8), m(cols[1], { metalness: 0.8 }), Math.sin(i * 2.094) * 0.8, 0.9, Math.cos(i * 2.094) * 0.8); q.rotation.set(Math.cos(i * 2.094) * -0.25, 0, Math.sin(i * 2.094) * 0.25); } const mt = new THREE.MeshStandardMaterial({ color: cols[2], emissive: cols[2], emissiveIntensity: 0.2, roughness: 0.15, flatShading: true }), k = add(new THREE.OctahedronGeometry(0.75, 0).scale(0.8, 1.3, 0.8), mt, 0, 1.9, 0); let t = 0; withPower(b, (dt, v) => { t += dt; k.rotation.y += dt * (0.5 + v * 3); k.position.y = 1.9 + Math.sin(t * 2) * 0.08; mt.emissiveIntensity = 0.15 + v * 1.6; }); };

// ---------- what fills the halls ----------
const rowsOf = (len, step, from = 2.6) => { const r = []; for (let z = from; z < len - 1.6; z += step) r.push(z); return r; };
const INSIDE = {
  store(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 5.4).entries()) { const s = i % 2 ? 1 : -1; K.sackPile(b, f, s * (w / 2 - 1.7), z, rnd); f.box(0x9a6a48, 1.4, 0.18, 4, -s * (w / 2 - 0.95), 1.4, z).box(0x9a6a48, 1.4, 0.18, 4, -s * (w / 2 - 0.95), 2.9, z); for (let k = 0; k < 4; k++) f.box([0xe07a5a, 0x2f8f8c, 0xffd890, 0xd8a868][(k + i) % 4], 0.9, 0.85, 0.75, -s * (w / 2 - 0.95), 1.95 + (k > 1 ? 1.5 : 0), z - 1.2 + (k % 2) * 2.2, { round: 0.06 }); } goods(b, f, 0, h - 2.4, 0.5, len - 0.5, [[new THREE.SphereGeometry(0.6, 12, 9).scale(1, 0.9, 1), M(0xd8b888)], [roundBox(0.95, 0.85, 0.95, 0.06), M(0xe07a5a)]], 3.4, 1.4); f.box(0x6e4a34, 0.12, 0.12, len, 0, h - 1.3, len / 2); },
  wreck(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 5).entries()) { const s = i % 2 ? 1 : -1; f.box(0x5a6874, 1.5, 2.6, 2.4, s * (w / 2 - 1.1), 1.3, z, { round: 0.12, rz: s * 0.05 }); screen(f, [0x58e8e0, 0xff7a4a][i % 2], 1.5, 0.9, s * (w / 2 - 1.95), 1.8, z, Math.PI / 2); f.tube([0xe86a5a, 0x58c8c0, 0xe0b050][i % 3], [[-s * (w / 2 - 0.4), h - 1, z], [-s * (w / 2 - 1.6), h - 3.4, z + 0.8], [-s * (w / 2 - 0.7), h - 4.6, z + 1.8]], 0.09, { sides: 5 }); W.coralTree(b.B, ...f.A(-s * (w / 2 - 1.3), 0, z + 1), 0.5 + rnd() * 0.4, rnd); } },
  vats(b, f, len, w) { for (const [i, z] of rowsOf(len, 5.2, 3).entries()) for (const s of [-1, 1]) K.vat(b, f, s * (w / 2 - 1.9), z, 0.8, [0xffb648, 0x58e8d8, 0xff7ab0][(i + (s > 0 ? 1 : 0)) % 3]); for (const s of [-1, 1]) f.tube(0xe8c070, [[s * (w / 2 - 1.9), 4.7, 1.5], [s * (w / 2 - 1.9), 5, len / 2], [s * (w / 2 - 1.9), 4.7, len - 1.5]], 0.16); },
  servers(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 4.4).entries()) for (const s of [-1, 1]) { if ((i + (s > 0)) % 3 === 2) { f.lathe(0x3a4a5a, [[0, 0.1], [1, 0.12], [1.15, 0.8], [0.9, 1.6], [0, 1.7]], s * (w / 2 - 1.5), 0, z, { key: 'metal' }).cyl(0xff8a2a, 0.45, 0.1, s * (w / 2 - 2.62), 0.85, z, { rz: Math.PI / 2, key: 'glow' }).tube(0x3a4a5a, [[s * (w / 2 - 1.5), 1.6, z], [s * (w / 2 - 1.4), 4, z], [s * (w / 2 - 0.4), 5, z]], 0.24); continue; } f.box(0xf4f0f4, 1.5, 3.2, 2.6, s * (w / 2 - 1.1), 1.6, z, { round: 0.1 }); for (let k = 0; k < 6; k++) f.box([0x7ad8f0, 0xffb648, 0xff6a5a][Math.floor(rnd() * 3)], 0.06, 0.16, 1.9 * (0.4 + rnd() * 0.6), s * (w / 2 - 1.88), 0.7 + k * 0.42, z, { key: 'glow' }); } },
  cups(b, f, len, w, h, rnd) { const c = [W.cupBody(), VC({ roughness: 0.2 })]; for (const s of [-1, 1]) { const x = s * (w / 2 - 1.4); f.box(0x2747a6, 1.9, 0.9, len - 1, x, 0.45, len / 2, { round: 0.1 }).box(GEAR, 2, 0.12, len - 1, x, 0.92, len / 2, { key: 'metal' }); K.beltTop(b, f, 1.5, len - 1, x, 1.0, len / 2, s * 1.1); goods(b, f, x, 1.0, s > 0 ? 0.6 : len - 0.6, s > 0 ? len - 0.6 : 0.6, [c], 1.9, 1.1); } for (const [i, z] of rowsOf(len, 6.4, 4).entries()) { const s = i % 2 ? 1 : -1; f.tube(0xf4f0e6, [[s * (w / 2 - 0.3), 5, z], [s * (w / 2 - 1.4), 5.2, z], [s * (w / 2 - 1.4), 4.2, z]], 0.26, { key: 'gloss', segs: 14 }).lathe(GEAR, [[0.5, 0], [0.25, 0.6], [0.3, 0.9]], s * (w / 2 - 1.4), 3.4, z, { key: 'metal' }); K.cupStack(b, f, -s * (w / 2 - 0.9) * 0 + (s * -1) * (w / 2 - 2.9), z + 2.6, rnd, 0); } },
  robots(b, f, len, w, h) { const bot = K.robotGeos(), hang = K.robotGeos('neonia'); for (const s of [-1, 1]) { const x = s * (w / 2 - 1.5); f.box(0x343844, 2.1, 0.8, len - 1, x, 0.4, len / 2, { round: 0.1 }).box(0xffa040, 2.12, 0.08, len - 1, x, 0.72, len / 2, { key: 'glow' }); K.beltTop(b, f, 1.7, len - 1, x, 0.86, len / 2, s * 1.0); goods(b, f, x, 0.86, s > 0 ? 0.6 : len - 0.6, s > 0 ? len - 0.6 : 0.6, [bot], 2.7, 1.0); } goods(b, f, 0, h - 1.6, 0.4, len - 0.4, [hang], 3.1, 1.6); f.box(0x2e323c, 0.24, 0.24, len, 0, h + 0.2, len / 2); for (const [i, z] of rowsOf(len, 7, 4).entries()) { const s = i % 2 ? 1 : -1, p = f.A(s * (w / 2 - 0.9), 0.9, z); K.robotArm(b, p[0], p[1] + 0.1, p[2], f.yaw - s * Math.PI / 2, 0.82, i % 2 ? 0xf08a30 : 0x3f9c94, i); } },
  control(b, f, len, w, h) { for (const [i, z] of rowsOf(len, 5.2, 3).entries()) for (const s of [-1, 1]) { const x = s * (w / 2 - 1.5); f.box(0x343844, 1.6, 1, 4.2, x, 0.5, z, { round: 0.1 }).box(0x4a7a78, 1.7, 0.16, 4.2, x, 1.08, z, { rz: s * 0.2 }).cyl(0x2e323c, 0.5, 0.7, s * (w / 2 - 3.1), 0.35, z).cyl(0xd08a48, 0.55, 0.16, s * (w / 2 - 3.1), 0.75, z); for (let k = 0; k < 12; k++) f.box([0xff6a3a, 0x7ff4c8, 0xffc060][(k + i) % 3], 0.22, 0.12, 0.2, x + ((k % 3) - 1) * 0.42, 1.22 + s * ((k % 3) - 1) * 0.085, z - 1.6 + k * 0.29, { key: 'glow' }); for (let k = 0; k < 3; k++) screen(f, [0xffa040, 0x7ff4c8, 0xffd890][(k + i) % 3], 1.25, 0.95, s * (w / 2 - 0.62), 2.5 + (k % 2) * 0.12, z - 1.4 + k * 1.4, Math.PI / 2); } for (let i = 0; i < 3; i++) f.tube([0xe86a3a, 0x58c8b8, 0xd08a48][i], [[(i - 1) * 0.5, h + 0.6, 0.5], [(i - 1) * 0.5, h + 0.2, len / 2], [(i - 1) * 0.5, h + 0.6, len - 0.5]], 0.11); },
  aquarium(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 5.4, 3.2).entries()) for (const s of [-1, 1]) { const x = s * (w / 2 - 1.4); f.cyl(0xfdf6ec, 1.25, 0.6, x, 0.3, z).cyl(0x9ae8f0, 1.1, 4.4, x, 2.8, z, { key: 'glass' }).cyl(0xfdf6ec, 1.25, 0.5, x, 5.2, z).ring(0x2f9f9a, 1.2, 0.09, x, 0.62, z, { rx: Math.PI / 2 }).ring(0x2f9f9a, 1.2, 0.09, x, 4.95, z, { rx: Math.PI / 2 }); const g = group(b, f.at(x, 2.6, z)), m = M([0xffa8c0, 0xc8a8ff, 0xffd0a0, 0xa8f0e0][(i + (s > 0 ? 2 : 0)) % 4], { emissive: 0xff90b0, emissiveIntensity: 0.45 }); mesh(g, new THREE.SphereGeometry(0.55, 14, 8, 0, 6.2832, 0, 1.8), m); for (let k = 0; k < 5; k++) mesh(g, new THREE.CylinderGeometry(0.035, 0.012, 1.1, 4), m, Math.cos(k * 1.257) * 0.33, -0.55, Math.sin(k * 1.257) * 0.33); let t = i * 1.3 + s, y = g.position.y; withPower(b, (dt) => { t += dt; const q = Math.sin(t * 2.3); g.scale.set(1 + q * 0.12, 1 - q * 0.16, 1 + q * 0.12); g.position.y = y + Math.sin(t * 0.6) * 0.9; }); } void rnd; },
  mine(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 5).entries()) { const s = i % 2 ? 1 : -1; W.shards(b.B, ...f.A(s * (w / 2 - 1), 0, z), 0.9 + rnd() * 0.5, rnd, [0xf0a83a, 0xf08a6a, 0xf6e0b0][i % 3]); f.add(K.cartGeo(), 'std', -s * (w / 2 - 1.5), 0.1, z, [0, rnd() * 0.4, 0], 1, 0x8a5a3c); for (let k = 0; k < 4; k++) f.add(W.parts.shard(), k % 2 ? 'glow' : 'gem', -s * (w / 2 - 1.5) + (rnd() - 0.5), 1.2, z + (rnd() - 0.5), [rnd(), rnd() * 6, rnd()], [0.18, 0.5, 0.18], k % 2 ? 0xffd070 : 0xf0a83a); } },
  studio(b, f, len, w, h, rnd) { for (const [i, z] of rowsOf(len, 5.6, 3).entries()) for (const s of [-1, 1]) { const x = s * (w / 2 - 1.2); if ((i + (s > 0)) % 2) { f.box([0x99552e, 0xecdcb6, 0x3f8c88][i % 3], 1.7, 4.2, 2.6, x, 2.1, z, { round: 0.12 }); for (const [y, r] of [[1.2, 0.85], [3, 0.6]]) f.cyl(0xd08a4c, r + 0.1, 0.14, s * (w / 2 - 2.08), y, z, { rz: Math.PI / 2, key: 'metal' }).cyl(0x2c2220, r, 0.18, s * (w / 2 - 2.08), y, z, { rz: Math.PI / 2 }).ball(0xe0b068, r * 0.35, s * (w / 2 - 2.14), y, z, { key: 'metal' }); } else { f.box(0x4a2c28, 1.8, 1, 4, x, 0.5, z, { round: 0.1 }).box(0xecdcb6, 1.7, 0.14, 3.9, x, 1.08, z, { rz: s * 0.18 }); for (let k = 0; k < 12; k++) f.box([0xe0583a, 0x58e0c8, 0xffb648][k % 3], 0.24, 0.12, 0.12, x + s * -0.1 + ((k % 3) - 1) * 0.42, 1.22, z - 1.6 + k * 0.29, { key: 'glow' }); screen(f, 0xffb648, 2.6, 1.1, s * (w / 2 - 0.75), 2.4, z, Math.PI / 2); } } void rnd; },
  terminal(b, f, len, w, h) { for (const [i, z] of rowsOf(len, 5.6, 3).entries()) for (const s of [-1, 1]) { const x = s * (w / 2 - 1.5); if ((i + (s > 0)) % 2) { for (let k = -1; k <= 1; k++) f.box(0xe86a5a, 0.9, 0.2, 0.95, x, 0.55, z + k * 1.15, { round: 0.08 }).box(0xe86a5a, 0.2, 0.95, 0.95, x + s * 0.45, 1.05, z + k * 1.15, { round: 0.08 }).box(0xe0ac3c, 0.1, 0.5, 0.1, x, 0.25, z + k * 1.15); } else { f.box(0x3a4a78, 1.2, 1.2, 2.8, x, 0.6, z, { round: 0.12 }).box(0xeee8e0, 1.3, 0.14, 2.9, x, 1.25, z); screen(f, [0x8ae8ff, 0xffd070][i % 2], 2.6, 1.3, s * (w / 2 - 0.7), 3, z, Math.PI / 2); } } goods(b, f, w / 2 - 3.4, 0.55, 0.6, len - 0.6, [[roundBox(0.8, 0.95, 0.45, 0.1), M(0x3f9c9c)], [roundBox(0.7, 0.7, 0.4, 0.1), M(0xe0ac3c)], [roundBox(1, 0.75, 0.45, 0.1), M(0xb84a5a)]], 2.3, 1.5); f.box(0x22262e, 1, 0.4, len - 1, w / 2 - 3.4, 0.2, len / 2, { round: 0.06 }); void h; },
};

const back = (b, q, d, up, side = 6, look = 10) => { const F = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)), R = V(Math.cos(b.yaw), 0, -Math.sin(b.yaw)); return { pos: q.clone().addScaledVector(F, -d).addScaledVector(R, side).add(V(0, up, 0)), look: q.clone().addScaledVector(F, 10).add(V(0, look, 0)) }; };

export const STORIES = {
  vindhem: {
    title: 'Fröhamnen', goal: 'Starta Storkvarnen, så att luftbåtarna kan lyfta.',
    style: { wall: 0xf4e8d0, wall2: 0x9a6a48, beam: 0x7a4e36, trim: 0xe0b050, glow: 0xffe0a0, roof: 0x2f8f8c, win: 'round', sign: ['#8a4a34', '#fff0d0'], floor: { top: 0xc09868, rock: 0x7a4e36, under: 0x5a3a28, trim: 0xe0b050, light: null, seams: 0x9a7448 }, belt: 0x5a4034, mark: 0xffd070 },
    ride: ['boat', null], inside: INSIDE.store, heart: wheelHeart([0xf4e8d0, 0xe0b050, 0xffd890]),
    zones: [
      { name: 'Ankomstbryggan', say: 'Titta, alla båtar ligger stilla. Utan vind kommer ingen iväg. Storkvarnen måste ha stannat!', arch: true, dress: ['boatHome', 'pinwheelTower', K.seedSilo, 'dandelionTree', 'seedBoat'],
        plan: ['run:w3', ['hint', 'Spring med vänster spak och hoppa med ✕ (mellanslag).'], 'gap:3', 'run:w2', ['hint', 'Slå sönder lådor och fiender med □ (J). Muttrarna sugs till dig.'], 'run:w2 m1', ['hint', 'Håll △ (Q) och peka med vänster spak för att välja vapen. Skjut med ○ eller R2 (L).'], 'climb', 'hop:2', ['hint', 'Långt hopp? Tryck ✕ en gång till i luften för dubbelhopp.'], 'run:m1 w3', 'secret', 'hop:3', 'run:w3 m1', 'climb', 'mover'] },
      { name: 'Magasinen', say: 'Här packas fröna. Banden går fortfarande, så passa fötterna.', dress: [K.seedSilo, K.gantry, K.seedSilo, 'boatHome'],
        plan: ['hall', 'belt', 'floor:w4', 'door', ['hint', 'Dörren är stängd. Slå på den röda knappen med hammaren.'], 'hop:3', 'belt-', 'floor:w3 b1', ['hint', 'Röda lådor smäller efter en stund. Håll avstånd!'], 'hall', 'mover', 'floor:w3', 'belt', 'longjump'] },
      { name: 'Fröfälten', say: 'Fläktarna i golvet blåser än. Hoppa och håll in, så bär vinden oss!', arch: true, dress: ['dandelionTree', 'seedBoat', 'dandelionTree', 'pinwheelTower'],
        plan: ['run', 'lift', ['hint', 'Ställ dig på fläkten, hoppa och håll in ✕, så lyfter Dot dig.'], 'run:w4', 'glide', 'hop:3', 'ride', 'run:w3 m1', 'lift', 'glide', 'bounce', 'run:w3 b1', 'mover', 'lift', 'run', 'run'] },
      { name: 'Storkvarnen', say: 'Där är den! Hela vägen upp, runt tornet. Hjulet sitter i toppen.', dress: ['pinwheelTower', K.seedSilo, 'seedBoat'], plan: ['run:w3', 'floor:m2', 'hop:2'] },
    ],
    final: { kind: 'spiral', dir: 1, tower: K.millTower, behind: [K.millSails, 9.5, 5], say: 'Vinden är tillbaka! Se på båtarna!' },
  },
  sandara: {
    title: 'Utgrävningen', goal: 'Hitta kommandobryggan i det gamla rymdskeppet och väck det.',
    style: { wall: 0xa8b4be, wall2: 0x6a7682, beam: 0x4a5662, trim: 0xc86a48, glow: 0x7ff4e8, roof: 0x8a98a4, win: 'square', sign: ['#33424e', '#9ff4ec'], floor: { top: 0x8a98a4, rock: 0x55626e, under: 0x3a444e, trim: 0xc86a48, light: 0x58e8e0, seams: 0x6a7682 }, belt: 0x343c46, mark: 0x58e8e0 },
    ride: ['sled', null], inside: INSIDE.wreck, heart: consoleHeart([0x6a7682, 0xc86a48, 0x7ff4e8]),
    zones: [
      { name: 'Lägret', say: 'Arkeologerna hittade ett helt rymdskepp under havsbotten. Sen slocknade det och låste in deras verktyg.', dress: [K.digTent, K.scaffold, 'coralGiant', K.digger, K.digTent],
        plan: ['run:w3', 'hop:2', 'run:w4', 'rail', ['hint', 'Hoppa upp på rälsen, så glider du själv.'], 'ramp', 'secret', 'longjump', 'bounce', 'run:w2', 'climb', 'run:w3 m1', 'hop:3', 'mover'] },
      { name: 'Genom skrovet', say: 'Vi är inne i skeppet! Det luktar rost och tång.', arch: true, dress: [K.hullRib, K.engineBell, K.hullRib, 'fanGiant'],
        plan: ['hall', 'door', 'hop:3', 'hall', 'press:2', ['hint', 'Pressarna skakar innan de faller. Vänta in luckan och spring.'], 'floor:w4', 'floor:m1 w3', 'lift', 'hall', 'hop:3', 'longjump'] },
      { name: 'Maskindäcket', say: 'Motorerna glöder svagt. Skeppet lever!', dress: [K.engineBell, K.hullRib, K.scaffold, 'wreck'],
        plan: ['floor:w3', 'press:3', 'floor:m2 w1', 'ride', 'belt', 'floor:b1 w3', 'lift', 'floor', 'rail', 'run:w4', 'press:2', 'floor:w3', 'bounce', 'run:m2', 'hop:3'] },
      { name: 'Kommandobryggan', say: 'Rakt fram! Väck skeppet, så låser det upp sig.', dress: [K.hullRib, K.engineBell], plan: ['floor:w3', 'door', 'hall'] },
    ],
    final: { kind: 'arena', behind: [(b, q) => { const F = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)), at = q.clone().addScaledVector(F, 24); shipNose(b, at, b.yaw); }, 24, 11], say: 'Ljusen tänds! Hon har sovit i tusen år.' },
  },
  mossmyr: {
    title: 'Ljusbryggeriet', goal: 'Tänd elden under Stora kitteln, så att lyktorna får sitt ljus.',
    style: { wall: 0x7a4458, wall2: 0x4a3048, beam: 0x3a2840, trim: 0xe0b050, glow: 0xffc860, roof: 0x4a3a68, win: 'arch', sign: ['#3a2048', '#ffd890'], floor: { top: 0x7a6078, rock: 0x4a3048, under: 0x32223a, trim: 0xe0b050, light: 0xffb648, seams: 0x604a64 }, belt: 0x32283c, mark: 0xffb648 },
    ride: ['kettle', 'cable'], inside: INSIDE.vats, heart: wheelHeart([0x7a4458, 0xe0b050, 0xffa030]),
    zones: [
      { name: 'Lyktodlingen', say: 'Här växer lyktorna. Men de är nästan tomma på ljus. Bryggeriet har slocknat!', arch: true, dress: ['lanternGiant', 'cupGiant', 'kettleOnRock', 'lanternGiant'],
        plan: ['run:w3', 'hop:3', 'mover', 'run:w2 m1', 'secret', 'bounce', 'ring', ['hint', 'Tryck R1 (E) nära en ring för att svinga dig över.'], 'hop:3', 'run:w3', 'mover'] },
      { name: 'Bryggsalen', say: 'Så här mycket koppar! I de här karen kokas dimma till ljus.', dress: [K.brewHouse, K.barrels, 'kettleOnRock', K.brewHouse],
        plan: ['hall', 'spinner', 'floor:w4', 'lift', 'floor', 'door', 'hop:3', 'hall', 'floor:m1 w2', 'hop:2', 'lift', 'floor:w3', 'belt-'] },
      { name: 'Ångrören', say: 'Ångan trycker på. Vi åker med den uppåt!', arch: true, dress: [K.barrels, 'lanternGiant', K.brewHouse, 'cupGiant'],
        plan: ['run:w3', 'lift', 'ride', 'floor:w3 b1', 'glide', 'spinner', 'mover', 'run:m2', 'lift', 'bounce', 'run:w4', 'ring', 'run', 'run'] },
      { name: 'Stora kitteln', say: 'Den är stor som ett hus! Upp till locket med oss.', dress: ['lanternGiant', K.barrels], plan: ['run:w3', 'hop:2', 'floor:g1'] },
    ],
    final: { kind: 'spiral', dir: -1, tower: K.kettleTower, over: K.brewCrown, say: 'Det kokar! Alla lyktor i träsket tänds!' },
  },
  frostheim: {
    title: 'Väderstationen', goal: 'Vrid på värmen i vädermaskinen, så att stormen kan sätta igång igen.',
    style: { wall: 0xf4f0f4, wall2: 0xd8503a, beam: 0x3f6f88, trim: 0xc89a52, glow: 0xffd8a0, roof: 0x4f7f98, win: 'round', sign: ['#a83a2a', '#fff4e8'], floor: { top: 0x8ab0c0, rock: 0x3f6f88, under: 0x2f5468, trim: 0xc89a52, light: 0xffc870, seams: 0x6a92a4 }, belt: 0x34505e, mark: 0xff8a5a },
    ride: ['gondola', 'cable'], inside: INSIDE.servers, heart: gemHeart([0xf4f0f4, 0xc89a52, 0xff8a3a]),
    zones: [
      { name: 'Baslägret', say: 'Väderstationen frös stormen av misstag. Nu är det tyst och kallt överallt.', dress: ['stoveOnRock', K.snowcat, K.weatherMast, 'pineGiant'],
        plan: ['run:w3', 'hop:2', 'ring', 'run:w4', 'secret', 'spinner', 'climb', 'mover', 'run:w3', 'hop:3', 'ring', 'run'] },
      { name: 'Vågtunnlarna', say: 'Vi går under vågorna! De stannade mitt i.', arch: true, archEvery: 34, dress: ['waveBeside', 'pineGiant', K.balloonStation, 'waveBeside'],
        plan: ['run', 'run:w4', 'hop:3', 'run', 'rail', 'run:m2', 'longjump', 'run', 'spinner', 'run:w4', 'hop:3', 'run:b1 w2', 'elevator', 'ring'] },
      { name: 'Linbanan', say: 'Hoppa in i korgen. Den går upp till toppen!', dress: [K.weatherMast, K.balloonStation, 'stoveOnRock'],
        plan: ['floor:w3', 'ride', 'hall', 'door', 'lift', 'floor:w3 m1', 'ride', 'hop:3', 'floor:w4', 'hall', 'spinner', 'floor:m1', 'floor'] },
      { name: 'Vädermaskinen', say: 'Där är den. Den ser ut som en fryst sol!', dress: [K.weatherMast, K.balloonStation], plan: ['floor:w4', 'lift', 'floor', 'hop:2'] },
    ],
    final: { kind: 'arena', behind: [K.weatherMachine, 12, 9], say: 'Värme! Känner du? Stormen vaknar!' },
  },
  aurelia: {
    title: 'Tefabriken', goal: 'Få igång den stora samovaren. Hela staden väntar på te.',
    style: { wall: 0xf4f0e6, wall2: 0x2747a6, beam: 0x2747a6, trim: 0xe0ac3c, glow: 0xffe2a0, roof: 0x8ba4dc, win: 'arch', sign: ['#23408f', '#fff4d8'], floor: { top: 0xd6d2c8, rock: 0xe8e4da, under: 0x8ba4dc, trim: 0xe0ac3c, light: null, seams: 0x8ba4dc }, belt: 0x3a4a78, mark: 0xe0ac3c },
    ride: ['cup', null], inside: INSIDE.cups, heart: wheelHeart([0xf4f0e6, 0xe0ac3c, 0xffb060]),
    zones: [
      { name: 'Torget', say: 'Klockan fyra ska hela stan dricka te. Men kranarna är torra!', plan: ['run:w3', 'gap:4', 'run:w4', 'elevator', 'run:m2', 'secret', 'rail', 'mover', 'run:w3', 'climb', 'hop:2'] },
      { name: 'Målarverkstan', say: 'Kopparna åker förbi av sig själva. Akta målarna!', plan: ['hall', 'belt', 'floor:w4', 'belt-', 'door', 'hall', 'hop:3', 'mover', 'floor:w4', 'belt', 'hop:2', 'floor:w3 b1'] },
      { name: 'Tekanalen', say: 'Kliv i koppen! Den tar oss genom stan.', plan: ['floor:w3', 'ride', 'floor:m1 w2', 'mover', 'climb', 'ride', 'run:w4', 'elevator', 'run', 'hop:3', 'run:w3 b1', 'mover', 'rail'] },
      { name: 'Stora samovaren', say: 'Oj. Där ryms tio tusen koppar.', plan: ['floor:w3', 'elevator', 'run:g1', 'bounce', 'hop:2'] },
    ],
    final: { kind: 'arena', behind: [K.samovarBack, 15, 10], say: 'Teet rinner! Skål, hela staden!' },
  },
  glodverket: {
    title: 'Robotfabriken', goal: 'Nå kontrollrummet och stäng av produktionen av galna plåtkryp.',
    style: { wall: 0x4a7a78, wall2: 0x343844, beam: 0x2e323c, trim: 0xd08a48, glow: 0xffb050, roof: 0x3a4048, win: 'square', sign: ['#2a2e36', '#ffb050'], floor: { top: 0x55636c, rock: 0x343844, under: 0x24262e, trim: 0xd08a48, light: 0xffa040, seams: 0x3f4a52 }, belt: 0x22262e, mark: 0xff9a34 },
    ride: ['tray', 'cable'], inside: INSIDE.robots, heart: consoleHeart([0x4a7a78, 0xd08a48, 0x7ff4c8]),
    zones: [
      { name: 'Skrotgården', say: 'Så det är härifrån alla Skramlare kommer! Någon har glömt att stänga av.', dress: [K.scrapHeap, K.gantry, K.furnace, 'gearBeside', K.scrapHeap],
        plan: ['run:w3', 'hop:2', 'mover', 'run:m2 w1', 'secret', 'spinner', 'floor:b2 w3', 'hop:3', 'run:w4', 'mover', 'rail', 'elevator'] },
      { name: 'Smältverket', say: 'Skrotet smälts ner. Vänta in pressarna, de är inte snälla.', arch: true, dress: [K.furnace, 'crucibleBeside', 'gearBeside', K.furnace, K.tanks],
        plan: ['floor:w3', 'press:3', 'floor:m2', 'belt-', 'hop:3', 'press:2', 'floor:w4', 'rail', 'elevator', 'floor:b1 w3', 'spinner', 'press:3', 'floor'] },
      { name: 'Löpande bandet', say: 'De bygger hundratals! Se på armarna!', dress: [K.giantRobot, K.scrapHeap, K.gantry, K.giantRobot],
        plan: ['hall', 'belt', 'hall', 'door', 'floor:w3 b1', 'ride', 'belt', 'press:3', 'floor:g1 w2', 'spinner', 'floor:w4', 'belt-', 'hop:3', 'hall', 'mover'] },
      { name: 'Kontrollrummet', inside: INSIDE.control, say: 'Sista biten. Slå på den stora panelen!', dress: [K.giantRobot, K.tanks, K.radar], plan: ['floor:w3', 'elevator', 'floor', 'door', 'hall'] },
    ],
    final: { kind: 'arena', behind: [(b, q) => { const F = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)), R = V(Math.cos(b.yaw), 0, -Math.sin(b.yaw)); for (const s of [-1, 0, 1]) { const at = q.clone().addScaledVector(F, 17 - Math.abs(s) * 3).addScaledVector(R, s * 11); K.giantRobot(b, { x: at.x, y: at.y - 22, z: at.z, ry: at.y, yaw: b.yaw + Math.PI + s * 0.5 }, b.deco); } }, 17, 9], say: 'Så ja! Nu bygger de snälla robotar i stället. De vinkar!' },
  },
  korallrev: {
    title: 'Manetstationen', goal: 'Tänd fyren, så att den stora valen hittar hem.',
    style: { wall: 0xfdf6ec, wall2: 0x2f9f9a, beam: 0x2f9f9a, trim: 0xf0705a, glow: 0xa8f4f0, roof: 0xf0705a, win: 'round', sign: ['#1f7f80', '#fff4e4'], floor: { top: 0xf0e0c8, rock: 0xe0b8a0, under: 0xb08a80, trim: 0x2f9f9a, light: null, seams: 0xd8c0a8 }, belt: 0x2f6f78, mark: 0xf0705a },
    ride: ['raft', null], inside: INSIDE.aquarium, heart: gemHeart([0xfdf6ec, 0xe0ac3c, 0xffe08a]),
    zones: [
      { name: 'Båthuset', say: 'Forskarna här tar hand om maneter. Men deras stora val har simmat vilse i mörkret.', arch: true, dress: [K.submarine, 'coralGiant', 'urchinOnRock', K.tankDome],
        plan: ['run:w3', 'hop:3', 'bounce', 'run:w4', 'secret', 'mover', 'ring', 'rail', 'run:w3', 'bounce', 'run'] },
      { name: 'Laboratoriet', say: 'Hej på er, små maneter! De lyser när de är glada.', dress: [K.tankDome, K.submarine, 'anemoneGiant', K.tankDome],
        plan: ['hall', 'hop:3', 'door', 'hall', 'ring', 'floor:w4', 'lift', 'floor', 'floor:w3 b1', 'mover', 'hall', 'hop:2', 'glide'] },
      { name: 'Bubbeltrappan', say: 'Bubblorna bär oss. Håll i hatten!', arch: true, dress: ['fanGiant', 'coralGiant', K.submarine, 'urchinOnRock'],
        plan: ['floor:w3', 'lift', 'hop:3', 'lift', 'run:b1 w3', 'ride', 'ring', 'glide', 'run:w3 m1', 'bounce', 'run:w4', 'rail'] },
      { name: 'Fyren', say: 'Runt, runt och upp. Snart blir det ljust!', dress: ['coralGiant', K.submarine], plan: ['run:w3', 'bounce', 'floor:g1'] },
    ],
    final: { kind: 'spiral', dir: 1, tower: (b, c, y0, y1) => { K.lighthouse(b, c, y0, y1); K.whale(b, c, y1 + 4); }, over: K.lampHouse, say: 'Där! Hon såg ljuset. Valen kommer hem!' },
  },
  kristall: {
    title: 'Gruvan', goal: 'Väck kristallhjärtat innan borrarna når fram till det.',
    style: { wall: 0x5a7a7c, wall2: 0x3a5a64, beam: 0x6a4a34, trim: 0xe0a848, glow: 0xffd070, roof: 0x3a5a64, win: 'arch', sign: ['#3a2a20', '#ffd890'], floor: { top: 0x8a6a4c, rock: 0x4a3a30, under: 0x32281f, trim: 0xe0a848, light: null, seams: 0x6a4e38 }, belt: 0x2c3438, mark: 0xffc860 },
    ride: ['cart', 'rails'], inside: INSIDE.mine, heart: gemHeart([0x5a7a7c, 0xe0a848, 0xffa030]),
    zones: [
      { name: 'Nedfarten', say: 'Berget sjunger inte längre. Gruvan har borrat för djupt.', arch: true, dress: [K.headframe, 'crystalGiant', K.orePile, 'geodeOnRock'],
        plan: ['run:w3', 'elevator', 'hop:2', 'run:w4', 'glide', 'secret', 'spinner', 'hop:3', 'run:w4', 'ring', 'elevator', 'run:m1 w2'] },
      { name: 'Gruvjärnvägen', say: 'En gruvvagn! Håll i dig, Nilo!', dress: [K.orePile, 'crystalGiant', K.headframe, K.drillMachine],
        plan: ['floor:w3', 'ride', 'hall', 'hop:3', 'ride', 'floor:b1 w3', 'rail', 'spinner', 'floor:w4', 'glide', 'hall', 'run:w3', 'floor'] },
      { name: 'Krossen', say: 'Här krossas stenen. Oss ska den inte krossa!', dress: [K.drillMachine, K.orePile, K.gantry, 'crystalGiant'],
        plan: ['floor:w3', 'press:3', 'belt-', 'door', 'press:2', 'floor:m2', 'spinner', 'belt', 'floor:w4', 'ring', 'hop:3', 'run:w3', 'spinner', 'elevator'] },
      { name: 'Hjärtkammaren', say: 'Hör du? Ett svagt slag. Kristallhjärtat lever!', arch: true, dress: ['crystalGiant', 'geodeOnRock', 'crystalGiant'], plan: ['run:w3', 'hop:3', 'run:g1', 'ring'] },
    ],
    final: { kind: 'arena', behind: [K.heartCrystal, 13, 11], say: 'Det slår! Hela berget sjunger igen!' },
  },
  neonia: {
    title: 'Radiohuset', goal: 'Klättra upp i sändarmasten och få musiken att höras i hela staden.',
    style: { wall: 0x99552e, wall2: 0x4a2c28, beam: 0x3a2c28, trim: 0xd08a4c, glow: 0xffb648, roof: 0x3f7276, win: 'round', sign: ['#2c1c1a', '#ffb648'], floor: { top: 0x3f7276, rock: 0x4a2c28, under: 0x2a1c1a, trim: 0xd08a4c, light: 0xffb648, seams: 0x2f5a5e }, belt: 0x241c1c, mark: 0xe0583a },
    ride: ['record', null], inside: INSIDE.studio, heart: consoleHeart([0x99552e, 0xd08a4c, 0x7ff4c8]),
    zones: [
      { name: 'Skivgatan', say: 'Radion har tystnat, och hela stan har tappat takten.', plan: ['run:w3', 'mover', 'run:w4', 'rail', 'secret', 'hop:3', 'elevator', 'ring', 'run:w3 m1', 'mover', 'run'] },
      { name: 'Studio ett', say: 'Schh. Röd lampa betyder inspelning. Eller fiender.', plan: ['hall', 'door', 'spinner', 'floor:w4', 'hall', 'lift', 'floor', 'floor:b1 w3', 'hop:3', 'belt', 'floor:w3', 'ring'] },
      { name: 'Mixerbordet', say: 'Reglagen åker upp och ner. Åk med!', plan: ['floor:w3', 'mover', 'floor:b1 w3', 'ride', 'elevator', 'belt', 'floor:m2', 'mover', 'lift', 'rail', 'hop:2', 'run:w3', 'run'] },
      { name: 'Sändarmasten', say: 'Högst upp sitter sändaren. Titta inte ner!', plan: ['run:w3', 'hop:2', 'floor:g1'] },
    ],
    final: { kind: 'spiral', dir: -1, tower: K.radioMast, over: K.mastTop, say: 'Vi sänder! Hör du? Hela stan dansar!' },
  },
  station: {
    title: 'Rymdhamnen', goal: 'Skjut upp raketen med den sista stjärnkuggen, så att planeterna snurrar igen.',
    style: { wall: 0xeee8e0, wall2: 0x3a4a78, beam: 0x3a4a78, trim: 0xe0ac3c, glow: 0x9ae8ff, roof: 0x4a5a88, win: 'round', sign: ['#1f2a52', '#ffe0a0'], floor: { top: 0x55659a, rock: 0x3a4a78, under: 0x222c50, trim: 0xe0ac3c, light: 0x8ae8ff, seams: 0x3a4a78 }, belt: 0x222a44, mark: 0x8ae8ff },
    ride: ['tram', 'rails'], inside: INSIDE.terminal, heart: consoleHeart([0x3a4a78, 0xe0ac3c, 0x7ff4c8]),
    zones: [
      { name: 'Ankomsthallen', say: 'Rymdhamnen! Alla skepp väntar. Ingen vågar flyga när planeterna står stilla.', dress: [K.dockedShip, K.radar, 'globeBeside', K.controlTower],
        plan: ['hall', ['hint', 'Låg gravitation här: du hoppar högre och längre.'], 'belt', 'floor:w4', 'gap:6', 'run:w3', 'secret', 'spinner', 'rail', 'run:w4', 'hop:3', 'floor:m1', 'elevator'] },
      { name: 'Hangaren', say: 'Vilka skepp! Rör inget. Eller jo, lådorna.', dress: [K.dockedShip, K.containers, K.dockedShip, K.gantry],
        plan: ['floor:w3', 'rail', 'floor:m2 w2', 'hall', 'door', 'press:2', 'floor:w4', 'belt-', 'longjump', 'floor:b1 w3', 'hop:3', 'spinner', 'run:w3', 'mover'] },
      { name: 'Dockningsarmarna', say: 'Tåget går mellan skeppen. Se vilken utsikt!', arch: true, dress: [K.dockedShip, 'orreryBeside', K.dockedShip, K.tanks, K.controlTower],
        plan: ['floor:w3', 'ride', 'floor:b1 w3', 'ring', 'lift', 'floor:m2', 'ride', 'spinner', 'rail', 'glide', 'floor:w4', 'mover', 'floor'] },
      { name: 'Startrampen', say: 'Där står raketen. Jag har kuggen redo. Nu kör vi!', dress: [K.controlTower, K.tanks, K.radar, K.spots], plan: ['floor:w3', 'elevator', 'floor', 'elevator', 'floor:g1 w2', 'hop:2'] },
    ],
    final: { kind: 'arena', behind: [K.rocketPad, 17, 10], say: 'Tre, två, ett... Lyft! Nu snurrar allt igen. Bra jobbat, Nilo!' },
  },
};
// The bow of the old ship, half out of the sand: its lights come on.
function shipNose(b, at, yaw) {
  const f = frame(b, at.x, at.y - 4, at.z, yaw), m = new THREE.MeshBasicMaterial({ color: 0x24484a }); f.lathe(0xa8b4be, [[9.4, -10], [9, 0], [7, 12], [3, 22], [0.1, 26]], 0, 2, 0, { rx: -0.5, ry: 0.35, segs: 40 }); for (const [r, y] of [[8.2, 6], [9.1, -1], [6.2, 14]]) f.add(new THREE.TorusGeometry(r, 0.3, 8, 46).rotateX(Math.PI / 2).translate(0, y, 0), 'metal', 0, 2, 0, [-0.5, 0.35, 0], 1, 0xc86a48);
  const g = group(b, f.at(0, 2, 0), yaw + 0.35); g.rotation.order = 'YXZ'; g.rotation.x = -0.5; for (let i = 0; i < 18; i++) { const a = i * 0.349, r = 7.75; mesh(g, new THREE.SphereGeometry(0.42, 12, 8), m, Math.sin(a) * r, 9.5, Math.cos(a) * r, false); } for (let i = 0; i < 12; i++) { const a = i * 0.5236; mesh(g, new THREE.BoxGeometry(0.4, 4, 0.3), m, Math.sin(a) * 9.05, 1.5, Math.cos(a) * 9.05, false).rotation.y = a; } const off = new THREE.Color(0x24484a), on = new THREE.Color(0x8ffff2).multiplyScalar(1.6); let t = 0; withPower(b, (dt, v) => { t += dt; m.color.copy(off).lerp(on, Math.max(0, v - 0.15) / 0.85 * (0.8 + 0.2 * Math.sin(t * 3))); g.position.y = f.A(0, 2, 0)[1]; });
}
export { RIDES, TRACKS, back };
void geo;
