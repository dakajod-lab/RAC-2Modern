// The characters and gameplay objects: Nilo, Dot, the ship, crates, nuts, the star gear,
// checkpoints, the goal portal and zip rings. All built from simple shapes.
import * as THREE from 'three';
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

// Nilo: a cheerful axolotl mechanic with frilly gills, goggles, an orange flight suit and a gear hammer.
export function makeHero() {
  const M = {
    skin: std(0xf7a9c4, { roughness: 0.5 }),
    skinLight: std(0xffd2e0, { roughness: 0.5 }),
    gill: std(0xe8457f, { roughness: 0.45 }),
    gillTip: std(0xff86b0, { roughness: 0.45, emissive: 0x4a0a20 }),
    suit: std(0xff8a2a, { roughness: 0.55 }),
    suitDark: std(0xd9611a, { roughness: 0.6 }),
    teal: std(0x1fb5a8, { roughness: 0.45 }),
    tealDark: std(0x157d76, { roughness: 0.5 }),
    belt: std(0x5a3a22, { roughness: 0.7 }),
    brass: std(0xe2b041, { roughness: 0.3, metalness: 0.8 }),
    steel: std(0xb9c6d2, { roughness: 0.25, metalness: 0.85 }),
    white: std(0xffffff, { roughness: 0.15 }),
    pupil: std(0x15121e, { roughness: 0.1 }),
    lens: std(0x7ee8ff, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.75, emissive: 0x0a3a44 }),
    sole: std(0xf1e6d0, { roughness: 0.8 }),
    blush: std(0xff6f9a, { roughness: 0.6, transparent: true, opacity: 0.55 }),
  };
  const root = new THREE.Group();
  const body = group(root, [0, 0.78, 0]);

  // Torso
  const torso = group(body, [0, 0, 0]);
  part(G.cap(0.27, 0.3), M.suit, [0, 0.3, 0], [0, 0, 0], [1, 1, 0.85], torso);
  part(G.cyl(0.29, 0.3, 0.14), M.suitDark, [0, 0.05, 0], [0, 0, 0], [1, 1, 0.85], torso);
  part(G.torus(0.27, 0.045), M.belt, [0, 0.07, 0], [Math.PI / 2, 0, 0], [1, 0.86, 1], torso);
  part(new THREE.BoxGeometry(0.12, 0.09, 0.04), M.brass, [0, 0.07, 0.24], [0, 0, 0], 1, torso);
  part(new THREE.BoxGeometry(0.1, 0.1, 0.08), M.belt, [0.2, 0.04, 0.14], [0, 0.5, 0], 1, torso);
  part(new THREE.BoxGeometry(0.1, 0.1, 0.08), M.belt, [-0.2, 0.04, 0.14], [0, -0.5, 0], 1, torso);
  // chest gear emblem
  const emblem = group(torso, [0.09, 0.38, 0.22]);
  part(G.cyl(0.07, 0.07, 0.03, 10), M.brass, [0, 0, 0], [Math.PI / 2, 0, 0], 1, emblem);
  part(G.cyl(0.03, 0.03, 0.035, 10), M.suitDark, [0, 0, 0.002], [Math.PI / 2, 0, 0], 1, emblem);
  // zipper stripe and collar
  part(new THREE.BoxGeometry(0.03, 0.34, 0.02), M.teal, [-0.05, 0.32, 0.225], [0.12, 0, 0], 1, torso);
  part(G.torus(0.17, 0.05), M.teal, [0, 0.56, 0], [Math.PI / 2, 0, 0], 1, torso);
  // backpack with a little antenna
  part(new THREE.BoxGeometry(0.34, 0.36, 0.16), M.tealDark, [0, 0.33, -0.25], [0, 0, 0], 1, torso);
  part(new THREE.BoxGeometry(0.26, 0.08, 0.04), M.brass, [0, 0.43, -0.34], [0, 0, 0], 1, torso);
  part(G.cyl(0.012, 0.012, 0.3), M.steel, [0.12, 0.62, -0.27], [0, 0, 0.1], 1, torso);
  part(G.sphereLo, std(0xff4d6d, { emissive: 0xff2040 }), [0.135, 0.78, -0.27], [0, 0, 0], 0.03, torso);

  // Head
  const head = group(body, [0, 0.66, 0.02]);
  const skull = part(G.sphere, M.skin, [0, 0.2, 0], [0, 0, 0], [0.4, 0.34, 0.36], head);
  part(G.sphere, M.skinLight, [0, 0.1, 0.17], [0, 0, 0], [0.3, 0.2, 0.22], head);
  // eyes
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = group(head, [0.15 * s, 0.24, 0.27]);
    part(G.sphere, M.white, [0, 0, 0], [0, 0, 0], [0.1, 0.11, 0.07], eye);
    part(G.sphere, M.pupil, [0.005 * s, -0.005, 0.045], [0, 0, 0], [0.062, 0.072, 0.04], eye);
    part(G.sphereLo, M.white, [0.02 * s + 0.01, 0.025, 0.075], [0, 0, 0], 0.018, eye);
    eye.rotation.y = 0.18 * s;
    eyes.push(eye);
    part(G.sphereLo, M.blush, [0.25 * s, 0.1, 0.24], [0, 0.6 * s, 0], [0.06, 0.035, 0.02], head);
  }
  // smile
  part(G.torus(0.07, 0.014, 16, Math.PI), M.pupil, [0, 0.1, 0.355], [0, 0, Math.PI], [1, 0.8, 1], head);
  // gills: three frilly stalks each side
  const gills = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const g = group(head, [0.34 * s, 0.3 - i * 0.1, -0.04]);
      g.rotation.set(0, 0, s * (-0.5 + i * 0.5) - s * 0.9);
      const stalk = group(g, [0, 0, 0]);
      part(G.cap(0.035, 0.18), M.gill, [0, 0.12, 0], [0, 0, 0], 1, stalk);
      for (let k = 0; k < 4; k++) part(G.sphereLo, M.gillTip, [0.03 * (k % 2 ? 1 : -1), 0.06 + k * 0.05, 0.01], [0, 0, 0], 0.035, stalk);
      gills.push({ g, base: g.rotation.z, s, i });
    }
  }
  // goggles on the forehead
  part(G.torus(0.36, 0.025, 32), M.belt, [0, 0.34, -0.02], [Math.PI / 2 - 0.35, 0, 0], [1.05, 1, 1], head);
  for (const s of [-1, 1]) {
    const gog = group(head, [0.11 * s, 0.43, 0.22]);
    gog.rotation.set(-0.75, 0.15 * s, 0);
    part(G.torus(0.075, 0.025), M.brass, [0, 0, 0], [0, 0, 0], 1, gog);
    part(G.cyl(0.07, 0.07, 0.02, 20), M.lens, [0, 0, 0], [Math.PI / 2, 0, 0], 1, gog);
  }

  // Arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = group(body, [0.31 * s, 0.5, 0]);
    part(G.sphereLo, M.teal, [0.02 * s, 0.02, 0], [0, 0, 0], [0.12, 0.09, 0.12], sh);
    part(new THREE.BoxGeometry(0.02, 0.2, 0.02), M.white, [0.075 * s, -0.13, 0], [0, 0, 0], 1, sh);
    part(G.cap(0.07, 0.16), M.suit, [0, -0.13, 0], [0, 0, 0], 1, sh);
    const el = group(sh, [0, -0.26, 0]);
    part(G.cap(0.065, 0.12), M.suitDark, [0, -0.08, 0], [0, 0, 0], 1, el);
    part(G.torus(0.065, 0.025), M.teal, [0, -0.17, 0], [Math.PI / 2, 0, 0], 1, el);
    const hand = group(el, [0, -0.23, 0]);
    part(G.sphereLo, M.teal, [0, 0, 0], [0, 0, 0], [0.085, 0.08, 0.085], hand);
    part(G.cap(0.03, 0.05), M.teal, [-0.05 * s, 0.01, 0.05], [0.6, 0, 0.6 * s], 1, hand);
    arms.push({ sh, el, hand, s });
  }
  // Gear hammer in the right hand
  const hammer = group(arms[1].hand, [0, -0.02, 0.02]);
  hammer.rotation.set(2.35, 0, -0.15);
  part(G.cyl(0.025, 0.03, 0.62, 10), M.belt, [0, 0.22, 0], [0, 0, 0], 1, hammer);
  part(G.cyl(0.04, 0.04, 0.08, 10), M.teal, [0, -0.06, 0], [0, 0, 0], 1, hammer);
  const hh = group(hammer, [0, 0.55, 0]);
  part(G.cyl(0.11, 0.11, 0.32, 16), M.steel, [0, 0, 0], [0, 0, Math.PI / 2], 1, hh);
  for (const x of [-0.17, 0.17]) {
    const gear = group(hh, [x, 0, 0]);
    part(G.cyl(0.13, 0.13, 0.04, 16), M.brass, [0, 0, 0], [0, 0, Math.PI / 2], 1, gear);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      part(new THREE.BoxGeometry(0.04, 0.05, 0.05), M.brass, [0, Math.cos(a) * 0.15, Math.sin(a) * 0.15], [a, 0, 0], 1, gear);
    }
  }
  part(G.torus(0.112, 0.02), M.teal, [0, 0, 0], [0, Math.PI / 2, 0], 1, hh);

  // Legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = group(body, [0.13 * s, 0.0, 0]);
    part(G.cap(0.09, 0.16), M.suit, [0, -0.15, 0], [0, 0, 0], 1, hip);
    const knee = group(hip, [0, -0.32, 0]);
    part(G.sphereLo, M.teal, [0, 0, 0.05], [0, 0, 0], [0.085, 0.07, 0.06], knee);
    part(G.cap(0.08, 0.12), M.suitDark, [0, -0.1, 0], [0, 0, 0], 1, knee);
    const foot = group(knee, [0, -0.28, 0.02]);
    part(new THREE.CapsuleGeometry(0.1, 0.14, 4, 10), M.teal, [0, 0.03, 0.05], [Math.PI / 2, 0, 0], [1, 1, 0.8], foot);
    part(new THREE.BoxGeometry(0.2, 0.05, 0.32), M.sole, [0, -0.04, 0.05], [0, 0, 0], 1, foot);
    part(G.torus(0.09, 0.025), M.tealDark, [0, 0.12, 0], [Math.PI / 2, 0, 0], 1, foot);
    legs.push({ hip, knee, foot, s });
  }

  // Tail with a fin
  const tail = [];
  let parent = group(body, [0, 0.1, -0.22]);
  for (let i = 0; i < 4; i++) {
    const seg = group(parent, i ? [0, 0, -0.16] : [0, 0, 0]);
    const r = 0.11 - i * 0.022;
    part(G.sphere, M.skin, [0, 0, -0.06], [0, 0, 0], [r, r * 1.1, 0.12], seg);
    part(G.sphere, M.skinLight, [0, r * 0.9, -0.06], [0, 0, 0], [0.02, r * 0.8, 0.12], seg);
    tail.push(seg); parent = seg;
  }

  const rig = { root, body, torso, head, eyes, gills, arms, legs, tail, hammer, skull, t: 0, blink: 2, runPhase: 0 };
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return rig;
}

// Pose the hero for this frame.
export function animateHero(rig, p, dt) {
  rig.t += dt;
  const t = rig.t;
  const speed = Math.hypot(p.vel.x, p.vel.z);
  const run = p.grounded ? Math.min(1, speed / 9) : 0;
  rig.runPhase += dt * (5 + speed * 1.15) * (p.grounded ? 1 : 0.3);
  const ph = rig.runPhase;
  const k = 1 - Math.exp(-dt * 18);
  const set = (obj, x, y, z) => { obj.rotation.x = lerp(obj.rotation.x, x, k); obj.rotation.y = lerp(obj.rotation.y, y, k); obj.rotation.z = lerp(obj.rotation.z, z, k); };

  let bodyY = 0.78, bodyX = 0, bodyZ = 0;
  let L = [0, 0], K = [0, 0], A = [[0, 0, 0.1], [0, 0, -0.1]], E = [0, 0];
  let headX = 0, tailAmp = 0.25;

  if (p.state === 'rail') {
    bodyY = 0.66; bodyX = 0.15;
    L = [-0.5, 0.5]; K = [0.8, 0.8];
    A = [[0, 0, 1.2], [0, 0, -1.2]]; E = [-0.3, -0.3];
    bodyZ = Math.sin(t * 6) * 0.08;
  } else if (p.state === 'zip') {
    bodyX = -0.2; L = [0.3, -0.2]; K = [0.6, 0.3];
    A = [[-2.8, 0, 0.2], [0.3, 0, -0.4]]; E = [-0.2, -0.6];
  } else if (p.state === 'slam') {
    bodyX = 0.5; L = [-0.9, -0.9]; K = [1.4, 1.4];
    A = [[-2.6, 0, 0.3], [-2.6, 0, -0.3]]; E = [0, 0];
  } else if (!p.grounded) {
    if (p.gliding) {
      bodyY = 0.74; L = [0.2, -0.1]; K = [0.5, 0.3];
      A = [[-2.9, 0, 0.25], [-0.2, 0, -0.5]]; E = [-0.3, -0.5];
      bodyZ = Math.sin(t * 3) * 0.06;
    } else {
      const up = p.vel.y > 0;
      L = up ? [-0.9, 0.3] : [-0.4, 0.2]; K = up ? [1.3, 0.4] : [0.7, 0.6];
      A = [[-1.2, 0, 0.5], [0.4, 0, -0.6]]; E = [-0.6, -0.8];
    }
  } else if (run > 0.05) {
    const sw = Math.sin(ph);
    L = [sw * 0.95 * run, -sw * 0.95 * run];
    K = [Math.max(0, -Math.cos(ph)) * 1.3 * run + 0.15, Math.max(0, Math.cos(ph)) * 1.3 * run + 0.15];
    A = [[-sw * 0.9 * run, 0, 0.15], [sw * 0.9 * run, 0, -0.15]]; E = [-0.6 * run - 0.2, -0.6 * run - 0.2];
    bodyY = 0.78 + Math.abs(Math.cos(ph)) * 0.07 * run - 0.02;
    bodyX = 0.18 * run; bodyZ = Math.sin(ph) * 0.05 * run;
    tailAmp = 0.4;
  } else {
    bodyY = 0.78 + Math.sin(t * 2) * 0.012;
    A = [[0.05, 0, 0.12 + Math.sin(t * 2) * 0.03], [0.1, 0, -0.18]]; E = [-0.15, -0.4];
    headX = Math.sin(t * 0.7) * 0.05;
  }

  // Swinging the hammer overrides the right arm.
  if (p.attackT > 0) {
    const a = 1 - p.attackT / 0.32;
    const c = p.combo || 1;
    if (c === 1) A[1] = [-1.8 + a * 3.2, 0, -0.4 - a * 0.4];
    else if (c === 2) A[1] = [-0.6, -1.4 + a * 2.8, -1.4];
    else A[1] = [-3.0 + a * 4.0, 0, -0.1];
    E[1] = -0.3;
    bodyX += 0.15;
  }

  rig.body.position.y = lerp(rig.body.position.y, bodyY, k);
  set(rig.body, bodyX, 0, bodyZ);
  if (p.flipT > 0) rig.body.rotation.x = bodyX + (1 - p.flipT / 0.45) * Math.PI * 2;
  for (let i = 0; i < 2; i++) {
    set(rig.legs[i].hip, -L[i], 0, 0);
    set(rig.legs[i].knee, K[i], 0, 0);
    set(rig.legs[i].foot, -K[i] * 0.4 + L[i] * 0.3, 0, 0);
    set(rig.arms[i].sh, A[i][0], A[i][1], A[i][2]);
    set(rig.arms[i].el, E[i], 0, 0);
  }
  set(rig.head, headX - bodyX * 0.5, 0, 0);
  rig.tail.forEach((seg, i) => { seg.rotation.y = Math.sin(t * 3 + i * 0.7) * tailAmp * (0.5 + i * 0.25); seg.rotation.x = -0.1 - (p.grounded ? 0 : 0.2); });
  rig.gills.forEach((g) => { g.g.rotation.z = g.base + Math.sin(t * 4 + g.i) * 0.08 * g.s + (p.grounded ? 0 : g.s * 0.25); });
  rig.blink -= dt;
  const eyeY = rig.blink < 0.12 ? 0.1 : 1;
  if (rig.blink < 0) rig.blink = 2 + Math.random() * 3;
  rig.eyes.forEach((e) => { e.scale.y = eyeY; });
}

// Dot: a small floating robot with one big lens eye. Holds Nilo's hand when gliding.
export function makeDot() {
  const root = new THREE.Group();
  const shell = std(0xf4f7fb, { roughness: 0.3 });
  const teal = std(0x22c4b4, { roughness: 0.35 });
  const dark = std(0x1c2433, { roughness: 0.2, metalness: 0.4 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x7ffcff });
  const orange = std(0xff8a2a, { roughness: 0.4 });
  const body = group(root);
  part(G.sphere, shell, [0, 0, 0], [0, 0, 0], [0.22, 0.2, 0.22], body);
  part(G.torus(0.215, 0.03, 32), teal, [0, -0.02, 0], [Math.PI / 2, 0, 0], 1, body);
  part(G.sphere, dark, [0, 0.02, 0.15], [0, 0, 0], [0.12, 0.12, 0.08], body);
  const iris = part(G.sphereLo, glow, [0, 0.02, 0.215], [0, 0, 0], [0.06, 0.06, 0.02], body);
  part(G.sphereLo, dark, [0, 0.02, 0.232], [0, 0, 0], [0.025, 0.025, 0.01], body);
  part(G.torus(0.115, 0.018), orange, [0, 0.02, 0.17], [0, 0, 0], 1, body);
  part(G.cyl(0.01, 0.01, 0.16, 6), dark, [0, 0.26, 0], [0, 0, 0], 1, body);
  const tip = part(G.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffd23c }), [0, 0.35, 0], [0, 0, 0], 0.035, body);
  for (const s of [-1, 1]) {
    const th = group(body, [0.22 * s, -0.04, -0.02]);
    part(G.cyl(0.05, 0.06, 0.12, 12), teal, [0, 0, 0], [0, 0, Math.PI / 2], 1, th);
    part(G.cyl(0.035, 0.035, 0.02, 12), glow, [0.065 * s, 0, 0], [0, 0, Math.PI / 2], 1, th);
  }
  const jet = part(new THREE.ConeGeometry(0.06, 0.25, 10), new THREE.MeshBasicMaterial({ color: 0x7ffcff, transparent: true, opacity: 0.5 }), [0, -0.3, 0], [Math.PI, 0, 0], 1, body);
  // Propeller for gliding
  const prop = group(body, [0, 0.3, 0]);
  for (let i = 0; i < 3; i++) part(new THREE.BoxGeometry(0.5, 0.012, 0.07), orange, [0, 0, 0], [0, (i * Math.PI * 2) / 3, 0.08], 1, prop);
  prop.scale.setScalar(0.01);
  return { root, body, iris, tip, jet, prop, t: 0, pos: new THREE.Vector3(), look: 0 };
}

export function animateDot(dot, hero, p, dt, cameraPos) {
  dot.t += dt;
  const t = dot.t;
  const gl = p.gliding || p.state === 'zip';
  const side = new THREE.Vector3(-Math.cos(p.yaw), 0, Math.sin(p.yaw));
  const target = gl
    ? p.pos.clone().add(new THREE.Vector3(0, 2.35, 0))
    : p.pos.clone().addScaledVector(side, 0.75).add(new THREE.Vector3(Math.sin(p.yaw) * -0.25, 1.65 + Math.sin(t * 2.2) * 0.08, Math.cos(p.yaw) * -0.25));
  if (dot.pos.lengthSq() === 0 || dot.pos.distanceTo(target) > 12) dot.pos.copy(target);
  dot.pos.lerp(target, 1 - Math.exp(-dt * (gl ? 20 : 7)));
  dot.root.position.copy(dot.pos);
  dot.root.rotation.y = p.yaw;
  dot.body.rotation.z = Math.sin(t * 1.7) * 0.12;
  dot.body.rotation.x = -Math.min(0.5, Math.hypot(p.vel.x, p.vel.z) * 0.04);
  const ps = gl ? 1 : 0.01;
  dot.prop.scale.setScalar(lerp(dot.prop.scale.x, ps, 1 - Math.exp(-dt * 12)));
  dot.prop.rotation.y += dt * 30;
  dot.tip.visible = Math.sin(t * 5) > -0.3;
  dot.jet.scale.y = 0.7 + Math.sin(t * 30) * 0.2;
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
  const light = new THREE.PointLight(0x66ffcc, 0, 8, 2);
  light.position.set(0, 2.4, 0); root.add(light);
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
  const light = new THREE.PointLight(0x88eeff, 8, 14, 2); light.position.set(0, 3, 0); root.add(light);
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
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x3a4556, metalness: 0.6, roughness: 0.4 });
  const n = Math.floor(rail.length / 3);
  for (let i = 0; i <= n; i++) {
    const tt = i / Math.max(1, n);
    const p = rail.curve.getPointAt(tt), tan = rail.curve.getTangentAt(tt);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.22), tieMat);
    tie.position.copy(p).add(new THREE.Vector3(0, -0.16, 0));
    tie.rotation.y = Math.atan2(tan.x, tan.z);
    root.add(tie);
  }
  return root;
}
