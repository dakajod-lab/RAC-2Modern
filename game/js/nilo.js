// Nilo, a young fjuning: a people of our own, with petrol-green fur, long swept-back ears and a big
// brush of a tail. A mechanic in a yellow jacket, with a gear hammer. And how he moves: legs that
// plant their feet, a body that stretches and squashes, and ears, tail and scarf that lag behind.
import * as THREE from 'three';
import { sculpt, E, C, B, furMaterial, addFur } from './sculpt.js';
import { rim } from './models.js';
import { clamp, lerp, angleDiff, fbm } from './util.js';

const MOBILE = matchMedia('(pointer: coarse)').matches;
const LAYERS = MOBILE ? 5 : 11;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FUR = 0x1f5560, FUR2 = 0x3d8a8c, DARK = 0x123640, CREAM = 0xf3e6d2, CORAL = 0xf2735a, JACKET = 0xf2b02e, JACKET2 = 0xc9791f, PANTS = 0x4a3a52, PANTS2 = 0x372a40, BOOT = 0xa8482f, SOLE = 0xd9b98a, STRAP = 0x5a3424, SCARF = 0xe5493f, GLOVE = 0x6a3c2a;
const mat = (color, o = {}) => rim(new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o }), 0xfff4e8, 0.26);
const skinMat = (o = {}) => rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...o }), 0xe8ecff, 0.24);

// ---------- the sculpted parts, made once ----------
let geos = null;
function sculptAll() {
  if (geos) return geos;
  const c1 = new THREE.Color(), cream = new THREE.Color(CREAM), dark = new THREE.Color(DARK), fur2 = new THREE.Color(FUR2);
  const g = {};
  const both = (f) => [f(-1), f(1)];
  g.head = sculpt([
    E([0, 0.29, -0.02], [0.27, 0.25, 0.26], FUR, { k: 0.05 }),
    ...both((s) => E([0.15 * s, 0.17, 0.07], [0.135, 0.115, 0.14], CREAM, { k: 0.08 })),
    E([0, 0.155, 0.23], [0.115, 0.075, 0.13], CREAM, { k: 0.08 }),
    E([0, 0.235, 0.22], [0.062, 0.05, 0.13], FUR, { k: 0.07 }),
    E([0, 0.075, 0.17], [0.09, 0.05, 0.1], CREAM, { k: 0.05 }),
    ...both((s) => E([0.115 * s, 0.4, 0.165], [0.085, 0.035, 0.06], FUR2, { k: 0.05, rot: [0.2, 0.4 * s, -0.22 * s] })),
    // ruffs on the cheeks, and a swept crest
    ...both((s) => C([0.22 * s, 0.2, -0.02], [0.4 * s, 0.13, -0.16], 0.085, 0.008, CREAM, { k: 0.06 })),
    ...both((s) => C([0.21 * s, 0.12, 0.0], [0.33 * s, 0.0, -0.12], 0.075, 0.008, CREAM, { k: 0.06 })),
    ...both((s) => C([0.23 * s, 0.28, -0.05], [0.4 * s, 0.25, -0.22], 0.075, 0.008, FUR, { k: 0.06 })),
    C([0, 0.47, 0.1], [0.05, 0.66, 0.0], 0.075, 0.008, FUR2, { k: 0.06 }),
    C([-0.03, 0.5, 0.02], [-0.03, 0.68, -0.15], 0.08, 0.008, FUR2, { k: 0.06 }),
    C([0.02, 0.48, -0.08], [0.04, 0.6, -0.28], 0.08, 0.008, FUR, { k: 0.06 }),
    // sockets for the eyes
    ...both((s) => E([0.118 * s, 0.295, 0.235], [0.09, 0.1, 0.075], DARK, { cut: true, k: 0.02, tint: true })),
  ], 0.0165, (c, x, y, z) => {
    // a pale blaze up the brow, and a darker cap
    const blaze = Math.max(0, 1 - Math.abs(x) / (0.035 + Math.max(0, y - 0.24) * 0.05)) * clamp((z - 0.05) * 8, 0, 1) * clamp((y - 0.22) * 12, 0, 1) * clamp((0.52 - y) * 10, 0, 1);
    c.lerp(cream, blaze * 0.9);
    c.lerp(dark, clamp((-z - 0.06) * 2.5, 0, 0.5));
  });
  g.ear = sculpt([
    E([0, 0.33, 0], [0.1, 0.36, 0.045], FUR, { k: 0.04 }),
    C([0, 0.04, 0], [0, 0.22, 0], 0.07, 0.09, FUR, { k: 0.05 }),
    C([0, 0.62, 0], [0.01, 0.8, -0.02], 0.04, 0.004, CORAL, { k: 0.05 }),
    C([0.02, 0.58, 0], [0.07, 0.73, 0], 0.035, 0.004, CORAL, { k: 0.04 }),
    E([0, 0.33, 0.055], [0.066, 0.27, 0.05], CORAL, { cut: true, k: 0.025, tint: true, soft: 0.02 }),
  ], 0.0135, (c, x, y) => c.lerp(c1.set(CORAL), clamp((y - 0.5) * 5, 0, 1)));
  g.torso = sculpt([
    E([0, 0.12, 0], [0.19, 0.17, 0.155], JACKET, { k: 0.06 }),
    E([0, 0.31, 0.0], [0.225, 0.175, 0.17], JACKET, { k: 0.08 }),
    ...both((s) => E([0.19 * s, 0.38, -0.01], [0.1, 0.09, 0.1], JACKET, { k: 0.06 })),
    // hem and padded collar
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return E([Math.sin(a) * 0.185, 0.03 + Math.cos(a) * 0.01, Math.cos(a) * 0.15], [0.075, 0.05, 0.06], JACKET2, { k: 0.04 }); }),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283; return E([Math.sin(a) * 0.14, 0.47 - Math.cos(a) * 0.03, Math.cos(a) * 0.12 - 0.01], [0.065, 0.055, 0.05], CREAM, { k: 0.04 }); }),
  ], 0.0125, (c, x, y, z) => {
    // an open front with cream fur, and one broad coral stripe over the chest
    const open = 0.028 + Math.max(0, y - 0.12) * 0.2;
    if (z > 0.05 && y > 0.08) c.lerp(cream, clamp((open - Math.abs(x)) * 90, 0, 1));
    if (Math.abs(y - 0.24) < 0.03 && Math.abs(x) > open + 0.014) c.lerp(c1.set(CORAL), 0.95);
  });
  g.pelvis = sculpt([
    E([0, 0.0, 0], [0.17, 0.115, 0.145], PANTS, { k: 0.06 }),
    ...both((s) => E([0.095 * s, -0.06, 0], [0.11, 0.1, 0.12], PANTS, { k: 0.06 })),
  ], 0.018);
  g.thigh = sculpt([C([0, 0, 0], [0, -0.27, 0.005], 0.112, 0.092, PANTS, { k: 0.04 }), B([0, -0.15, 0], [0.12, 0.05, 0.075], 0.02, PANTS2, { k: 0.03 })], 0.018);
  g.shin = sculpt([
    C([0, -0.01, 0], [0, -0.17, 0], 0.092, 0.1, PANTS, { k: 0.04 }),
    E([0, 0.0, 0.055], [0.075, 0.085, 0.055], STRAP, { k: 0.02 }),
    E([0, -0.21, 0], [0.108, 0.05, 0.108], CREAM, { k: 0.025 }),
  ], 0.0165);
  g.boot = sculpt([
    C([0, 0.07, -0.005], [0, 0.0, 0.0], 0.088, 0.1, BOOT, { k: 0.04 }),
    E([0, -0.025, 0.125], [0.115, 0.085, 0.14], BOOT, { k: 0.06 }),
    E([0, -0.03, -0.03], [0.095, 0.07, 0.1], BOOT, { k: 0.05 }),
    E([0, -0.005, 0.2], [0.095, 0.06, 0.075], CREAM, { k: 0.03 }),
    B([0, -0.105, 0.08], [0.118, 0.032, 0.21], 0.03, SOLE, { k: 0.012 }),
    ...[-0.08, 0.02, 0.12, 0.22].map((z) => B([0, -0.138, z], [0.11, 0.014, 0.028], 0.01, STRAP, { k: 0.008 })),
  ], 0.0155);
  g.upper = sculpt([C([0, 0, 0], [0, -0.17, 0], 0.092, 0.074, JACKET, { k: 0.03 }), E([0, -0.21, 0], [0.084, 0.036, 0.084], JACKET2, { k: 0.02 })], 0.016,
    (c, x, y) => { if (Math.abs(y + 0.08) < 0.016) c.set(CORAL); });
  g.fore = sculpt([C([0, 0, 0], [0, -0.17, 0], 0.056, 0.062, FUR, { k: 0.03 }), C([0, -0.13, 0], [0, -0.2, 0], 0.07, 0.085, GLOVE, { k: 0.02 }), E([0, -0.14, 0], [0.079, 0.02, 0.079], CREAM, { k: 0.012 })], 0.014);
  const hand = (grip) => sculpt([
    E([0, -0.045, 0.0], [0.068, 0.07, 0.05], GLOVE, { k: 0.03 }),
    ...[-0.042, 0, 0.042].flatMap((x) => (grip
      ? [C([x, -0.09, 0.01], [x, -0.115, 0.062], 0.029, 0.027, GLOVE, { k: 0.016 }), C([x, -0.115, 0.062], [x, -0.062, 0.085], 0.027, 0.025, CREAM, { k: 0.016 })]
      : [C([x, -0.09, 0.0], [x * 1.25, -0.15, 0.018], 0.029, 0.027, GLOVE, { k: 0.016 }), C([x * 1.25, -0.15, 0.018], [x * 1.25, -0.185, 0.05], 0.027, 0.022, CREAM, { k: 0.016 })])),
    C([0.055, -0.03, 0.015], [0.075, -0.075, 0.06], 0.028, 0.024, GLOVE, { k: 0.02 }),
  ], 0.0115);
  g.grip = hand(true); g.open = hand(false);
  g.scarf = sculpt(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283; return E([Math.sin(a) * 0.135, 0.5 + Math.sin(a * 2) * 0.012 - Math.cos(a) * 0.028, Math.cos(a) * 0.125 - 0.005], [0.07, 0.052, 0.052], i % 2 ? SCARF : 0xd03a36, { k: 0.05 }); }).concat([E([-0.09, 0.47, 0.15], [0.05, 0.05, 0.04], SCARF, { k: 0.02 })]), 0.016);
  g.pack = sculpt([B([0, 0.27, -0.235], [0.15, 0.17, 0.075], 0.05, GLOVE, { k: 0.02 }), B([0, 0.36, -0.25], [0.158, 0.085, 0.085], 0.045, STRAP, { k: 0.015 }), ...both((s) => E([0.17 * s, 0.2, -0.22], [0.05, 0.075, 0.055], STRAP, { k: 0.02 }))], 0.0165);
  return (geos = g);
}

// The iris: amber, with a dark edge, a slit of a pupil and two highlights.
let irisTex = null;
function iris() {
  if (irisTex) return irisTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, S, S);
  const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
  ring(82, '#3a1c0a');
  const gr = g.createRadialGradient(128, 150, 10, 128, 128, 78); gr.addColorStop(0, '#ffe27a'); gr.addColorStop(0.55, '#ff9a2a'); gr.addColorStop(1, '#a8420e'); ring(76, gr);
  g.strokeStyle = 'rgba(255,240,170,0.35)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.beginPath(); g.moveTo(128 + Math.cos(a) * 38, 128 + Math.sin(a) * 38); g.lineTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); g.stroke(); }
  g.fillStyle = '#120a14'; g.beginPath(); g.ellipse(128, 128, 30, 42, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(100, 94, 19, 24, 0.4, 0, 7); g.fill(); g.beginPath(); g.arc(158, 160, 9, 0, 7); g.fill();
  irisTex = new THREE.CanvasTexture(c); irisTex.colorSpace = THREE.SRGBColorSpace; irisTex.anisotropy = 4;
  return irisTex;
}

// A chain of points that follows a wanted shape with a delay, for the tail and the scarf.
class Chain {
  constructor(n, seg, stiff, damp, drop) { Object.assign(this, { n, seg, stiff, damp, drop }); this.p = Array.from({ length: n }, () => V3()); this.v = Array.from({ length: n }, () => V3()); this.live = false; }
  step(want, dt) {
    if (!this.live || this.p[0].distanceTo(want[0]) > 2.5) { this.p.forEach((q, i) => { q.copy(want[i]); this.v[i].set(0, 0, 0); }); this.live = true; return; }
    const steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps, d = V3();
    for (let s = 0; s < steps; s++) {
      this.p[0].lerp(want[0], (s + 1) / steps);
      for (let i = 1; i < this.n; i++) {
        const k = this.stiff * (1 - (i / this.n) * 0.72);
        this.v[i].addScaledVector(d.copy(want[i]).sub(this.p[i]), k * h).multiplyScalar(Math.exp(-this.damp * h)); this.v[i].y -= this.drop * h;
        this.p[i].addScaledVector(this.v[i], h);
        d.copy(this.p[i]).sub(this.p[i - 1]); const l = d.length() || 1e-4; this.p[i].copy(this.p[i - 1]).addScaledVector(d, this.seg / l);
      }
    }
  }
}

function part(geo, material, pos, rot, scale, parent) {
  const m = new THREE.Mesh(geo, material); m.position.set(...pos); if (rot) m.rotation.set(...rot);
  if (typeof scale === 'number') m.scale.setScalar(scale); else if (scale) m.scale.set(...scale);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const L1 = 0.29, L2 = 0.27, ANKLE = 0.15, HIP = 0.7; // thigh, shin, ankle above the ground, hip height

export function makeHero() {
  const g = sculptAll(), root = new THREE.Group(), cloth = skinMat({ roughness: 0.85 }), leather = skinMat({ roughness: 0.5 }), fur = skinMat();
  const brass = mat(0xe8b54a, { metalness: 0.85, roughness: 0.28 }), steel = mat(0xc4ced8, { metalness: 0.85, roughness: 0.26 }), black = mat(0x1a1420, { roughness: 0.18 }), lens = mat(0x6fe6e0, { metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.8, emissive: 0x08343a });
  const headFur = furMaterial(0.042, 88, LAYERS), earFur = furMaterial(0.03, 92, LAYERS), tailFur = furMaterial(0.085, 62, LAYERS, 0.15);

  const spin = group(root, 0, 0.95, 0);           // the whole body turns around this in flips
  const hips = group(spin, 0, HIP - 0.95, 0);
  part(g.pelvis, cloth, [0, 0, 0], null, 1, hips);
  part(new THREE.TorusGeometry(0.172, 0.032, 10, 28), mat(STRAP), [0, 0.055, 0], [Math.PI / 2, 0, 0], [1, 0.86, 1.2], hips);
  part(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), brass, [0, 0.055, 0.155], [Math.PI / 2, 0, 0], 1, hips);
  for (const [x, z, r] of [[0.17, 0.05, 1.2], [-0.16, 0.07, -1.1], [0.13, -0.11, 2.4]]) part(new THREE.CapsuleGeometry(0.042, 0.045, 4, 10), mat(GLOVE), [x, 0.02, z], [0, r, 0], [1, 1, 0.8], hips);

  const torso = group(hips, 0, 0.07, 0);
  part(g.torso, cloth, [0, 0, 0], null, 1, torso);
  part(g.pack, leather, [0, 0, 0], null, 1, torso);
  for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.17, 0.017, 6, 20, Math.PI * 1.05), mat(STRAP), [0.115 * s, 0.27, -0.03], [0, Math.PI / 2, -1.6], [1, 1, 1.3], torso);
  part(new THREE.CapsuleGeometry(0.045, 0.3, 4, 12), mat(CREAM), [0, 0.475, -0.25], [0, 0, Math.PI / 2], 1, torso); // a rolled-up map
  part(new THREE.TorusGeometry(0.047, 0.011, 6, 16), mat(CORAL), [0.07, 0.475, -0.25], [0, Math.PI / 2, 0], 1, torso);
  part(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), brass, [0.125, 0.335, 0.155], [Math.PI / 2 - 0.25, 0, -0.5], 1, torso);
  part(g.scarf, cloth, [0, 0, 0], null, 1, torso);

  const head = group(torso, 0, 0.5, 0.0);
  const skull = part(g.head, fur, [0, 0, 0], null, 1, head);
  addFur(skull, g.head, headFur, LAYERS, (x, y, z) => { // short on the face, long on cheeks and crest
    const eye = Math.min(1, Math.hypot((Math.abs(x) - 0.118) / 0.12, (y - 0.295) / 0.125) + (z < 0.1 ? 1 : 0)); const face = clamp((z - 0.08) * 6, 0, 1);
    return eye < 0.95 ? 0 : lerp(clamp(0.55 + Math.max(0, Math.abs(x) - 0.18) * 3 + Math.max(0, y - 0.45) * 2.5, 0, 1.2), 0.16, face);
  });
  const nose = part(new THREE.SphereGeometry(0.036, 14, 10), mat(0x5a2430, { roughness: 0.2 }), [0, 0.195, 0.352], null, [1.25, 0.85, 0.8], head);
  const mouth = part(new THREE.SphereGeometry(0.05, 16, 10), mat(0x6a1c2c, { roughness: 0.5 }), [0, 0.106, 0.295], [0.35, 0, 0], [1, 0.1, 0.5], head);
  const smile = part(new THREE.TorusGeometry(0.052, 0.0075, 6, 18, Math.PI * 0.8), black, [0, 0.147, 0.318], [-0.25, 0, Math.PI * 1.1], [1.25, 0.75, 1], head);
  const fang = part(new THREE.ConeGeometry(0.011, 0.03, 6), mat(0xffffff), [-0.042, 0.112, 0.325], [Math.PI, 0, 0], 1, head);
  const eyes = [], eyeMat = new THREE.MeshStandardMaterial({ map: iris(), roughness: 0.12 }), lidMat = mat(FUR, { roughness: 0.8 });
  const ballG = new THREE.SphereGeometry(0.082, 24, 18), lidG = new THREE.SphereGeometry(0.0885, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  { const uv = ballG.attributes.uv, p = ballG.attributes.position; for (let i = 0; i < uv.count; i++) { const f = p.getZ(i) > 0 ? 1 : 3; uv.setXY(i, clamp(0.5 + p.getX(i) / 0.164 * f, 0, 1), clamp(0.5 + p.getY(i) / 0.164 * f, 0, 1)); } }
  for (const s of [-1, 1]) {
    const e = group(head, 0.117 * s, 0.293, 0.158); e.scale.set(1, 1.14, 1); e.rotation.y = 0.2 * s;
    const ball = part(ballG, eyeMat, [0, 0, 0], null, 1, e); ball.castShadow = false;
    const up = part(lidG, lidMat, [0, 0, 0], [-0.9, 0, 0], 1, e), low = part(lidG, mat(CREAM), [0, 0, 0], [Math.PI + 0.75, 0, 0], 1, e);
    const brow = part(new THREE.CapsuleGeometry(0.017, 0.09, 4, 8), mat(DARK), [0.112 * s, 0.425, 0.222], [0.2, 0.35 * s, Math.PI / 2], [1, 1, 0.7], head);
    eyes.push({ e, ball, up, low, brow, s });
  }
  // flying goggles pushed up on the brow
  part(new THREE.TorusGeometry(0.262, 0.019, 8, 36), mat(STRAP), [0, 0.415, -0.035], [Math.PI / 2 - 0.28, 0, 0], [1.02, 1, 1.4], head);
  for (const s of [-1, 1]) { const o = group(head, 0.082 * s, 0.492, 0.2); o.rotation.set(-0.62, 0.22 * s, 0); part(new THREE.CylinderGeometry(0.07, 0.062, 0.05, 18), brass, [0, 0, 0], [Math.PI / 2, 0, 0], 1, o); part(new THREE.SphereGeometry(0.056, 14, 8), lens, [0, 0, 0.02], null, [1, 1, 0.4], o); }

  const ears = [-1, 1].map((s) => {
    const a = group(head, 0.15 * s, 0.43, -0.07); a.rotation.set(-0.72, -0.25 * s, -0.55 * s, 'YXZ');
    const geo = g.ear.clone(), m = part(geo, fur, [0, 0, 0], [0, s * 0.35, 0], [s, 1, 1], a); m.frustumCulled = false; if (s < 0) m.material = skinMat({ side: THREE.DoubleSide });
    addFur(m, geo, earFur, LAYERS, (x, y, z) => (z > 0.0 && Math.abs(x) < 0.07 && y > 0.08 && y < 0.58 ? 0.05 : 0.4 + clamp((y - 0.55) * 3, 0, 1)));
    if (s > 0) for (const y of [0.3, 0.37]) part(new THREE.TorusGeometry(0.03, 0.008, 6, 14), brass, [0.095, y, 0], [0.4, 0, 0], 1, m);
    return { a, m, geo, rest: g.ear.attributes.position.array, restN: g.ear.attributes.normal.array, x: 0, z: 0, vx: 0, vz: 0, s, flick: 0 };
  });

  const arms = [-1, 1].map((s) => {
    const sh = group(torso, 0.235 * s, 0.385, -0.01); part(g.upper, cloth, [0, 0, 0], null, 1, sh);
    const el = group(sh, 0, -0.225, 0); part(g.fore, leather, [0, 0, 0], null, 1, el);
    const hand = group(el, 0, -0.205, 0); part(s < 0 ? g.grip : g.open, leather, [0, 0, 0], null, [s < 0 ? 1 : -1, 1, 1], hand).material = s < 0 ? leather : skinMat({ roughness: 0.5, side: THREE.DoubleSide });
    return { sh, el, hand, s };
  });
  arms.reverse(); // arms[0] is the free hand (his left), arms[1] holds the hammer

  const hammer = group(arms[1].hand, 0, -0.085, 0.045); hammer.rotation.set(1.5, 0, 0);
  part(new THREE.CylinderGeometry(0.021, 0.026, 0.68, 10), mat(0x7a4a2c), [0, 0.2, 0], null, 1, hammer);
  for (const y of [-0.1, -0.03, 0.04]) part(new THREE.TorusGeometry(0.027, 0.01, 6, 12), mat(CORAL), [0, y, 0], [Math.PI / 2, 0, 0], 1, hammer);
  part(new THREE.SphereGeometry(0.036, 12, 8), brass, [0, -0.15, 0], null, 1, hammer);
  const hh = group(hammer, 0, 0.55, 0);
  part(new THREE.CylinderGeometry(0.098, 0.098, 0.25, 20), steel, [0, 0, 0], [0, 0, Math.PI / 2], 1, hh);
  part(new THREE.CylinderGeometry(0.106, 0.106, 0.07, 20), mat(0x2fa89c, { metalness: 0.3, roughness: 0.4 }), [0, 0, 0], [0, 0, Math.PI / 2], 1, hh);
  part(new THREE.CylinderGeometry(0.042, 0.042, 0.23, 8), brass, [0, 0.02, 0], null, 1, hh);
  const cog = (() => { const sp = new THREE.Shape(), n = 9; for (let i = 0; i < n * 4; i++) { const r = i % 4 < 2 ? 0.165 : 0.125, a = (i + (i % 4 < 2 ? 0.12 : -0.12)) / (n * 4) * 6.283; sp[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const e = new THREE.ExtrudeGeometry(sp, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); e.center(); e.rotateY(Math.PI / 2); return e; })();
  const cogs = [-0.15, 0.15].map((x) => part(cog, brass, [x, 0, 0], null, 1, hh));

  const legs = [-1, 1].map((s) => {
    const hip = group(hips, 0.105 * s, -0.045, 0); part(g.thigh, cloth, [0, 0, 0], null, 1, hip);
    const knee = group(hip, 0, -L1, 0); part(g.shin, cloth, [0, 0, 0], null, 1, knee);
    const foot = group(knee, 0, -L2, 0); part(g.boot, leather, [0, 0, 0], null, 1, foot);
    for (const y of [0.03, 0.075]) part(new THREE.TorusGeometry(0.1, 0.012, 6, 16), mat(STRAP), [0, y, 0.005], [Math.PI / 2, 0, 0], 1, foot);
    part(new THREE.BoxGeometry(0.028, 0.034, 0.03), brass, [0.1 * s, 0.075, 0.005], null, 1, foot);
    return { hip, knee, foot, s };
  });

  // tail: a tube rebuilt every frame around a chain of points
  const TN = 13, TS = 14, tg = new THREE.BufferGeometry(), tn = (TN * 2 - 1) * TS;
  const tpos = new Float32Array(tn * 3), tcol = new Float32Array(tn * 3), tidx = [], rest = new Float32Array(tn * 3), tf = new Float32Array(tn), rows = TN * 2 - 1;
  const rad = (t) => 0.04 + 0.13 * Math.pow(Math.sin(Math.min(1, t * 1.04) ** 1.25 * Math.PI), 0.8) * (t < 0.97 ? 1 : 0.4), c0 = new THREE.Color();
  for (let r = 0; r < rows; r++) for (let i = 0; i < TS; i++) {
    const t = r / (rows - 1), a = (i / TS) * 6.283, k = (r * TS + i) * 3, e = t + (fbm(Math.cos(a) * 2 + 4, Math.sin(a) * 2 + 4, 2) - 0.4) * 0.22;
    rest.set([Math.cos(a) * rad(t), t * 0.95, Math.sin(a) * rad(t)], k); tf[k / 3] = t < 0.06 ? 0.3 : 1;
    c0.set(FUR).lerp(new THREE.Color(FUR2), clamp(t * 1.4, 0, 1)); if (e > 0.62) c0.set(CORAL); if (e > 0.8) c0.set(CREAM); tcol.set([c0.r, c0.g, c0.b], k);
    if (r < rows - 1) { const j = (i + 1) % TS, A = r * TS + i, Bq = r * TS + j, Cq = A + TS, D = Bq + TS; tidx.push(A, Cq, Bq, Bq, Cq, D); }
  }
  tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tn * 3), 3)); tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
  tg.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); tg.setAttribute('fur', new THREE.BufferAttribute(tf, 1)); tg.setIndex(tidx);
  const tailMesh = part(tg, fur, [0, 0, 0], null, 1, root); tailMesh.frustumCulled = false; addFur(tailMesh, tg, tailFur, LAYERS);
  const tail = { chain: new Chain(TN, 0.95 / (TN - 1), 210, 7, 0), g: tg, rows, TS, rad };

  // two scarf ends
  const scarves = [0, 1].map((i) => {
    const n = 9, w = 0.055, sg = new THREE.BufferGeometry(), idx = [], col = new Float32Array(n * 6), a = new THREE.Color(SCARF), b = new THREE.Color(CREAM);
    for (let k = 0; k < n; k++) { const q = k === n - 2 ? b : a; col.set([q.r, q.g, q.b, q.r, q.g, q.b], k * 6); if (k < n - 1) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.setIndex(idx);
    const m = part(sg, skinMat({ side: THREE.DoubleSide, roughness: 0.9 }), [0, 0, 0], null, 1, root); m.frustumCulled = false;
    return { chain: new Chain(n, 0.066 + i * 0.012, 34, 4.5, 5), g: sg, n, w, i };
  });

  // the bright arc behind the hammer
  const SN = 30, fg = new THREE.BufferGeometry(), fi = []; for (let k = 0; k < SN - 1; k++) fi.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 6), 3)); fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SN * 6), 3)); fg.setIndex(fi);
  const arc = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); arc.frustumCulled = false; root.add(arc);

  return { root, spin, hips, torso, head, ears, eyes, mouth, smile, nose, arms, legs, hammer, hh, cogs, tail, scarves, arc: { m: arc, g: fg, n: SN, pts: [] },
    t: Math.random() * 5, phase: 0, s: {}, sv: {}, blink: 2, idle: 0, wasGrounded: true, squash: 0, squashV: 0, lean: 0, lastYaw: null, lastV: V3(), acc: V3(), skid: 0, landT: 9, flip: 0, flipKind: 0, look: 0, lookT: 0 };
}

// ---------- movement ----------
const ease = (t) => t * t * (3 - 2 * t), seg = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// Where a running foot is at phase u (0 to 1): planted and moving back, then lifted and swung forward.
function footPath(u, stride, duty, lift, run) {
  u = ((u % 1) + 1) % 1;
  if (u < duty) { const t = u / duty; return { z: lerp(0.5, -0.5, t) * stride, y: 0, p: lerp(-0.22, 0.55, t ** 2.2) * (0.4 + run * 0.6) }; }
  const t = (u - duty) / (1 - duty);
  return { z: lerp(-0.5, 0.5, ease(clamp(t * 1.12, 0, 1))) * stride, y: Math.sin(Math.pow(t, 0.8) * Math.PI) * lift + (1 - t) * 0.06 * run, p: t < 0.5 ? lerp(0.55, 1.0, t * 2) * run : lerp(1.0, -0.22, (t - 0.5) * 2) * run };
}

export function animateHero(rig, p, dt) {
  if (dt <= 0) return;
  rig.t += dt;
  const t = rig.t, S = rig.s, SV = rig.sv, vel = p.vel, speed = Math.hypot(vel.x, vel.z), yaw = p.yaw || 0;
  // how fast he turns and speeds up, seen from his own body
  const dyaw = rig.lastYaw === null ? 0 : angleDiff(rig.lastYaw, yaw) / dt; rig.lastYaw = yaw;
  rig.acc.lerp(V3(vel.x - rig.lastV.x, vel.y - rig.lastV.y, vel.z - rig.lastV.z).divideScalar(dt).clampLength(0, 90), 1 - Math.exp(-dt * 12)); rig.lastV.copy(vel);
  const f = [Math.sin(yaw), Math.cos(yaw)], fwdAcc = rig.acc.x * f[0] + rig.acc.z * f[1];
  rig.lean = lerp(rig.lean, clamp(dyaw * speed * 0.011, -0.42, 0.42), 1 - Math.exp(-dt * 9));
  if (p.grounded && !rig.wasGrounded) { rig.landT = 0; rig.squashV -= clamp(rig.fallV * 0.42, 1.2, 8); rig.hard = rig.fallV; }
  if (!p.grounded && rig.wasGrounded && vel.y > 5) { rig.squashV += 5.5; rig.jumpSide = Math.sin(rig.phase * 6.283) > 0 ? 1 : 0; }
  rig.wasGrounded = p.grounded; rig.fallV = Math.max(0, -vel.y); rig.landT += dt;
  if (p.flipT > (rig.prevFlip || 0) + 0.01) { rig.squashV += 4; rig.flipKind = speed < 2.5 ? 2 : (rig.flipN = ((rig.flipN || 0) + 1) % 2); }
  rig.prevFlip = p.flipT;
  const n = Math.max(1, Math.ceil(dt / 0.008)); for (let i = 0; i < n; i++) { const h = dt / n; rig.squashV += (-rig.squash * 420 - rig.squashV * 21) * h; rig.squash += rig.squashV * h; }

  // The pose: hip height and tilt, chest, head, feet (from the hips, z forward), arms [swing, out, twist, elbow].
  let rate = 16;
  let o = { hy: HIP, hp: 0, hr: 0, hw: 0, hx: 0, tp: 0, tr: 0, tw: 0, ap: 0, ar: 0, aw: 0 };
  let feet = [{ z: 0.02, y: 0, p: 0 }, { z: -0.02, y: 0, p: 0 }], spread = 0, armL = [0.05, 0.2, 0, 0.35], armR = [0.1, 0.24, 0, 0.5];
  let tailUp = 0.6, tailWag = 0.12, mood = 0, open = 0, wide = 0, wrist = 0;
  const run = clamp((speed - 1) / 7, 0, 1), air = !p.grounded;

  if (p.state === 'rail') {
    // a skater's crouch, side on, riding the bends
    rate = 11; const w = Math.sin(t * 2.7);
    o = { ...o, hy: 0.5 + w * 0.025, hp: 0.12, hr: rig.lean * 0.9 + w * 0.05, hw: 0.75, tp: 0.42, tw: -0.45, tr: -rig.lean * 0.7, ap: -0.3, aw: -0.4 };
    feet = [{ z: -0.24, y: 0.05, p: -0.1 }, { z: 0.24, y: 0.05, p: 0.1 }];
    armL = [-0.35 + w * 0.2, 1.35 + rig.lean, 0, 0.35]; armR = [0.55 - w * 0.2, 1.1 - rig.lean, 0, 0.5]; open = 0.6; tailUp = 1.0; tailWag = 0.3;
  } else if (p.state === 'zip') {
    // hanging from one hand, legs trailing
    rate = 12; const z = p.zip ? p.zip.t : 0.5, k = Math.sin(z * Math.PI);
    o = { ...o, hy: 0.74, hp: lerp(0.75, -0.55, z), hr: 0.12, tp: -0.15, tw: 0.35, ap: -0.35 };
    feet = [{ z: -0.18 - k * 0.12, y: 0.16, p: 0.8 }, { z: 0.1 - k * 0.2, y: 0.3, p: 0.7 }]; armL = [-3.0, 0.1, 0, 0.08]; armR = [0.5, 0.75, 0, 0.7]; open = 0.9; tailUp = 0.1;
  } else if (p.state === 'slam') {
    // wind up over the head, then come down hammer first
    const wind = vel.y > -5; rate = wind ? 26 : 34;
    o = { ...o, hy: 0.78, hp: wind ? -0.5 : 0.62, tp: wind ? -0.45 : 0.5, ap: wind ? 0.2 : -0.7 };
    feet = wind ? [{ z: -0.2, y: 0.32, p: 0.9 }, { z: -0.12, y: 0.4, p: 0.9 }] : [{ z: -0.3, y: 0.34, p: 1.1 }, { z: -0.12, y: 0.42, p: 1.0 }];
    armL = wind ? [-3.1, -0.12, 0, 0.7] : [-1.0, -0.2, 0, 0.15]; armR = wind ? [-3.2, -0.08, 0, 0.8] : [-0.95, -0.15, 0, 0.1]; mood = -1; open = wind ? 0.3 : 0.7;
  } else if (air && p.gliding) {
    // both hands on Dot's handle, body swinging under it
    rate = 7; const w = Math.sin(t * 2.4), sw = clamp(fwdAcc * 0.02, -0.5, 0.5);
    o = { ...o, hy: 0.72, hp: 0.28 * run - sw + w * 0.05, hr: rig.lean * 1.3 + Math.sin(t * 1.7) * 0.05, tp: -0.12, ap: -0.05, ar: -rig.lean * 0.6 };
    feet = [{ z: -0.1 + w * 0.08 - run * 0.12, y: 0.1, p: 0.75 }, { z: 0.04 - w * 0.08 - run * 0.12, y: 0.19, p: 0.6 }]; armL = [-2.95, 0.02, 0, 0.12]; armR = [0.45 + w * 0.08, 0.6, 0, 0.55]; open = 0.35; wide = 0.4; tailUp = 0.25; tailWag = 0.25;
  } else if (air) {
    const up = clamp(vel.y / 9, -1, 1), q = rig.jumpSide ? 0 : 1;
    // leap: one knee driven up; at the top he tucks; falling, legs reach for the ground and arms go out
    const rise = Math.max(0, up), fall = Math.max(0, -up), a = [{ z: 0.24, y: 0.36, p: 0.15 }, { z: -0.3, y: 0.07, p: 1.0 }], tk = [{ z: 0.12, y: 0.36, p: 0.3 }, { z: -0.1, y: 0.3, p: 0.6 }], d = [{ z: 0.14, y: 0.06, p: -0.2 }, { z: -0.06, y: 0.14, p: 0.25 }];
    const pose = (i) => ({ z: tk[i].z + (a[i].z - tk[i].z) * rise + (d[i].z - tk[i].z) * fall, y: tk[i].y + (a[i].y - tk[i].y) * rise + (d[i].y - tk[i].y) * fall, p: tk[i].p + (a[i].p - tk[i].p) * rise + (d[i].p - tk[i].p) * fall });
    feet = q ? [pose(1), pose(0)] : [pose(0), pose(1)];
    const fl = Math.sin(t * 17) * 0.14 * fall;
    o = { ...o, hy: 0.76, hp: 0.1 + run * 0.16 * rise - fall * 0.12, tp: lerp(0.02, 0.22, 1 - Math.abs(up)) + fall * 0.12, tw: (q ? -1 : 1) * 0.3 * rise, ap: rise * -0.25 + fall * 0.3, hr: rig.lean * 0.7 };
    armL = mix3([-1.9 * rise - 0.5, 0.5 + rise * 0.3, 0, 0.7], [-0.75 + fl, 1.75 + fl, 0, 0.35], fall); armR = mix3([0.7 * rise, 0.75, 0, 0.7], [-0.45 - fl, 1.6 - fl, 0, 0.4], fall);
    open = rise * 0.7 + fall * 0.25; wide = fall * 0.6; tailUp = lerp(0.7, 1.5, fall) - rise * 0.9; rate = 15;
    if (p.flipT > 0) { // tucked tight while he spins
      const k = Math.sin(clamp(1 - p.flipT / 0.45, 0, 1) * Math.PI); rate = 30;
      feet = feet.map((q2, i) => ({ z: lerp(q2.z, 0.13 - i * 0.05, k), y: lerp(q2.y, 0.43, k), p: lerp(q2.p, 0.4, k) })); o.tp += 0.55 * k; o.ap += 0.35 * k;
      armL = mix3(armL, rig.flipKind === 1 ? [-0.6, 0.0, 0, 2.0] : [-1.1, 0.12, 0, 1.3], k); armR = mix3(armR, rig.flipKind === 1 ? [-0.4, 1.5, 0, 0.1] : [-1.0, 0.25, 0, 1.0], k); mood = 0.5;
    }
  } else if (speed > 0.6) {
    // Walk to run. The step rate follows the speed, so planted feet stay put on the ground.
    const duty = lerp(0.6, 0.36, run), reach = lerp(0.36, 0.86, run), freq = clamp(speed * duty / reach, 0.6, 3.9);
    rig.phase += freq * dt; const u = rig.phase, w = Math.sin(u * 6.283), b2 = Math.cos((u - duty / 2) * 12.566);
    feet = [footPath(u, reach, duty, lerp(0.1, 0.3, run), run), footPath(u + 0.5, reach, duty, lerp(0.1, 0.3, run), run)]; feet.forEach((q) => { q.z -= 0.03 + run * 0.05; });
    const c = Math.cos((u - 0.02) * 6.283);
    o = { hy: HIP - 0.035 - run * 0.03 - b2 * lerp(0.016, 0.05, run), hp: 0.06 + run * 0.13 + clamp(fwdAcc * 0.004, -0.12, 0.2), hr: rig.lean + c * 0.05, hw: c * 0.2 * (0.5 + run * 0.5), hx: -w * 0.012,
      tp: 0.06 + run * 0.15 + b2 * 0.03, tr: -c * 0.06 - rig.lean * 0.3, tw: -c * 0.42 * (0.5 + run * 0.5), ap: -0.12 - run * 0.2 - b2 * 0.035, ar: -rig.lean * 0.5, aw: c * 0.16 + clamp(dyaw * 0.05, -0.4, 0.4) };
    const amp = lerp(0.45, 1.15, run); armL = [c * amp - 0.1, 0.24, 0, lerp(0.35, 1.45, run) + c * -0.3 * run]; armR = [-c * amp * 0.8 + 0.1, 0.36, 0, lerp(0.45, 1.05, run) + c * 0.2 * run];
    rate = 34; tailUp = 0.55 - run * 0.4; tailWag = 0.1; mood = run * 0.4; open = run > 0.9 ? 0.22 : 0; rig.idle = 0; wrist = 0.25 * run;
    // digging the heels in when the stick is let go or thrown the other way
    if (fwdAcc < -34 && speed > 2) rig.skid = 0.16;
  } else {
    // standing: weight from foot to foot, breathing, looking about, and now and then something to do
    rig.idle += dt; const b = Math.sin(t * 2.1), w = Math.sin(t * 0.55), I = rig.idle % 15;
    o = { ...o, hy: HIP - 0.03 + b * 0.006, hx: w * 0.035, hr: w * 0.05, hw: 0.12, tp: 0.03 - b * 0.018, tr: -w * 0.07, tw: -0.08, ap: b * 0.02, aw: rig.look };
    feet = [{ z: 0.07, y: 0, p: 0 }, { z: -0.05, y: 0, p: 0 }]; spread = 0.045;
    armL = [0.04 + b * 0.03, 0.26 + b * 0.02, 0, 0.3]; armR = [0.12 - b * 0.03, 0.3, 0, 0.45]; tailWag = 0.3; rate = 8;
    rig.lookT -= dt; if (rig.lookT < 0) { rig.lookT = 1.2 + Math.random() * 2.6; rig.look = (Math.random() - 0.5) * 1.3; if (Math.random() < 0.6) rig.ears[Math.random() < 0.5 ? 0 : 1].flick = 1; }
    if (I > 5 && I < 7.4) { // hammer up on the shoulder, foot tapping
      armR = [-0.35, 0.35, 0, 2.35]; wrist = -0.9; o.hx = -0.05; o.hr = -0.06; o.tr = 0.08; feet[0].p = -0.32 * Math.max(0, Math.sin(t * 13)); o.ar = 0.14; mood = 0.4;
    } else if (I > 10 && I < 13) { // a long stretch
      const k = Math.sin((I - 10) / 3 * Math.PI); armL = mix3(armL, [-2.9, 0.35, 0, 0.35], k); armR = mix3(armR, [-2.5, 0.6, 0, 0.7], k); o.tp -= 0.32 * k; o.ap -= 0.3 * k; open = k * 1.1; mood = -0.2; wide = -0.9 * k; o.aw = 0;
    }
  }
  if (rig.skid > 0 && p.grounded) { rig.skid -= dt; rate = 24; o.hp = -0.3; o.tp = 0.24; o.hy = 0.58; feet = [{ z: 0.3, y: 0, p: -0.25 }, { z: -0.02, y: 0, p: 0.1 }]; armL = [-0.8, 0.9, 0, 0.5]; armR = [0.8, 0.9, 0, 0.4]; }
  if (p.hurtT > 0) { // knocked back: head thrown, arms and legs flung forward
    const k = clamp(p.hurtT / 0.42, 0, 1); rate = 26; o = { ...o, hy: 0.72, hp: -0.55 * k, tp: -0.3 * k, ap: 0.55 * k, hr: 0.12 * k }; feet = [{ z: 0.3 * k, y: 0.2 * k, p: -0.3 }, { z: 0.16 * k, y: 0.3 * k, p: 0.1 }];
    armL = [-1.7, 0.9, 0, 0.3]; armR = [-1.3, 1.1, 0, 0.3]; open = 1; wide = 0.8; mood = 1; tailUp = 1.2;
  }
  // the landing: knees take it up, one hand towards the ground after a long drop
  if (rig.landT < 0.34 && p.grounded && p.state === 'normal') {
    const k = (1 - rig.landT / 0.34) ** 1.5 * clamp((rig.hard - 5) / 16, 0, 1) * (1 - run * 0.55); rate = 30;
    o.hy -= 0.27 * k; o.hp += 0.3 * k; o.tp += 0.35 * k; o.ap -= 0.4 * k; armL = mix3(armL, [-1.1, 0.35, 0, 0.1], k); armR = mix3(armR, [0.9, 1.0, 0, 0.3], k);
  }
  // Three swings that each take the whole body: across, back across, and a big one from above.
  if (p.attackT > 0) {
    const a = clamp(1 - p.attackT / 0.32, 0, 1), c = p.combo || 1, hit = seg(a, 0.16, 0.5), out = seg(a, 0.72, 1), pre = 1 - seg(a, 0, 0.16) * 0; rate = 60; mood = -0.9; open = 0.35 * hit; void pre;
    const go = (A0, A1, tw0, tw1, tp0, tp1, L) => { armR = mix3(mix3(A0, A1, hit), armR, out); o.tw = lerp(lerp(tw0, tw1, hit), o.tw, out); o.tp = lerp(lerp(tp0, tp1, hit), o.tp, out); o.hw = lerp(o.tw * 0.45, o.hw, out); armL = mix3(L, armL, out); };
    if (c === 1) go([-1.35, 1.5, 0, 0.5], [-1.5, -0.75, 0, 0.1], -1.05, 0.85, 0.05, 0.25, [0.5, 0.9, 0, 0.9]);
    else if (c === 2) go([-1.6, -0.9, 0, 0.7], [-1.35, 1.55, 0, 0.05], 0.95, -1.0, 0.15, 0.1, [-0.9, 1.1, 0, 0.8]);
    else { go([-3.3, 0.1, 0, 1.0], [-0.55, -0.1, 0, 0.05], -0.25, 0.15, -0.5, 0.75, lerp ? mix3([-3.1, -0.1, 0, 1.0], [-0.6, -0.25, 0, 0.2], hit) : []); o.hy += 0.05 - hit * 0.2 * (1 - out); }
    o.aw = -o.tw * 0.6; wrist = lerp(-0.7, 0.45, hit) * (1 - out);
    if (p.grounded && speed < 4) feet = [{ z: 0.2 * hit * (1 - out) + 0.05, y: 0.05 * Math.sin(hit * Math.PI), p: 0 }, { z: -0.2 * hit * (1 - out) - 0.04, y: 0, p: 0.3 * hit * (1 - out) }];
  }

  // aiming a weapon: right arm straight out, the left hand under the barrel
  if (p.aimT > 0 && !(p.attackT > 0)) {
    const k = clamp(p.aimT / 0.12, 0, 1), up = clamp(p.aimPitch || 0, -0.8, 0.8); rate = 34; armR = mix3(armR, [-1.42 - up - o.tp * 0.9, 0.02, 0, 0.12], k); armL = mix3(armL, [-1.12 - up - o.tp * 0.9, -0.42, 0, 0.5], k); o.tw = lerp(o.tw, 0.22, k); o.hw = lerp(o.hw, 0, k); o.aw = lerp(o.aw, -0.2, k); mood = -0.5; open = 0.15;
  }

  // Everything eases towards the pose with a spring, so limbs overshoot a little and settle.
  const zeta = rate > 28 ? 1 : 0.78, st = Math.max(1, Math.ceil(dt * rate / 0.3)), h = dt / st;
  const go = (k, want) => { if (S[k] === undefined) { S[k] = want; SV[k] = 0; } for (let i = 0; i < st; i++) { SV[k] += ((want - S[k]) * rate * rate - SV[k] * 2 * zeta * rate) * h; S[k] += SV[k] * h; } return S[k]; };
  const direct = p.grounded && speed > 0.6 && p.attackT <= 0 && rig.skid <= 0;

  // whole-body turns: somersault, corkscrew or a back flip on the spot
  let sx = 0, sy = 0;
  if (p.flipT > 0) { const a = ease(clamp(1 - p.flipT / 0.45, 0, 1)) * Math.PI * 2; if (rig.flipKind === 1) { sy = a; sx = Math.sin(a / 2) * 0.55; } else sx = rig.flipKind === 2 ? -a : a; }
  rig.spin.rotation.set(sx, sy, 0);
  const q = clamp(rig.squash, -0.34, 0.3); rig.spin.scale.set(1 - q * 0.55, 1 + q, 1 - q * 0.55); rig.spin.position.y = 0.95 * (1 + q);

  const hy = go('hy', o.hy), hp = go('hp', o.hp), hr = go('hr', o.hr), hw = go('hw', o.hw);
  rig.hips.position.set(go('hx', o.hx), hy - 0.95, 0); rig.hips.rotation.set(hp, hw, hr, 'YXZ');
  rig.torso.rotation.set(go('tp', o.tp), go('tw', o.tw), go('tr', o.tr), 'YXZ');
  rig.head.rotation.set(go('ap', o.ap) - hp * 0.45 - S.tp * 0.5, go('aw', o.aw), go('ar', o.ar) - hr * 0.6, 'YXZ');
  rig.legs.forEach((leg, i) => {
    const ft = feet[1 - i], z = go('fz' + i, ft.z), y = go('fy' + i, ft.y), fp = go('fp' + i, ft.p);
    // reach for the foot with thigh and shin
    const cs = Math.cos(hw), hipY = hy - 0.045, tz = z * cs, ty = -(hipY - ANKLE - y), d = clamp(Math.hypot(tz, ty), 0.12, L1 + L2 - 0.004);
    const a = Math.atan2(-tz, -ty), kn = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), th = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    leg.hip.rotation.set(a - th - hp, -hw * 0.7, leg.s * (0.03 + go('sp', spread) * 2) - hr, 'YXZ'); leg.knee.rotation.x = kn; leg.foot.rotation.x = fp - (a - th) - kn;
  });
  if (direct) for (const i of [0, 1]) for (const k of ['fz', 'fy']) { S[k + i] = lerp(S[k + i], feet[1 - i][k[1]], 0.75); }
  [armL, armR].forEach((A, i) => {
    const arm = rig.arms[i], s = arm.s; arm.sh.rotation.set(go('ax' + i, A[0]), go('ay' + i, A[2]) * s, go('az' + i, A[1]) * s, 'XZY'); arm.el.rotation.x = -Math.max(0, go('ae' + i, A[3]));
  });
  rig.hammer.rotation.x = 1.5 + go('wr', wrist);
  rig.cogs.forEach((c, i) => { c.rotation.x += dt * (p.attackT > 0 || p.state === 'slam' ? 22 : 0.6) * (i ? 1 : -1); });

  // face
  rig.blink -= dt; if (rig.blink < 0) rig.blink = 1.8 + Math.random() * 3.5;
  const lid = rig.blink < 0.13 ? 1 : 0, W = go('wide', wide), Mo = go('mood', mood), Op = Math.max(0, go('open', open));
  rig.eyes.forEach((e) => {
    e.up.rotation.x = lerp(-0.6 - W * 0.45 + Math.max(0, -Mo) * 0.32, 0.45, lid); e.low.rotation.x = Math.PI + lerp(0.72 + W * 0.2 - Math.max(0, Mo) * 0.25, 0.25, lid); e.up.rotation.z = Mo * 0.22 * e.s;
    e.ball.rotation.set(clamp(-S.ap * 0.3, -0.2, 0.2), clamp(S.aw * 0.45 + rig.lean * 0.5, -0.4, 0.4) - e.s * 0.2, 0); e.brow.position.y = 0.428 + W * 0.018 + Op * 0.008; e.brow.rotation.z = Math.PI / 2 - e.s * (0.18 + Mo * 0.4);
  });
  rig.mouth.scale.set(0.85 + Op * 0.35, 0.08 + Op * 0.75, 0.5); rig.mouth.visible = Op > 0.05; rig.smile.scale.y = 0.75 * (1 - Math.min(1, Op) * 0.3);

  // ears: pushed back by speed, up when falling, with a springy follow-through
  const lift = clamp(vel.y * 0.055, -0.9, 0.8);
  for (const e of rig.ears) {
    e.flick = Math.max(0, e.flick - dt * 4);
    const wx = -run * 0.38 - lift * 0.75 + Math.sin(t * 9 + e.s) * 0.05 * run - (p.attackT > 0 ? 0.35 : 0) + Math.sin(e.flick * 9) * e.flick * 0.4, wz = -rig.lean * 0.9 + clamp(dyaw * 0.03, -0.4, 0.4);
    const m = Math.max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < m; i++) { const k = dt / m; e.vx += ((wx - e.x) * 190 - e.vx * 9) * k; e.x += e.vx * k; e.vz += ((wz - e.z) * 190 - e.vz * 9) * k; e.z += e.vz * k; }
    bend(e);
  }
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  followTail(rig, inv, t, tailUp, tailWag, run, vel, dt); followScarf(rig, inv, t, vel, dt); drawArc(rig, inv, p);
}

// Bend an ear more and more towards its tip.
const ROWS = 48, tab = new Float32Array((ROWS + 1) * 4);
function bend(e) {
  if (Math.abs(e.x - (e.bx ?? 9)) + Math.abs(e.z - (e.bz ?? 9)) < 0.003) return;
  e.bx = e.x; e.bz = e.z;
  const ex = clamp(e.x, -1.6, 1.6), ez = clamp(e.z, -1, 1) * e.s;
  for (let j = 0; j <= ROWS; j++) { const k = Math.pow(j / ROWS, 1.5); tab[j * 4] = Math.cos(ex * k); tab[j * 4 + 1] = Math.sin(ex * k); tab[j * 4 + 2] = Math.cos(ez * k); tab[j * 4 + 3] = Math.sin(ez * k); }
  const P = e.geo.attributes.position, N = e.geo.attributes.normal, p = P.array, n = N.array, r = e.rest, rn = e.restN;
  for (let i = 0; i < p.length; i += 3) {
    // between two rows of the table, so that the skin stays smooth
    const x = r[i], y = r[i + 1], z = r[i + 2], u = clamp(y / 0.8, 0, 1) * ROWS, j = Math.min(ROWS - 1, u | 0), f = u - j, o = j * 4;
    const ca = tab[o] + (tab[o + 4] - tab[o]) * f, sa = tab[o + 1] + (tab[o + 5] - tab[o + 1]) * f, cb = tab[o + 2] + (tab[o + 6] - tab[o + 2]) * f, sb = tab[o + 3] + (tab[o + 7] - tab[o + 3]) * f, y1 = y * ca - z * sa;
    p[i] = x * cb - y1 * sb; p[i + 1] = x * sb + y1 * cb; p[i + 2] = y * sa + z * ca;
    const nx = rn[i], ny = rn[i + 1], nz = rn[i + 2], n1 = ny * ca - nz * sa; n[i] = nx * cb - n1 * sb; n[i + 1] = nx * sb + n1 * cb; n[i + 2] = ny * sa + nz * ca;
  }
  P.needsUpdate = true; N.needsUpdate = true;
}

const _a = V3(), _b = V3(), _c = V3();
function followTail(rig, inv, t, up, wag, run, vel, dt) {
  const T = rig.tail, ch = T.chain, want = []; let x = 0, y = -0.01, z = -0.12, a = -0.35 - up * 0.1;
  for (let i = 0; i < ch.n; i++) {
    want.push(rig.hips.localToWorld(V3(x, y, z)));
    const k = i / ch.n, w = Math.sin(t * (2.2 + run * 7) - k * 3.2) * wag * (0.3 + k); a += (k < 0.5 ? 0.27 : -0.2 + run * 0.1) * up * 0.85;
    x += Math.sin(w) * ch.seg; y += Math.sin(a) * ch.seg * Math.cos(w); z -= Math.cos(a) * ch.seg * Math.cos(w);
  }
  ch.step(want, dt);
  const P = T.g.attributes.position, pts = ch.p.map((q) => q.clone().applyMatrix4(inv)), curve = new THREE.CatmullRomCurve3(pts), side = V3(1, 0, 0);
  for (let r = 0; r < T.rows; r++) {
    const u = r / (T.rows - 1); curve.getPoint(u, _a); curve.getTangent(u, _b); _c.crossVectors(_b, side).normalize(); const s2 = V3().crossVectors(_c, _b).normalize(), w = T.rad(u);
    for (let i = 0; i < T.TS; i++) { const g = (i / T.TS) * 6.283, cs = Math.cos(g) * w, sn = Math.sin(g) * w; P.setXYZ(r * T.TS + i, _a.x + s2.x * cs + _c.x * sn, _a.y + s2.y * cs + _c.y * sn, _a.z + s2.z * cs + _c.z * sn); }
  }
  P.needsUpdate = true; T.g.computeVertexNormals();
}
function followScarf(rig, inv, t, vel, dt) {
  const sp = Math.min(1, Math.hypot(vel.x, vel.y * 0.7, vel.z) / 9);
  for (const s of rig.scarves) {
    const ch = s.chain, at = rig.torso.localToWorld(V3(-0.1 + s.i * 0.035, 0.45, 0.17)), back = rig.torso.localToWorld(V3(-0.27 - s.i * 0.03, 0.44, -0.08)), dir = V3(0, -1, 0.05).lerp(V3(-vel.x, -vel.y * 0.8, -vel.z).normalize(), sp * 0.92).normalize(), want = [at];
    for (let i = 1; i < ch.n; i++) { const q = (i === 1 && sp > 0.3 ? back.clone().sub(at).normalize() : dir).clone(); q.x += Math.sin(t * 9 - i * 0.9 + s.i * 2) * 0.28 * sp; q.y += Math.cos(t * 11 - i * 0.8 + s.i) * 0.3 * sp; want.push(want[i - 1].clone().addScaledVector(q.normalize(), ch.seg)); }
    ch.step(want, dt);
    // keep it outside the chest
    for (let i = 1; i < ch.n; i++) { const l = rig.torso.worldToLocal(ch.p[i].clone()); if (l.y > -0.1 && l.y < 0.5) { const d = Math.hypot(l.x / 0.25, l.z / 0.2); if (d < 1) { l.x /= d || 1; l.z /= d || 1; ch.p[i].copy(rig.torso.localToWorld(l)); } } }
    const P = s.g.attributes.position; for (let i = 0; i < ch.n; i++) { _a.copy(ch.p[i]).applyMatrix4(inv); const w = s.w * (0.8 + i / ch.n * 0.6), tw = 0.5 + i * 0.12; P.setXYZ(i * 2, _a.x - w * Math.cos(tw), _a.y, _a.z - w * Math.sin(tw)); P.setXYZ(i * 2 + 1, _a.x + w * Math.cos(tw), _a.y, _a.z + w * Math.sin(tw)); }
    P.needsUpdate = true; s.g.computeVertexNormals();
  }
}
function drawArc(rig, inv, p) {
  const A = rig.arc, smoothPts = (k) => new THREE.CatmullRomCurve3(A.pts.map((q) => q[k]), false, 'centripetal'), on = (p.attackT > 0.05 && p.attackT < 0.3) || (p.state === 'slam' && p.vel.y < -5);
  if (on) A.pts.unshift([rig.hammer.localToWorld(V3(0, 0.3, 0)), rig.hammer.localToWorld(V3(0, 0.68, 0))]); else A.pts.pop(), A.pts.pop();
  if (A.pts.length > 9) A.pts.length = 9;
  A.m.visible = A.pts.length > 2; if (!A.m.visible) return;
  const P = A.g.attributes.position, K = A.g.attributes.color, cv = [smoothPts(0), smoothPts(1)];
  for (let i = 0; i < A.n; i++) { const u = i / (A.n - 1), k = (1 - u) ** 1.6 * 0.85; for (const j of [0, 1]) { cv[j].getPoint(u, _a).applyMatrix4(inv); P.setXYZ(i * 2 + j, _a.x, _a.y, _a.z); const b = k * (j ? 1 : 0.15); K.setXYZ(i * 2 + j, b, b * 0.72, b * 0.3); } }
  P.needsUpdate = true; K.needsUpdate = true;
}
