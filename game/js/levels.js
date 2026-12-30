// The ten planets: how each looks, its scenery, and the script that lays out its route.
import * as THREE from 'three';
import * as S from './props.js';
import * as K from './kit.js';
import * as W from './wonders.js';
import { V } from './builder.js';
import { mat } from './util.js';

const { rock, lamp, iceSpike, pipe, island, domeHut } = S;
const { bush, leafPlant, spikes, pebbles, crag, bandLamp } = K;
const { pinwheel, dandelion, boatHouse, ribs, shellHouse, coralTree, seaFan, tubes, kettleHouse, lanternTree, cupFlower, iceWave, stoveHouse, snowPine, 
  basalt, crucible, kiln, bigGear, jellyfish, shoals, urchinHouse, anemone, shards, geode, orrery, orreryStand, observatory, starLamp } = W;

// One part of a settlement, at an offset from its centre in its own frame (z towards the route).
function part(b, q, yaw, lx, lz, fn, room = 7) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = q.x + lx * c + lz * s, z = q.z - lx * s + lz * c;
  const y = b.groundAt(x, z, room);
  if (y === null) return false;
  fn(x, y - 0.05, z);
  return true;
}
// A home on stilts, for wet ground.
function stiltHut(b, x, y, z, yaw, s, rnd, pal) {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; b.B.add(S.geo.cyl, 'std', new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 2 * s, y + 1.1 * s, z + Math.sin(a) * 2 * s).multiply(new THREE.Matrix4().makeScale(0.16 * s, 2.2 * s, 0.16 * s)), 0x5a4030); }
  b.B.add(S.geo.cyl24, 'std', new THREE.Matrix4().makeTranslation(x, y + 2.2 * s, z).multiply(new THREE.Matrix4().makeScale(3.2 * s, 0.3 * s, 3.2 * s)), 0x7a5a3a, 0.05);
  domeHut(b.B, x, y + 2.35 * s, z, yaw, s, rnd, pal);
}

// Scatter big scenery in a ring around the route, away from it.
function scatter(b, box, rnd, n, d0, d1, fn, minGap = 22) {
  minGap = Math.max(minGap, 18) + 8;
  const c = box.getCenter(V()), size = box.getSize(V());
  const R = Math.max(size.x, size.z) / 2;
  n = Math.round(n * Math.min(3, Math.max(1, R / 90)));
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = R * 0.6 + d0 + rnd() * (d1 - d0);
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    if (b.areas.some((ar) => Math.hypot(ar.cx - x, ar.cz - z) < minGap + Math.max(ar.hx, ar.hz))) continue;
    fn(x, c.y, z, rnd, d);
  }
}

// Floating islands with something on top, for the backdrop.
function skyIslands(b, box, rnd, n, top) {
  scatter(b, box, rnd, n, 20, 110, (x, y, z) => {
    const r = 4 + rnd() * 8, yy = y + 22 + rnd() * 30;
    island(b.B, x, yy, z, r, 4 + r * 0.8, b.pal, Math.floor(rnd() * 1000), rnd, true);
    for (let k = 0; k < Math.floor(r / 2.5); k++) {
      const a = rnd() * Math.PI * 2, d = rnd() * r * 0.7;
      top(x + Math.cos(a) * d, yy, z + Math.sin(a) * d);
    }
  }, 16);
}

export const LEVELS = [
  {
    id: 'vindhem', land: { rim: 55, towns: 4,
      top: 0xd0a838, top2: 0xe4c050, top3: 0xa09a38, cliff: 0xcc8078, cliff2: 0x9a5c6c, cliff3: 0xe4a490, low: 0xd8b890, terrace: 6,
      flat(b, q, rnd, far) {
        const k = rnd();
        if (k < 0.34) dandelion(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.9, rnd);
        else if (k < 0.46) pinwheel(b, q.x, q.y, q.z, 1.1 + rnd() * 0.9, rnd);
        else if (k < 0.56) crag(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.8, rnd, 0xc08a80, 0xb09a3a);
        else if (!far) { if (k < 0.7) bush(b.B, q.x, q.y, q.z, 1.1, rnd, [0xe07a6a, 0xf0a070, 0x9a9a3a]); else for (let i = 0; i < 4; i++) spikes(b.B, q.x + (rnd() - 0.5) * 4, q.y, q.z + (rnd() - 0.5) * 4, 0.7 + rnd() * 0.6, rnd, 0xffd890); }
      },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.2 + rnd() * 0.9, rnd, 0xb87a74, 0xb09a3a); },
      shore(b, q, rnd) { crag(b.B, q.x, q.y - 0.6, q.z, 0.6 + rnd() * 0.5, rnd, 0x9a6a70); },
      landmark(b, q, rnd) {
        if (rnd() < 0.45) { pinwheel(b, q.x, q.y, q.z, 4.5 + rnd() * 2, rnd); pinwheel(b, q.x + 12, q.y - 0.5, q.z + 5, 3, rnd); boatHouse(b.B, q.x - 11, q.y - 0.3, q.z + 4, rnd() * 6, 1.5, rnd); }
        else for (let i = 0; i < 3; i++) boatHouse(b.B, q.x + (i % 2) * 14 - 7, q.y - 0.4, q.z + (i >> 1) * 14 - 7, rnd() * 6, 1.1 + rnd() * 0.7, rnd);
      },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { boatHouse(b.B, x, y, z, yaw + 1.2, 1.15, rnd); b.solid(V(x, y, z), 2.2, 6); });
        part(b, q, yaw, 11, -4, (x, y, z) => { boatHouse(b.B, x, y, z, yaw - 0.7, 0.9, rnd); b.solid(V(x, y, z), 1.8, 5); });
        part(b, q, yaw, -10, -5, (x, y, z) => { pinwheel(b, x, y, z, 3, rnd, yaw); b.solid(V(x, y, z), 0.6, 12); });
        part(b, q, yaw, -5, 4, (x, y, z) => { dandelion(b.B, x, y, z, 1.1, rnd); b.solid(V(x, y, z), 0.3, 4); });
        part(b, q, yaw, 5, 5, (x, y, z) => pinwheel(b, x, y, z, 0.8, rnd, yaw));
      },
    },
    features: { run: 3, hop: 3, longjump: 2, climb: 2, ramp: 1, mover: 2, glide: 1, yard: 1, turn: 2 }, name: 'Vindhem', blurb: 'En blåsig guldäng med husstora maskrosor och båtar som blivit hem.',
    detail: { ground: { top: 'lawn', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.7 } },
    style: 'island', seed: 11, gravity: 1,
    sky: { top: 0x1478a8, horizon: 0x9ce4dc, bottom: 0xb8ece0, sun: 0xfff0c0, clouds: { lit: 0xfff6ea, shade: 0xa8c4d8, cover: 0.46, alpha: 1, band: 0xfff0e0, bandAlpha: 0.7, scale: 0.7 } },
    haze: { color: 0xffe0b8, density: 0.0022, falloff: 0.035, offset: -14, max: 0.34 },
    range: { color: 0x8a5a78, height: 150 },
    fog: { color: 0xc4e8e4, near: 170, far: 820 },
    sun: { color: 0xffecc4, intensity: 3.2, dir: [0.55, 0.55, 0.3] }, hemi: { sky: 0xb8d8e8, ground: 0xb08a60, intensity: 1.0 },
    floor: { kind: 'water', color: 0x1f8a90 },
    planets: [{ color: 0xf2a088, size: 40, az: 0.6, el: 0.35, ring: true }, { color: 0xfff0d0, size: 14, az: 1.0, el: 0.5 }],
    music: { root: 196, scale: [0, 2, 4, 7, 9], bpm: 108, wave: 'triangle' },
    pal: { bridge: 'rope', path: 0xd8a878, top: 0xc4a63e, top2: 0xd8bc50, edge: 0x8c8a30, rock: 0xb87c74, rock2: 0x7a4e5c, tufts: 0xb0a03c, flowers: [0xf2604a, 0xf58ab0, 0xfff4e0], trim: 0x8a5a40, pad: 0x2fb8a8, rampTop: 0xc89a80 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.2) { dandelion(b.B, q.x, q.y, q.z, 0.62 + rnd() * 0.25, rnd); b.solid(q, 0.2, 3); }
      else if (k < 0.38) { pinwheel(b, q.x, q.y, q.z, 0.55 + rnd() * 0.25, rnd); b.solid(q, 0.2, 3); }
      else if (k < 0.5) bush(b.B, q.x, q.y, q.z, 0.65, rnd, [0xe07a6a, 0xf0a070]);
      else if (k < 0.6) lamp(b.B, q.x, q.y, q.z, 1, 0xffd890, 0x6e4a34);
      else if (k < 0.88) spikes(b.B, q.x, q.y, q.z, 0.7 + rnd() * 0.5, rnd, 0xffd890);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0xc09a8a);
    },
    vista() {},
    script(b) {
      b.start(16, 12)
        .ground(14, 8).hint('Spring med vänster spak och hoppa med ✕ (mellanslag).').crates('w3').nuts(4)
        .gap(3).ground(10, 7).crates('w2', 1)
        .gap(3.5, 1).ground(10, 7).hint('Slå sönder lådor med □ (J). Muttrarna sugs till dig.').crates('w4', -1)
        .corner(-45, 5)
        .ground(14, 7).checkpoint()
        .stairs(4, 0.7, 2, 5)
        .ground(12, 8).crates('m1 w3').hint('Metallådor tål två slag. Stigen åt sidan leder till något glänsande.')
        .branch(1, (s) => s.gap(4).plat(5).gap(4.5, 1).plat(5).crates('w2').gap(4).plat(6).gear())
        .gap(6.5).ground(10, 7).crates('w3').hint('Långt hopp? Tryck ✕ en gång till i luften för dubbelhopp.')
        .mover(13, 4, 4.5).ground(12, 7).crates('w3 b1').hint('Röda lådor smäller efter en stund. Håll avstånd!')
        .checkpoint()
        .gap(4, -1).ground(8, 7)
        .corner(50, 5)
        .ramp(10, 3, 5).ground(12, 8).crates('w4 g1').hint('Håll in ✕ när du faller, så glider du med Dot.')
        .gap(10, -3).ground(14, 9).nuts(5);
    },
  },
  {
    id: 'sandara', land: { terrace: 5, rim: 60, towns: 2,
      top: 0xe8b48c, top2: 0xf4caa4, top3: 0xd0906e, cliff: 0x8a6a94, cliff2: 0x644a74, cliff3: 0xb08aa8, low: 0xe8c0a0, relief: 1.2,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.24) coralTree(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.9, rnd); else if (k < 0.36) seaFan(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.7, rnd); else if (k < 0.48) tubes(b.B, q.x, q.y, q.z, 1 + rnd() * 0.7, rnd); else if (k < 0.56) crag(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd(), rnd, 0x94749c, null, 0.12); else if (k < 0.6) ribs(b.B, q.x, q.y, q.z, rnd() * 6, 0.6 + rnd() * 0.4, rnd, 5); else if (!far) { if (k < 0.75) anemone(b.B, q.x, q.y, q.z, 0.9, rnd); pebbles(b.B, q.x + 1, q.y, q.z, rnd, 0xf0dcc8); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x86688e, null, 0.15); },
      landmark(b, q, rnd) { if (rnd() < 0.6) ribs(b.B, q.x, q.y - 1, q.z, rnd() * 6, 2.2 + rnd() * 0.9, rnd, 9); else { shellHouse(b.B, q.x, q.y, q.z, rnd() * 6, 2.6, rnd); shellHouse(b.B, q.x + 15, q.y - 0.3, q.z + 4, rnd() * 6, 1.4, rnd); } },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { shellHouse(b.B, x, y, z, yaw, 1.15, rnd); b.solid(V(x, y, z), 3.8, 5); });
        part(b, q, yaw, 11, -3, (x, y, z) => { shellHouse(b.B, x, y, z, yaw - 0.5, 0.8, rnd); b.solid(V(x, y, z), 2.7, 4); });
        part(b, q, yaw, -10, -5, (x, y, z) => { coralTree(b.B, x, y, z, 1.9, rnd); b.solid(V(x, y, z), 0.8, 6); });
        part(b, q, yaw, -5, 5, (x, y, z) => { tubes(b.B, x, y, z, 1.2, rnd); b.solid(V(x, y, z), 0.9, 2); });
      },
    },
    features: { run: 3, hop: 2, longjump: 2, rail: 3, bounce: 2, mover: 1, climb: 1, yard: 1, turn: 2 }, name: 'Sandara', blurb: 'Ett hav som torkat ut. Kvar står korallträd, jätteben och snäckor att bo i.',
    detail: { ground: { top: 'sand', side: 'crag', scale: 0.12, sideScale: 0.085, strength: 0.6 } },
    style: 'island', seed: 23, gravity: 1,
    sky: { top: 0x146a88, horizon: 0xf6a684, bottom: 0xf4b090, sun: 0xfff0d0, clouds: { lit: 0xffe8dc, shade: 0xb08aa8, cover: 0.52, alpha: 0.9, band: 0xffd0c0, bandAlpha: 0.7, scale: 0.7 } },
    haze: { color: 0xe49a80, density: 0.003, falloff: 0.035, offset: -10, max: 0.5 },
    range: { color: 0x7a5a8a, height: 130 },
    fog: { color: 0xdc9c88, near: 140, far: 680 },
    sun: { color: 0xfff0d0, intensity: 2.9, dir: [-0.5, 0.6, 0.45] }, hemi: { sky: 0xa8d0dc, ground: 0xa87068, intensity: 0.95 },
    floor: { kind: 'sand', color: 0xe8bc98 },
    planets: [{ color: 0x5ab8b8, size: 48, az: -0.9, el: 0.42, ring: true }],
    music: { root: 174.6, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 100, wave: 'sawtooth' },
    pal: { path: 0xf4dcc0, top: 0xe8b890, top2: 0xf4ccaa, edge: 0xc08a70, rock: 0x8a6a94, rock2: 0x5a4268, trim: 0x3f8f92, pad: 0x2fb0a8, rampTop: 0xb090b0 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.2) { coralTree(b.B, q.x, q.y, q.z, 0.55 + rnd() * 0.25, rnd); b.solid(q, 0.35, 2); }
      else if (k < 0.34) seaFan(b.B, q.x, q.y, q.z, 0.45, rnd);
      else if (k < 0.52) { tubes(b.B, q.x, q.y, q.z, 0.6, rnd); b.solid(q, 0.5, 1); }
      else if (k < 0.72) anemone(b.B, q.x, q.y, q.z, 0.6, rnd);
      else if (k < 0.82) lamp(b.B, q.x, q.y, q.z, 1, 0xffd8a0, 0x3f6f7a);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0xf6e6d6);
    },
    vista() {},
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(4).ground(10, 7).crates('w2 m1')
        .gap(4.5, 0.8).plat(6)
        .gap(4.5, 0.8).plat(6).crates('w2')
        .gap(4).ground(12, 7).checkpoint().hint('Hoppa upp på rälsen så glider du. Hoppa av med ✕.')
        .rail(30, -2, 4).ground(14, 8).crates('w4 b1')
        .corner(60, 5)
        .ground(10, 7).hint('Studsplattor skickar dig högt upp.').bounce(5)
        .ground(14, 8).crates('m2 w2')
        .branch(-1, (s) => s.gap(4).plat(5).gap(5, 1).plat(5).crates('w2').gap(5, 0.5).plat(6).gear())
        .gap(5).ground(10, 7).checkpoint()
        .rail(36, -1, -6).ground(12, 8).crates('w3 g1')
        .corner(-50, 5)
        .mover(14, 4.5, 5).ground(10, 7)
        .gap(4.5, 1).ground(8, 7).crates('b1 w2').gap(4.5, 1).ground(16, 9).crates('w4');
    },
  },
  {
    id: 'mossmyr', land: { rim: 40, terrace: 3, towns: 2,
      top: 0x2f7a72, top2: 0x4a9a7c, top3: 0x4a5a80, cliff: 0x7a5270, cliff2: 0x533a5a, cliff3: 0x9a6e80, low: 0x2a5a72,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.34) lanternTree(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.7, rnd); else if (k < 0.52) cupFlower(b.B, q.x, q.y, q.z, 1 + rnd() * 1.2, rnd, [0x8a4a9a, 0x4a62b0, 0xb0507a][Math.floor(rnd() * 3)], [0x58e8d8, 0xffb860][Math.floor(rnd() * 2)]); else if (k < 0.62) crag(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd(), rnd, 0x805a78, 0x4a9a80); else if (!far) { leafPlant(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.4, rnd, [0x3f9a94, 0x7a5ab8, 0x4a6ac0][Math.floor(rnd() * 3)]); spikes(b.B, q.x + 1.4, q.y, q.z, 0.8, rnd, 0x8ab0e8); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x7a5270, 0x4a9a80); },
      shore(b, q, rnd) { if (rnd() < 0.6) for (let i = 0; i < 4; i++) { const x = q.x + (rnd() - 0.5) * 8, z = q.z + (rnd() - 0.5) * 8, r = 0.8 + rnd() * 1.2; b.B.add(S.geo.cyl, 'std', new THREE.Matrix4().makeTranslation(x, b.floorY + 0.12, z).multiply(new THREE.Matrix4().makeScale(r, 0.1, r)), 0x3f8a80); b.B.add(S.geo.torus, 'std', new THREE.Matrix4().makeTranslation(x, b.floorY + 0.2, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(r, r, 1)), 0x58b0a0); } else lanternTree(b.B, q.x, q.y, q.z, 1, rnd); },
      landmark(b, q, rnd) { kettleHouse(b.B, q.x, q.y + 0.5, q.z, rnd() * 6, 2.4, rnd); lanternTree(b.B, q.x + 13, q.y, q.z + 3, 2.4, rnd); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { kettleHouse(b.B, x, y + 0.45, z, yaw, 1.05, rnd); b.solid(V(x, y, z), 3.1, 4); });
        part(b, q, yaw, 11, -4, (x, y, z) => { kettleHouse(b.B, x, y + 0.35, z, yaw - 0.6, 0.75, rnd); b.solid(V(x, y, z), 2.3, 3); });
        part(b, q, yaw, -9, -3, (x, y, z) => { lanternTree(b.B, x, y, z, 1.4, rnd); b.solid(V(x, y, z), 0.6, 5); });
        part(b, q, yaw, 5, 5, (x, y, z) => cupFlower(b.B, x, y, z, 1, rnd));
      },
    },
    features: { run: 2, hop: 3, mover: 3, spinner: 2, bounce: 2, ring: 2, climb: 1, yard: 1, turn: 2 }, name: 'Mossmyr', blurb: 'Ett nattligt träsk där växterna är lyktor och folk bor i kittlar.',
    detail: { ground: { top: 'moss', side: 'crag', scale: 0.2, sideScale: 0.1, strength: 0.6 } },
    weather: { rain: { color: 0xa8c8f0, opacity: 0.16, wind: [2, 0.6] }, smoke: 0xb0b0d8 },
    style: 'island', seed: 37, gravity: 1, stars: true,
    sky: { top: 0x120f38, horizon: 0xc0608a, bottom: 0x8a4a80, sun: 0xd0b8ff, clouds: { lit: 0x9a78c0, shade: 0x2a2454, cover: 0.44, alpha: 0.85, band: 0xc07ab0, bandAlpha: 0.5, scale: 0.7 } },
    haze: { color: 0x8a5a9a, density: 0.007, falloff: 0.06, offset: -6, max: 0.7, start: 30 },
    range: { color: 0x342c5c, height: 90 },
    fog: { color: 0x6a4884, near: 80, far: 420 },
    sun: { color: 0xf0e0ff, intensity: 2.0, dir: [0.35, 0.7, -0.5] }, hemi: { sky: 0xa890d0, ground: 0x6a6a58, intensity: 1.35 },
    floor: { kind: 'water', color: 0x5a3070 },
    planets: [{ color: 0xf8e8c8, size: 34, az: 2.2, el: 0.45 }],
    music: { root: 164.8, scale: [0, 3, 5, 7, 10], bpm: 92, wave: 'sine' },
    pal: { bridge: 'rope', wood: 0x7a5a68, wood2: 0x5a4458, rope: 0xd8b888, path: 0xb09a98, top: 0x35847a, top2: 0x54a284, edge: 0x3f6a80, rock: 0x7a5270, rock2: 0x463050, tufts: 0x5a8ab0, trim: 0xb88a48, pad: 0xff9ac0, rampTop: 0x7a7498, light: 0xffc060 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.18) { lanternTree(b.B, q.x, q.y, q.z, 0.42, rnd); b.solid(q, 0.2, 2); }
      else if (k < 0.4) { cupFlower(b.B, q.x, q.y, q.z, 0.55 + rnd() * 0.3, rnd, [0x8a4a9a, 0x4a62b0, 0xb0507a][Math.floor(rnd() * 3)], [0x58e8d8, 0xffb860][Math.floor(rnd() * 2)]); b.solid(q, 0.3, 1.2); }
      else if (k < 0.64) leafPlant(b.B, q.x, q.y, q.z, 0.7, rnd, [0x3f9a94, 0x7a5ab8, 0x4a6ac0][Math.floor(rnd() * 3)]);
      else if (k < 0.88) spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0x8ab0e8);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x7a749a);
    },
    vista() {},
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(3.5).plat(6).gap(3.5, 0.6).plat(6).crates('w2')
        .gap(4).ground(12, 7).checkpoint()
        .mover(14, 4, 4).plat(5).mover(14, 4, 5, 1).ground(10, 7).crates('w3 b1')
        .spinner(4.5, 0.7)
        .ground(12, 8).crates('m1 w3')
        .branch(1, (s) => s.gap(5).plat(5).bounce(4).plat(6).crates('w2').gap(4).plat(5).gear())
        .gap(4.5, 1).ground(10, 7).checkpoint()
        .bounce(5).ground(12, 8).crates('w4 g1').hint('Tryck R1 (E) nära en ring, så svingar du dig över.')
        .corner(-60, 5)
        .ring(14, 0).ground(12, 8).crates('w3')
        .gap(5, -1).plat(6).gap(5, 0).plat(6).gap(5, 1).ground(16, 9).crates('m1 w2');
    },
  },
  {
    id: 'frostheim', land: { terrace: 5, rim: 70, towns: 2,
      top: 0xf6ecf0, top2: 0xfff4ee, top3: 0xdcd0e8, cliff: 0x6ab0c0, cliff2: 0x3f7f9c, cliff3: 0xa8dce0, low: 0x9ad8dc,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.4) snowPine(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.8, rnd); else if (k < 0.52) iceWave(b.B, q.x, q.y, q.z, 0.55 + rnd() * 0.6, rnd() * 6, rnd); else if (k < 0.62) iceSpike(b.B, q.x, q.y, q.z, 1 + rnd(), rnd); else if (k < 0.68) crag(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd() * 0.6, rnd, 0x7ab8c8, 0xffffff); else if (!far) spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0xe8b8d0); },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x68aabc, 0xffffff); },
      landmark(b, q, rnd) { if (rnd() < 0.6) { const a = rnd() * 6; for (let i = 0; i < 3; i++) iceWave(b.B, q.x + Math.cos(a) * i * 13, q.y - 0.5, q.z - Math.sin(a) * i * 13, 2.6 - i * 0.5, a + 0.15 * i, rnd); } else { stoveHouse(b.B, q.x, q.y, q.z, rnd() * 6, 2.1, rnd); snowPine(b.B, q.x + 9, q.y, q.z, 2, rnd); } },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { stoveHouse(b.B, x, y, z, yaw, 1.1, rnd); b.solid(V(x, y, z), 3, 5); });
        part(b, q, yaw, 10, -4, (x, y, z) => { stoveHouse(b.B, x, y, z, yaw - 0.6, 0.8, rnd); b.solid(V(x, y, z), 2.2, 4); });
        part(b, q, yaw, -10, -5, (x, y, z) => { iceWave(b.B, x, y, z, 1.2, yaw + 1, rnd); b.solid(V(x, y, z), 3.4, 5); });
        part(b, q, yaw, -5, 5, (x, y, z) => { snowPine(b.B, x, y, z, 1, rnd); b.solid(V(x, y, z), 0.4, 4); });
      },
    },
    features: { run: 2, hop: 2, spinner: 3, ring: 3, rail: 2, elevator: 1, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Frostheim', blurb: 'En storm som frös mitt i en våg, i rosa morgonljus.',
    detail: { ground: { top: 'snow', side: 'crag', scale: 0.14, sideScale: 0.09, strength: 0.4 } },
    weather: { smoke: 0xfff0f0 },
    style: 'island', seed: 41, gravity: 1,
    sky: { top: 0x3f5cc0, horizon: 0xffa8a0, bottom: 0xffb8a8, sun: 0xfff0c8, clouds: { lit: 0xffe8e0, shade: 0xb898d0, cover: 0.44, alpha: 0.95, band: 0xffb8b0, bandAlpha: 0.7, scale: 0.8 } },
    haze: { color: 0xf0c8d8, density: 0.004, falloff: 0.04, offset: -10, max: 0.5 },
    range: { color: 0x8a8ac0, height: 170, snow: 0xfff0f0 },
    fog: { color: 0xeac4d0, near: 120, far: 600 },
    sun: { color: 0xffdcb8, intensity: 2.6, dir: [-0.6, 0.42, -0.4] }, hemi: { sky: 0xc0b8f0, ground: 0x9ab8c8, intensity: 0.95 },
    floor: { kind: 'ice', color: 0x58c0cc },
    planets: [{ color: 0xffe0d0, size: 34, az: 0.3, el: 0.5 }, { color: 0x8ad0e0, size: 14, az: 0.9, el: 0.62 }],
    music: { root: 220, scale: [0, 2, 3, 7, 8], bpm: 84, wave: 'sine' },
    pal: { path: 0xb0a0b8, top: 0xf8eef2, top2: 0xfff6f0, edge: 0xd8d4ec, rock: 0x70b4c4, rock2: 0x3f7f9c, trim: 0xc89a52, pad: 0xff7a9a, rampTop: 0xc8dce4, light: 0xffc870 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.28) { snowPine(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.25, rnd); b.solid(q, 0.3, 3); }
      else if (k < 0.45) { bandLamp(b.B, q.x, q.y, q.z, 0.85, 0x7a3a34, 0xc89a52, 0xffd8a0); b.solid(q, 0.25, 4); }
      else if (k < 0.66) iceSpike(b.B, q.x, q.y, q.z, 0.6, rnd);
      else if (k < 0.9) spikes(b.B, q.x, q.y, q.z, 0.7, rnd, 0xe8b8d0);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x9ac8d4);
    },
    vista(b, box, rnd) { scatter(b, box, rnd, 9, 0, 70, (x, y, z) => iceWave(b.B, x, y - 6, z, 5 + rnd() * 3, rnd() * 6, rnd), 24); },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(4).ground(10, 7)
        .spinner(4.5, 0.9).ground(10, 7).crates('w3').checkpoint()
        .ring(16, 0).ground(12, 8).crates('m2 w2')
        .corner(70, 5)
        .gap(5, 1).plat(6).gap(5, 1).plat(6).crates('w2 b1')
        .gap(4).ground(12, 8).checkpoint()
        .rail(40, -3, 6).ground(12, 8).crates('w4')
        .branch(-1, (s) => s.spinner(4, 1.1).plat(6).ring(14, 1).plat(6).gear())
        .elevator(6, 5).ground(12, 8).crates('w3 g1')
        .corner(-40, 5)
        .ring(15, -1).ground(10, 7)
        .gap(6.5, 0).ground(16, 9).crates('w3');
    },
  },
  {
    id: 'aurelia', land: { mode: 'city', style: 'porcelain' },
    features: { run: 2, hop: 2, elevator: 3, rail: 3, mover: 2, climb: 2, ring: 1, yard: 1, turn: 2 }, name: 'Aurelia', blurb: 'En storstad av porslin. Spruckna torn lagas med guld, och bilarna är koppar.',
    detail: { deck: { top: 'tile', side: 'flat', scale: 0.16, strength: 0.5, rough: 0.6, metal: 0 } },
    style: 'slab', seed: 53, gravity: 1,
    sky: { top: 0x1f62c4, horizon: 0xa8d8f4, bottom: 0xb8e0f0, sun: 0xfffbe0, clouds: { lit: 0xffffff, shade: 0xb0c4dc, cover: 0.46, alpha: 1, band: 0xfff4d8, bandAlpha: 0.7, scale: 0.7 } },
    haze: { color: 0xa8d4e8, density: 0.0035, falloff: 0.04, offset: -14, max: 0.5 },
    fog: { color: 0xa8d0ea, near: 130, far: 680 },
    sun: { color: 0xfff0d0, intensity: 2.5, dir: [-0.62, 0.55, 0.45] }, hemi: { sky: 0xa8c4ec, ground: 0x8aa890, intensity: 0.95 },
    floor: { kind: 'water', color: 0x3fa890 },
    planets: [{ color: 0xfff6e0, size: 26, az: 2.6, el: 0.5 }],
    music: { root: 196, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 112, wave: 'square' },
    pal: { top: 0xd6d2c8, rock: 0xe8e4da, under: 0x8ba4dc, trim: 0xf2eee4, kerb: 0x2f50b0, light: null, lawn: 0xe08aa8, railStyle: 'china', rail: 0xe0ac3c, pad: 0xe8705c, rampTop: 0xc0cce8, rails: true },
    edge(b, q, rnd) {
      const k = rnd(), A = (g, key, y, sx, sy, sz, c, r = [0, 0, 0]) => b.B.add(g, key, mat([q.x, q.y + y, q.z], r, [sx, sy, sz]), c);
      if (k < 0.4) { // a cup with a flowering cherry in it
        W.cup(b.B, q.x, q.y, q.z, 0.62, 0.9, rnd); A(S.geo.cyl, 'std', 1.3, 0.09, 1.3, 0.09, 0x5a3a3a); for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(); b.B.add(K.ballLo, 'leaf', mat([q.x + (i ? Math.cos(a) * 0.55 : 0), q.y + 2.1 + (i ? rnd() * 0.3 : 0.35), q.z + (i ? Math.sin(a) * 0.55 : 0)], [0, a, 0], i ? 0.55 : 0.78), [0xf4a0bc, 0xf8bcd0, 0xec84a8][i % 3]); } b.solid(q, 0.6, 2.4);
      } else if (k < 0.65) { // a lamp: a round paper lantern on a china post
        A(S.geo.cyl, 'gloss', 1.3, 0.11, 2.6, 0.11, 0xf4f0e6); A(S.geo.sphere, 'gloss', 0.18, 0.34, 0.24, 0.34, 0x2747a6); A(S.geo.sphere, 'glow', 2.9, 0.38, 0.34, 0.38, 0xffe2a0); A(S.geo.torus, 'metal', 2.9, 0.39, 0.39, 0.5, 0xe0ac3c, [Math.PI / 2, 0, 0]); b.solid(q, 0.2, 3);
      } else if (k < 0.82) { W.cup(b.B, q.x, q.y, q.z, 0.55, 0.75, rnd); W.cup(b.B, q.x, q.y + 0.72, q.z, 0.46, 0.65, rnd); b.solid(q, 0.55, 1.3); }
      else { for (let i = 0; i < 3; i++) b.B.add(S.geo.box, 'gloss', mat([q.x + Math.cos(i * 2.1) * 0.36, q.y + 0.24, q.z + Math.sin(i * 2.1) * 0.36], [0, i * 1.1, 0], 0.5), 0xfdfaf2); b.solid(q, 0.6, 0.5); }
    },
    vista() {},
    script(b) {
      b.start(16, 12)
        .ground(14, 8).crates('w3').nuts(4)
        .gap(4).ground(10, 6).gap(4, 1).ground(10, 6).crates('m2')
        .elevator(6, 5).ground(12, 8).checkpoint()
        .rail(36, 0, -5).ground(12, 8).crates('w4 b1')
        .corner(-90, 5)
        .mover(14, 4, 4).ground(10, 6).mover(14, 4, 4.5, 1.5).ground(12, 8).crates('m1 w3')
        .branch(1, (s) => s.gap(4).plat(5).elevator(5, 4.5).plat(6).ring(14, 0).plat(6).gear())
        .checkpoint()
        .stairs(5, 0.6, 1.8, 5).ground(10, 7)
        .rail(44, -4, 8).ground(12, 8).crates('w3 g1')
        .corner(60, 5)
        .gap(5, 1).plat(5).gap(5, 1).plat(5).gap(5, 0).ground(18, 10).crates('w4');
    },
  },
  {
    id: 'glodverket', genSeed: 4, land: { terrace: 5, rim: 60, sea: true, base: 3, towns: 2,
      top: 0x5a5860, top2: 0x6e6a6c, top3: 0x44464e, cliff: 0x3c3e4a, cliff2: 0x2c2e38, cliff3: 0x565058, low: 0x8a3a1c, relief: 1.1,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.3) basalt(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd() * 0.8, rnd, 0x50525e, 0xff7a24); else if (k < 0.38) { const r = 1.4 + rnd() * 2; bigGear(b, q.x, q.y + r * 0.35, q.z, r, rnd() * 6, (rnd() < 0.5 ? -1 : 1) * 0.5 / r, [0xc87a48, 0x4a8a84, 0xd8a050][Math.floor(rnd() * 3)]); } else if (k < 0.46) kiln(b.B, q.x, q.y - 0.2, q.z, rnd() * 6, 0.8 + rnd() * 0.4, rnd); else if (k < 0.52) shards(b.B, q.x, q.y, q.z, 0.9, rnd, 0xd8582a, 0xffa040); else if (!far) { spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0x6ac0b0); pebbles(b.B, q.x + 1, q.y, q.z, rnd, 0x3c3e48); } },
      slope(b, q, rnd) { basalt(b.B, q.x, q.y - 1.5, q.z, 1.3 + rnd() * 0.7, rnd, 0x464854, 0xff7a24); },
      landmark(b, q, rnd) { const y = q.y, r = 6 + rnd() * 3; bigGear(b, q.x, y + r * 0.8, q.z, r, 0.4, 0.09, 0xc87a48); bigGear(b, q.x + Math.cos(0.4) * r * 1.6, y + r * 1.0, q.z - Math.sin(0.4) * r * 1.6, r * 0.55, 0.4, -0.16, 0x4a8a84); crucible(b.B, q.x - 12, y, q.z + 5, rnd() * 6, 1.7, rnd); kiln(b.B, q.x + 3, y - 0.3, q.z + 14, rnd() * 6, 1.9, rnd); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -2, (x, y, z) => { kiln(b.B, x, y, z, yaw, 1.15, rnd); b.solid(V(x, y, z), 3.6, 6); });
        part(b, q, yaw, -11, -3, (x, y, z) => { crucible(b.B, x, y, z, yaw + 0.3, 1, rnd); b.solid(V(x, y, z), 3, 7); });
        part(b, q, yaw, 9, -5, (x, y, z) => { bigGear(b, x, y + 2.6, z, 3.4, yaw, 0.2, 0xc87a48); bigGear(b, x + Math.cos(yaw) * 5.4, y + 3.6, z - Math.sin(yaw) * 5.4, 1.9, yaw, -0.36, 0x4a8a84); b.solid(V(x, y, z), 3, 6); });
        part(b, q, yaw, 5, 6, (x, y, z) => { basalt(b.B, x, y, z, 0.6, rnd, 0x50525e, 0xff7a24); b.solid(V(x, y, z), 1.4, 3); });
      },
    },
    features: { run: 2, hop: 2, mover: 3, spinner: 2, elevator: 2, rail: 2, ring: 1, climb: 1, yard: 1, turn: 2 }, name: 'Glödverket', blurb: 'En smedja av jättekugghjul, basaltpelare och rinnande metall.',
    detail: { ground: { top: 'regolith', side: 'crag', scale: 0.14, sideScale: 0.08, strength: 0.7 }, deck: { top: 'panel', strength: 0.5, rough: 0.5, metal: 0.35 } },
    weather: { smoke: 0x5a5a64 },
    style: 'slab', seed: 67, gravity: 1,
    sky: { top: 0x0f2a34, horizon: 0xe0743c, bottom: 0xf08a48, sun: 0xffc070, clouds: { lit: 0xd8784a, shade: 0x1c343e, cover: 0.38, alpha: 0.95, band: 0xff9a5a, bandAlpha: 0.5, scale: 0.7 } },
    haze: { color: 0xa8583a, density: 0.005, falloff: 0.06, offset: -6, max: 0.65, start: 40 },
    range: { color: 0x24343e, height: 130 },
    fog: { color: 0x7c5450, near: 110, far: 560 },
    sun: { color: 0xffc890, intensity: 2.6, dir: [0.5, 0.5, 0.3] }, hemi: { sky: 0x80b0b8, ground: 0xb05a38, intensity: 1.7 },
    floor: { kind: 'lava', color: 0xff5a10 },
    planets: [{ color: 0x58a098, size: 45, az: 1.4, el: 0.4 }],
    music: { root: 146.8, scale: [0, 1, 3, 5, 7, 8], bpm: 120, wave: 'sawtooth' },
    pal: { top: 0x4a7a78, rock: 0x343844, under: 0x24262e, trim: 0xd08a48, kerb: 0x9a5a38, light: 0xffa040, seams: 0x2f5a5a, pad: 0xe0862c, rampTop: 0x5a8a86, rail: 0xe08a3a },
    edge(b, q, rnd, a) {
      const k = rnd();
      if (k < 0.2) { bigGear(b, q.x, q.y + 0.5, q.z, 0.75, a.yaw + Math.PI / 2, 0.8, [0xc87a48, 0xd8a050][Math.floor(rnd() * 2)]); b.solid(q, 0.5, 1.2); }
      else if (k < 0.4) lamp(b.B, q.x, q.y, q.z, 1, 0xffb060, 0x9a5a38);
      else if (k < 0.55) { basalt(b.B, q.x, q.y - 0.9, q.z, 0.3, rnd, 0x50525e, 0xff7a24); b.solid(q, 0.6, 0.9); }
      else if (k < 0.72) pipe(b.B, q.x, q.y + 0.4, q.z, q.x + Math.cos(a.yaw) * 2, q.y + 0.4, q.z - Math.sin(a.yaw) * 2, 0.2, 0xc87a48);
      else if (k < 0.85) shards(b.B, q.x, q.y, q.z, 0.4, rnd, 0xd8582a, 0xffa040);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x3c3e48);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 7, 0, 80, (x, y, z) => { const r = 14 + rnd() * 10; bigGear(b, x, y - 2, z, r, rnd() * 6, 0.5 / r, [0x8a5a44, 0x3a6664][Math.floor(rnd() * 2)]); }, 30);
    },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(4).ground(8, 6).gap(4.5).ground(8, 6).crates('m2 w1')
        .mover(14, 4, 3.5).ground(10, 7).checkpoint()
        .spinner(4.5, 1.2).ground(10, 7).crates('b2 w3')
        .corner(80, 5)
        .rail(40, 2, -6).ground(12, 8).crates('m2 w2')
        .elevator(7, 5).ground(10, 7).checkpoint()
        .branch(-1, (s) => s.gap(5).plat(5).gap(5, 1).plat(5).mover(13, 4, 4).plat(6).gear())
        .gap(5, 1).ground(8, 6).gap(5, -1).ground(8, 6).crates('w3 b1')
        .corner(-70, 5)
        .ring(16, 0).ground(10, 7).crates('w3 g1')
        .mover(15, 4, 4.5).ground(16, 10).crates('m1 w3');
    },
  },
  {
    id: 'korallrev', land: { rim: -30, terrace: 5, towns: 2,
      top: 0x38a898, top2: 0x5cc4a4, top3: 0x2a8a94, cliff: 0xe08a7a, cliff2: 0xb8607a, cliff3: 0xf4b090, low: 0xfdf0dc, sea: true, base: -24, relief: 1.4, upBias: 0.68, beach: 3.2,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.3) coralTree(b.B, q.x, q.y, q.z, 1 + rnd() * 1.1, rnd); else if (k < 0.44) seaFan(b.B, q.x, q.y, q.z, 1.1 + rnd() * 0.7, rnd); else if (k < 0.58) tubes(b.B, q.x, q.y, q.z, 1.2 + rnd() * 0.8, rnd); else if (k < 0.66) crag(b.B, q.x, q.y - 0.5, q.z, 1 + rnd(), rnd, 0xe89a88, 0x48b8a0); else if (!far) { anemone(b.B, q.x, q.y, q.z, 1, rnd); anemone(b.B, q.x + 1.6, q.y, q.z + 0.8, 0.7, rnd); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.4 + rnd(), rnd, 0xd88078, 0x48b8a0); },
      shore(b, q, rnd) { const k = rnd(); if (k < 0.4) coralTree(b.B, q.x, q.y, q.z, 0.9, rnd); else if (k < 0.7) tubes(b.B, q.x, q.y, q.z, 0.9, rnd); else pebbles(b.B, q.x, q.y, q.z, rnd, 0xf8e0d0); },
      landmark(b, q, rnd) { coralTree(b.B, q.x, q.y - 0.5, q.z, 4.2, rnd); urchinHouse(b.B, q.x + 13, q.y - 0.2, q.z, rnd() * 6, 1.7, rnd); urchinHouse(b.B, q.x - 9, q.y - 0.2, q.z + 8, rnd() * 6, 1.1, rnd); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { urchinHouse(b.B, x, y, z, yaw, 1.15, rnd); b.solid(V(x, y, z), 3.4, 4); });
        part(b, q, yaw, 10, -4, (x, y, z) => { urchinHouse(b.B, x, y, z, yaw - 0.6, 0.8, rnd); b.solid(V(x, y, z), 2.4, 3); });
        part(b, q, yaw, -10, -4, (x, y, z) => { coralTree(b.B, x, y, z, 2.2, rnd); b.solid(V(x, y, z), 0.9, 6); });
        part(b, q, yaw, -4, 6, (x, y, z) => anemone(b.B, x, y, z, 1.2, rnd));
      },
    },
    features: { run: 2, hop: 3, mover: 2, bounce: 2, ring: 3, rail: 2, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Korallrev', blurb: 'Ett rev ovanför ytan, där maneter och fiskstim simmar i luften.',
    detail: { ground: { top: 'lawn', side: 'crag', scale: 0.12, sideScale: 0.11, strength: 0.65 } },
    style: 'island', seed: 79, gravity: 1,
    sky: { top: 0x1a78a8, horizon: 0xc0f0e4, bottom: 0xd8f8ec, sun: 0xfff8dc, clouds: { lit: 0xffffff, shade: 0x8ab8d0, cover: 0.5, alpha: 0.95, band: 0xffe0dc, bandAlpha: 0.6, scale: 0.7 } },
    haze: { color: 0xb8e8e0, density: 0.0025, falloff: 0.04, offset: -8, max: 0.4 },
    fog: { color: 0xb0e0dc, near: 150, far: 720 },
    sun: { color: 0xfff4dc, intensity: 2.8, dir: [0.45, 0.7, 0.4] }, hemi: { sky: 0xb0e4f0, ground: 0xc08a80, intensity: 1.0 },
    floor: { kind: 'water', color: 0x18a8b8 },
    planets: [{ color: 0xffd0c0, size: 26, az: -1.2, el: 0.4 }, { color: 0xffffff, size: 12, az: -0.8, el: 0.55 }],
    music: { root: 220, scale: [0, 2, 4, 7, 9], bpm: 104, wave: 'triangle' },
    pal: { bridge: 'rope', wood: 0xf4e4d0, wood2: 0xd8b8a8, rope: 0x3fa8a0, top: 0xfbe8d0, top2: 0xfff4e0, edge: 0xf0b0a0, rock: 0xe08c7c, rock2: 0xa8587a, tufts: 0x48b8a0, trim: 0x2f9f9a, pad: 0x8a62c8, rampTop: 0xf4c0ac },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.22) { coralTree(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.2, rnd); b.solid(q, 0.35, 2); }
      else if (k < 0.36) seaFan(b.B, q.x, q.y, q.z, 0.45, rnd);
      else if (k < 0.52) { tubes(b.B, q.x, q.y, q.z, 0.6, rnd); b.solid(q, 0.5, 1); }
      else if (k < 0.8) anemone(b.B, q.x, q.y, q.z, 0.62, rnd);
      else if (k < 0.9) lamp(b.B, q.x, q.y, q.z, 0.95, 0xfff0c0, 0x2f9f9a);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0xf4c8b8);
    },
    vista(b, box, rnd) {
      const js = [], fs = []; let n = 0;
      for (const r of b.route) { n++; if (n % 3 === 0) { const a = rnd() * 6.28, d = 24 + rnd() * 26, s = 1.6 + rnd() * 2.6; js.push({ x: r.p.x + Math.cos(a) * d, y: r.p.y + 7 + rnd() * 16, z: r.p.z + Math.sin(a) * d, s, color: [0xffa8c0, 0xc8a8ff, 0xffd0a0, 0xa8f0f0][Math.floor(rnd() * 4)] }); }
        if (n % 9 === 4) fs.push({ x: r.p.x, y: r.p.y + 7 + rnd() * 6, z: r.p.z, rx: 22 + rnd() * 26, rz: 18 + rnd() * 22, up: 2.5, n: b.quality === 'high' ? 46 : 20, w: 3.4, s: 0.5 + rnd() * 0.35, v: 5 + rnd() * 3, color: [0xffa050, 0xffe070, 0xff8aa8, 0x90e8e0][Math.floor(rnd() * 4)] }); }
      jellyfish(b, js); shoals(b, fs);
    },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(4).plat(6).gap(4.5).plat(6).crates('w2')
        .gap(4).ground(12, 8).checkpoint()
        .mover(16, 4.5, 5).ground(10, 7).crates('w3 b1')
        .bounce(6).ground(12, 8).crates('m1 w3')
        .ring(16, -2).ground(12, 8).checkpoint()
        .branch(1, (s) => s.gap(5, -1).plat(5).gap(6, 0).plat(5).crates('w2').gap(6, 1).plat(6).gear())
        .rail(38, -2, 7).ground(12, 8).crates('w4 g1')
        .corner(-60, 5)
        .gap(6, 0).plat(5).mover(14, 4, 4).plat(6).gap(5, 1).ground(16, 10).crates('w3');
    },
  },
  {
    id: 'kristall', land: { terrace: 4, rim: -40, towns: 2,
      top: 0x3f7078, top2: 0x5a8c8a, top3: 0x35586a, cliff: 0x3a6470, cliff2: 0x284858, cliff3: 0x5f8a88, low: 0x14242c, relief: 1.2,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.36) shards(b.B, q.x, q.y, q.z, 0.9 + rnd() * 1.3, rnd, [0xf0a83a, 0xf0a83a, 0xf08a6a, 0xf6e0b0][Math.floor(rnd() * 4)]); else if (k < 0.46) geode(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.6, rnd() * 6, rnd); else if (k < 0.6) crag(b.B, q.x, q.y - 0.4, q.z, 0.9 + rnd(), rnd, 0x3a5a64, null, 0.2); else if (!far) { leafPlant(b.B, q.x, q.y, q.z, 0.8, rnd, 0x3f8a88); pebbles(b.B, q.x + 1, q.y, q.z, rnd, 0xd8a050); } },
      slope(b, q, rnd) { if (rnd() < 0.55) crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x34505a, null, 0.2); else shards(b.B, q.x, q.y - 0.3, q.z, 1.2, rnd); },
      landmark(b, q, rnd) { geode(b.B, q.x, q.y - 1, q.z, 3.2 + rnd() * 1.2, rnd() * 6, rnd); shards(b.B, q.x, q.y, q.z, 2.6, rnd, 0xf08a6a, 0xffc0a0); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -2, (x, y, z) => { geode(b.B, x, y, z, 1.35, yaw, rnd); b.solid(V(x, y, z), 2, 6); });
        part(b, q, yaw, 11, -3, (x, y, z) => { shards(b.B, x, y, z, 2, rnd, 0xf6e0b0, 0xfff0d0); b.solid(V(x, y, z), 1.4, 5); });
        part(b, q, yaw, -10, -3, (x, y, z) => { shards(b.B, x, y, z, 1.7, rnd, 0xf08a6a, 0xffc0a0); b.solid(V(x, y, z), 1.3, 5); });
        part(b, q, yaw, 0, -2.2, (x, y, z) => starLamp(b.B, x, y, z, 1.4, 0xffe0a0));
      },
    },
    features: { run: 2, hop: 2, spinner: 3, elevator: 2, ring: 3, rail: 2, climb: 1, yard: 1, turn: 2 }, name: 'Kristallgrottan', blurb: 'Insidan av en jättesten, fodrad med honungsgula kristaller.',
    detail: { ground: { top: 'regolith', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.7 } },
    style: 'island', seed: 83, gravity: 1, stars: true,
    sky: { top: 0x0a1c26, horizon: 0x2f6a70, bottom: 0x4a8a84, sun: 0xffe0a0, clouds: { alpha: 0, bandAlpha: 0, nebula: 0xa06020 } },
    haze: { color: 0x3a7a78, density: 0.008, falloff: 0.035, offset: -14, max: 0.75 },
    fog: { color: 0x2a5258, near: 60, far: 360 },
    sun: { color: 0xffe4b8, intensity: 2.3, dir: [0.4, 0.65, 0.2] }, hemi: { sky: 0x90c8cc, ground: 0x8a6a40, intensity: 2.0 },
    floor: { kind: 'void', color: 0x0c1e26 },
    planets: [{ color: 0xf0b050, size: 50, az: 0.0, el: 0.3, ring: true }],
    music: { root: 185, scale: [0, 2, 3, 6, 7, 10], bpm: 90, wave: 'sine' },
    pal: { path: 0xb08a5a, top: 0x3c5e66, top2: 0x4c7278, edge: 0x2e4a54, rock: 0x34505a, rock2: 0x1c303a, tufts: 0x5a9a90, trim: 0xe0a848, pad: 0xff8a6a, rampTop: 0x5a7a7c, light: 0xffc860 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.45) { shards(b.B, q.x, q.y, q.z, 0.45 + rnd() * 0.3, rnd, [0xf0a83a, 0xf08a6a, 0xf6e0b0][Math.floor(rnd() * 3)]); b.solid(q, 0.4, 1.3); }
      else if (k < 0.6) starLamp(b.B, q.x, q.y, q.z, 0.85, 0xffe0a0);
      else if (k < 0.8) leafPlant(b.B, q.x, q.y, q.z, 0.6, rnd, 0x3f8a88);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0xd8a050);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 14, 5, 90, (x, y, z) => { b.B.far = false; geode(b.B, x, y - 12 + rnd() * 10, z, 4 + rnd() * 4, rnd() * 6, rnd); b.B.far = true; }, 26);
    },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(4.5).plat(6).gap(4.5, 1).plat(6)
        .spinner(4.5, 1.0).ground(10, 7).checkpoint()
        .elevator(6, 5).ground(10, 7).crates('m2 w2')
        .ring(16, 0).plat(6).ring(16, 0).ground(12, 8).crates('w3 b1')
        .corner(90, 5)
        .ground(8, 7).checkpoint()
        .spinner(5, -1.2).spinner(4, 1.4).ground(12, 8).crates('w4 g1')
        .branch(-1, (s) => s.gap(5).plat(5).elevator(6, 4.5).plat(5).gap(5).plat(6).gear())
        .rail(40, -3, -6).ground(12, 8).crates('m1 w2')
        .corner(-60, 5)
        .gap(6, 1).plat(5).gap(6, 0).ground(16, 10).crates('w3');
    },
  },
  {
    id: 'neonia', land: { mode: 'city', style: 'radio' },
    features: { run: 2, hop: 2, rail: 3, mover: 3, elevator: 2, ring: 2, spinner: 1, yard: 1, turn: 2 },
    name: 'Neonia', blurb: 'En stad av radiorör, högtalare och skivspelare som pulserar i takt med musiken.',
    detail: { deck: { top: 'panel', side: 'panel', scale: 0.2, strength: 0.5, rough: 0.5, metal: 0.1 } },
    style: 'slab', seed: 131, gravity: 1,
    sky: { top: 0x123e5c, horizon: 0xf4b080, bottom: 0xe8906a, sun: 0xffe8a8, clouds: { lit: 0xffe0a8, shade: 0x8a7a70, cover: 0.44, alpha: 0.9, band: 0xffc888, bandAlpha: 0.7, scale: 0.8 } },
    haze: { color: 0xc87a50, density: 0.004, falloff: 0.05, offset: -30, max: 0.7, start: 50 },
    fog: { color: 0xb89a80, near: 130, far: 700 },
    sun: { color: 0xffd8a0, intensity: 2.0, dir: [0.65, 0.42, -0.5] }, hemi: { sky: 0x7ab0c8, ground: 0x8a5a4a, intensity: 0.85 },
    floor: { kind: 'void', color: 0xa8683c },
    planets: [{ color: 0xffe0b0, size: 44, az: 2.2, el: 0.46, ring: true }],
    music: { root: 174.6, scale: [0, 3, 5, 7, 10], bpm: 118, wave: 'sawtooth' },
    pal: { top: 0x3f7276, rock: 0x4a2c28, under: 0x2a1c1a, trim: 0xd08a4c, kerb: 0xe4d2a8, chevrons: 0xe0583a, light: null, railStyle: 'steel', rail: 0xe0583a, pad: 0xe8b040, rampTop: 0x5a8c8c, rails: true },
    edge(b, q, rnd, a) {
      const k = rnd(), A = (g, key, y, sx, sy, sz, c, r = [0, 0, 0]) => b.B.add(g, key, mat([q.x, q.y + y, q.z], r, [sx, sy, sz]), c);
      if (k < 0.42) { // a street lamp that is a small vacuum tube
        A(S.geo.cyl, 'metal', 0.6, 0.14, 1.2, 0.14, 0x3a2c28); A(S.geo.cyl24, 'gloss', 1.35, 0.42, 0.4, 0.42, 0x4a2c28); A(S.geo.cyl24, 'metal', 1.57, 0.44, 0.08, 0.44, 0xd08a4c); A(S.geo.cyl, 'metal', 2.05, 0.17, 0.7, 0.17, 0x6a666c); A(S.geo.cyl6, 'glow', 2.15, 0.17, 1.0, 0.17, 0xff9a3a); A(S.geo.sphere, 'glass', 2.1, 0.38, 0.78, 0.38, 0xffe2c0); A(S.geo.sphereLo, 'metal', 2.86, 0.09, 0.12, 0.09, 0xd8d0c8); b.solid(q, 0.4, 2.8);
      } else if (k < 0.66) { // a loudspeaker facing the walkway
        const yaw = a.yaw + ((q.x - a.cx) * Math.cos(a.yaw) - (q.z - a.cz) * Math.sin(a.yaw) > 0 ? -1 : 1) * Math.PI / 2, f = (o) => [q.x + Math.sin(yaw) * o, q.z + Math.cos(yaw) * o]; b.B.add(S.roundBox(0.95, 1.5, 0.8, 0.1), 'gloss', mat([q.x, q.y + 0.75, q.z], [0, yaw, 0]), [0x99552e, 0xecdcb6, 0x3f8c88][Math.floor(rnd() * 3)]); for (const [y, r] of [[0.5, 0.36], [1.15, 0.2]]) { const [x, z] = f(0.41), [x2, z2] = f(0.45); b.B.add(S.geo.torus, 'metal', mat([x, q.y + y, z], [0, yaw, 0], [r, r, 0.5]), 0xd08a4c); b.B.add(S.geo.cyl24, 'std', mat([x, q.y + y, z], [Math.PI / 2, yaw, 0], [r * 0.95, 0.06, r * 0.95]), 0x2c2220); b.B.add(S.geo.sphereLo, 'metal', mat([x2, q.y + y, z2], [0, yaw, 0], [r * 0.4, r * 0.4, 0.06]), 0xe0b068); } b.solid(q, 0.55, 1.5);
      } else if (k < 0.84) { A(S.geo.cyl24, 'gloss', 0.22, 0.6, 0.44, 0.6, 0x3a2c28); A(S.geo.cyl24, 'metal', 0.55, 0.48, 0.3, 0.48, [0xecdcb6, 0xe0583a, 0xd08a4c][Math.floor(rnd() * 3)]); b.B.add(S.geo.box, 'glow', mat([q.x, q.y + 0.72, q.z], [0, rnd() * 6, 0], [0.08, 0.05, 0.8]), 0xffc070); b.solid(q, 0.55, 0.7); }
      else for (let i = 0; i < 5; i++) b.B.add(S.geo.torus, 'metal', mat([q.x, q.y + 0.1 + i * 0.17, q.z], [Math.PI / 2, 0, 0], [0.5, 0.5, 1.2]), 0xd08a4c);
    },
    vista() {},
    script(b) {
      b.start(16, 12)
        .ground(14, 8).crates('w3').nuts(4).hint('Akta trafiken! Bilarna flyger mellan tornen.')
        .gap(4).ground(10, 7).gap(4.5, 1).ground(10, 7).crates('m2 w1')
        .mover(15, 4.5, 4.5).ground(12, 8).checkpoint()
        .rail(44, -2, 8).ground(12, 8).crates('w4 b1')
        .corner(-80, 5)
        .elevator(7, 5).ground(10, 7)
        .branch(1, (s) => s.gap(5).plat(5).ring(15, 0).plat(5).gap(5, 1).plat(6).gear())
        .ring(16, 0).ground(12, 8).crates('w3 g1')
        .mover(15, 4, 4, 1.5).ground(14, 9).crates('m1 w3');
    },
  },
  {
    id: 'station', land: { terrace: 4, rim: -40, towns: 2,
      top: 0xc8c0d0, top2: 0xdcd4dc, top3: 0xa49cb8, cliff: 0x8a80a0, cliff2: 0x5f5880, cliff3: 0xb0a4b8, low: 0x2a2c48, relief: 1.1,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.32) crag(b.B, q.x, q.y - 0.4, q.z, 0.7 + rnd() * 1.1, rnd, 0x9a90ac, null, 0.2); else if (k < 0.42) starLamp(b.B, q.x, q.y, q.z, 1.6, 0xffd070); else if (k < 0.5) observatory(b.B, q.x, q.y - 0.2, q.z, rnd() * 6, 0.8 + rnd() * 0.4, rnd); else if (k < 0.58) shards(b.B, q.x, q.y, q.z, 1, rnd, 0x6a8ae0, 0xb0d0ff); else if (!far) pebbles(b.B, q.x, q.y, q.z, rnd, 0x8a80a0); },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.4 + rnd(), rnd, 0x877da0, null, 0.2); },
      landmark(b, q, rnd) { orreryStand(b.B, q.x, q.y, q.z, 1.5); orrery(b, q.x, q.y + 10, q.z, 1.05, 0.15); observatory(b.B, q.x + 18, q.y - 0.3, q.z, rnd() * 6, 1.8, rnd); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -2, (x, y, z) => { observatory(b.B, x, y, z, yaw, 1.2, rnd); b.solid(V(x, y, z), 3.6, 4); });
        part(b, q, yaw, 11, -4, (x, y, z) => { observatory(b.B, x, y, z, yaw - 0.7, 0.85, rnd); b.solid(V(x, y, z), 2.6, 3); });
        part(b, q, yaw, -11, -4, (x, y, z) => { orreryStand(b.B, x, y, z, 0.55); orrery(b, x, y + 3.6, z, 0.36, 0.3); b.solid(V(x, y, z), 1.2, 4); });
        part(b, q, yaw, -4, 6, (x, y, z) => starLamp(b.B, x, y, z, 1.2));
      },
    },
    features: { run: 2, hop: 2, longjump: 2, spinner: 2, rail: 3, elevator: 2, ring: 2, mover: 2, bounce: 1, yard: 1, turn: 2 }, name: 'Stjärnstationen', blurb: 'Ett planetarium på en asteroid, där planeterna far förbi på mässingsarmar.',
    detail: { ground: { top: 'regolith', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.65 }, deck: { top: 'panel', strength: 0.35, rough: 0.35, metal: 0.4 } },
    style: 'slab', seed: 101, gravity: 0.72, stars: true,
    sky: { top: 0x05061c, horizon: 0x3a2a6a, bottom: 0x5a3a7a, sun: 0xfff0d0, clouds: { alpha: 0, bandAlpha: 0, nebula: 0x7a3a8a } },
    haze: { color: 0x3a2f6a, density: 0.005, falloff: 0.03, offset: -14, max: 0.6 },
    fog: { color: 0x241c4a, near: 90, far: 460 },
    sun: { color: 0xfff0dc, intensity: 2.5, dir: [0.6, 0.5, -0.4] }, hemi: { sky: 0x9a90e0, ground: 0x4a3a50, intensity: 1.05 },
    floor: { kind: 'void', color: 0x08061c },
    planets: [{ color: 0xf09a6a, size: 110, az: 1.9, el: -0.05, ring: true }, { color: 0x8ad0d0, size: 22, az: -0.6, el: 0.45 }],
    music: { root: 164.8, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 100, wave: 'square' },
    pal: { top: 0x2f4478, rock: 0x24305a, under: 0x161c3a, trim: 0xe0a848, kerb: 0xc89440, light: 0xffd070, seams: 0x5a70a8, pad: 0xff8a6a, rampTop: 0x3f5690, rail: 0xe0a848 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.3) { starLamp(b.B, q.x, q.y, q.z, 0.95); b.solid(q, 0.2, 2.6); }
      else if (k < 0.45) { b.B.add(S.geo.sphere, 'gloss', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.75, q.z).multiply(new THREE.Matrix4().makeScale(0.42, 0.42, 0.42)), [0xe86a5a, 0x4ab0c8, 0xf2e0b8][Math.floor(rnd() * 3)]); b.B.add(S.geo.torus, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.75, q.z).multiply(new THREE.Matrix4().makeRotationX(1.2)).multiply(new THREE.Matrix4().makeScale(0.66, 0.66, 0.5)), 0xe0a848); b.B.add(S.geo.cyl, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.18, q.z).multiply(new THREE.Matrix4().makeScale(0.2, 0.36, 0.2)), 0xe0a848); b.solid(q, 0.45, 1.2); }
      else if (k < 0.6) shards(b.B, q.x, q.y, q.z, 0.42, rnd, 0x6a8ae0, 0xb0d0ff);
      else if (k < 0.75) lamp(b.B, q.x, q.y, q.z, 0.9, 0xffe0a0, 0xc89440);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x8a80a0);
    },
    vista(b, box, rnd) {
      const c = box.getCenter(V()); orrery(b, c.x, box.max.y + 34, c.z, 9, 0.035); // the great one, turning over everything
      scatter(b, box, rnd, 18, 30, 160, (x, y, z) => rock(b.B, x, y - 20 + rnd() * 60, z, 3 + rnd() * 5, rnd, 0x8a80a0), 14);
    },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4).hint('Låg gravitation här: du hoppar högre och längre.')
        .gap(6).ground(10, 6).gap(6, 1.5).ground(10, 6).crates('m2 w2')
        .spinner(5, 1.0).ground(10, 7).checkpoint()
        .rail(40, 0, 6).ground(12, 8).crates('w4 b1')
        .elevator(7, 5).ground(10, 7)
        .ring(16, 0).ground(10, 7).checkpoint()
        .corner(-90, 5)
        .mover(15, 4, 4).ground(8, 6)
        .spinner(4.5, -1.3).ground(10, 7).crates('m2 w2')
        .branch(1, (s) => s.gap(6, 1).plat(5).gap(6, 1).plat(5).ring(15, 0).plat(6).gear())
        .rail(50, -3, -8).ground(12, 8).crates('w4 g1').checkpoint()
        .corner(60, 5)
        .gap(7, 2).plat(5).gap(7, 0).plat(5).bounce(6).ground(18, 12).crates('w4 m1');
    },
  },
];
