// The big pieces along the route: things tall enough to stand beside the hero and arches to walk under.
// They are placed after the crates, never closer to the route than their own size, and with their own
// random numbers, so they change nothing in the play.
import * as THREE from 'three';
import { fbm, mat, rng } from './util.js';
import { geo, island } from './props.js';
import { rockColumn } from './kit.js';
import * as W from './wonders.js';
import { cheapen } from './lod.js';

const { limb, at, live, Turners, seedBall, rotorGeo, sailGeo, hullGeo, shard, gearGeo, vmat, WIND } = W.parts;
const pick = (r, a) => a[Math.floor(r() * a.length)];

// Ground at the height of the route, on its own column: a place for a house where you can see it.
function raise(b, p, r, y, rnd) {
  const foot = p.y - 2;
  if (y - p.y < 2) return p.y;
  if (b.organic) { island(b.B, p.x, y, p.z, r, 3 + r * 0.5, b.pal, Math.floor(rnd() * 999), rnd); if (y - foot > 4) rockColumn(b.B, p.x, p.z, r, y - 0.5, foot, b.pal.rock, rnd() * 9); }
  else { b.B.add(geo.cyl24, 'deck', mat([p.x, y - 0.5, p.z], [0, 0, 0], [r, 1, r]), b.pal.top); b.B.add(geo.torus, 'metal', mat([p.x, y - 0.2, p.z], [Math.PI / 2, 0, 0], [r, r, 2]), b.pal.trim); b.B.add(geo.cyl24, 'metal', mat([p.x, (y + foot) / 2 - 0.5, p.z], [0, 0, 0], [r * 0.42, y - foot, r * 0.42]), b.pal.rock); b.B.add(geo.cone, 'metal', mat([p.x, y - 2.4, p.z], [Math.PI, 0, 0], [r * 0.95, 3, r * 0.95]), b.pal.rock); }
  return y;
}

// ---------- pieces beside the route ----------
function dandelionTree(b, p, rnd) {
  const top = p.ry + 5 + rnd() * 9, r = 3.4 + rnd() * 2.2, bx = (rnd() - 0.5) * 5, bz = (rnd() - 0.5) * 5, c = [p.x + bx * 0.6, top, p.z + bz * 0.6];
  b.B.add(limb([[p.x, p.y - 1, p.z], [p.x + bx, p.y + (top - p.y) * 0.55, p.z + bz], c], 0.6, 0.26, { sides: 8, segs: 12 }), 'std', null, 0x8a9a44, 0.06);
  b.B.add(geo.sphere, 'std', mat(c, [0, 0, 0], r * 0.2), 0xc89a4a); b.B.add(seedBall(false), 'foliage', mat(c, [rnd(), rnd() * 6, 0], r), 0xfff6ea);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(); b.B.add(geo.sphereLo, 'std', mat([p.x + Math.cos(a) * 2.4, p.y + 0.7, p.z + Math.sin(a) * 2.4], [0, -a, 0.35], [2.9, 0.14, 0.6]), 0x7c8c34, 0.1); }
}
function pinwheelTower(b, p, rnd) {
  const top = p.ry + 4 + rnd() * 6, r = 4.2 + rnd() * 2.4, y = p.yaw;
  b.B.add(limb([[p.x, p.y - 1, p.z], [p.x + 0.8, (p.y + top) / 2, p.z - 0.6], [p.x, top, p.z]], 0.7, 0.34, { sides: 9, segs: 10 }), 'std', null, 0xf4e8d0);
  for (let k = 0; k < 9; k++) { const h = p.y + (top - p.y) * (k + 0.5) / 9; if (k % 2) b.B.add(geo.cyl24, 'std', mat([p.x + 0.8 * (1 - Math.abs(k / 4 - 1)), h, p.z - 0.6 * (1 - Math.abs(k / 4 - 1))], [0, 0, 0], [0.66 - k * 0.025, (top - p.y) / 10, 0.66 - k * 0.025]), 0xe07a5a); }
  live(b, 'wind', () => new Turners(b.scene, rotorGeo(), vmat())).add(mat([p.x + Math.sin(y) * 0.8, top, p.z + Math.cos(y) * 0.8], [-0.1, y, 0], r), 0.5 + rnd() * 0.5, pick(rnd, WIND));
}
function boatHome(b, p, rnd) { const y = raise(b, p, 5.4, p.ry + (rnd() - 0.6) * 3, rnd); W.boatHouse(b.B, p.x, y, p.z, p.yaw + 1.2, 1.05, rnd); W.pinwheel(b, p.x + 3.4, y, p.z + 2, 0.9, rnd, p.yaw); W.dandelion(b.B, p.x - 3.5, y, p.z - 2, 0.7, rnd); }
// A sailing boat carried by one enormous dandelion seed.
function seedBoat(b, p, rnd) {
  const y = p.ry + 4 + rnd() * 8, A = at(p.x, y, p.z, rnd() * 6), yaw = Math.atan2(A(0, 0, 1)[0] - p.x, A(0, 0, 1)[2] - p.z), s = 1.25, up = 11;
  b.B.add(hullGeo(), 'foliage', mat([p.x, y, p.z], [0, yaw, 0], s), pick(rnd, [0xffffff, 0xd8f0ea, 0xffe6b8])); b.B.add(geo.box, 'std', mat(A(0, -0.05, 0), [0, yaw, 0], [2.7, 0.15, 5.4]), 0xb98a5a);
  b.B.add(geo.box, 'std', mat(A(0, 0.7, -0.8), [0, yaw, 0], [1.8, 1.4, 2]), 0xfbf0dc); b.B.add(geo.cyl24, 'std', mat(A(0, 1.4, -0.8), [Math.PI / 2, yaw, 0], [1.1, 2.3, 0.6]), 0x2f8f8c); for (const k of [-1, 1]) b.B.add(geo.cyl, 'glow', mat(A(k * 0.92, 0.8, -0.8), [0, yaw, Math.PI / 2], [0.28, 0.06, 0.28]), 0xffd890);
  for (const [x, z] of [[-1.3, -2.6], [1.3, -2.6], [-1.3, 2.4], [1.3, 2.4]]) b.B.add(limb([A(x, 0.4, z), A(x * 0.5, up * 0.5, z * 0.5), A(0, up, 0)], 0.05, 0.05, { sides: 4, segs: 5 }), 'std', null, 0xd8c08a);
  const n = 42; for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n) * 6.4, e = A(Math.cos(a) * r, up + 2.6 - r * r * 0.05, Math.sin(a) * r); b.B.add(limb([A(0, up, 0), A(Math.cos(a) * r * 0.5, up + 1.9, Math.sin(a) * r * 0.5), e], 0.06, 0.03, { sides: 3, segs: 4 }), 'std', null, 0xf0dcb0); b.B.add(geo.ico, 'foliage', mat(e, [i, i, 0], [0.95, 0.3, 0.95]), 0xfffaf0); }
}
function coralGiant(b, p, rnd) { W.coralTree(b.B, p.x, p.y - 0.5, p.z, Math.min(8, Math.max(3.6, (p.ry - p.y + 7) / 3.2)), rnd); }
function shellOnRock(b, p, rnd) { const y = raise(b, p, 6.4, p.ry + (rnd() - 0.6) * 3, rnd); W.shellHouse(b.B, p.x, y, p.z, p.yaw, 1.35, rnd); W.seaFan(b.B, p.x + Math.cos(p.yaw) * 5, y, p.z - Math.sin(p.yaw) * 5, 0.9, rnd); }
function fanGiant(b, p, rnd) { W.seaFan(b.B, p.x, p.y - 0.5, p.z, Math.min(6.5, Math.max(3, (p.ry - p.y + 6) / 3.1)), rnd); W.tubes(b.B, p.x + 3, p.y, p.z + 2, 2.6, rnd); }
// A ship that sank long ago, now lying in the sand with coral on its deck.
function wreck(b, p, rnd) {
  const s = 4.2, yaw = p.yaw + 1.1, y = p.y + 2.8, tilt = 0.42, M = mat([p.x, y, p.z], [0.12, yaw, tilt], s), P = (x, yy, z) => new THREE.Vector3(x, yy, z).applyMatrix4(M).toArray();
  b.B.add(hullGeo(), 'foliage', M, 0xb8a8b8); b.B.add(geo.box, 'std', new THREE.Matrix4().multiplyMatrices(M, mat([0, -0.1, 0], [0, 0, 0], [2.3, 0.1, 5])), 0x8a6a58);
  for (const [z, h] of [[-1.2, 4.2], [1.1, 5]]) { b.B.add(limb([P(0, -0.2, z), P(0.05, h * 0.5, z), P(0, h, z)], 0.36, 0.18, { sides: 7, segs: 5 }), 'std', null, 0x6a4c44); for (const k of [0.55, 0.86]) b.B.add(limb([P(-1.5 * (1.4 - k), h * k, z), P(0, h * k + 0.05, z), P(1.5 * (1.4 - k), h * k - 0.1, z)], 0.17, 0.12, { sides: 5, segs: 3 }), 'std', null, 0x6a4c44); b.B.add(sailGeo(), 'foliage', new THREE.Matrix4().multiplyMatrices(M, mat([0, h * 0.52, z + 0.08], [0, 0, 0.05], [1.9, h * 0.34, 1.6])), pick(rnd, [0xf0d8c0, 0x6ab0ac, 0xe8a088])); }
  for (let i = 0; i < 5; i++) { const q = P((rnd() - 0.5) * 1.8, 0, (rnd() - 0.5) * 4.4); W.coralTree(b.B, q[0], q[1], q[2], 0.9 + rnd() * 0.8, rnd); }
  for (let i = 0; i < 6; i++) { const q = P(1.1 + 0.02, -0.25, -2 + i * 0.8); b.B.add(geo.cyl, 'glow', mat(q, [0, yaw, Math.PI / 2 + tilt], [0.32, 0.5, 0.32]), 0xffcf80); }
}
function kettleOnRock(b, p, rnd) { const y = raise(b, p, 6, p.ry + (rnd() - 0.7) * 3, rnd); W.kettleHouse(b.B, p.x, y + 0.5, p.z, p.yaw + (rnd() - 0.5), 1.2, rnd); W.lanternTree(b.B, p.x - Math.cos(p.yaw) * 4.8, y, p.z + Math.sin(p.yaw) * 4.8, 0.7, rnd); }
function lanternGiant(b, p, rnd) { W.lanternTree(b.B, p.x, p.y, p.z, Math.min(4, Math.max(1.8, (p.ry - p.y + 8) / 6)), rnd, pick(rnd, [0xffa838, 0xffc860, 0x58e8d8, 0xff7ab0])); }
function cupGiant(b, p, rnd) { for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(), s = 3.2 - i * 0.8; W.cupFlower(b.B, p.x + Math.cos(a) * i * 2.6, p.y, p.z + Math.sin(a) * i * 2.6, s * Math.max(1, (p.ry - p.y + 2) / 9), rnd, pick(rnd, [0x9a4aa0, 0x4a62c0, 0xc0507a]), pick(rnd, [0x58e8d8, 0xffb860])); } }
function waveBeside(b, p, rnd) { W.iceWave(b.B, p.x, p.y - 0.5, p.z, p.s, p.yaw - Math.PI / 2, rnd); }
function stoveOnRock(b, p, rnd) { const y = raise(b, p, 5.6, p.ry + (rnd() - 0.6) * 3, rnd); W.stoveHouse(b.B, p.x, y, p.z, p.yaw, 1.05, rnd); W.snowPine(b.B, p.x + Math.cos(p.yaw) * 4.3, y, p.z - Math.sin(p.yaw) * 4.3, 0.9, rnd); }
function pineGiant(b, p, rnd) { for (let i = 0; i < 3; i++) { const a = i * 2.1 + rnd(); W.snowPine(b.B, p.x + Math.cos(a) * i * 2, p.y, p.z + Math.sin(a) * i * 2, Math.max(1.8, (p.ry - p.y + 7 - i * 3) / 5), rnd); } }
function gearBeside(b, p, rnd) {
  const r = 5 + rnd() * 3.5, y = Math.max(p.y + r * 0.5, p.ry + (rnd() - 0.35) * 5), yaw = p.yaw + (rnd() - 0.5) * 0.7, c = pick(rnd, [0xc87a48, 0x4a8a84, 0xd8a050]), A = at(p.x, y, p.z, yaw);
  W.bigGear(b, p.x, y, p.z, r, yaw, 1.1 / r, c); const r2 = r * 0.5, q = A(r * 1.12 + r2 * 0.95, r * 0.35, 0); W.bigGear(b, q[0], q[1], q[2], r2, yaw, -1.1 / r2, c === 0x4a8a84 ? 0xd8a050 : 0x4a8a84);
  for (const z of [-1, 1]) for (const x of [-1, 1]) b.B.add(limb([[A(x * r * 0.55, p.y - y - 1, z * r * 0.3)[0], p.y - 1, A(x * r * 0.55, 0, z * r * 0.3)[2]], A(0, 0, z * r * 0.16)], 0.42, 0.3, { sides: 6, segs: 2 }), 'metal', null, 0x3a4652); b.B.add(geo.cyl24, 'metal', mat([p.x, y, p.z], [Math.PI / 2, yaw, 0], [r * 0.16, r * 0.42, r * 0.16]), 0x8a6a4a);
}
function crucibleBeside(b, p, rnd) { W.crucible(b.B, p.x, p.y, p.z, p.yaw + Math.PI / 2, Math.min(2.6, Math.max(1.4, (p.ry - p.y + 6) / 8)), rnd); }
function kilnOnDeck(b, p, rnd) { const y = raise(b, p, 5, p.ry + (rnd() - 0.6) * 3, rnd); W.kiln(b.B, p.x, y, p.z, p.yaw, 1.25, rnd); }
function basaltGiant(b, p, rnd) { W.basalt(b.B, p.x, p.y - 1, p.z, Math.min(5, Math.max(2, (p.ry - p.y + 6) / 5)), rnd, 0x565866, 0xff7a24); }
function urchinOnRock(b, p, rnd) { const y = raise(b, p, 6, p.ry + (rnd() - 0.6) * 3, rnd); W.urchinHouse(b.B, p.x, y, p.z, p.yaw, 1.25, rnd); W.anemone(b.B, p.x + Math.cos(p.yaw) * 4.9, y, p.z - Math.sin(p.yaw) * 4.9, 1.1, rnd); }
function anemoneGiant(b, p, rnd) { const y = raise(b, p, 4.4, p.ry - 1 - rnd() * 3, rnd); W.anemone(b.B, p.x, y, p.z, 3.4, rnd); W.tubes(b.B, p.x + 2.8, y, p.z, 1.2, rnd); }
function crystalGiant(b, p, rnd) { W.shards(b.B, p.x, p.y - 0.5, p.z, Math.min(7, Math.max(2.6, (p.ry - p.y + 7) / 3.6)), rnd, pick(rnd, [0xf0a83a, 0xf0a83a, 0xf08a6a, 0xf6e0b0]), 0xffd890); }
function geodeOnRock(b, p, rnd) { const y = raise(b, p, 6, p.ry + (rnd() - 0.6) * 3, rnd); W.geode(b.B, p.x, y - 0.4, p.z, 1.25, p.yaw, rnd); W.shards(b.B, p.x, y, p.z, 1.1, rnd, 0xf6e0b0, 0xfff0d0); }
function orreryBeside(b, p, rnd) { const y = raise(b, p, 3.4, p.ry - 3, rnd); W.orreryStand(b.B, p.x, y, p.z, 1); W.orrery(b, p.x, y + 7, p.z, 0.72, 0.16 + rnd() * 0.1); }
function observatoryBeside(b, p, rnd) { const y = raise(b, p, 5.6, p.ry + (rnd() - 0.6) * 3, rnd); W.observatory(b.B, p.x, y, p.z, p.yaw + (rnd() - 0.5) * 2, 1.35, rnd); W.starLamp(b.B, p.x + Math.cos(p.yaw) * 4.7, y, p.z - Math.sin(p.yaw) * 4.7, 1.1); }
// A planet on a brass stand, ring and all.
function globeBeside(b, p, rnd) {
  const r = 2.6 + rnd() * 1.8, y = p.ry + 2 + rnd() * 5, c = pick(rnd, [0xe86a5a, 0x4ab0c8, 0xf2d0a0, 0x9a7ae0, 0x5ac08a]);
  b.B.add(limb([[p.x, p.y - 1, p.z], [p.x, y - r * 2.2, p.z], [p.x + r * 1.25, y - r * 0.9, p.z], [p.x + r * 1.35, y, p.z]], 0.6, 0.26, { sides: 9, segs: 16 }), 'metal', null, 0xe0a848); b.B.add(geo.cyl24, 'metal', mat([p.x, p.y, p.z], [0, 0, 0], [2.4, 1.2, 2.4]), 0x3a4a78);
  const g = W.once('planetball', () => { const q = new THREE.SphereGeometry(1, 30, 20).toNonIndexed(); q.deleteAttribute('uv'); return W.paint(q, (k, x, yy, z) => { const s = fbm(x * 1.4 + yy * 0.6 + 4, yy * 5 + z * 0.8 + 4, 3); k.setScalar(0.6 + s * 0.75); }); });
  live(b, 'planets', () => new Turners(b.scene, g, vmat({ roughness: 0.4, side: THREE.FrontSide }))).add(mat([p.x, y, p.z], [Math.PI / 2 - 0.3, 0, 0], r), 0.12 + rnd() * 0.15, c);
  b.B.add(geo.torus, 'metal', mat([p.x, y, p.z], [1.25, 0, 0.2], [r * 1.5, r * 1.5, r * 0.8]), 0xe0a848);
}

// ---------- arches over the route ----------
// f = {A(lx, ly, lz) -> world, yaw, w (half the free width), len, foot(lx, lz) -> ground height there, relative}
const archLine = (f, w, h, z, n = 8, lean = 0) => { const p = []; for (const k of [-1, 1]) { const q = [[k * w * 1.12, f.foot(k * w * 1.12, z) - 1.2, z], [k * w * 1.1, 0, z]]; if (k < 0) p.push(...q); else p.push(...Array.from({ length: n - 1 }, (_, i) => { const a = Math.PI - (i + 1) / n * Math.PI; return [Math.cos(a) * w, h * Math.pow(Math.sin(a), 0.75), z + Math.sin(a) * lean]; }), ...q.reverse()); } return p.map((q) => f.A(...q)); };
function vineArch(b, f, rnd) {
  for (const [z, c, r] of [[-0.5, 0x6f8a34, 0.55], [0.6, 0x8aa044, 0.42]]) b.B.add(limb(archLine(f, f.w + z * 0.5, 9.5 + z, z * 1.4), r, r, { sides: 7, segs: 34 }), 'std', null, c, 0.06);
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + i * 0.105), R = i % 2 ? 1.5 : 2.4, q = f.A(Math.cos(a) * f.w, 9.6 * Math.pow(Math.sin(a), 0.75) + 0.5, -1.3), y2 = f.yaw + Math.PI; live(b, 'wind', () => new Turners(b.scene, rotorGeo(), vmat())).add(mat(q, [0, y2, 0], R), (i % 2 ? -1 : 1) * (0.5 + rnd() * 0.6), WIND[i % WIND.length]); const e = f.A(Math.cos(a) * (f.w + 0.6), 9.6 * Math.pow(Math.sin(a), 0.75) + 0.9, 0.9); b.B.add(geo.sphere, 'std', mat(e, [0.5, a * 3, 0.4], [1.3, 0.12, 0.6]), 0x7c9438); }
}
function ribWalk(b, f, rnd) {
  const n = Math.max(4, Math.min(8, Math.round(f.len / 4.6))), sp = [], bone = 0xf6ead4;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), z = (t - 0.5) * (n - 1) * 4.6, e = 0.72 + Math.sin((t * 0.8 + 0.15) * Math.PI) * 0.34, w = f.w * e, h = 10.5 * e; sp.push(f.A(0, h * 1.03, z)); for (const k of [-1, 1]) b.B.add(limb([f.A(k * 0.2, h, z), f.A(k * w * 0.72, h * 0.9, z + 0.2), f.A(k * w * 1.12, h * 0.5, z + 0.5), f.A(k * w * 1.08, 0.5, z + 0.9), f.A(k * w * 0.95, Math.max(-9, f.foot(k * w * 0.95, z) - 1), z + 1.4)], 0.62, 0.3, { sides: 8, segs: 16 }), 'gloss', null, bone, 0.04); }
  b.B.add(limb(sp, 0.7, 0.55, { segs: n * 3, sides: 8 }), 'gloss', null, bone); for (const q of sp) { b.B.add(geo.sphere, 'gloss', mat(q, [0, f.yaw, 0], [1.1, 0.95, 0.75]), 0xe8d8bc); b.B.add(geo.cone7, 'gloss', mat([q[0], q[1] + 1.2, q[2]], [-0.3, f.yaw, 0], [0.4, 1.8, 0.5]), 0xe8d8bc); }
  for (let i = 0; i < 3; i++) { const q = f.A((rnd() < 0.5 ? -1 : 1) * f.w * 0.55, 9.2, (rnd() - 0.5) * f.len * 0.6); b.B.add(limb([q, [q[0], q[1] - 1.2, q[2]]], 0.04, 0.04, { sides: 4, segs: 2 }), 'std', null, 0x6a5a50); b.B.add(geo.sphere, 'glow', mat([q[0], q[1] - 1.6, q[2]], [0, 0, 0], [0.42, 0.5, 0.42]), 0xffc870); }
}
function lanternArch(b, f, rnd) {
  const cols = [0xffa838, 0xffd070, 0xff7ab0, 0x58e8d8];
  for (const z of [-3.4, 3.4]) { const pts = archLine(f, f.w, 9.5, z, 8, z * -0.3); b.B.add(limb(pts, 0.6, 0.4, { sides: 8, segs: 36 }), 'std', null, 0x3f5a7a, 0.08); const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    for (let i = 0; i < 11; i++) { const q = c.getPointAt(0.22 + i * 0.056), d = 1.2 + rnd() * 1.6, s = 0.75 + rnd() * 0.4; b.B.add(limb([q.toArray(), [q.x, q.y - d, q.z]], 0.06, 0.04, { sides: 4, segs: 2 }), 'std', null, 0x3f5a7a); b.B.add(W.bulbGeo(), 'glow', mat([q.x, q.y - d - s, q.z], [0, 0, 0], s), cols[(i + (z > 0 ? 2 : 0)) % 4]); for (let k = 0; k < 4; k++) { const a = k * 1.57; b.B.add(geo.sphereLo, 'std', mat([q.x + Math.cos(a) * 0.28 * s, q.y - d - 0.08, q.z + Math.sin(a) * 0.28 * s], [0, -a, -0.7], [0.4 * s, 0.06, 0.18 * s]), 0x3f8a80); } } }
}
// The wave you run through: it has broken over the path and stopped there.
function waveTunnel(b, f, rnd) {
  const L = Math.min(f.len, 20), nz = 26, prof = [], w = f.w;
  prof.push([-w * 2.1, null], [-w * 1.75, 0.6], [-w * 1.45, 4]); for (let i = 0; i <= 15; i++) { const a = Math.PI * (1.0 - i / 15 * 0.98); prof.push([Math.cos(a) * w * 1.16 - w * 0.06 + (i > 8 ? 0 : 0), 2 + Math.sin(a) * 9.4]); }
  const outer = prof.slice(), tip = outer[outer.length - 1], inner = []; for (let i = 0; i <= 13; i++) { const a = Math.PI * (0.1 + i / 13 * 0.9); inner.push([Math.cos(a) * w * 0.98 - w * 0.03, 1.8 + Math.sin(a) * 7.6]); } inner.push([-w * 0.98, -1]); void tip;
  const all = outer.concat(inner), m = all.length, pos = [], col = [], idx = [];
  for (let i = 0; i <= nz; i++) { const u = i / nz, z = (u - 0.5) * L, e = Math.pow(Math.sin((u * 0.86 + 0.07) * Math.PI), 0.45); for (let j = 0; j < m; j++) { let [x, y] = all[j]; const n1 = fbm(u * 7 + 2, j * 0.3 + 3, 2) - 0.45, foot = f.foot(-w * 1.6, z) - 1.5; if (y === null) y = foot; if (j >= m - 1) y = Math.min(-1, f.foot(-w, z) - 1); const curl = j > 8 && j < 26 ? (1 - e) * w * 0.5 : 0; x = x - curl + n1 * 0.7; y = y > 0 ? y * (0.55 + 0.45 * e) + n1 * 0.6 : y; const q = f.A(x, y, z + Math.sin(j * 0.45 + u * 5) * 0.5); pos.push(...q); const crest = Math.max(0, 1 - Math.abs(j - 17) / 6), st = Math.max(0, Math.sin(j * 1.25 + fbm(u * 5, j * 0.2, 2) * 9)) ** 3 * (1 - crest), k = 0.42 + Math.min(1, Math.max(0, y / 11)) * 0.45; col.push(k * 0.14 + crest * 0.85 + st * 0.3, k * 0.6 + crest * 0.45 + st * 0.3, k * 0.78 + crest * 0.36 + st * 0.26); } }
  for (let i = 0; i < nz; i++) for (let j = 0; j < m - 1; j++) { const o = i * m + j; idx.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); b.B.add(g, 'ice', null, 0xffffff);
  for (let i = 0; i < 26; i++) { const u = (i + rnd()) / 26, e = Math.pow(Math.sin((u * 0.86 + 0.07) * Math.PI), 0.45), a = 0.1 + rnd() * 0.9, l = 0.7 + rnd() * 1.7, q = f.A(Math.cos(a) * w * 1.05 - (1 - e) * w * 0.4, (2 + Math.sin(a) * 8.6) * (0.55 + 0.45 * e) - l * 0.35, (u - 0.5) * L); b.B.add(geo.cone7, 'ice', mat(q, [Math.PI, 0, 0], [0.24, l, 0.24]), 0xd8fbff); if (i % 2) { const s = f.A(w * (1 + rnd() * 0.35), 4 + rnd() * 7, (u - 0.5) * L * 1.1); b.B.add(geo.ico, 'ice', mat(s, [rnd() * 3, rnd() * 3, 0], 0.1 + rnd() * 0.22), 0xffffff); } }
}
function gearGate(b, f, rnd) {
  const H = 11; for (const k of [-1, 1]) { const q = f.A(k * (f.w + 1.6), 0, 0), g = f.foot(k * (f.w + 1.6), 0); for (let i = 0; i < 7; i++) { const a = i * 1.047, d = i === 6 ? 0 : 1.15, top = H - 1.5 - (i * 2.7) % 4, y0 = g - 2; b.B.add(geo.cyl6, 'flat', mat([q[0] + Math.cos(a) * d, q[1] + (top + y0) / 2, q[2] + Math.sin(a) * d], [0, 0.2, 0], [0.68, top - y0, 0.68]), 0x565866, 0.1); } for (const y of [2.6, 7]) b.B.add(geo.cyl24, 'metal', mat([q[0], q[1] + y, q[2]], [0, 0, 0], [2.05, 0.7, 2.05]), 0xc87a48); }
  b.B.add(limb([f.A(-f.w - 2, H - 1, 0), f.A(0, H + 0.6, 0), f.A(f.w + 2, H - 1, 0)], 0.7, 0.7, { sides: 8, segs: 10 }), 'metal', null, 0x3f6a66);
  const r = 4.2, c = f.A(-1.6, H + 1.4, -1.5); W.bigGear(b, c[0], c[1], c[2], r, f.yaw, 0.28, 0xc87a48); const r2 = 2.4, d = f.A(-1.6 + r * 1.05 + r2 * 0.98, H + 2.3, -1.5); W.bigGear(b, d[0], d[1], d[2], r2, f.yaw, -0.28 * r / r2, 0x4a8a84); const r3 = 1.7, e = f.A(-1.6 - r * 1.02 - r3 * 0.95, H + 0.6, -1.5); W.bigGear(b, e[0], e[1], e[2], r3, f.yaw, -0.28 * r / r3, 0xd8a050);
  for (const k of [-1, 1]) { const q = f.A(k * (f.w + 1.6), H - 0.6, 1.9); b.B.add(geo.cyl24, 'glow', mat(q, [0, 0, 0], [0.9, 0.12, 0.9]), 0xff9a34); b.B.add(limb([q, [q[0], f.A(0, f.foot(k * (f.w + 1.6), 1.9), 0)[1], q[2]]], 0.4, 0.26, { sides: 7, segs: 3 }), 'glow', null, 0xff9430); }
}
function coralArch(b, f, rnd) {
  const cs = W.CORALS, c = pick(rnd, cs), pts = archLine(f, f.w, 9.5, 0), cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))); b.B.add(limb(pts, 1.1, 0.8, { sides: 9, segs: 36 }), 'std', null, c, 0.08);
  for (let i = 0; i < 15; i++) { const t = 0.18 + i * 0.045, q = cv.getPointAt(t), s = 0.7 + rnd() * 0.9; if (i % 3 === 0) W.anemone(b.B, q.x, q.y + 0.4, q.z, 1 + rnd() * 0.4, rnd, cs[(i + 2) % 6]); else W.coralTree(b.B, q.x, q.y + 0.3, q.z, s, rnd, [cs[(i * 5 + 1) % 6]]); }
  for (let i = 0; i < 8; i++) { const q = cv.getPointAt(0.28 + i * 0.062); b.B.add(limb([[q.x, q.y - 0.6, q.z], [q.x + 0.2, q.y - 1.6, q.z], [q.x, q.y - 2.4 - rnd(), q.z]], 0.12, 0.04, { sides: 5, segs: 5 }), 'std', null, 0x48b8a0); }
}
function geodeRing(b, f, rnd) {
  const R = f.w + 2.6, cy = 3.6, rock = W.once('ringrock', () => W.paint(new THREE.TorusGeometry(1, 0.24, 10, 40).toNonIndexed(), (c, x, y, z) => c.setScalar(0.65 + fbm(x * 4 + 5, y * 4 + z * 3 + 5, 3) * 0.8))); b.B.add(rock, 'crag', mat(f.A(0, cy, 0), [0, f.yaw, 0], [R, R, 9]), 0x3a5a64);
  for (let i = 0; i < 46; i++) { const a = -0.42 + (i / 45) * 3.98, lz = (rnd() - 0.5) * 3.2, r = R * 0.84, h = (0.9 + rnd() * 2.0) * (Math.sin(a) > 0.2 ? 1 : 0.6), w = 0.24 + rnd() * 0.3, M = new THREE.Matrix4().multiplyMatrices(mat(f.A(0, cy, 0), [0, f.yaw, 0]), mat([Math.cos(a) * r, Math.sin(a) * r, lz], [(rnd() - 0.5) * 0.5, 0, a + Math.PI / 2 + (rnd() - 0.5) * 0.5], [w, h, w])); b.B.add(shard(), i % 4 === 1 ? 'glow' : 'gem', M, i % 4 === 1 ? 0xffd070 : pick(rnd, [0xf0a83a, 0xf0a83a, 0xf08a6a]), 0.1); }
}
function ringGate(b, f, rnd) {
  const R = f.w + 2.8, cy = 4, c = f.A(0, cy, 0), brass = 0xe0a848; for (const [k, t] of [[1, 5], [0.86, 2.6]]) b.B.add(new THREE.TorusGeometry(R * k, 0.06 * t, 8, 72), 'metal', mat(c, [0, f.yaw, 0]), brass);
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283, big = i % 3 === 0, r = R * 0.93; b.B.add(geo.box, 'metal', new THREE.Matrix4().multiplyMatrices(mat(c, [0, f.yaw, 0]), mat([Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a], [big ? R * 0.13 : R * 0.06, 0.14, 0.24])), big ? 0xf4ecd8 : brass); if (i % 9 === 0) b.B.add(geo.octa, 'glow', new THREE.Matrix4().multiplyMatrices(mat(c, [0, f.yaw, 0]), mat([Math.cos(a) * R * 1.07, Math.sin(a) * R * 1.07, 0], [0, 0, a], 0.5)), 0xffd070); }
  const ball = (r, x) => { const q = new THREE.SphereGeometry(r, 18, 12).translate(x, 0, 0).toNonIndexed(); q.deleteAttribute('uv'); return W.paint(q, (k, px, y, z) => k.setScalar(0.75 + fbm(px * 2 + 40, y * 4 + z + 9, 2) * 0.5)); };
  for (const [i, [r, v, col]] of [[0.95, 0.22, 0xe86a5a], [0.62, -0.34, 0x4ab0c8], [0.45, 0.5, 0xf2e0b8]].entries()) { const T = new Turners(b.scene, ball(r, R), vmat({ roughness: 0.4, side: THREE.FrontSide })); T.add(mat(c, [0, f.yaw, 0]), v, col); T.list[0].a = i * 2.1 + 0.6; b.live.push(T); }
  for (const k of [-1, 1]) { const g = f.foot(k * (R - 0.4), 0); b.B.add(limb([f.A(k * (R - 0.2), g - 1, 0), f.A(k * R * 1.12, Math.min(-1, g * 0.5), 0), f.A(k * R * 0.98, cy - 2, 0)], 0.75, 0.42, { sides: 9, segs: 10 }), 'metal', null, 0x3a4a78); }
}
// Rays gliding over the reef in wide circles, flapping slowly.
function rays(b, rnd) {
  const pos = [], col = [], n = 12, m = 10, P = (u, v) => { const w = Math.abs(u), len = (1 - w) ** 0.8 * 1.5 + 0.12; return [u * 2.6, (1 - w) * 0.22 * Math.sin(v * Math.PI), (0.5 - v) * len * 1.7 - w * w * 0.7]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, v0 = j / m, v1 = (j + 1) / m, q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v0), P(u1, v1), P(u0, v1)], s = ((i * 7 + j * 5) % 11) < 2 ? 1.5 : 1; for (const p of q) { pos.push(...p); col.push(0.25 * s, 0.5 * s, 0.72 * s); } }
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wing.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); wing.computeVertexNormals();
  const time = { value: 0 }, M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }); M.onBeforeCompile = (sh) => { sh.uniforms.jt = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float jt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fl = abs(position.x) / 2.6; transformed.y += sin(jt * 1.5 + float(gl_InstanceID) * 1.9 - fl * 1.4) * fl * fl * 1.3;'); }; M.customProgramCacheKey = () => 'ray';
  const list = b.route.filter((_, i) => i % 14 === 7).map((r) => ({ x: r.p.x, y: r.p.y + 11 + rnd() * 8, z: r.p.z, r: 24 + rnd() * 26, v: (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.06), a: rnd() * 6, s: 1.6 + rnd() * 1.4 })), mesh = new THREE.InstancedMesh(wing, cheapen(M), Math.max(1, list.length)); mesh.count = list.length; mesh.frustumCulled = false; mesh.castShadow = true; b.scene.add(mesh);
  const update = (dt) => { time.value += dt; list.forEach((q, i) => { q.a += q.v * dt; mesh.setMatrixAt(i, mat([q.x + Math.cos(q.a) * q.r, q.y + Math.sin(q.a * 2) * 2, q.z + Math.sin(q.a) * q.r], [0, Math.atan2(-Math.sin(q.a) * q.v, Math.cos(q.a) * q.v), q.v > 0 ? 0.3 : -0.3], q.s)); }); mesh.instanceMatrix.needsUpdate = true; }; update(0); b.live.push({ update });
}

// [piece, radius it needs, how often]
const SETS = {
  vindhem: { arch: vineArch, list: [[dandelionTree, 5], [boatHome, 6.5], [pinwheelTower, 5], [seedBoat, 7], [dandelionTree, 5], [pinwheelTower, 5]] },
  sandara: { arch: ribWalk, list: [[coralGiant, 5], [shellOnRock, 7.5], [fanGiant, 6], [wreck, 13], [coralGiant, 5]] },
  mossmyr: { arch: lanternArch, list: [[lanternGiant, 6], [kettleOnRock, 8], [cupGiant, 7], [lanternGiant, 6]] },
  frostheim: { arch: waveTunnel, list: [[waveBeside, 0], [stoveOnRock, 6.5], [pineGiant, 5], [waveBeside, 0], [pineGiant, 5]] },
  glodverket: { arch: gearGate, list: [[gearBeside, 10], [kilnOnDeck, 6], [crucibleBeside, 8], [basaltGiant, 6], [gearBeside, 10]] },
  korallrev: { arch: coralArch, extra: rays, list: [[coralGiant, 5], [urchinOnRock, 7], [fanGiant, 6], [anemoneGiant, 6], [coralGiant, 5]] },
  kristall: { arch: geodeRing, list: [[crystalGiant, 5], [geodeOnRock, 8], [crystalGiant, 5]] },
  station: { arch: ringGate, list: [[globeBeside, 6.5], [observatoryBeside, 6.5], [orreryBeside, 10], [globeBeside, 6.5]] },
};

// Pieces by name, for the stories.
const BY_NAME = { dandelionTree: [dandelionTree, 5], boatHome: [boatHome, 6.5], pinwheelTower: [pinwheelTower, 5], seedBoat: [seedBoat, 7], coralGiant: [coralGiant, 5], shellOnRock: [shellOnRock, 7.5], fanGiant: [fanGiant, 6], wreck: [wreck, 13], lanternGiant: [lanternGiant, 6], kettleOnRock: [kettleOnRock, 8], cupGiant: [cupGiant, 7], waveBeside: [waveBeside, 0], stoveOnRock: [stoveOnRock, 6.5], pineGiant: [pineGiant, 5], gearBeside: [gearBeside, 10], crucibleBeside: [crucibleBeside, 8], urchinOnRock: [urchinOnRock, 7], anemoneGiant: [anemoneGiant, 6], crystalGiant: [crystalGiant, 5], geodeOnRock: [geodeOnRock, 8], globeBeside: [globeBeside, 6.5], orreryBeside: [orreryBeside, 10], observatoryBeside: [observatoryBeside, 6.5] };
const ROOM = { seedSilo: 5, gantry: 9, digTent: 6, scaffold: 4.5, digger: 6, hullRib: 8, engineBell: 8, barrels: 5.5, brewHouse: 6.5, snowcat: 5.5, weatherMast: 4, balloonStation: 4, scrapHeap: 6, furnace: 5.5, tanks: 6, giantRobot: 7, radar: 5, submarine: 7, tankDome: 6, headframe: 6, drillMachine: 7, orePile: 5.5, dockedShip: 11, controlTower: 5, containers: 6.5, spots: 3 };
const resolve = (x) => (typeof x === 'string' ? BY_NAME[x] : [x, ROOM[x.name] ?? 6]);

export function grandPieces(b) {
  const set = SETS[b.biome.id]; if (!set) return;
  const zoneOf = (ci) => { let z = null; for (const q of b.zones) if (ci >= q.from) z = q; return z; };
  const rnd = rng(b.biome.seed * 71 + 13), T = b.terrain, S = [], ground = (x, z) => { const h = T.height(x, z); return Number.isFinite(h) ? Math.max(h, b.floorY - 0.5) : b.floorY; };
  for (const [ci, c] of b.capsules.entries()) { const zn = zoneOf(ci), n = Math.max(1, Math.ceil(c.a.distanceTo(c.b) / 2)); for (let i = 0; i <= n; i++) { const p = c.a.clone().lerp(c.b, i / n); S.push({ p, hw: Math.max(c.hw, c.kind === 'rail' ? 3 : 1.5), yaw: Math.atan2(c.b.x - c.a.x, c.b.z - c.a.z), kind: c.kind, zone: zn }); } }
  const clear = (x, z) => { let d = 1e9; for (const s of S) d = Math.min(d, Math.hypot(s.p.x - x, s.p.z - z) - s.hw); return d; };
  const spots = (b.settleSpots ||= []).map((q) => ({ x: q.x, z: q.z, r: 9 })); for (const k of b.keep) { spots.push(k); b.settleSpots.push({ x: k.x, y: 0, z: k.z }); } let arches = 0, pieces = 0;
  // Arches first: on straight ground, well apart, with room for the legs.
  const taken = [];
  for (const a of b.areas) {
    const zi = b.areaZone(a); if (a.kind !== 'ground' || a.built || a.round || a.hz < 5 || (zi && !zi.arch) || taken.some((q) => Math.hypot(q.cx - a.cx, q.cz - a.cz) < (zi?.archEvery ?? 62))) continue;
    const w = Math.max(a.hx + 2.4, 7.2), c = Math.cos(a.yaw), s = Math.sin(a.yaw), A = (x, y, z) => [a.cx + x * c + z * s, a.y + y, a.cz - x * s + z * c], len = Math.min(a.hz * 2, 26);
    const legs = [-1, 1].flatMap((k) => [-0.4, 0, 0.4].map((t) => A(k * w * 1.1, 0, t * len)));
    if (legs.some((q) => clear(q[0], q[2]) < 1.2)) continue;
    if (S.some((q) => Math.hypot(q.p.x - a.cx, q.p.z - a.cz) < w + len / 2 && (q.p.y > a.y + 3 || (q.kind === 'rail' && q.p.y > a.y - 2)))) continue;
    if (Math.max(ground(a.cx, a.cz), ...legs.map((q) => ground(q[0], q[2]))) > a.y + 4) continue;
    taken.push(a); arches++; set.arch(b, { A, yaw: a.yaw, w, len, foot: (x, z) => { const q = A(x, 0, z); return ground(q[0], q[2]) - a.y; } }, rnd);
  }
  let i = Math.floor(rnd() * set.list.length), walked = 0, side = 1, last = null;
  for (const s of S) {
    walked += last ? Math.min(6, last.distanceTo(s.p)) : 0; last = s.p; if (walked < (b.quality === 'high' ? 13 : 19)) continue;
    const list = s.zone?.dress ? s.zone.dress.map(resolve) : set.list, [piece, r0] = list[i % list.length], wave = piece === waveBeside; let done = false;
    for (let t = 0; t < 7 && !done; t++) {
      const sd = t % 2 ? -side : side; let r = r0, sc = 1; if (wave) { sc = 1.7 + rnd() * 1.3; r = sc * 4.4; }
      const D = s.hw + r + 2.5 + rnd() * (6 + t * 3), x = s.p.x + Math.cos(s.yaw) * sd * D, z = s.p.z - Math.sin(s.yaw) * sd * D, y = ground(x, z);
      if (y > s.p.y + 3 || clear(x, z) < r + 1.2 || spots.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 1.5) || taken.some((q) => Math.hypot(q.cx - x, q.cz - z) < 13 + r)) continue;
      if (wave && [-1, 1].some((k) => clear(x + Math.sin(s.yaw) * k * sc * 4.6, z + Math.cos(s.yaw) * k * sc * 4.6) < sc * 3)) continue;
      const yaw = Math.atan2(s.p.x - x, s.p.z - z); let gy = y; if (wave) { gy = Math.max(y, s.p.y - 5 - sc * 2); if (gy > y + 1) continue; }
      b.nearby(x, z, 150, () => piece(b, { x, y: gy, z, ry: s.p.y, yaw, s: sc }, rnd)); spots.push({ x, z, r }); b.settleSpots.push({ x, y, z }); pieces++; done = true; side = -sd;
    }
    if (done) walked = 0; else walked -= 4; i++;
  }
  if (set.extra) set.extra(b, rnd);
  b.grand = { arches, pieces, at: taken };
}
