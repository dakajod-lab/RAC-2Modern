// The characters and gameplay objects: Nilo, Dot, the ship, crates, nuts, the star gear,
// checkpoints, the goal portal and zip rings. All built from simple shapes.
import * as THREE from 'three';
import { seeThrough } from './batch.js';
import { lerp } from './util.js';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';

// A soft light around the edges of characters and pickups, so they stand out from the scenery.
export function rim(m, color = 0xffffff, strength = 0.4) {
  const c = new THREE.Color(color);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
        gl_FragColor.rgb += vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) * rimF * ${strength.toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => 'rim' + color + strength;
  return m;
}
const std = (color, o = {}) => rim(new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }), 0xfff4e8, 0.32);

function part(geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos); m.rotation.set(...rot);
  if (typeof scale === 'number') m.scale.setScalar(scale); else m.scale.set(...scale);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const group = (parent, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); if (parent) parent.add(g); return g; };

const G = {
  sphere: new THREE.SphereGeometry(1, 28, 20),
  sphereLo: new THREE.SphereGeometry(1, 14, 10),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14),
  cyl: (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s),
  torus: (r, t, s = 24, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, s, a),
};

// Dot: a little lantern robot with an umbrella for a hat. The umbrella is folded most of the time,
// and opens when Nilo hangs on to the handle and glides.
export function makeDot() {
  const root = new THREE.Group(), body = group(root);
  const shell = std(0xf6ead2, { roughness: 0.35 }), petrol = std(0x1f5e68, { roughness: 0.4, metalness: 0.2 }), brass = std(0xe8b54a, { roughness: 0.28, metalness: 0.85 }), dark = std(0x14202a, { roughness: 0.12, metalness: 0.3 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd98a }), eye = new THREE.MeshBasicMaterial({ color: 0x9ffcf0 });
  // a pear-shaped body, turned on a lathe
  const pts = [[0, -0.23], [0.07, -0.225], [0.1, -0.2], [0.17, -0.13], [0.205, -0.04], [0.2, 0.05], [0.165, 0.13], [0.11, 0.18], [0.0, 0.19]].map(([x, y]) => new THREE.Vector2(x, y));
  part(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(28), 28), shell, [0, 0, 0], [0, 0, 0], 1, body);
  part(G.torus(0.2, 0.018, 32), brass, [0, 0.055, 0], [Math.PI / 2, 0, 0], 1, body);
  part(G.torus(0.178, 0.02, 32), petrol, [0, -0.125, 0], [Math.PI / 2, 0, 0], 1, body);
  part(G.cyl(0.075, 0.06, 0.05, 18), petrol, [0, -0.24, 0], [0, 0, 0], 1, body);
  const jet = part(G.sphereLo, glow, [0, -0.265, 0], [0, 0, 0], [0.05, 0.035, 0.05], body);
  // one big round eye with a lid
  part(G.sphere, dark, [0, -0.02, 0.135], [0, 0, 0], [0.125, 0.118, 0.085], body);
  part(G.torus(0.12, 0.017, 28), brass, [0, -0.02, 0.15], [0, 0, 0], 1, body);
  const iris = part(G.torus(0.045, 0.017, 22), eye, [0, -0.02, 0.215], [0, 0, 0], [1, 1, 0.5], body);
  part(G.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffffff }), [-0.04, 0.035, 0.208], [0, 0, 0], [0.02, 0.026, 0.01], body);
  const lid = part(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), petrol, [0, -0.02, 0.135], [-0.5, 0, 0], [0.133, 0.126, 0.095], body);
  // stubby arms with mitts
  const arms = [-1, 1].map((s) => { const a = group(body, [0.195 * s, -0.05, 0.02]); part(G.cap(0.021, 0.08), petrol, [0.03 * s, -0.05, 0], [0, 0, 0.5 * s], 1, a); part(G.sphereLo, shell, [0.06 * s, -0.115, 0.01], [0, 0, 0], [0.042, 0.047, 0.042], a); return a; });
  // the umbrella: eight panels in two colours with a scalloped edge
  const top = group(body, [0, 0.16, 0]), R = 14, n = 8 * 4, pos = [], col = [], idx = [], c1 = new THREE.Color(0xf2735a), c2 = new THREE.Color(0xf6ead2);
  for (let k = 0; k < 8; k++) for (let r = 0; r <= R; r++) for (let i = 0; i <= 4; i++) {
    const a = ((k * 4 + i) / n) * Math.PI * 2, t = r / R, sag = Math.sin((i / 4) * Math.PI), rr = Math.sin(t * 1.5) * (1 - sag * 0.05 * t), c = k % 2 ? c2 : c1;
    pos.push(Math.cos(a) * rr, Math.cos(t * 1.5) - sag * t * t * 0.1 * -1, Math.sin(a) * rr); col.push(c.r, c.g, c.b);
    if (r < R && i < 4) { const o = k * (R + 1) * 5 + r * 5 + i; idx.push(o, o + 1, o + 5, o + 1, o + 6, o + 5); }
  }
  const ug = new THREE.BufferGeometry(); ug.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ug.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); ug.setIndex(idx); ug.computeVertexNormals();
  const canopy = part(ug, rim(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), 0xfff4e8, 0.3), [0, 0, 0], [0, 0, 0], 1, top);
  for (let k = 0; k < 8; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 10, 1.5), brass); rib.rotation.set(0, (k / 8) * Math.PI * 2, 0); const h = group(canopy); h.rotation.y = -(k / 8) * Math.PI * 2; rib.rotation.set(0, 0, 0.07); h.add(rib); }
  const knob = part(G.sphereLo, brass, [0, 0.3, 0], [0, 0, 0], 0.03, top), tip = part(G.sphereLo, glow, [0, 0.36, 0], [0, 0, 0], 0.024, top);
  // the handle Nilo holds
  const handle = group(body, [0, -0.25, 0]);
  part(G.cyl(0.014, 0.014, 1, 8), brass, [0, -0.5, 0], [0, 0, 0], 1, handle);
  const grip = part(G.cap(0.026, 0.2), petrol, [0, -1, 0], [0, 0, Math.PI / 2], 1, body);
  return { root, body, iris, lid, arms, canopy, knob, tip, jet, handle, grip, t: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), open: 0, openV: 0, blink: 2 };
}

const _hand = new THREE.Vector3();
export function animateDot(dot, hero, p, dt) {
  dot.t += dt;
  const t = dot.t, gl = p.gliding || p.state === 'zip';
  const side = new THREE.Vector3(-Math.cos(p.yaw), 0, Math.sin(p.yaw)), target = p.pos.clone();
  hero.arms[0].hand.getWorldPosition(_hand);
  if (p.gliding) target.copy(_hand).add(new THREE.Vector3(0, 0.62, 0)); // right above the hand that holds on
  else target.addScaledVector(side, 0.85).add(new THREE.Vector3(Math.sin(p.yaw) * -0.35, 1.55 + Math.sin(t * 2.2) * 0.09, Math.cos(p.yaw) * -0.35));
  if (dot.pos.lengthSq() === 0 || dot.pos.distanceTo(target) > 12) dot.pos.copy(target);
  const before = dot.pos.clone();
  dot.pos.lerp(target, 1 - Math.exp(-dt * (p.gliding ? 28 : 7))); if (p.gliding && dot.open > 0.5) dot.pos.lerp(target, 0.6);
  if (dt > 0) dot.vel.lerp(dot.pos.clone().sub(before).divideScalar(dt), 1 - Math.exp(-dt * 8));
  dot.root.position.copy(dot.pos); dot.root.rotation.y = p.yaw;
  // open with a snap that overshoots
  const h = Math.min(dt, 0.033); dot.openV += (((p.gliding ? 1 : 0) - dot.open) * 260 - dot.openV * 17) * h; dot.open += dot.openV * h;
  const o = Math.max(0, dot.open), r = lerp(0.225, 0.95, o);
  dot.canopy.scale.set(r, lerp(0.25, 0.34, Math.min(1, o)) + Math.sin(t * 13) * 0.012 * o, r); dot.canopy.position.y = lerp(-0.06, 0.02, o); dot.canopy.rotation.y = o * 2.2 + t * 0.5 * o;
  dot.knob.position.y = dot.canopy.position.y + dot.canopy.scale.y + 0.01; dot.tip.position.y = dot.knob.position.y + 0.05;
  const len = Math.max(0.02, 0.32 * Math.min(1.1, o)); dot.handle.scale.y = len; dot.grip.position.y = -0.25 - len; dot.handle.visible = dot.grip.visible = o > 0.05;
  const fw = dot.vel.x * Math.sin(p.yaw) + dot.vel.z * Math.cos(p.yaw), sd = dot.vel.x * side.x + dot.vel.z * side.z;
  dot.body.rotation.set(Math.max(-0.5, Math.min(0.5, fw * 0.045 * (gl ? 0.5 : 1))), 0, Math.max(-0.5, Math.min(0.5, sd * 0.06)) + Math.sin(t * 1.7) * 0.08);
  dot.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (0.25 + Math.sin(t * 3 + i) * 0.15 + o * 1.7 + (p.attackT > 0 ? 1.4 : 0)); });
  dot.blink -= dt; if (dot.blink < 0) dot.blink = 2 + Math.random() * 3;
  dot.lid.rotation.x = dot.blink < 0.13 ? 0.9 : -0.55 - o * 0.3 - (p.vel.y < -12 ? 0.4 : 0);
  dot.iris.scale.setScalar(1 + (p.vel.y < -12 ? 0.35 : 0) + Math.sin(t * 2) * 0.04);
  dot.jet.scale.y = 0.03 + Math.abs(Math.sin(t * 9)) * 0.025; dot.tip.visible = Math.sin(t * 5) > -0.3;
}

// The hero's ship, standing on the landing pad at the start of each planet.
export function makeShip() {
  const root = new THREE.Group();
  const cream = std(0xf3ead8, { roughness: 0.35, metalness: 0.15 });
  const teal = std(0x1f9e94, { roughness: 0.35, metalness: 0.2 });
  const orange = std(0xff7a1f, { roughness: 0.4 });
  const glass = std(0x8ff3ff, { roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.7, emissive: 0x0b3540 });
  const dark = std(0x2a3340, { roughness: 0.4, metalness: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x8cf6ff });
  const body = group(root, [0, 2.1, 0]);
  part(G.cap(1.0, 3.6), cream, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.82], body);
  part(G.cyl(1.02, 1.02, 0.3, 24), orange, [0, 0, 0.8], [Math.PI / 2, 0, 0], [1, 0.84, 1], body);
  part(G.cyl(1.02, 1.02, 0.18, 24), teal, [0, 0, -0.6], [Math.PI / 2, 0, 0], [1, 0.84, 1], body);
  part(G.sphere, glass, [0, 0.55, 1.3], [0, 0, 0], [0.7, 0.55, 1.1], body);
  part(G.torus(0.72, 0.06, 28), dark, [0, 0.5, 1.3], [Math.PI / 2 - 0.25, 0, 0], [1, 1.5, 1], body);
  for (const s of [-1, 1]) {
    const wing = group(body, [1.6 * s, -0.25, -0.4]);
    part(new THREE.BoxGeometry(2.6, 0.18, 1.8), teal, [0, 0, 0], [0, 0.35 * s, -0.12 * s], 1, wing);
    part(new THREE.BoxGeometry(2.7, 0.2, 0.25), orange, [0, 0.01, 0.75], [0, 0.35 * s, -0.12 * s], 1, wing);
    part(G.cyl(0.32, 0.38, 1.6, 16), dark, [1.2 * s, 0.05, -0.5], [Math.PI / 2, 0, 0], 1, wing);
    part(G.cyl(0.26, 0.26, 0.05, 16), glow, [1.2 * s, 0.05, -1.32], [Math.PI / 2, 0, 0], 1, wing);
    part(G.cyl(0.07, 0.07, 1.4, 8), dark, [0.6 * s, -1.0, 0.2], [0, 0, 0.2 * s], 1, body);
    part(G.cyl(0.25, 0.3, 0.12, 12), dark, [0.75 * s, -1.68, 0.2], [0, 0, 0], 1, body);
  }
  part(G.cyl(0.07, 0.07, 1.4, 8), dark, [0, -1.0, 1.6], [0.25, 0, 0], 1, body);
  part(G.cyl(0.25, 0.3, 0.12, 12), dark, [0, -1.68, 1.75], [0, 0, 0], 1, body);
  const fin = group(body, [0, 0.9, -1.9]);
  part(new THREE.BoxGeometry(0.16, 1.4, 1.3), orange, [0, 0, 0], [-0.4, 0, 0], 1, fin);
  part(G.cyl(0.5, 0.65, 0.6, 20), dark, [0, 0, -2.4], [Math.PI / 2, 0, 0], 1, body);
  const exhaust = part(G.cyl(0.42, 0.42, 0.05, 20), glow, [0, 0, -2.72], [Math.PI / 2, 0, 0], 1, body);
  return { root, exhaust };
}

// Crates
const crateGeo = new RoundedBoxGeometry(1, 1, 1, 1, 0.06);
export function makeCrateMesh(kind, tex) {
  const map = tex[kind];
  const mat = new THREE.MeshStandardMaterial({
    map, roughness: kind === 'wood' ? 0.75 : 0.4, metalness: kind === 'metal' ? 0.55 : kind === 'gold' ? 0.7 : 0,
    emissive: kind === 'gold' ? 0x3a2400 : 0x000000,
  });
  rim(mat, 0xfff0d8, 0.25);
  const m = new THREE.Mesh(crateGeo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// A hex nut, the money of the galaxy.
const nutGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.2, Math.sin(a) * 0.2); }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.085, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  g.center();
  return g;
})();
export const nutMats = {
  silver: rim(new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.9, roughness: 0.25, emissive: 0x222222 }), 0xffffff, 0.6),
  gold: rim(new THREE.MeshStandardMaterial({ color: 0xffc845, metalness: 0.9, roughness: 0.25, emissive: 0x332200 }), 0xfff0a0, 0.6),
};
export function makeNut(gold) {
  const m = new THREE.Mesh(nutGeo, gold ? nutMats.gold : nutMats.silver);
  m.castShadow = true;
  return m;
}

// The star gear: one is hidden on every planet.
export function makeStarGear() {
  const root = new THREE.Group();
  const s = new THREE.Shape();
  const teeth = 12;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? 0.62 : 0.78;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a0) * r, Math.sin(a0) * r);
    s.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  const star = new THREE.Path();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.16 : 0.38; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.holes.push(star);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  g.center();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: 1, roughness: 0.18, emissive: 0x664400 });
  const gear = new THREE.Mesh(g, mat); gear.castShadow = true;
  root.add(gear);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.6 }));
  root.add(halo);
  return { root, gear, halo };
}

export function makeCheckpoint() {
  const root = new THREE.Group();
  const dark = std(0x34404f, { metalness: 0.6, roughness: 0.4 });
  part(G.cyl(0.5, 0.65, 0.25, 16), dark, [0, 0.12, 0], [0, 0, 0], 1, root);
  part(G.cyl(0.08, 0.1, 2.0, 10), dark, [0, 1.2, 0], [0, 0, 0], 1, root);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0x222222, roughness: 0.3 });
  const lamp = part(G.sphere, lampMat, [0, 2.35, 0], [0, 0, 0], 0.28, root);
  part(G.torus(0.3, 0.04, 20), std(0xe2b041, { metalness: 0.8, roughness: 0.3 }), [0, 2.35, 0], [Math.PI / 2, 0, 0], 1, root);
  // a halo instead of a real light: real lights cost on every pixel of the whole planet
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), new THREE.MeshBasicMaterial({ color: 0x40c890, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  light.position.set(0, 2.35, 0); light.visible = false; root.add(light);
  return { root, lampMat, light, active: false };
}

export function makeGoal(tex) {
  const root = new THREE.Group();
  const brass = std(0xe2b041, { metalness: 0.85, roughness: 0.25 });
  const dark = std(0x2b3442, { metalness: 0.6, roughness: 0.35 });
  part(G.cyl(2.6, 2.9, 0.4, 32), dark, [0, 0.2, 0], [0, 0, 0], 1, root);
  part(G.torus(2.5, 0.12, 48), new THREE.MeshBasicMaterial({ color: 0x7ff4ff }), [0, 0.42, 0], [Math.PI / 2, 0, 0], 1, root);
  const ring = group(root, [0, 3.2, 0]);
  part(G.torus(2.2, 0.28, 48), brass, [0, 0, 0], [0, 0, 0], 1, ring);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    part(new THREE.BoxGeometry(0.4, 0.5, 0.7), dark, [Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0], [0, 0, a], 1, ring);
  }
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), new THREE.MeshBasicMaterial({ map: tex.portal, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xaaf6ff }));
  ring.add(swirl);
  for (const s of [-1, 1]) part(G.cyl(0.25, 0.35, 1.6, 12), dark, [2.3 * s, 0.9, 0], [0, 0, 0], 1, root);
  return { root, ring, swirl };
}

export function makeRing() {
  const root = new THREE.Group();
  const brass = std(0xe2b041, { metalness: 0.85, roughness: 0.25 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x6ff7ff });
  part(G.torus(0.7, 0.12, 32), brass, [0, 0, 0], [0, 0, 0], 1, root);
  const inner = part(G.torus(0.5, 0.05, 32), glowMat, [0, 0, 0], [0, 0, 0], 1, root);
  part(G.sphere, std(0x2b3442, { metalness: 0.6, roughness: 0.3 }), [0, 0.85, 0], [0, 0, 0], 0.18, root);
  return { root, inner, glowMat };
}

// A rail as a tube with ties under it.
export function makeRailMesh(rail, color = 0xd8e2ec, glowColor = 0x66e8ff) {
  const root = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.TubeGeometry(rail.curve, Math.ceil(rail.length * 2), glowColor === null ? 0.13 : 0.09, 8, false),
    new THREE.MeshStandardMaterial({ color, metalness: glowColor === null ? 0.2 : 0.9, roughness: glowColor === null ? 0.35 : 0.2 }));
  tube.castShadow = true; root.add(tube);
  const glow = new THREE.Mesh(new THREE.TubeGeometry(rail.curve, Math.ceil(rail.length * 2), 0.035, 6, false),
    glowColor === null ? new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.5 }) : new THREE.MeshBasicMaterial({ color: glowColor }));
  glow.position.y = glowColor === null ? -0.2 : -0.09; root.add(glow);
  const n = Math.floor(rail.length / 3), ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.1, 0.22), new THREE.MeshStandardMaterial({ color: 0x3a4556, metalness: 0.6, roughness: 0.4 }), n + 1), M = new THREE.Matrix4();
  for (let i = 0; i <= n; i++) {
    const tt = i / Math.max(1, n), p = rail.curve.getPointAt(tt), tan = rail.curve.getTangentAt(tt);
    ties.setMatrixAt(i, M.makeRotationY(Math.atan2(tan.x, tan.z)).setPosition(p.x, p.y - 0.16, p.z));
  }
  root.add(ties);
  root.traverse((o) => { if (o.isMesh) seeThrough(o.material); });
  return root;
}
