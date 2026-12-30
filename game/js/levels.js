// The ten planets: how each looks, its scenery, and the script that lays out its route.
import * as THREE from 'three';
import * as S from './props.js';
import * as K from './kit.js';
import { V } from './builder.js';

const { tree, pine, palm, rock, mushroom, crystal, cottage, lamp, cactus, stall, iceSpike, coral, tower, block,
  pipe, tank, chimney, antenna, dome, balloon, cloud, arch, spire, mesa, windmillBase, fence, banner, kelp,
  lighthouse, boat, island, flower, domeHut, outpost, waterTower, mast, landingPad, generator } = S;
const { ballTree, bush, acacia, leafPlant, spikes, pebbles, crag, stepHouse, pipeTower, sails, coneHut, mossTree, mossRock,
  bandLamp, globeLamp, saucer, gourd, thornTree, resort } = K;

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
    id: 'vindhem', land: { rim: 60, towns: 4,
      top: 0x5f6e28, top2: 0x6f7e30, top3: 0x4a5c22, cliff: 0xc4b592, cliff2: 0xa89a7a, cliff3: 0xd6c8a4, low: 0x9a8a62, terrace: 6,
      flat(b, q, rnd, far) {
        const k = rnd();
        if (k < 0.24) acacia(b.B, q.x, q.y, q.z, 1.2 + rnd() * 0.7, rnd);
        else if (k < 0.44) ballTree(b.B, q.x, q.y, q.z, 1.1 + rnd() * 0.7, rnd);
        else if (k < 0.54) crag(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.8, rnd, 0xcdbf9e, 0x5c6c26);
        else if (!far) { if (k < 0.7) leafPlant(b.B, q.x, q.y, q.z, 0.9, rnd, 0x7cb83a, rnd() * 1.2); else { for (let i = 0; i < 4; i++) spikes(b.B, q.x + (rnd() - 0.5) * 4, q.y, q.z + (rnd() - 0.5) * 4, 0.6 + rnd() * 0.6, rnd); pebbles(b.B, q.x, q.y, q.z, rnd); } }
      },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.2 + rnd() * 0.9, rnd, 0xc4b592, 0x5c6c26); },
      shore(b, q, rnd) { crag(b.B, q.x, q.y - 0.6, q.z, 0.6 + rnd() * 0.5, rnd, 0x9a927e); },
      landmark(b, q, rnd) {
        if (rnd() < 0.5) { pipeTower(b.B, q.x, q.y - 1, q.z, 1.4, rnd); pipeTower(b.B, q.x + 13, q.y - 1, q.z + 6, 1.05, rnd); stepHouse(b.B, q.x - 12, q.y - 0.4, q.z + 4, rnd() * 6, 1.3, rnd, { dome: 0x7a5a94 }); }
        else for (let i = 0; i < 4; i++) stepHouse(b.B, q.x + (i % 2) * 15 - 7, q.y - 0.5, q.z + (i >> 1) * 15 - 7, rnd() * 6, 1 + rnd() * 0.6, rnd, { dome: [0xa0603a, 0x7a5a94, 0x4a8a7c, 0x8a7a4a][i] });
      },
      settle(b, q, rnd, yaw) {
        const domes = [0xa0603a, 0x7a5a94, 0x4a8a7c], d = Math.floor(rnd() * 3);
        part(b, q, yaw, 0, -1, (x, y, z) => { stepHouse(b.B, x, y, z, yaw, 1, rnd, { dome: domes[d], tiers: 3 }); b.solid(V(x, y, z), 3.7, 7); });
        part(b, q, yaw, 10, -4, (x, y, z) => { stepHouse(b.B, x, y, z, yaw - 0.4, 0.8, rnd, { dome: domes[(d + 1) % 3], tiers: 2 }); b.solid(V(x, y, z), 3, 5); });
        part(b, q, yaw, -11, -6, (x, y, z) => { pipeTower(b.B, x, y, z, 0.9, rnd); b.solid(V(x, y, z), 2.2, 14); });
        part(b, q, yaw, 5, 4, (x, y, z) => globeLamp(b.B, x, y, z, 1.1));
        part(b, q, yaw, -5, 5, (x, y, z) => { ballTree(b.B, x, y, z, 1, rnd); b.solid(V(x, y, z), 0.6, 3); });
      },
    },
    features: { run: 3, hop: 3, longjump: 2, climb: 2, ramp: 1, mover: 2, glide: 1, yard: 1, turn: 2 }, name: 'Vindhem', blurb: 'Gröna dalar, stenbyar med metallkupoler och höga pelartorn.',
    detail: { ground: { top: 'lawn', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.75 } },
    style: 'island', seed: 11, gravity: 1,
    sky: { top: 0x1c4690, horizon: 0x8fb4d8, bottom: 0xb0c8dc, sun: 0xfff2d4, clouds: { lit: 0xffffff, shade: 0x8c9cb8, cover: 0.46, alpha: 1, band: 0xf4f8ff, bandAlpha: 0.6, scale: 0.7 } },
    haze: { color: 0x8ea6bc, density: 0.0035, falloff: 0.035, offset: -12, max: 0.5 },
    range: { color: 0x6a6484, height: 150 },
    fog: { color: 0x94acc4, near: 130, far: 650 },
    sun: { color: 0xffecc6, intensity: 2.9, dir: [0.55, 0.6, 0.3] }, hemi: { sky: 0xa4b8d8, ground: 0x565a34, intensity: 0.8 },
    floor: { kind: 'water', color: 0x3a7484 },
    planets: [{ color: 0xf2d0a0, size: 40, az: 0.6, el: 0.35 }, { color: 0xb9c8ff, size: 18, az: 1.0, el: 0.5, ring: true }],
    music: { root: 196, scale: [0, 2, 4, 7, 9], bpm: 108, wave: 'triangle' },
    pal: { bridge: 'rope', path: 0x86643e, top: 0x66762c, top2: 0x748434, edge: 0x4c5c22, rock: 0xc0b190, rock2: 0x8a7c62, tufts: 0x6f8a30, flowers: [0xe89a90, 0xe8d8b0, 0xd8b040], trim: 0x8a6a48, pad: 0x3a9a8a, rampTop: 0xb0a484 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.2) { ballTree(b.B, q.x, q.y, q.z, 0.75 + rnd() * 0.3, rnd); b.solid(q, 0.5, 2.5); }
      else if (k < 0.3) { acacia(b.B, q.x, q.y, q.z, 0.9, rnd); b.solid(q, 0.3, 3); }
      else if (k < 0.42) leafPlant(b.B, q.x, q.y, q.z, 0.75, rnd, 0x7cb83a, 0.6 + rnd());
      else if (k < 0.52) globeLamp(b.B, q.x, q.y, q.z, 1);
      else if (k < 0.85) spikes(b.B, q.x, q.y, q.z, 0.7 + rnd() * 0.6, rnd);
      else pebbles(b.B, q.x, q.y, q.z, rnd);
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
    id: 'sandara', land: { terrace: 5, rim: 60,
      top: 0xc09250, top2: 0xd0a868, top3: 0xa87c42, cliff: 0xc2bca8, cliff2: 0x98927f, cliff3: 0xdad6c8, low: 0xc8ac78, relief: 1.2,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.3) crag(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd() * 1.1, rnd, 0xd2c8aa, null, 0.12); else if (k < 0.45) cactus(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.5, rnd); else if (k < 0.52) thornTree(b.B, q.x, q.y, q.z, 0.8, rnd); else if (!far) { spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0xe8f0d0); pebbles(b.B, q.x + 1, q.y, q.z, rnd, 0xb8a480); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0xc8bc9a, null, 0.15); },
      landmark(b, q, rnd) { if (rnd() < 0.6) { coneHut(b.B, q.x, q.y - 0.3, q.z, 1.5, rnd); coneHut(b.B, q.x + 13, q.y - 0.3, q.z + 4, 1, rnd); sails(b.B, q.x - 10, q.y - 0.3, q.z + 6, rnd() * 3, 1.5, rnd); } else for (let i = 0; i < 3; i++) crag(b.B, q.x + i * 6 - 6, q.y - 2, q.z + (i % 2) * 5, 3 + rnd() * 1.6, rnd, 0xd6ccb0, null, 0.2); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -1, (x, y, z) => { coneHut(b.B, x, y, z, 1.15, rnd); b.solid(V(x, y, z), 3.9, 4); });
        part(b, q, yaw, 10, 0, (x, y, z) => { sails(b.B, x, y, z, yaw + 0.4, 1, rnd); });
        part(b, q, yaw, -9, -3, (x, y, z) => { waterTower(b.B, x, y, z, 1, { tank: 0xb8a884, trim: 0x8a5a3a }); b.solid(V(x, y, z), 1.5, 6); });
        part(b, q, yaw, 5, -10, (x, y, z) => { mast(b.B, x, y, z, 1, { trim: 0xc8762c }); b.solid(V(x, y, z), 0.8, 16); });
        part(b, q, yaw, -6, 5, (x, y, z) => { generator(b.B, x, y, z, yaw, 1, rnd, { light: 0xffc845 }); b.solid(V(x, y, z), 1.3, 2); });
      },
    },
    features: { run: 3, hop: 2, longjump: 2, rail: 3, bounce: 2, mover: 1, climb: 1, yard: 1, turn: 2 }, name: 'Sandara', blurb: 'Ljus öken med vita klippor, tältsegel och räls över avgrunden.',
    detail: { ground: { top: 'sand', side: 'crag', scale: 0.12, sideScale: 0.085, strength: 0.6 } },
    style: 'island', seed: 23, gravity: 1,
    sky: { top: 0x4c6884, horizon: 0xb4bec4, bottom: 0xcfc8b4, sun: 0xfff0cc, clouds: { lit: 0xf2f0ea, shade: 0x7c8a98, cover: 0.38, alpha: 0.95, band: 0xe4e0d4, bandAlpha: 0.6, scale: 0.7 } },
    haze: { color: 0xc4bca4, density: 0.0035, falloff: 0.035, offset: -10, max: 0.5 },
    range: { color: 0x9a9280, height: 130 },
    fog: { color: 0xbcb8a8, near: 130, far: 620 },
    sun: { color: 0xffeac0, intensity: 3.0, dir: [-0.5, 0.6, 0.45] }, hemi: { sky: 0xb4c4d4, ground: 0x8a7448, intensity: 0.85 },
    floor: { kind: 'sand', color: 0xc8ac78 },
    planets: [{ color: 0xc8b090, size: 40, az: -0.9, el: 0.42, ring: true }],
    music: { root: 174.6, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 100, wave: 'sawtooth' },
    pal: { path: 0x98683a, top: 0xc89c5a, top2: 0xd8b478, edge: 0xa07e48, rock: 0xbcb5a0, rock2: 0x7e7868, trim: 0x7a6a4c, pad: 0xd8822c, rampTop: 0xb8ac8c },
    edge(b, q, rnd, a) {
      const k = rnd();
      if (k < 0.18) { cactus(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd); b.solid(q, 0.35, 2.5); }
      else if (k < 0.32) crag(b.B, q.x, q.y - 0.2, q.z, 0.42, rnd, 0xd2c8aa, null, 0.1);
      else if (k < 0.42 && !a.round) stall(b.B, q.x, q.y, q.z, a.yaw + Math.PI / 2, 0.8, rnd, [0xd8822c, 0x2f8a88, 0xc8a040]);
      else if (k < 0.52) lamp(b.B, q.x, q.y, q.z, 1, 0xffd8a0, 0x4a5464);
      else if (k < 0.75) spikes(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.4, rnd, 0xe8f0d0);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0xb8a480);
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
    id: 'mossmyr', land: { rim: 40, terrace: 3,
      top: 0x4c6034, top2: 0x646e2e, top3: 0x385648, cliff: 0x5a5446, cliff2: 0x443f36, cliff3: 0x706a48, low: 0x1f4a48,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.3) mossTree(b.B, q.x, q.y, q.z, 1.1 + rnd() * 0.7, rnd); else if (k < 0.45) mossRock(b.B, q.x, q.y, q.z, 1 + rnd() * 1.2, rnd); else if (k < 0.58) mushroom(b.B, q.x, q.y, q.z, 0.7 + rnd() * 0.7, rnd, [0x7a4a9a, 0x3a8a94][Math.floor(rnd() * 2)], 0x8a8a78, 0x9fe0c8); else if (!far) { leafPlant(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd, [0x6a9a2a, 0x2c3a3c, 0x7a5ab0][Math.floor(rnd() * 3)]); spikes(b.B, q.x + 1.4, q.y, q.z, 0.8, rnd, 0x7aa8a0); } },
      slope(b, q, rnd) { mossRock(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd); },
      shore(b, q, rnd) { if (rnd() < 0.5) for (let i = 0; i < 4; i++) b.B.add(S.geo.cyl, 'leaf', new THREE.Matrix4().makeTranslation(q.x + (rnd() - 0.5) * 7, b.floorY + 0.1, q.z + (rnd() - 0.5) * 7).multiply(new THREE.Matrix4().makeScale(0.7 + rnd(), 0.1, 0.7 + rnd())), 0x3f5a1c); else mossTree(b.B, q.x, q.y, q.z, 1, rnd); },
      landmark(b, q, rnd) { mossTree(b.B, q.x, q.y, q.z, 3, rnd); saucer(b.B, q.x + 16, q.y - 0.3, q.z, 1.5, rnd, { wall: 0x5a5e50, roof: 0x2a3a40, band: 0x2a4a50, light: 0x5ae8f0 }); },
      settle(b, q, rnd, yaw) {
        const pal = { wall: 0x6a6656, roof: 0x34503a, trim: 0x4a4438, window: 0x6af0f0, base: 0x3a342c };
        part(b, q, yaw, 0, 0, (x, y, z) => { stiltHut(b, x, y, z, yaw, 1, rnd, pal); b.solid(V(x, y, z), 3, 6); });
        part(b, q, yaw, 10, -4, (x, y, z) => { saucer(b.B, x, y, z, 0.8, rnd, { wall: 0x5a5e50, roof: 0x2a3a40, band: 0x2a4a50, light: 0x5ae8f0 }); b.solid(V(x, y, z), 3.4, 4); });
        part(b, q, yaw, -8, 2, (x, y, z) => { mossTree(b.B, x, y, z, 1.2, rnd); b.solid(V(x, y, z), 0.7, 5); });
        part(b, q, yaw, -3, 7, (x, y, z) => bandLamp(b.B, x, y, z, 1, 0x2a3234, 0x4a6a6a, 0x9ff6f0));
      },
    },
    features: { run: 2, hop: 3, mover: 3, spinner: 2, bounce: 2, ring: 2, climb: 1, yard: 1, turn: 2 }, name: 'Mossmyr', blurb: 'Ett mörkt, regnigt träsk där mossan hänger från träden.',
    detail: { ground: { top: 'moss', side: 'crag', scale: 0.2, sideScale: 0.1, strength: 0.7 } },
    weather: { rain: { color: 0xa8c8c8, opacity: 0.2, wind: [2, 0.6], lightning: true } },
    style: 'island', seed: 37, gravity: 1,
    sky: { top: 0x1a2024, horizon: 0x8a5438, bottom: 0x5a4a34, sun: 0xffa060, clouds: { lit: 0x9a5838, shade: 0x221f22, cover: 0.3, alpha: 0.95, band: 0xc87038, bandAlpha: 0.5, scale: 0.7 } },
    haze: { color: 0x2c5a58, density: 0.008, falloff: 0.06, offset: -6, max: 0.75, start: 30 },
    range: { color: 0x24302c, height: 90 },
    fog: { color: 0x4a4a3c, near: 70, far: 380 },
    sun: { color: 0xb4ecf0, intensity: 2.6, dir: [0.3, 0.75, -0.5] }, hemi: { sky: 0x74b8c4, ground: 0x5a5c34, intensity: 1.7 },
    floor: { kind: 'water', color: 0x3a5a2a },
    planets: [],
    music: { root: 164.8, scale: [0, 3, 5, 7, 10], bpm: 92, wave: 'sine' },
    pal: { bridge: 'rope', wood: 0x6a5a48, wood2: 0x4a4038, rope: 0x9a9070, path: 0x6a8088, top: 0x466458, top2: 0x5a7450, edge: 0x5a6a28, rock: 0x3a342c, rock2: 0x24211c, tufts: 0x4a8a5a, trim: 0x5a4a3a, pad: 0x4ae0c0, rampTop: 0x4f6468 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.16) { mossTree(b.B, q.x, q.y, q.z, 0.75, rnd); b.solid(q, 0.4, 3); }
      else if (k < 0.32) { mushroom(b.B, q.x, q.y, q.z, 0.5 + rnd() * 0.4, rnd, [0x7a4a9a, 0x3a8a94][Math.floor(rnd() * 2)], 0x8a8a78, 0x9fe0c8); b.solid(q, 0.3, 2); }
      else if (k < 0.55) leafPlant(b.B, q.x, q.y, q.z, 0.7, rnd, [0x8ab82a, 0x34484a, 0x7a5ab0][Math.floor(rnd() * 3)]);
      else if (k < 0.65) bandLamp(b.B, q.x, q.y, q.z, 0.85, 0x2a3234, 0x4a6a6a, 0x9ff6f0);
      else if (k < 0.85) spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0x7aa8a0);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x3a4a34);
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
    id: 'frostheim', land: { terrace: 5, rim: 70,
      top: 0xa8bcd4, top2: 0xc0d0e2, top3: 0x8a9fbe, cliff: 0x4a5264, cliff2: 0x363d4e, cliff3: 0x5e6678, low: 0x8ab4c8,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.42) pine(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.8, rnd, { snow: true, pine: 0x2f5a58 }); else if (k < 0.6) crag(b.B, q.x, q.y - 0.4, q.z, 0.8 + rnd() * 0.8, rnd, 0x586074, 0xc4d4e6); else if (k < 0.68) iceSpike(b.B, q.x, q.y, q.z, 0.8 + rnd(), rnd); else if (!far) leafPlant(b.B, q.x, q.y, q.z, 0.9, rnd, 0x4aa09a); },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x4e566a, 0xc4d4e6); },
      landmark(b, q, rnd) { saucer(b.B, q.x, q.y - 0.4, q.z, 2, rnd, { snow: 0xd4e0ee }); mast(b.B, q.x + 14, q.y, q.z, 1.3, { trim: 0xc8762c }); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -2, (x, y, z) => { saucer(b.B, x, y, z, 1.15, rnd, { snow: 0xd4e0ee }); b.solid(V(x, y, z), 4.4, 5); });
        part(b, q, yaw, 11, -4, (x, y, z) => { mast(b.B, x, y, z, 1, { trim: 0xc8762c }); b.solid(V(x, y, z), 0.8, 16); });
        part(b, q, yaw, -9, 1, (x, y, z) => { generator(b.B, x, y, z, yaw, 1, rnd, { light: 0xffb02e }); b.solid(V(x, y, z), 1.3, 2); });
        for (const lx of [-6, 6]) part(b, q, yaw, lx, 6, (x, y, z) => { bandLamp(b.B, x, y, z, 1.2); b.solid(V(x, y, z), 0.3, 4); });
      },
    },
    features: { run: 2, hop: 2, spinner: 3, ring: 3, rail: 2, elevator: 1, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Frostheim', blurb: 'Snö, isspiror och norrsken över fruset hav.',
    detail: { ground: { top: 'snow', side: 'crag', scale: 0.14, sideScale: 0.09, strength: 0.55 } },
    style: 'island', seed: 41, gravity: 1, stars: true,
    sky: { top: 0x141c3c, horizon: 0x5a7094, bottom: 0x8a9cb4, sun: 0xc8dcf4, clouds: { lit: 0x8c98b4, shade: 0x2c3450, cover: 0.42, alpha: 0.85, band: 0x8a90ac, bandAlpha: 0.5, scale: 0.8 } },
    haze: { color: 0x6a80a0, density: 0.005, falloff: 0.04, offset: -10, max: 0.6 },
    range: { color: 0x4a5674, height: 170, snow: 0xc8d4e6 },
    fog: { color: 0x627898, near: 110, far: 540 },
    sun: { color: 0xd8e4ff, intensity: 2.0, dir: [-0.5, 0.6, -0.4] }, hemi: { sky: 0x8aa4d0, ground: 0x6a7890, intensity: 1.0 },
    floor: { kind: 'ice', color: 0x6a9cb8 }, aurora: true,
    planets: [{ color: 0xe8f0ff, size: 34, az: 0.3, el: 0.5 }, { color: 0xffb0d8, size: 14, az: 0.9, el: 0.62 }],
    music: { root: 220, scale: [0, 2, 3, 7, 8], bpm: 84, wave: 'sine' },
    pal: { path: 0x6e6858, top: 0xb4c6dc, top2: 0xc8d6e6, edge: 0x98acc8, rock: 0x565e72, rock2: 0x363d4e, trim: 0x4a5264, pad: 0x3f7ac8, rampTop: 0x8a90a0, light: 0x9ff0ff },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.25) { pine(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd, { snow: true, pine: 0x2f5a58 }); b.solid(q, 0.3, 3); }
      else if (k < 0.45) { bandLamp(b.B, q.x, q.y, q.z, 1); b.solid(q, 0.25, 4); }
      else if (k < 0.6) leafPlant(b.B, q.x, q.y, q.z, 0.7, rnd, 0x4aa09a);
      else if (k < 0.72) iceSpike(b.B, q.x, q.y, q.z, 0.6, rnd);
      else if (k < 0.86) spikes(b.B, q.x, q.y, q.z, 0.7, rnd, 0xb8d0c8);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x5a6070);
    },
    vista() {},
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
    id: 'aurelia', land: { mode: 'city', style: 'deco' },
    features: { run: 2, hop: 2, elevator: 3, rail: 3, mover: 2, climb: 2, ring: 1, yard: 1, turn: 2 }, name: 'Aurelia', blurb: 'En gammal storstad i ljus sten, mässing och hängande trädgårdar.',
    detail: { deck: { top: 'pave', side: 'blocks', scale: 0.13, strength: 0.7, rough: 0.92, metal: 0 } },
    style: 'slab', seed: 53, gravity: 1,
    sky: { top: 0x16418c, horizon: 0x86b0dc, bottom: 0xa8c4dc, sun: 0xfff0d0, clouds: { lit: 0xffffff, shade: 0x8fa4c0, cover: 0.5, alpha: 1, band: 0xf4f8ff, bandAlpha: 0.7, scale: 0.7 } },
    haze: { color: 0x7f9cbc, density: 0.004, falloff: 0.04, offset: -14, max: 0.6 },
    fog: { color: 0x86a4c4, near: 110, far: 640 },
    sun: { color: 0xffe9c2, intensity: 3.0, dir: [-0.62, 0.55, 0.45] }, hemi: { sky: 0x9ab4d8, ground: 0x5a5a40, intensity: 0.85 },
    floor: { kind: 'water', color: 0x2a6a78 },
    planets: [{ color: 0xd8dce8, size: 26, az: 2.6, el: 0.5 }],
    music: { root: 196, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 112, wave: 'square' },
    pal: { top: 0xb9ad8e, rock: 0x9a917a, under: 0x6a6658, trim: 0xb6ab8e, kerb: 0xcabf9f, light: null, lawn: 0x6b7f2c, railStyle: 'stone', rail: 0xc8382a, pad: 0x2fb0a0, rampTop: 0xb9ad8e, rails: true },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.22) globeLamp(b.B, q.x, q.y, q.z, 1.05);
      else if (k < 0.5) { ballTree(b.B, q.x, q.y, q.z, 0.75 + rnd() * 0.3, rnd); b.solid(q, 0.5, 2.4); }
      else if (k < 0.66) leafPlant(b.B, q.x, q.y, q.z, 0.8, rnd, 0x7cc23a, 0.9 + rnd());
      else if (k < 0.85) spikes(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.5, rnd);
      else bush(b.B, q.x, q.y, q.z, 0.8, rnd, [0x6c8a24, 0x5c7c20]);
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
    id: 'glodverket', genSeed: 4, land: { terrace: 5, rim: 60, sea: true, base: 3,
      top: 0xac8452, top2: 0xc09a62, top3: 0x8a6640, cliff: 0x6c5244, cliff2: 0x503e36, cliff3: 0x86684e, low: 0x7a3418, relief: 1.1,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.2) crag(b.B, q.x, q.y - 0.5, q.z, 1 + rnd() * 1.2, rnd, 0x7e5a42, null, 0.28); else if (k < 0.34) thornTree(b.B, q.x, q.y, q.z, 1 + rnd() * 0.6, rnd); else if (k < 0.5) gourd(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.9, rnd); else if (k < 0.57) tank(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.8, 0x7a7468); else if (k < 0.64) chimney(b.B, q.x, q.y, q.z, 0.9, 8 + rnd() * 10); else if (!far) { spikes(b.B, q.x, q.y, q.z, 0.8, rnd, 0x9ac8b8); pebbles(b.B, q.x + 1, q.y, q.z, rnd, 0x7a5638); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.5 + rnd(), rnd, 0x74523c, null, 0.3); },
      landmark(b, q, rnd) { chimney(b.B, q.x, q.y, q.z, 2, 30 + rnd() * 20); saucer(b.B, q.x + 14, q.y - 0.4, q.z, 1.8, rnd, { wall: 0x7a7468, roof: 0x5a564e, band: 0x4a4a44, light: 0x5ae0a0 }); tank(b.B, q.x - 9, q.y, q.z + 5, 2, 0x7a7468); pipe(b.B, q.x - 9, q.y + 5, q.z + 5, q.x + 14, q.y + 3, q.z, 0.7, 0x6a645a); },
      settle(b, q, rnd, yaw) {
        const pal = { metal: 0x7a7468, trim: 0x4e4a44, light: 0x5ae0a0, window: 0x5ae0a0 };
        part(b, q, yaw, 0, 0, (x, y, z) => { outpost(b.B, x, y, z, yaw + Math.PI / 2, 1.1, rnd, pal); b.solid(V(x, y, z), 3.2, 3.6); });
        part(b, q, yaw, -9, -3, (x, y, z) => { chimney(b.B, x, y, z, 1, 12); b.solid(V(x, y, z), 1, 12); });
        part(b, q, yaw, 9, -2, (x, y, z) => { tank(b.B, x, y, z, 1.2, 0x7a7468); b.solid(V(x, y, z), 1.8, 5); });
        part(b, q, yaw, 5, 6, (x, y, z) => { gourd(b.B, x, y, z, 1.2, rnd); b.solid(V(x, y, z), 1.2, 1.4); });
      },
    },
    features: { run: 2, hop: 2, mover: 3, spinner: 2, elevator: 2, rail: 2, ring: 1, climb: 1, yard: 1, turn: 2 }, name: 'Glödverket', blurb: 'Ett gjuteri i en ockragul öken med floder av lava.',
    detail: { ground: { top: 'sand', side: 'crag', scale: 0.12, sideScale: 0.08, strength: 0.65 }, deck: { top: 'panel', strength: 0.5, rough: 0.7, metal: 0.2 } },
    weather: { smoke: 0x4a3a3a },
    style: 'slab', seed: 67, gravity: 1,
    sky: { top: 0x54362c, horizon: 0xd0946a, bottom: 0xd8a474, sun: 0xffd080, clouds: { lit: 0xf0a04a, shade: 0x5a2c1c, cover: 0.36, alpha: 0.9, band: 0xb0501c, bandAlpha: 0.55, scale: 0.7 } },
    haze: { color: 0xb87c4c, density: 0.003, falloff: 0.05, offset: -4, max: 0.65, start: 40 },
    range: { color: 0x5a3626, height: 130 },
    fog: { color: 0xae8462, near: 130, far: 640 },
    sun: { color: 0xffe2b4, intensity: 2.7, dir: [0.5, 0.55, 0.3] }, hemi: { sky: 0xb0a0a8, ground: 0x6a4a34, intensity: 0.95 },
    floor: { kind: 'lava', color: 0xff5a10 },
    planets: [{ color: 0xff8a5a, size: 45, az: 1.4, el: 0.4 }],
    music: { root: 146.8, scale: [0, 1, 3, 5, 7, 8], bpm: 120, wave: 'sawtooth' },
    pal: { top: 0x8a8274, rock: 0x5a5248, under: 0x3a342e, trim: 0xc88a2c, kerb: 0x4e4840, light: 0x4ad890, seams: 0x6a6256, pad: 0xe0862c, rampTop: 0x968c7c },
    edge(b, q, rnd, a) {
      const k = rnd();
      if (k < 0.2) { tank(b.B, q.x, q.y, q.z, 0.45, 0x7a7468); b.solid(q, 0.7, 2.5); }
      else if (k < 0.38) lamp(b.B, q.x, q.y, q.z, 1, 0xffc070, 0x34302a);
      else if (k < 0.55) { gourd(b.B, q.x, q.y, q.z, 0.5, rnd); b.solid(q, 0.45, 0.8); }
      else if (k < 0.7) pipe(b.B, q.x, q.y + 0.4, q.z, q.x + Math.cos(a.yaw) * 2, q.y + 0.4, q.z - Math.sin(a.yaw) * 2, 0.22, 0x8a8274);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x7a5638);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 14, 10, 100, (x, y, z) => chimney(b.B, x, y - 20, z, 1.6 + rnd(), 30 + rnd() * 25), 12);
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
    id: 'korallrev', land: { rim: -30, terrace: 5,
      top: 0x5a8c2a, top2: 0x6e9c30, top3: 0x44742a, cliff: 0x6a6252, cliff2: 0x524c40, cliff3: 0x807662, low: 0xd8b872, sea: true, base: -24, relief: 1.4, upBias: 0.68, beach: 3.2,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.3) palm(b.B, q.x, q.y, q.z, 1.1 + rnd() * 0.5, rnd); else if (k < 0.46) acacia(b.B, q.x, q.y, q.z, 1.1 + rnd() * 0.5, rnd); else if (k < 0.6) crag(b.B, q.x, q.y - 0.5, q.z, 1 + rnd(), rnd, 0x746a58, 0x68a82c); else if (!far) { leafPlant(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.4, rnd, 0x86c832); spikes(b.B, q.x + 1.4, q.y, q.z + 0.6, 0.8, rnd); } },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.4 + rnd(), rnd, 0x6a6252, 0x68a82c); },
      shore(b, q, rnd) { const k = rnd(); if (k < 0.35) palm(b.B, q.x, q.y, q.z, 1.2, rnd); else if (k < 0.6) crag(b.B, q.x, q.y - 0.6, q.z, 0.8 + rnd() * 0.8, rnd, 0x6a6252); else pebbles(b.B, q.x, q.y, q.z, rnd, 0xb89a5a); },
      landmark(b, q, rnd) { resort(b.B, q.x, q.y - 0.5, q.z, 1.7, rnd); },
      settle(b, q, rnd, yaw) {
        part(b, q, yaw, 0, -2, (x, y, z) => { resort(b.B, x, y, z, 0.85, rnd); b.solid(V(x, y, z), 4, 10); });
        part(b, q, yaw, -11, -2, (x, y, z) => { landingPad(b.B, x, y, z, yaw + 1.2, 0.9, rnd, {}); b.solid(V(x, y, z), 3.8, 1.3); });
        part(b, q, yaw, 7, 5, (x, y, z) => palm(b.B, x, y, z, 1.1, rnd));
        part(b, q, yaw, -5, 7, (x, y, z) => palm(b.B, x, y, z, 1, rnd));
      },
    },
    features: { run: 2, hop: 3, mover: 2, bounce: 2, ring: 3, rail: 2, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Korallrev', blurb: 'Turkos lagun, mörka klippor med gräs på toppen och en semesterort.',
    detail: { ground: { top: 'lawn', side: 'crag', scale: 0.12, sideScale: 0.11, strength: 0.75 } },
    style: 'island', seed: 79, gravity: 1,
    sky: { top: 0x2c5c9c, horizon: 0x94bcd4, bottom: 0xb4d4dc, sun: 0xfff4d4, clouds: { lit: 0xffffff, shade: 0x8496ac, cover: 0.42, alpha: 1, band: 0xf0f6fa, bandAlpha: 0.6, scale: 0.7 } },
    haze: { color: 0x9cc0cc, density: 0.0025, falloff: 0.04, offset: -8, max: 0.4 },
    fog: { color: 0x98bccc, near: 150, far: 720 },
    sun: { color: 0xfff0ca, intensity: 3.1, dir: [0.45, 0.7, 0.4] }, hemi: { sky: 0xa8cce0, ground: 0x7a7040, intensity: 0.85 },
    floor: { kind: 'water', color: 0x1fb0a8 },
    planets: [{ color: 0xffffff, size: 26, az: -1.2, el: 0.4 }, { color: 0xffc8a0, size: 12, az: -0.8, el: 0.55 }],
    music: { root: 220, scale: [0, 2, 4, 7, 9], bpm: 104, wave: 'triangle' },
    pal: { bridge: 'rope', top: 0xd0aa5c, top2: 0xdcbc74, edge: 0xa8823c, rock: 0x746a58, rock2: 0x4e483c, tufts: 0x7ab032, trim: 0x8a6a48, pad: 0x2fb0a0, rampTop: 0xb09a6c },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.25) { palm(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.3, rnd); b.solid(q, 0.3, 3); }
      else if (k < 0.4) leafPlant(b.B, q.x, q.y, q.z, 0.8, rnd, 0x86c832);
      else if (k < 0.52) coral(b.B, q.x, q.y, q.z, 0.7, rnd);
      else if (k < 0.62) globeLamp(b.B, q.x, q.y, q.z, 1);
      else if (k < 0.85) spikes(b.B, q.x, q.y, q.z, 0.7 + rnd() * 0.4, rnd);
      else pebbles(b.B, q.x, q.y, q.z, rnd, 0x9a8a68);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 10, 10, 90, (x, y, z) => boat(b.B, x, b.floorY + 0.2, z, rnd() * 6, 1.2), 12);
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
    id: 'kristall', land: { terrace: 4, rim: -40,
      top: 0x564a68, top2: 0x665a76, cliff: 0x40364e, cliff2: 0x2a2436, cliff3: 0x544864, low: 0x1a0a30, relief: 1.2,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.5) crystal(b.B, q.x, q.y, q.z, 0.7 + rnd() * 1.2, rnd, [0xb084f5, 0x6fe0ff, 0xff86d8][Math.floor(rnd() * 3)], [0xd8b0ff, 0x9ff6ff, 0xffb0e8][Math.floor(rnd() * 3)]); else if (k < 0.75) mushroom(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.6, rnd, 0x4fc3f7, 0xd8c8ff, 0xb0f8ff); },
      slope(b, q, rnd) { if (rnd() < 0.6) crag(b.B, q.x, q.y - 1, q.z, 1.3 + rnd(), rnd, 0x4a4058, null, 0.2); else crystal(b.B, q.x, q.y, q.z, 0.8, rnd, 0x7a5ab0, 0xc8a8e8); },
      landmark(b, q, rnd) { crystal(b.B, q.x, q.y, q.z, 4 + rnd() * 3, rnd, 0x8a5ad5, 0xd8b0ff); },
      settle(b, q, rnd, yaw) {
        const pal = { metal: 0x8a7ab0, trim: 0x4ff6ff, light: 0xd8a8ff, window: 0xd8a8ff };
        part(b, q, yaw, 0, 0, (x, y, z) => { outpost(b.B, x, y, z, yaw + Math.PI / 2, 1, rnd, pal); b.solid(V(x, y, z), 3, 3.4); });
        part(b, q, yaw, 9, -4, (x, y, z) => { mast(b.B, x, y, z, 0.9, { trim: 0x4ff6ff }); b.solid(V(x, y, z), 0.8, 15); });
        part(b, q, yaw, -8, -2, (x, y, z) => crystal(b.B, x, y, z, 1.6, rnd, 0xb98cff, 0xe8c8ff));
        part(b, q, yaw, -4, 6, (x, y, z) => { generator(b.B, x, y, z, yaw, 1, rnd, pal); b.solid(V(x, y, z), 1.3, 2); });
      },
    },
    features: { run: 2, hop: 2, spinner: 3, elevator: 2, ring: 3, rail: 2, climb: 1, yard: 1, turn: 2 }, name: 'Kristallgrottan', blurb: 'Glödande kristaller i en lila natt.',
    detail: { ground: { top: 'regolith', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.7 } },
    style: 'island', seed: 83, gravity: 1, stars: true,
    sky: { top: 0x0d0620, horizon: 0x4a2a7a, bottom: 0x7a4ab0, sun: 0xd0a0ff, clouds: { alpha: 0, bandAlpha: 0, nebula: 0x6a2ab0 } },
    haze: { color: 0x4a2a80, density: 0.01, falloff: 0.035, offset: -14, max: 0.85 },
    fog: { color: 0x3c2c58, near: 60, far: 340 },
    sun: { color: 0xe4d4f4, intensity: 2.2, dir: [0.4, 0.65, 0.2] }, hemi: { sky: 0xa898d0, ground: 0x4a3c50, intensity: 1.3 },
    floor: { kind: 'void', color: 0x1a0a30 },
    planets: [{ color: 0xc8a0ff, size: 50, az: 0.0, el: 0.3, ring: true }],
    music: { root: 185, scale: [0, 2, 3, 6, 7, 10], bpm: 90, wave: 'sine' },
    pal: { top: 0x5a4a7a, top2: 0x6a5a8a, edge: 0x4a3a6a, rock: 0x3a2f55, rock2: 0x241c3a, tufts: 0x7a6aaa, trim: 0xb084f5, pad: 0xff4fd8, rampTop: 0x6a5a8a, light: 0xd08aff },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.45) crystal(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.5, rnd, [0xb084f5, 0x6fe0ff, 0xff86d8][Math.floor(rnd() * 3)], [0xd8b0ff, 0x9ff6ff, 0xffb0e8][Math.floor(rnd() * 3)]);
      else if (k < 0.65) mushroom(b.B, q.x, q.y, q.z, 0.5, rnd, 0x4fc3f7, 0xd8c8ff, 0xb0f8ff);
      else if (k < 0.8) rock(b.B, q.x, q.y, q.z, 0.5, rnd, 0x4a3f6a);
      else lamp(b.B, q.x, q.y, q.z, 0.9, 0xff9af0, 0x241c3a);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 36, 10, 110, (x, y, z) => crystal(b.B, x, y - 20 + rnd() * 20, z, 3 + rnd() * 5, rnd, [0x8a5ad5, 0x4fb0d5, 0xd56ab8][Math.floor(rnd() * 3)], [0xd8b0ff, 0x9ff6ff, 0xffb0e8][Math.floor(rnd() * 3)]), 10);
      scatter(b, box, rnd, 30, 15, 120, (x, y, z) => spire(b.B, x, y - 40, z, 4 + rnd() * 5, 50 + rnd() * 30, { rock: 0x4a3a78, rock2: 0x35295a, top: 0x8a7ac0 }, rnd), 12);
      skyIslands(b, box, rnd, 14, (x, y, z) => crystal(b.B, x, y, z, 1.2, rnd, 0x6fe0ff, 0x9ff6ff));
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
    id: 'neonia', land: { mode: 'city', style: 'steel' },
    features: { run: 2, hop: 2, rail: 3, mover: 3, elevator: 2, ring: 2, spinner: 1, yard: 1, turn: 2 },
    name: 'Neonia', blurb: 'En jättestad av stål och glas, med röda rälsar och svävande trafik.',
    detail: { deck: { top: 'pave', side: 'panel', scale: 0.1, strength: 0.62, rough: 0.7, metal: 0.05 } },
    style: 'slab', seed: 131, gravity: 1,
    sky: { top: 0x345c8c, horizon: 0xa8c4dc, bottom: 0xb8cfe0, sun: 0xffffff, clouds: { lit: 0xeaf2fa, shade: 0x8ca4bc, cover: 0.46, alpha: 0.85, band: 0xdce8f2, bandAlpha: 0.7, scale: 0.8 } },
    haze: { color: 0x9ab6d0, density: 0.009, falloff: 0.04, offset: -24, max: 0.92, start: 40 },
    fog: { color: 0x9ab6d0, near: 110, far: 620 },
    sun: { color: 0xfff6e6, intensity: 2.9, dir: [0.55, 0.6, -0.5] }, hemi: { sky: 0xaec8e4, ground: 0x4a5264, intensity: 0.95 },
    floor: { kind: 'void', color: 0x8aa8c0 },
    planets: [{ color: 0xc8d4e4, size: 44, az: 2.2, el: 0.46, ring: true }],
    music: { root: 174.6, scale: [0, 3, 5, 7, 10], bpm: 118, wave: 'sawtooth' },
    pal: { top: 0xaebfb2, rock: 0x343a50, under: 0x23283a, trim: 0xe0a828, kerb: 0x3c4056, chevrons: 0xd8a42c, light: null, railStyle: 'steel', rail: 0xd8281c, pad: 0x3a8ad8, rampTop: 0xb9c6ba, rails: true },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.3) { bandLamp(b.B, q.x, q.y, q.z, 1.1, 0x14161e, 0xd8a42c, 0xfff4d8); b.solid(q, 0.25, 4); }
      else if (k < 0.5) { b.B.add(S.geo.cyl24, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.6, q.z).multiply(new THREE.Matrix4().makeScale(0.5, 1.2, 0.5)), 0x98a0ae); for (const h of [0.15, 1.15]) b.B.add(S.geo.cyl24, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + h, q.z).multiply(new THREE.Matrix4().makeScale(0.56, 0.18, 0.56)), 0x5e3c34); b.solid(q, 0.5, 1.2); }
      else if (k < 0.7) { b.B.add(S.geo.box, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.5, q.z).multiply(new THREE.Matrix4().makeScale(0.9, 1.0, 0.9)), 0x2a3050); b.B.add(S.geo.box, 'glow', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.6, q.z).multiply(new THREE.Matrix4().makeScale(0.92, 0.14, 0.5)), 0xf04a30); b.B.add(S.geo.box, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + 1.06, q.z).multiply(new THREE.Matrix4().makeScale(1.0, 0.14, 1.0)), 0xd8a42c); b.solid(q, 0.55, 1.1); }
      else if (k < 0.85) { b.B.add(S.geo.cyl24, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.25, q.z).multiply(new THREE.Matrix4().makeScale(0.7, 0.5, 0.7)), 0x3c4056); bush(b.B, q.x, q.y + 0.45, q.z, 0.75, rnd, [0x4f7a4a, 0x5a8a50]); }
      else pipe(b.B, q.x, q.y + 0.25, q.z, q.x + 1.4, q.y + 0.25, q.z + 0.4, 0.16, 0x6a7488);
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
    id: 'station', land: { terrace: 4, rim: -40,
      top: 0x7a6858, top2: 0x8a7866, top3: 0x5e5048, cliff: 0x5c4a3e, cliff2: 0x443832, cliff3: 0x705a4a, low: 0x2a2c33, relief: 1.1,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.35) crag(b.B, q.x, q.y - 0.4, q.z, 0.7 + rnd() * 1.1, rnd, 0x6e5a4a, null, 0.2); else if (k < 0.43) antenna(b.B, q.x, q.y, q.z, 0.8); else if (k < 0.52) tank(b.B, q.x, q.y, q.z, 0.9, 0x6a7478); else if (!far) pebbles(b.B, q.x, q.y, q.z, rnd, 0x6a5a4c); },
      slope(b, q, rnd) { crag(b.B, q.x, q.y - 1, q.z, 1.4 + rnd(), rnd, 0x5e4c40, null, 0.2); },
      landmark(b, q, rnd) { saucer(b.B, q.x, q.y - 0.4, q.z, 2.2, rnd, { wall: 0x5a6468, band: 0x3a4448, light: 0x4af0b0 }); dome(b.B, q.x + 17, q.y, q.z + 3, 5, {}); antenna(b.B, q.x - 14, q.y, q.z, 2.4); },
      settle(b, q, rnd, yaw) {
        const pal = { metal: 0x6a7478, trim: 0x3f8a74, light: 0x4af0b0, window: 0x4af0b0 };
        part(b, q, yaw, 0, 0, (x, y, z) => { landingPad(b.B, x, y, z, yaw + 1.2, 1.1, rnd, pal); b.solid(V(x, y, z), 4.6, 1.5); });
        part(b, q, yaw, 11, -3, (x, y, z) => { saucer(b.B, x, y, z, 0.9, rnd, { wall: 0x5a6468, band: 0x3a4448, light: 0x4af0b0 }); b.solid(V(x, y, z), 3.6, 4); });
        part(b, q, yaw, -10, -3, (x, y, z) => { outpost(b.B, x, y, z, yaw + Math.PI / 2, 1, rnd, pal); b.solid(V(x, y, z), 3, 3.4); });
        part(b, q, yaw, -4, 7, (x, y, z) => { mast(b.B, x, y, z, 0.9, { trim: 0x3f8a74 }); b.solid(V(x, y, z), 0.8, 15); });
      },
    },
    features: { run: 2, hop: 2, longjump: 2, spinner: 2, rail: 3, elevator: 2, ring: 2, mover: 2, bounce: 1, yard: 1, turn: 2 }, name: 'Stjärnstationen', blurb: 'En rymdstation på en brun asteroid. Här hoppar du längre.',
    detail: { ground: { top: 'regolith', side: 'crag', scale: 0.16, sideScale: 0.09, strength: 0.7 }, deck: { top: 'panel', strength: 0.55, rough: 0.6, metal: 0.3 } },
    style: 'slab', seed: 101, gravity: 0.72, stars: true,
    sky: { top: 0x02030a, horizon: 0x1a2a5a, bottom: 0x2a3a7a, sun: 0xe0f0ff, clouds: { alpha: 0, bandAlpha: 0, nebula: 0x2a4aa0 } },
    haze: { color: 0x1a2a5a, density: 0.006, falloff: 0.03, offset: -14, max: 0.7 },
    fog: { color: 0x0a1230, near: 80, far: 420 },
    sun: { color: 0xe8f0ff, intensity: 2.4, dir: [0.6, 0.5, -0.4] }, hemi: { sky: 0x8aa8ff, ground: 0x2a2a3a, intensity: 1.1 },
    floor: { kind: 'void', color: 0x050814 },
    planets: [{ color: 0x5aa0ff, size: 120, az: 1.9, el: -0.05, ring: true }, { color: 0xd8d0c0, size: 22, az: -0.6, el: 0.45 }],
    music: { root: 164.8, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 100, wave: 'square' },
    pal: { top: 0x5f7a8c, rock: 0x4a5258, under: 0x2e3438, trim: 0x8a8274, kerb: 0x3a4246, light: 0x4af0b0, seams: 0x3f5260, pad: 0x3fd0a0, rampTop: 0x6e8898 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.25) { antenna(b.B, q.x, q.y, q.z, 0.5); b.solid(q, 0.2, 2); }
      else if (k < 0.45) lamp(b.B, q.x, q.y, q.z, 1, 0x9ff6ff, 0x4a5462);
      else if (k < 0.6) { b.B.add(S.geo.box, 'metal', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.4, q.z).multiply(new THREE.Matrix4().makeScale(0.9, 0.8, 0.9)), 0x8a98a8); }
      else if (k < 0.75) dome(b.B, q.x, q.y, q.z, 0.9, {});
      else tank(b.B, q.x, q.y, q.z, 0.3, 0xe8eef3);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 16, 10, 110, (x, y, z) => { const yy = y - 15 + rnd() * 25; b.B.add(S.geo.cyl24, 'metal', new THREE.Matrix4().makeTranslation(x, yy, z).multiply(new THREE.Matrix4().makeScale(8 + rnd() * 6, 2, 8 + rnd() * 6)), 0x8a98a8); dome(b.B, x, yy + 1, z, 5 + rnd() * 3, {}); antenna(b.B, x + 6, yy + 1, z, 2); }, 14);
      scatter(b, box, rnd, 26, 10, 120, (x, y, z) => { const yy = y - 10 + rnd() * 30, ex = x + (rnd() - 0.5) * 40, ez = z + (rnd() - 0.5) * 40; if (b.areas.some((ar) => Math.hypot(ar.cx - ex, ar.cz - ez) < 26)) return; pipe(b.B, x, yy, z, ex, yy + (rnd() - 0.5) * 16, ez, 0.6, 0xaab6c4); }, 10);
      scatter(b, box, rnd, 30, 30, 160, (x, y, z) => rock(b.B, x, y - 30 + rnd() * 70, z, 3 + rnd() * 6, rnd, 0x6a6a72), 14);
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
