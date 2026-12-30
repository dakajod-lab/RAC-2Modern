// Nilo's five weapons: how they look, what they fire and what happens then. The wheel that picks one is
// in wheel.js. Ammunition comes back by itself after a short pause, so there is nothing to run out of.
//   Skrällan       a wide blast, close up
//   Dundraren      a bomb in an arc
//   Nitspruten     rivets, very fast
//   Platsbytaren   Nilo and the enemy change places
//   Bubblaren      a bubble that lifts an enemy, or that Nilo can bounce on
import * as THREE from 'three';
import { fwd, clamp, angleDiff } from './util.js';
import { roundBox } from './props.js';

export const WEAPONS = [
  { id: 'skrallan', name: 'Skrällan', what: 'Hagel i en bred kon. Starkast på nära håll.', ammo: 8, rate: 0.62, range: 9.5, color: 0xff7a4a, refill: 7 },
  { id: 'nitspruten', name: 'Nitspruten', what: 'Håll in så sprutar den nitar.', ammo: 60, rate: 0.085, range: 24, color: 0xffc845, refill: 6, auto: true },
  { id: 'bytaren', name: 'Platsbytaren', what: 'Du och fienden byter plats. Prova över ett stup!', ammo: 3, rate: 0.7, range: 28, color: 0xc58aff, refill: 9, foes: true },
  { id: 'bubblaren', name: 'Bubblaren', what: 'Fienden svävar i en bubbla. Tomma bubblor kan du studsa på.', ammo: 4, rate: 0.5, range: 15, color: 0x7fe8f4, refill: 9, foes: true },
  { id: 'dundraren', name: 'Dundraren', what: 'En bomb i en båge. Tar allt i närheten.', ammo: 5, rate: 0.8, range: 19, color: 0x4fd0a8, refill: 10 },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Z = V(0, 0, 1);

// ---------- models: the grip at the origin, the barrel along +z ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.15, ...o });
const BRASS = () => M(0xe0ac4c, { metalness: 0.85, roughness: 0.25 }), DARK = () => M(0x2b303c, { metalness: 0.5 }), GLOW = (c, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = true; g.add(q); return q; };
const pipe = (r0, r1, l, n = 20) => new THREE.CylinderGeometry(r1, r0, l, n).rotateX(Math.PI / 2);
const lathe = (pts, n = 26) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(pts.length * 5), n).rotateX(Math.PI / 2);
const grip = (g, c) => { put(g, roundBox(0.075, 0.2, 0.1, 0.03), M(c, { roughness: 0.6 }), 0, -0.02, -0.01, 0.2); put(g, new THREE.TorusGeometry(0.05, 0.012, 6, 16), BRASS(), 0, 0.04, 0.09, 0, Math.PI / 2); };
const MODELS = {
  // three horns bundled together
  skrallan(g) {
    grip(g, 0x7a3a2c); put(g, roundBox(0.17, 0.17, 0.34, 0.05), M(0xf0603c), 0, 0.13, 0.04); put(g, roundBox(0.1, 0.13, 0.22, 0.04), M(0x7a3a2c), 0, 0.08, -0.2, -0.25);
    const horn = lathe([[0.035, 0], [0.036, 0.2], [0.05, 0.34], [0.1, 0.42], [0.092, 0.42], [0.04, 0.33]]), b = M(0xe0ac4c, { metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide });
    for (const [x, y] of [[-0.075, 0.1], [0.075, 0.1], [0, 0.215]]) { put(g, horn, b, x, y, 0.18); put(g, new THREE.CircleGeometry(0.045, 16), GLOW(0xff8a4a, 1.2), x, y, 0.5); }
    const pump = put(g, roundBox(0.2, 0.08, 0.16, 0.03), M(0x2fa89c), 0, 0.035, 0.27); put(g, new THREE.TorusGeometry(0.135, 0.02, 8, 24), DARK(), 0, 0.14, 0.35);
    return { muzzle: V(0, 0.14, 0.62), act(t, k) { pump.position.z = 0.27 - Math.sin(clamp(1 - k, 0, 1) * Math.PI) * 0.1; } };
  },
  // six barrels, a hopper of rivets
  nitspruten(g) {
    grip(g, 0x33475a); put(g, roundBox(0.16, 0.16, 0.3, 0.05), M(0xf2b632), 0, 0.12, 0.02); put(g, new THREE.CylinderGeometry(0.085, 0.06, 0.13, 18), M(0x2fa89c), 0, 0.25, -0.02); put(g, new THREE.TorusGeometry(0.085, 0.014, 8, 24).rotateX(Math.PI / 2), BRASS(), 0, 0.315, -0.02);
    for (let i = 0; i < 7; i++) put(g, new THREE.SphereGeometry(0.026, 10, 8), BRASS(), Math.cos(i * 2.4) * 0.035 * Math.sqrt(i % 4), 0.32, -0.02 + Math.sin(i * 2.4) * 0.035 * Math.sqrt(i % 4));
    const spin = new THREE.Group(); spin.position.set(0, 0.12, 0.2); g.add(spin); for (let i = 0; i < 6; i++) put(spin, pipe(0.021, 0.021, 0.4, 10), M(0xc4ccd6, { metalness: 0.9, roughness: 0.25 }), Math.cos(i * 1.0472) * 0.055, Math.sin(i * 1.0472) * 0.055, 0.2);
    for (const z of [0.03, 0.34]) put(spin, pipe(0.088, 0.088, 0.045), z > 0.1 ? DARK() : M(0xe0583a), 0, 0, z); let a = 0, v = 0;
    return { muzzle: V(0, 0.12, 0.64), act(t, k, dt, firing) { v += ((firing ? 26 : 0) - v) * Math.min(1, dt * (firing ? 9 : 2.5)); a += v * dt; spin.rotation.z = a; } };
  },
  // a fork with two small planets that change places
  bytaren(g) {
    grip(g, 0x3a2a56); put(g, lathe([[0, -0.16], [0.085, -0.12], [0.1, 0], [0.07, 0.14], [0.045, 0.2]]), M(0x7a4ac0), 0, 0.12, 0.02); put(g, new THREE.TorusGeometry(0.1, 0.016, 8, 26), BRASS(), 0, 0.12, 0.02); put(g, new THREE.SphereGeometry(0.05, 16, 12), GLOW(0xc58aff), 0, 0.2, -0.02);
    for (const s of [-1, 1]) put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.12, 0.16), V(s * 0.13, 0.12, 0.24), V(s * 0.15, 0.12, 0.42), V(s * 0.09, 0.12, 0.54)]), 20, 0.02, 8), BRASS());
    const orbit = new THREE.Group(); orbit.position.set(0, 0.12, 0.4); g.add(orbit); put(orbit, new THREE.SphereGeometry(0.052, 18, 14), GLOW(0xff9a5a, 1.3), 0.075, 0, 0); put(orbit, new THREE.SphereGeometry(0.052, 18, 14), GLOW(0x7ff0e0, 1.3), -0.075, 0, 0); put(orbit, new THREE.TorusGeometry(0.075, 0.006, 6, 30), GLOW(0xe8d0ff, 1), 0, 0, 0); let a = 0;
    return { muzzle: V(0, 0.12, 0.6), act(t, k, dt) { a += dt * (2.2 + k * 34); orbit.rotation.z = a; } };
  },
  // a tank of soap and a ring to blow through
  bubblaren(g) {
    grip(g, 0x2f6f86); put(g, roundBox(0.13, 0.13, 0.26, 0.05), M(0xf48ab0), 0, 0.12, 0.03); const tank = put(g, new THREE.SphereGeometry(0.115, 24, 18), new THREE.MeshStandardMaterial({ color: 0xaef0f6, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false }), 0, 0.26, -0.04); tank.castShadow = false;
    const soap = put(g, new THREE.SphereGeometry(0.1, 20, 12, 0, 6.2832, Math.PI * 0.45, Math.PI * 0.55), M(0x48c8e0, { emissive: 0x1a6a80 }), 0, 0.26, -0.04), bubs = [0, 1, 2].map((i) => put(g, new THREE.SphereGeometry(0.016 + i * 0.005, 10, 8), GLOW(0xe8ffff, 1), 0, 0.26, -0.04)); put(g, new THREE.TorusGeometry(0.1, 0.014, 8, 24).rotateX(Math.PI / 2), BRASS(), 0, 0.225, -0.04);
    put(g, lathe([[0.05, 0], [0.045, 0.14], [0.06, 0.22], [0.1, 0.27]]), M(0xfff2e0, { side: THREE.DoubleSide }), 0, 0.12, 0.14); const ring = put(g, new THREE.TorusGeometry(0.105, 0.018, 10, 30), M(0xf05a8a), 0, 0.12, 0.43), film = put(g, new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), 0, 0.12, 0.43); film.castShadow = false;
    return { muzzle: V(0, 0.12, 0.55), act(t, k) { ring.scale.setScalar(1 + k * 0.25); film.position.z = 0.43 + k * 0.08 + Math.sin(t * 5) * 0.006; soap.rotation.z = Math.sin(t * 3) * 0.1; bubs.forEach((q, i) => { const u = (t * 0.5 + i * 0.37) % 1; q.position.set(Math.sin(i * 2.4 + t) * 0.04, 0.2 + u * 0.13, -0.04 + Math.cos(i * 2.4 + t) * 0.04); q.scale.setScalar(Math.sin(u * Math.PI)); }); } };
  },
  // a stout mortar with the next bomb sitting in it
  dundraren(g) {
    grip(g, 0x3a3440); put(g, lathe([[0, -0.2], [0.1, -0.17], [0.13, -0.04], [0.115, 0.14], [0.125, 0.3], [0.16, 0.37], [0.145, 0.38], [0.11, 0.3], [0.1, 0.1]], 30), M(0x2f9c8c, { side: THREE.DoubleSide }), 0, 0.15, 0.06); for (const [z, r] of [[-0.02, 0.137], [0.18, 0.124]]) put(g, new THREE.TorusGeometry(r, 0.017, 8, 30), BRASS(), 0, 0.15, 0.06 + z);
    put(g, new THREE.TorusGeometry(0.155, 0.022, 10, 32), M(0xf0603c), 0, 0.15, 0.435); const bomb = bombMesh(0.105); bomb.position.set(0, 0.15, 0.35); g.add(bomb); put(g, roundBox(0.05, 0.05, 0.18, 0.02), DARK(), 0, 0.3, 0.02); put(g, new THREE.SphereGeometry(0.026, 12, 8), GLOW(0xff6a3a), 0, 0.33, 0.08);
    return { muzzle: V(0, 0.15, 0.55), act(t, k) { bomb.position.z = 0.35 - k * 0.3; bomb.visible = k < 0.75; } };
  },
};
function bombMesh(r = 0.24) {
  const g = new THREE.Group(); put(g, new THREE.SphereGeometry(r, 22, 16), M(0x2a2d3a, { roughness: 0.25, metalness: 0.4 })); put(g, new THREE.TorusGeometry(r * 0.99, r * 0.13, 8, 28).rotateX(Math.PI / 2), M(0xf0603c)); put(g, new THREE.CylinderGeometry(r * 0.28, r * 0.32, r * 0.3, 14), BRASS(), 0, r, 0); g.userData.fuse = put(g, new THREE.SphereGeometry(r * 0.17, 10, 8), GLOW(0xffc050, 2), 0, r * 1.25, 0); return g;
}
export function makeGun(id) { const g = new THREE.Group(), r = MODELS[id](g); g.userData = r; return g; }

// Small pictures of the weapons for the wheel and the corner of the screen, drawn once from the models.
export function gunPictures(renderer, size = 176) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 10), rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { samples: 4 }), px = new Uint8Array(size * size * 16), old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), col = renderer.getClearColor(new THREE.Color()), sm = renderer.shadowMap.enabled, out = {};
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a90b0, 2.6)); const s = new THREE.DirectionalLight(0xfff0d8, 3.4); s.position.set(-2, 3, 2.5); sc.add(s); const s2 = new THREE.DirectionalLight(0x9fd8ff, 1.4); s2.position.set(3, 0.5, -2); sc.add(s2);
  renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0);
  for (const w of WEAPONS) {
    const g = makeGun(w.id); g.rotation.set(-0.28, 0, 0); const h = new THREE.Group(); h.add(g); h.rotation.y = Math.PI / 2 + 0.42; g.userData.act(0.4, 0, 0, false); sc.add(h); const box = new THREE.Box3().setFromObject(h), c = box.getCenter(V()), d = box.getSize(V()); const r = Math.max(d.x, d.y) / 2 * 1.12; cam.position.set(c.x, c.y, c.z + r / Math.tan((13 * Math.PI) / 180) + d.z / 2); cam.lookAt(c);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, size * 2, size * 2, px); sc.remove(h);
    const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const x = cv.getContext('2d'), im = x.createImageData(size * 2, size * 2), n = size * 2; for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const a = ((n - 1 - y) * n + i) * 4, b = (y * n + i) * 4, al = px[a + 3] / 255; for (let k = 0; k < 3; k++) { const v = al ? Math.min(1, px[a + k] / 255 / al) : 0; im.data[b + k] = 255 * Math.pow(v, 1 / 2.2); } im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); out[w.id] = cv.toDataURL();
  }
  renderer.setRenderTarget(old); renderer.setClearColor(col, alpha); renderer.shadowMap.enabled = sm; rt.dispose(); return out;
}

// ---------- the bubble ----------
const bubbleMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } },
  vertexShader: 'varying vec3 n; varying vec3 e; varying vec3 p; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); p = position; gl_Position = projectionMatrix * m; }',
  fragmentShader: `varying vec3 n; varying vec3 e; varying vec3 p; uniform float t; uniform float k; void main(){ float f = 1.0 - max(0.0, dot(normalize(n), normalize(e))); float rim = pow(f, 2.4);
    vec3 c = 0.55 + 0.45 * cos(6.283 * (f * 1.3 + p.y * 0.35 + t * 0.12) + vec3(0.0, 2.0, 4.0)); c = mix(vec3(0.6, 0.95, 1.0), c, 0.55); float shine = pow(max(0.0, dot(normalize(n), normalize(vec3(-0.45, 0.7, 0.55)))), 46.0) + 0.5 * pow(max(0.0, dot(normalize(n), normalize(vec3(0.5, -0.5, 0.6)))), 30.0);
    gl_FragColor = vec4(c * (0.55 + rim * 1.3) + shine * 1.6, (0.1 + rim * 0.85 + shine) * k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const BR = 1.05; // how big a bubble gets

function reticleTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); x.lineCap = 'round';
  for (const [w, s] of [[13, 'rgba(10,15,38,.7)'], [7, '#fff']]) { x.lineWidth = w; x.strokeStyle = s; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(0, 0, 46, i * 1.5708 + 0.42, i * 1.5708 + 1.15); x.stroke(); } } x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// The muzzle flash: a soft star.
function starTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); const g = x.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g;
  x.beginPath(); for (let i = 0; i < 14; i++) { const r = i % 2 ? 20 : i % 4 ? 46 : 62, a = (i / 14) * 6.2832; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Arsenal {
  // fx: spark, dust, sound, explode(pos), breakCrate(crate), hitButtons(point, radius), rumble, shake
  constructor(rig, fx) {
    this.fx = fx; this.rig = rig; this.sel = WEAPONS[0]; this.prev = WEAPONS[1]; this.ammo = {}; this.rest = {}; this.cool = 0; this.out = 0; this.kick = 0; this.t = 0; this.firing = false;
    for (const w of WEAPONS) this.ammo[w.id] = w.ammo;
    this.hold = new THREE.Group(); this.hold.position.set(0, -0.075, 0.03); rig.arms[1].hand.add(this.hold); this.guns = {};
    for (const w of WEAPONS) { const g = makeGun(w.id); g.visible = false; this.hold.add(g); this.guns[w.id] = g; }
    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: reticleTex(), depthTest: false, depthWrite: false, transparent: true, fog: false })); this.mark.renderOrder = 30; this.mark.visible = false;
    const N = this.N = 90; this.tr = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.34, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), N); this.tr.frustumCulled = false; for (let i = 0; i < N; i++) this.tr.setColorAt(i, new THREE.Color(1, 1, 1)); this.tr.count = 0;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd8a0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.beam.frustumCulled = false; this.beam.visible = false;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.flash.visible = false; this.shots = []; this.bombs = []; this.bubbles = [];
  }
  // A new planet.
  enter(scene, G) {
    this.scene = scene; this.G = G; this.world = G.world; this.shots.length = this.bombs.length = this.bubbles.length = 0; this.swapT = null; this.out = 0; this.near = []; this.nearT = 0; this.goal = null; this.goalT = 0; this.tr.count = 0; this.beam.visible = this.mark.visible = this.flash.visible = false; for (const w of WEAPONS) this.ammo[w.id] = w.ammo;
    scene.add(this.mark, this.tr, this.beam, this.flash);
  }
  get(id) { return WEAPONS.find((w) => w.id === id); }
  pick(id) { const w = this.get(id); if (!w) return; if (w !== this.sel) { this.prev = this.sel; this.sel = w; this.cool = 0.12; } this.draw(3); this.pop = 1; this.goalT = 0; }
  draw(t) { this.out = Math.max(this.out, t); }

  // ---------- the world as shots see it ----------
  look(dt, hero) { this.nearT -= dt; if (this.nearT > 0) return; this.nearT = 0.2; const p = hero.pos; this.near = this.world.colliders.filter((c) => !c.dead && Math.hypot(c.cx - p.x, c.cz - p.z) - (c.r || Math.hypot(c.hx, c.hz)) < 32); }
  solid(x, y, z) { for (const c of this.near) if (!c.dead && y > c.bottom && y < c.top && this.world.topAt(c, x, z) > y) return c; return this.world.terrainAt(x, z) > y ? { land: true } : null; }
  clear(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / 0.6), p = V(); for (let i = 1; i < n; i++) { p.lerpVectors(a, b, i / n); const c = this.solid(p.x, p.y, p.z); if (c && !c.crate) return false; } return true; }
  foes() { return this.G.peaceful ? [] : this.G.enemies.list.filter((e) => !e.dead && !['die', 'drop'].includes(e.state)); }
  // What a shot would go for: an enemy in front of Nilo or in the middle of the picture, otherwise a crate.
  target(hero, camYaw, w) {
    const o = hero.pos.clone().add(V(0, 0.95, 0)), list = [], see = (at, ref, wide, extra) => { const dx = at.x - o.x, dz = at.z - o.z, d = Math.hypot(dx, dz), a0 = Math.atan2(dx, dz), a = Math.min(Math.abs(angleDiff(hero.yaw, a0)), Math.abs(angleDiff(camYaw, a0)) * 1.15); if (d > w.range || Math.abs(at.y - o.y) > 9 || (a > wide && d > 2.5)) return; list.push({ at, d, s: d * (1 + a * 1.5) + extra, ...ref }); };
    for (const e of this.foes()) { if (w.id === 'bubblaren' && e.bubble) continue; see(e.pos.clone().add(V(0, e.kind === 'surran' ? 0 : e.K.h * 0.55, 0)), { e }, 0.95, 0); }
    if (!w.foes && !list.length) for (const c of this.G.crates) if (!c.dead && c.pos.distanceToSquared(o) < 130) see(c.pos.clone(), { c }, 0.5, 6);
    list.sort((a, b) => a.s - b.s); return list.slice(0, 3).find((q) => q.c || this.clear(o, q.at)) || null;
  }

  // ---------- firing ----------
  muzzle() { this.rig.root.updateMatrixWorld(true); return this.guns[this.sel.id].localToWorld(this.guns[this.sel.id].userData.muzzle.clone()); }
  fire(hero) {
    const w = this.sel, g = this.goal, chest = hero.pos.clone().add(V(0, 1.0, 0)); this.draw(3);
    if (this.ammo[w.id] < 1) { this.cool = 0.25; this.fx.sound('empty'); return; }
    if (w.id === 'bytaren' && !g) { this.cool = 0.35; this.fx.sound('empty'); this.fx.note('Ingen att byta plats med'); return; }
    const dir = g ? g.at.clone().sub(chest).normalize() : fwd(hero.yaw); hero.aimYaw = Math.atan2(dir.x, dir.z); hero.aimPitch = Math.asin(clamp(dir.y, -1, 1)); hero.aimT = 0.42; if (!g) dir.y = 0;
    const m = chest.clone().addScaledVector(dir, 0.75).add(V(dir.z * -0.22, 0, dir.x * 0.22)); this.ammo[w.id]--; this.rest[w.id] = 1.1; this.cool = w.rate; this.kick = 1; this.flash.position.copy(m).addScaledVector(dir, 0.1); this.flashT = 0.07; this.flash.material.color.set(w.color).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(1.6); this[w.id](hero, m, dir, g);
  }
  shot(p, dir, v, life, dmg, color) { if (this.shots.length < this.N) this.shots.push({ p: p.clone(), v: dir.clone().multiplyScalar(v), life, dmg, color: new THREE.Color(color).multiplyScalar(1.7) }); }
  skrallan(hero, m, dir) {
    const f = this.fx, yaw = Math.atan2(dir.x, dir.z); f.sound('blast'); f.rumble(0.9, 0.9, 170); f.shake(0.22); hero.vel.addScaledVector(V(dir.x, 0, dir.z), -4.5); if (!hero.grounded) hero.vel.y = Math.max(hero.vel.y, 3);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = Math.sqrt(i / 11) * 0.34, d = dir.clone().add(V(Math.cos(yaw) * Math.cos(a) * r, Math.sin(a) * r * 0.55, -Math.sin(yaw) * Math.cos(a) * r)).normalize(); this.shot(m, d, 44, 0.19 + Math.random() * 0.03, 0, i % 3 ? 0xffc070 : 0xff8a50); }
    for (let i = 0; i < 5; i++) f.spark(m.clone(), i % 2 ? 0xffb050 : 0xfff0c0, 0.9, 0.2, dir.clone().multiplyScalar(5 + i * 2)); f.dust(m, 3, 0xfff0dc);
    const cone = (at, far, wide) => { const dx = at.x - hero.pos.x, dz = at.z - hero.pos.z, d = Math.hypot(dx, dz); return d < far && Math.abs(at.y - m.y - dir.y * d) < 2 && (d < 1.4 || Math.abs(angleDiff(yaw, Math.atan2(dx, dz))) < wide) ? d : 0; }, eye = hero.pos.clone().add(V(0, 1, 0));
    for (const e of this.foes()) { const at = e.pos.clone().add(V(0, e.K.h * 0.5, 0)), d = cone(at, 9.5, 0.46); if (d && this.clear(eye, at)) this.G.enemies.damage(e, d < 5 ? 2 : 1, hero.pos); }
    const cr = this.G.crates.filter((c) => !c.dead).map((c) => [c, cone(c.pos, 7, 0.36)]).filter((q) => q[1]).sort((a, b) => a[1] - b[1]).slice(0, 5); for (const [c] of cr) f.breakCrate(c); for (const d of [1.5, 3, 4.5, 6]) f.hitButtons(hero.pos.clone().addScaledVector(dir, d), 0.7);
  }
  nitspruten(hero, m, dir) { const j = () => (Math.random() - 0.5) * 0.045; this.shot(m, dir.clone().add(V(j(), j(), j())).normalize(), 40, 0.62, 0.22, 0xffd060); this.fx.sound('rivet'); this.fx.rumble(0.25, 0.1, 50); if (Math.random() < 0.5) this.fx.spark(m.clone(), 0xffe0a0, 0.4, 0.12, dir.clone().multiplyScalar(3)); }
  dundraren(hero, m, dir, g) {
    const to = g ? g.at.clone() : hero.pos.clone().addScaledVector(dir, 10), d = to.clone().sub(m), t = clamp(Math.hypot(d.x, d.z) / 14, 0.3, 1.25), G = 26, mesh = bombMesh(); mesh.position.copy(m); this.scene.add(mesh); this.bombs.push({ mesh, p: m.clone(), v: V(d.x / t, d.y / t + 0.5 * G * t, d.z / t), g: G, life: 4 });
    this.fx.sound('thump'); this.fx.rumble(0.7, 0.5, 130); this.fx.shake(0.12); this.fx.dust(m, 5, 0xe8f4ec); hero.vel.addScaledVector(V(dir.x, 0, dir.z), -2);
  }
  bytaren(hero, m, dir, g) { this.swapT = { t: 0.1, e: g.e }; this.fx.sound('swap'); this.fx.rumble(0.5, 0.3, 160); if (!hero.grounded) hero.vel.y = Math.max(hero.vel.y, 2.5); this.beam.visible = true; this.beam.material.opacity = 0.9; this.beam.position.copy(m); this.beam.lookAt(g.at); this.beam.scale.set(0.07, 0.07, m.distanceTo(g.at)); }
  swap(hero, e) {
    if (e.dead || e.state === 'die') return; const a = hero.pos.clone(), b = e.pos.clone(); if (e.kind !== 'surran' && !e.bubble) b.y = Math.max(b.y, e.floorY); const f = this.fx; if (e.bubble) this.burst(e.bubble, true);
    for (const [p, c] of [[a, 0x7ff0e0], [b, 0xff9a5a]]) for (let i = 0; i < 16; i++) { const u = i / 16 * 6.283; f.spark(p.clone().add(V(Math.cos(u) * 0.7, 0.2 + (i % 8) * 0.22, Math.sin(u) * 0.7)), i % 2 ? c : 0xd8a0ff, 0.7, 0.5, V(-Math.sin(u) * 3, 2, Math.cos(u) * 3)); }
    hero.pos.copy(b).add(V(0, 0.06, 0)); hero.vel.set(0, 3.2, 0); hero.grounded = false; hero.groundC = null; hero.groundY = b.y; hero.jumps = 0; hero.rail = null; hero.state = 'normal'; hero.gliding = false; this.G.enemies.drop(e, a); f.sound('swapped'); f.shake(0.15);
  }
  bubblaren(hero, m, dir) {
    if (this.bubbles.length > 3) this.burst(this.bubbles[0]); const mesh = new THREE.Mesh(this.bg ||= new THREE.SphereGeometry(1, 32, 22), bubbleMat()); mesh.position.copy(m); mesh.scale.setScalar(0.12); mesh.renderOrder = 6; this.scene.add(mesh);
    this.bubbles.push({ mesh, p: m.clone(), v: dir.clone().multiplyScalar(19), dir: V(dir.x, 0, dir.z).normalize(), r: 0.12, life: 8, t: 0, e: null, left: 3, dent: 0, dv: 0 }); this.fx.sound('bubble'); this.fx.rumble(0.2, 0.1, 90);
  }
  burst(b, quiet) {
    if (b.gone) return; b.gone = true; this.scene.remove(b.mesh); b.mesh.material.dispose(); this.fx.sound('bubblepop'); for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - (i / 12) * 2, r = Math.sqrt(1 - y * y), d = V(Math.cos(a) * r, y, Math.sin(a) * r); this.fx.spark(b.p.clone().addScaledVector(d, b.r), i % 2 ? 0xbff8ff : 0xffc8f0, 0.4, 0.35, d.multiplyScalar(3)); }
    if (b.e) { b.e.bubble = null; b.e.rig.body.rotation.set(0, 0, 0); if (!quiet && !b.e.dead && b.e.state === 'held') this.G.enemies.drop(b.e, b.e.pos); }
  }

  // ---------- every frame ----------
  update(dt, inp, hero, camYaw) {
    const w = this.sel, f = this.fx; this.t += dt; this.cool -= dt; this.out -= dt; this.kick = Math.max(0, this.kick - dt / Math.min(0.45, Math.max(0.09, w.rate))); this.pop = Math.max(0, (this.pop || 0) - dt * 4); this.look(dt, hero);
    for (const q of WEAPONS) { this.rest[q.id] = (this.rest[q.id] || 0) - dt; if (this.rest[q.id] <= 0) this.ammo[q.id] = Math.min(q.ammo, this.ammo[q.id] + (dt * q.ammo) / q.refill); }
    if (inp.attackPressed) this.out = 0;
    // who is in sight
    this.goalT -= dt; if (this.goalT <= 0) { this.goalT = 0.09; this.goal = this.target(hero, camYaw, w); }
    if (this.goal) { const g = this.goal; if ((g.e && (g.e.dead || g.e.state === 'die' || g.e.state === 'drop')) || g.c?.dead) this.goal = null; else if (g.e) g.at.copy(g.e.pos).add(V(0, g.e.kind === 'surran' ? 0 : g.e.K.h * 0.55, 0)); }
    const show = this.goal && (this.goal.e || this.out > 0); this.mark.visible = !!show && hero.alive; if (show) { this.mark.position.copy(this.goal.at); this.mark.material.color.set(w.color).lerp(new THREE.Color(0xffffff), this.goal.e ? 0.15 : 0.6); this.mark.material.rotation = this.t * 0.8; this.mark.scale.setScalar(clamp(this.goal.d * 0.085, 0.55, 1.6) * (this.goal.e ? 1 : 0.7) * (1 + this.kick * 0.25)); }
    const can = hero.alive && ['normal', 'rail'].includes(hero.state) && !(hero.hurtT > 0); this.firing = can && !!(w.auto ? inp.fireHeld : false);
    this.asked = inp.firePressed ? 0.16 : (this.asked || 0) - dt; // pressed a moment too early still counts
    if (can && this.cool <= 0 && (this.asked > 0 || (inp.fireHeld && (w.auto || w.id === 'skrallan' || w.id === 'dundraren')))) { this.asked = 0; this.fire(hero); }
    if (this.swapT) { this.swapT.t -= dt; if (this.swapT.t <= 0) { const e = this.swapT.e; this.swapT = null; if (hero.alive) this.swap(hero, e); } }
    if (this.beam.visible) { this.beam.material.opacity -= dt * 3.2; this.beam.scale.x = this.beam.scale.y = 0.07 + (0.9 - this.beam.material.opacity) * 0.16; if (this.beam.material.opacity <= 0) this.beam.visible = false; }
    this.flashT = (this.flashT || 0) - dt; this.flash.visible = this.flashT > 0; if (this.flash.visible) { this.flash.material.rotation = this.t * 47; this.flash.scale.setScalar(w.id === 'nitspruten' ? 0.55 : w.id === 'skrallan' ? 1.5 : 0.9); }
    this.moveShots(dt, hero); this.moveBombs(dt, hero); this.moveBubbles(dt, hero);
  }
  moveShots(dt, hero) {
    const foes = this.foes(), q = new THREE.Quaternion(), s = V(1, 1, 1), mt = new THREE.Matrix4(), d = V();
    for (const b of this.shots) {
      const n = Math.max(1, Math.ceil(b.v.length() * dt / 0.35)); b.life -= dt;
      for (let i = 0; i < n && b.life > 0; i++) {
        b.p.addScaledVector(b.v, dt / n); if (!b.dmg) { if (this.solid(b.p.x, b.p.y, b.p.z)) b.life = 0; continue; }
        for (const e of foes) if (!e.dead && Math.hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < e.K.r + 0.18 && b.p.y > e.pos.y - (e.kind === 'surran' ? 0.5 : 0.1) && b.p.y < e.pos.y + e.K.h + 0.2) { this.G.enemies.chip(e, b.dmg, hero.pos); this.fx.spark(b.p.clone(), 0xffe8b0, 0.5, 0.18); b.life = 0; break; }
        if (b.life <= 0) break; const c = this.solid(b.p.x, b.p.y, b.p.z); if (c) { b.life = 0; this.fx.spark(b.p.clone(), 0xffd890, 0.35, 0.15); if (c.crate) { c.crate.nails = (c.crate.nails || 0) + 1; c.crate.wob = Math.max(c.crate.wob || 0, 0.12); if (c.crate.nails >= 3) { c.crate.nails = 0; this.fx.breakCrate(c.crate); } } this.fx.hitButtons(b.p, 0.5, true); }
      }
    }
    this.shots = this.shots.filter((b) => b.life > 0); this.tr.count = this.shots.length; this.shots.forEach((b, i) => { q.setFromUnitVectors(Z, d.copy(b.v).normalize()); mt.compose(b.p, q, s); this.tr.setMatrixAt(i, mt); this.tr.setColorAt(i, b.color); }); this.tr.instanceMatrix.needsUpdate = true; this.tr.instanceColor.needsUpdate = true;
  }
  moveBombs(dt, hero) {
    for (const b of this.bombs) {
      const n = Math.max(1, Math.ceil(b.v.length() * dt / 0.35)); b.life -= dt; let hit = b.life <= 0;
      for (let i = 0; i < n && !hit; i++) { b.v.y -= b.g * dt / n; b.p.addScaledVector(b.v, dt / n); hit = !!this.solid(b.p.x, b.p.y - 0.15, b.p.z) || this.foes().some((e) => Math.hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < e.K.r + 0.35 && Math.abs(e.pos.y + e.K.h / 2 - b.p.y) < e.K.h / 2 + 0.4); }
      b.mesh.position.copy(b.p); b.mesh.rotation.x += dt * 7; b.mesh.rotation.z += dt * 4; if (Math.random() < dt * 45) this.fx.spark(b.p.clone().add(V(0, 0.25, 0)), Math.random() < 0.5 ? 0xffc050 : 0xff7a3a, 0.5, 0.3, V(0, 0.6, 0));
      if (hit) { b.gone = true; this.scene.remove(b.mesh); if (b.life > 0) { this.fx.explode(b.p); this.fx.hitButtons(b.p, 2.4, true); } } else if (b.p.y < this.world.killY - 10) { b.gone = true; this.scene.remove(b.mesh); }
    }
    this.bombs = this.bombs.filter((b) => !b.gone); void hero;
  }
  moveBubbles(dt, hero) {
    for (const b of this.bubbles) {
      b.t += dt; b.life -= dt; b.r += (BR * (b.e ? 1.08 : 1) - b.r) * Math.min(1, dt * 7); b.dv += (-b.dent * 260 - b.dv * 9) * dt; b.dent += b.dv * dt;
      if (b.e) {
        const e = b.e; if (e.dead || e.state === 'die') { b.e.bubble = null; b.e = null; this.burst(b); continue; }
        b.v.lerp(V(b.dir.x * 0.75, (b.y0 + 0.35 * Math.sin(b.t * 1.7) - b.p.y) * 2.2, b.dir.z * 0.75), Math.min(1, dt * 3)); const nx = b.p.x + b.v.x * dt * 1.0, nz = b.p.z + b.v.z * dt; if (this.solid(nx + b.dir.x * b.r, b.p.y, nz + b.dir.z * b.r)) b.dir.negate(); b.p.addScaledVector(b.v, dt);
        e.pos.set(b.p.x, b.p.y - e.K.h * (e.kind === 'surran' ? 0 : 0.55), b.p.z); e.rig.body.rotation.set(Math.sin(b.t * 1.3) * 0.5, 0, Math.sin(b.t * 0.9) * 0.6);
      } else {
        const step = b.v.clone().multiplyScalar(dt), to = b.p.clone().add(step), c = this.solid(to.x + b.dir.x * b.r * 0.7, to.y, to.z + b.dir.z * b.r * 0.7); if (c && !c.crate) b.v.multiplyScalar(0); else b.p.copy(to); b.v.multiplyScalar(Math.exp(-dt * 2.1)); b.p.y += Math.sin(b.t * 2) * dt * 0.12;
        for (const e of this.foes()) if (!e.bubble && b.r > 0.2 && Math.hypot(e.pos.x - b.p.x, e.pos.z - b.p.z) < b.r + e.K.r && Math.abs(e.pos.y + e.K.h * 0.5 - b.p.y) < b.r + e.K.h * 0.5) { b.e = e; e.bubble = b; this.G.enemies.hold(e); b.p.set(e.pos.x, e.pos.y + e.K.h * 0.55, e.pos.z); b.y0 = e.floorY + 2.1; b.life = 6.5; b.t = 0; b.dv = -4; this.fx.sound('bubblecatch'); break; }
      }
      // Nilo bounces on it
      const d = Math.hypot(hero.pos.x - b.p.x, hero.pos.z - b.p.z), top = b.p.y + b.r; if (hero.state === 'normal' && !hero.grounded && hero.vel.y < 0 && d < b.r * 0.95 + 0.25 && hero.pos.y < top + 0.12 && hero.pos.y > top - 0.95) { hero.vel.y = 17.5; hero.jumps = 1; hero.bounced = true; hero.airTime = 0; b.dv = -9; b.left--; this.fx.sound('boing'); this.fx.rumble(0.3, 0.2, 90); for (let i = 0; i < 6; i++) this.fx.spark(V(b.p.x, top, b.p.z), 0xd8ffff, 0.4, 0.3); if (b.left <= 0) { this.burst(b); continue; } }
      if (b.life <= 0) { this.burst(b); continue; }
      const k = clamp(b.dent, -0.5, 0.5), wob = Math.sin(b.t * 5) * 0.025 + (b.life < 1.4 ? Math.sin(b.t * 34) * 0.03 : 0); b.mesh.position.copy(b.p); b.mesh.scale.set(b.r * (1 - k * 0.5 + wob), b.r * (1 + k - wob), b.r * (1 - k * 0.5 + wob)); b.mesh.material.uniforms.t.value = b.t;
    }
    this.bubbles = this.bubbles.filter((b) => !b.gone);
  }
  // The weapon in his hand, after the body has been posed.
  pose(dt, hero) {
    const on = this.out > 0, rig = this.rig; rig.hammer.visible = !on; for (const w of WEAPONS) this.guns[w.id].visible = on && w === this.sel; if (!on) return;
    const g = this.guns[this.sel.id], k = this.kick, p = this.pop; g.userData.act(this.t, k, dt, this.firing); g.scale.setScalar(1.12 * (1 + Math.sin(p * Math.PI) * 0.35)); g.position.set(0, 0, 0);
    // resting: across the body. Aiming: straight at what he shoots.
    const rest = this.restQ ||= new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.35, 0, 0)), a = this.aim = clamp((this.aim || 0) + (hero.aimT > 0 ? dt * 14 : -dt * 5), 0, 1); this.hold.quaternion.copy(rest);
    if (a > 0) { this.hold.parent.updateWorldMatrix(true, false); const wq = new THREE.Quaternion(), want = new THREE.Quaternion(), pit = clamp(hero.aimPitch || 0, -0.9, 0.9) + k * 0.28; this.hold.parent.getWorldQuaternion(wq); want.setFromEuler(new THREE.Euler(-pit, hero.yaw, 0, 'YXZ')); this.hold.quaternion.slerp(wq.invert().multiply(want), a); }
    g.position.z = -k * 0.09; void UP;
  }
}
