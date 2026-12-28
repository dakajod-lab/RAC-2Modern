// The ten planets: how each looks, its scenery, and the script that lays out its route.
import * as THREE from 'three';
import * as S from './props.js';
import { V } from './builder.js';

const { tree, pine, palm, rock, mushroom, crystal, cottage, lamp, cactus, stall, iceSpike, coral, tower, block,
  pipe, tank, chimney, antenna, dome, balloon, cloud, arch, spire, mesa, windmillBase, fence, banner, kelp,
  lighthouse, boat, island, flower } = S;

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
    id: 'vindhem', land: {
      top: 0x6cc24a, top2: 0x9bd84f, cliff: 0xb08a63, cliff2: 0x8d6b4c, low: 0xd8c59a,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.55) tree(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.6, rnd, b.pal); else if (k < 0.7) rock(b.B, q.x, q.y, q.z, 0.5 + rnd(), rnd, 0x9a8f86); else if (!far) for (let i = 0; i < 5; i++) flower(b.B, q.x + (rnd() - 0.5) * 2, q.y, q.z + (rnd() - 0.5) * 2, rnd, b.pal.flowers); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.8 + rnd() * 1.2, rnd, 0x9a8f86); },
      shore(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.5 + rnd(), rnd, 0xb8ad9c); },
      landmark(b, q, rnd) { if (rnd() < 0.5) { windmillBase(b.B, q.x, q.y, q.z, 1.4, {}); b.windmills.push(V(q.x, q.y + 6.2 * 1.4, q.z + 1.35 * 1.4)); } else { for (let i = 0; i < 3; i++) cottage(b.B, q.x + (i - 1) * 6, q.y, q.z + (i % 2) * 4, rnd() * 0.6, 1, rnd, {}); fence(b.B, q.x - 10, q.z - 5, q.x + 10, q.z - 5, q.y); } },
    },
    features: { run: 3, hop: 3, longjump: 2, climb: 2, ramp: 1, mover: 2, glide: 1, yard: 1, turn: 2 }, name: 'Vindhem', blurb: 'Gröna kullar, väderkvarnar och tusen blommor.',
    style: 'island', seed: 11, gravity: 1,
    sky: { top: 0x3f8fe0, horizon: 0xbfe6ff, bottom: 0xe8f6ff, sun: 0xfff2c4 },
    fog: { color: 0xb9dcf6, near: 90, far: 360 },
    sun: { color: 0xfff1d6, intensity: 2.6, dir: [0.5, 0.85, 0.3] }, hemi: { sky: 0xbfe3ff, ground: 0x6aa84f, intensity: 1.1 },
    floor: { kind: 'water', color: 0x3fb7d6 },
    planets: [{ color: 0xf2d0a0, size: 40, az: 0.6, el: 0.35 }, { color: 0xb9c8ff, size: 18, az: 1.0, el: 0.5, ring: true }],
    music: { root: 196, scale: [0, 2, 4, 7, 9], bpm: 108, wave: 'triangle' },
    pal: { top: 0x6cc24a, top2: 0x9bd84f, edge: 0x4f9a3a, rock: 0xb08a63, rock2: 0x7d5f45, tufts: 0x5fb845, flowers: [0xff6f9a, 0xffd23c, 0xffffff, 0xb084f5], trim: 0xb08a5a, pad: 0xff4fa0, rampTop: 0xd8c59a },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.32) { tree(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd, b.pal); b.solid(q, 0.3, 3); }
      else if (k < 0.45) { rock(b.B, q.x, q.y, q.z, 0.4 + rnd() * 0.5, rnd, 0x9a8f86); }
      else if (k < 0.55) lamp(b.B, q.x, q.y, q.z, 1, 0xffe7a8, 0x4a3a2a);
      else if (k < 0.65) { fence(b.B, q.x - 1, q.z, q.x + 1, q.z + 0.4, q.y); }
      else for (let i = 0; i < 4; i++) flower(b.B, q.x + (rnd() - 0.5) * 1.2, q.y, q.z + (rnd() - 0.5) * 1.2, rnd, b.pal.flowers);
    },
    vista(b, box, rnd) {
      skyIslands(b, box, rnd, 26, (x, y, z) => (rnd() < 0.6 ? tree(b.B, x, y, z, 1.3, rnd, b.pal) : cottage(b.B, x, y, z, rnd() * 6, 0.9, rnd, {})));
      scatter(b, box, rnd, 12, 30, 90, (x, y, z) => {
        const yy = y - 6 + rnd() * 6;
        island(b.B, x, yy, z, 9, 10, b.pal, Math.floor(rnd() * 999), rnd, true);
        windmillBase(b.B, x, yy, z, 1.4, {});
        b.windmills.push(V(x, yy + 6.2 * 1.4, z + 1.35 * 1.4));
      });
      scatter(b, box, rnd, 18, 60, 160, (x, y, z) => cloud(b.B, x, y + 25 + rnd() * 30, z, 3 + rnd() * 3, rnd), 30);
    },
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
    id: 'sandara', land: {
      top: 0xe8b77a, top2: 0xf2c98f, cliff: 0xc46a3c, cliff2: 0x8f4a2c, low: 0xd9a066, relief: 1.3,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.4) cactus(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.5, rnd); else if (k < 0.75) rock(b.B, q.x, q.y, q.z, 0.5 + rnd() * 1.2, rnd, 0xb8673f); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 1 + rnd() * 1.5, rnd, 0xa85a34); },
      landmark(b, q, rnd) { if (rnd() < 0.5) arch(b.B, q.x, q.y - 1, q.z, 2 + rnd() * 1.5, rnd() * 3, 0xc46a3c); else for (let i = 0; i < 4; i++) stall(b.B, q.x + (i % 2) * 5, q.y, q.z + Math.floor(i / 2) * 5, rnd() * 3, 1.1, rnd, [0xe8457f, 0x1fb5a8, 0xffd23c, 0x7c5cff]); },
    },
    features: { run: 3, hop: 2, longjump: 2, rail: 3, bounce: 2, mover: 1, climb: 1, yard: 1, turn: 2 }, name: 'Sandara', blurb: 'Röda raviner, basarer och räls över avgrunden.',
    style: 'island', seed: 23, gravity: 1,
    sky: { top: 0x3a7bd5, horizon: 0xffd7a0, bottom: 0xffe7c4, sun: 0xffe2a8 },
    fog: { color: 0xf4d2a8, near: 60, far: 300 },
    sun: { color: 0xffe0b0, intensity: 2.8, dir: [-0.4, 0.7, 0.5] }, hemi: { sky: 0xffe2c0, ground: 0xb5653a, intensity: 1.0 },
    floor: { kind: 'sand', color: 0xd9a066 },
    planets: [{ color: 0xffb070, size: 55, az: -0.9, el: 0.3, ring: true }],
    music: { root: 174.6, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 100, wave: 'sawtooth' },
    pal: { top: 0xe8b77a, top2: 0xf2c98f, edge: 0xc98a52, rock: 0xc46a3c, rock2: 0x8f4a2c, tufts: 0xb3a35a, trim: 0x8a5a3a, pad: 0xff7a2a, rampTop: 0xdcae78 },
    edge(b, q, rnd, a) {
      const k = rnd();
      if (k < 0.3) { cactus(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd); b.solid(q, 0.35, 2.5); }
      else if (k < 0.5) rock(b.B, q.x, q.y, q.z, 0.5 + rnd() * 0.6, rnd, 0xb8673f);
      else if (k < 0.62 && !a.round) stall(b.B, q.x, q.y, q.z, a.yaw + Math.PI / 2, 0.8, rnd, [0xe8457f, 0x1fb5a8, 0xffd23c, 0x7c5cff]);
      else if (k < 0.75) banner(b.B, q.x, q.y, q.z, a.yaw, 0.9, [0xe8457f, 0x1fb5a8, 0xffd23c][Math.floor(rnd() * 3)]);
      else if (k < 0.85) lamp(b.B, q.x, q.y, q.z, 1, 0xffc26a, 0x5a3a22);
      else rock(b.B, q.x, q.y, q.z, 0.3, rnd, 0xd7905a);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 30, 15, 120, (x, y, z) => mesa(b.B, x, y - 40, z, 6 + rnd() * 10, 38 + rnd() * 18, b.pal), 14);
      scatter(b, box, rnd, 10, 20, 80, (x, y, z) => arch(b.B, x, y - 10, z, 2 + rnd() * 2, rnd() * 3, 0xc46a3c));
      scatter(b, box, rnd, 14, 30, 120, (x, y, z) => spire(b.B, x, y - 40, z, 3 + rnd() * 3, 40 + rnd() * 25, b.pal, rnd), 12);
    },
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
    id: 'mossmyr', land: {
      top: 0x4f9e43, top2: 0x77b84a, cliff: 0x5d4a3a, cliff2: 0x3f3328, low: 0x2f6a4a,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.35) mushroom(b.B, q.x, q.y, q.z, 0.8 + rnd() * 1.4, rnd, [0xe5484d, 0x9b6cf0, 0xff9a3c][Math.floor(rnd() * 3)]); else if (k < 0.75) tree(b.B, q.x, q.y, q.z, 1 + rnd() * 0.8, rnd, { trunk: 0x4a3a2a, leaves: [0x3f8f4a, 0x2f7a3f, 0x5aa84a] }); else if (!far) for (let i = 0; i < 4; i++) flower(b.B, q.x + (rnd() - 0.5) * 2, q.y, q.z + (rnd() - 0.5) * 2, rnd, b.pal.flowers); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.8 + rnd(), rnd, 0x6a7a5a); },
      shore(b, q, rnd) { kelp(b.B, q.x, q.y, q.z, 0.6, rnd); },
      landmark(b, q, rnd) { mushroom(b.B, q.x, q.y, q.z, 4 + rnd() * 2, rnd, [0xe5484d, 0x9b6cf0, 0x4fc3f7][Math.floor(rnd() * 3)]); },
    },
    features: { run: 2, hop: 3, mover: 3, spinner: 2, bounce: 2, ring: 2, climb: 1, yard: 1, turn: 2 }, name: 'Mossmyr', blurb: 'Jättesvampar, eldflugor och ett grönt träsk.',
    style: 'island', seed: 37, gravity: 1,
    sky: { top: 0x1f4f5a, horizon: 0x9fe0b0, bottom: 0xc8f0c8, sun: 0xe8ffc0 },
    fog: { color: 0x9cd6a8, near: 40, far: 240 },
    sun: { color: 0xeaffc8, intensity: 2.0, dir: [0.3, 0.6, -0.6] }, hemi: { sky: 0xa8e6c0, ground: 0x2f6a3a, intensity: 1.2 },
    floor: { kind: 'water', color: 0x2f9a7a },
    planets: [{ color: 0xd8ffd0, size: 30, az: 2.2, el: 0.45 }],
    music: { root: 164.8, scale: [0, 3, 5, 7, 10], bpm: 92, wave: 'sine' },
    pal: { top: 0x4f9e43, top2: 0x77b84a, edge: 0x3a7d3a, rock: 0x5d4a3a, rock2: 0x3f3328, tufts: 0x5aa84a, flowers: [0xffe066, 0x9b6cf0, 0xff86b0], trim: 0x6a4a30, pad: 0x8bff6a, rampTop: 0x6a8a4a },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.35) { mushroom(b.B, q.x, q.y, q.z, 0.7 + rnd() * 0.6, rnd, [0xe5484d, 0x9b6cf0, 0xff9a3c][Math.floor(rnd() * 3)]); b.solid(q, 0.3, 2.5); }
      else if (k < 0.55) { tree(b.B, q.x, q.y, q.z, 0.9, rnd, { trunk: 0x4a3a2a, leaves: [0x3f8f4a, 0x2f7a3f, 0x5aa84a] }); b.solid(q, 0.3, 3); }
      else if (k < 0.7) rock(b.B, q.x, q.y, q.z, 0.5, rnd, 0x6a7a5a);
      else if (k < 0.8) lamp(b.B, q.x, q.y, q.z, 0.9, 0xc8ff8a, 0x3a2a1a);
      else for (let i = 0; i < 4; i++) flower(b.B, q.x + (rnd() - 0.5), q.y, q.z + (rnd() - 0.5), rnd, b.pal.flowers);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 16, 10, 90, (x, y, z) => mushroom(b.B, x, y - 14, z, 4 + rnd() * 5, rnd, [0xe5484d, 0x9b6cf0, 0xff9a3c, 0x4fc3f7][Math.floor(rnd() * 4)]), 10);
      scatter(b, box, rnd, 30, 15, 100, (x, y, z) => tree(b.B, x, y - 14, z, 4 + rnd() * 3, rnd, { trunk: 0x3a2a1a, leaves: [0x2f7a3f, 0x3f8f4a, 0x1f6a3a] }), 10);
    },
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
    id: 'frostheim', land: {
      top: 0xf2f8ff, top2: 0xdceefc, cliff: 0x6a7f9a, cliff2: 0x44556e, low: 0xbfe8f8,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.6) pine(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.7, rnd, { snow: true, pine: 0x2f6f5a }); else if (k < 0.8) iceSpike(b.B, q.x, q.y, q.z, 0.8 + rnd(), rnd); else rock(b.B, q.x, q.y, q.z, 0.6, rnd, 0x8a9ab0); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.8 + rnd(), rnd, 0x7a8aa0); },
      landmark(b, q, rnd) { spire(b.B, q.x, q.y - 2, q.z, 4 + rnd() * 3, 25 + rnd() * 20, { rock: 0xdfeefa, rock2: 0xb8d4ea, top: 0xffffff }, rnd); },
    },
    features: { run: 2, hop: 2, spinner: 3, ring: 3, rail: 2, elevator: 1, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Frostheim', blurb: 'Snö, isspiror och norrsken över fruset hav.',
    style: 'island', seed: 41, gravity: 1, stars: true,
    sky: { top: 0x0b1840, horizon: 0x3a7ab0, bottom: 0x8ac4e8, sun: 0xd0f0ff },
    fog: { color: 0x5a8ab8, near: 50, far: 280 },
    sun: { color: 0xcfe8ff, intensity: 2.0, dir: [-0.5, 0.6, -0.4] }, hemi: { sky: 0x9ac8ff, ground: 0xe8f4ff, intensity: 1.15 },
    floor: { kind: 'ice', color: 0x9fdcf5 }, aurora: true,
    planets: [{ color: 0xe8f0ff, size: 34, az: 0.3, el: 0.5 }, { color: 0xffb0d8, size: 14, az: 0.9, el: 0.62 }],
    music: { root: 220, scale: [0, 2, 3, 7, 8], bpm: 84, wave: 'sine' },
    pal: { top: 0xf2f8ff, top2: 0xdceefc, edge: 0xc8e2f4, rock: 0x6a7f9a, rock2: 0x44556e, trim: 0x9ac8e8, pad: 0x4fc3f7, rampTop: 0xe8f2fb, light: 0x9ff0ff },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.4) { pine(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd, { snow: true, pine: 0x2f6f5a }); b.solid(q, 0.3, 3); }
      else if (k < 0.6) iceSpike(b.B, q.x, q.y, q.z, 0.7, rnd);
      else if (k < 0.75) rock(b.B, q.x, q.y, q.z, 0.5, rnd, 0x8a9ab0);
      else if (k < 0.87) lamp(b.B, q.x, q.y, q.z, 1, 0xa8f0ff, 0x2e3745);
      else crystal(b.B, q.x, q.y, q.z, 0.4, rnd, 0xbfefff, 0x8ff6ff);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 28, 15, 110, (x, y, z) => spire(b.B, x, y - 30, z, 5 + rnd() * 5, 30 + rnd() * 30, { rock: 0xdfeefa, rock2: 0xb8d4ea, top: 0xffffff }, rnd), 12);
      skyIslands(b, box, rnd, 16, (x, y, z) => pine(b.B, x, y, z, 1.4, rnd, { snow: true }));
      scatter(b, box, rnd, 16, 20, 100, (x, y, z) => iceSpike(b.B, x, y - 12, z, 4 + rnd() * 3, rnd), 10);
    },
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
    id: 'aurelia', land: {
      top: 0xd9c9a8, top2: 0xc9b48e, cliff: 0xe8dcc6, cliff2: 0xb89a74, low: 0x7fc8c0, relief: 0.7, upBias: 0.66,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.08 && !far) tower(b.B, q.x, q.y, q.z, 1.5 + rnd() * 1.5, 12 + rnd() * 22, { wall: 0xf6f2ea, window: 0x9feaff, trim: 0xe2b041, glass: 0x5fd8cc }, rnd); else if (k < 0.55) tree(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.4, rnd, { trunk: 0x8a6a48 }); else if (k < 0.7 && !far) lamp(b.B, q.x, q.y, q.z, 1.1, 0xfff1c4, 0xc8a050); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.6 + rnd(), rnd, 0xe6dccb); },
      landmark(b, q, rnd) { for (let i = 0; i < 4; i++) tower(b.B, q.x + (rnd() - 0.5) * 18, q.y, q.z + (rnd() - 0.5) * 18, 2.5 + rnd() * 2, 30 + rnd() * 40, { wall: 0xf6f2ea, window: 0x9feaff, trim: 0xe2b041, glass: 0x5fd8cc }, rnd); },
    },
    features: { run: 2, hop: 2, elevator: 3, rail: 3, mover: 2, climb: 2, ring: 1, yard: 1, turn: 2 }, name: 'Aurelia', blurb: 'Vita torn, mässing och turkost glas i guldljus.',
    style: 'slab', seed: 53, gravity: 1,
    sky: { top: 0x3a5fb0, horizon: 0xffc98a, bottom: 0xffe0b0, sun: 0xffd890 },
    fog: { color: 0xf0c8a0, near: 70, far: 360 },
    sun: { color: 0xffd8a0, intensity: 2.8, dir: [-0.7, 0.45, 0.4] }, hemi: { sky: 0xffe8cc, ground: 0x8a7a6a, intensity: 1.0 },
    floor: { kind: 'water', color: 0x2fa8b0 },
    planets: [{ color: 0xffe0c0, size: 60, az: 2.6, el: 0.25, ring: true }],
    music: { root: 196, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 112, wave: 'square' },
    pal: { top: 0xf4efe4, rock: 0xe6dccb, under: 0xb8ab98, trim: 0xe2b041, light: 0x7ff4ff, seams: 0xd8cdb8, pad: 0x2fd0c0, rampTop: 0xefe6d6 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.3) lamp(b.B, q.x, q.y, q.z, 1.1, 0xfff1c4, 0xc8a050);
      else if (k < 0.5) { b.B.add(S.geo.cyl24, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.3, q.z).multiply(new THREE.Matrix4().makeScale(0.6, 0.6, 0.6)), 0xe2b041); tree(b.B, q.x, q.y + 0.6, q.z, 0.55, rnd, { trunk: 0x8a6a48 }); b.solid(q, 0.6, 2); }
      else if (k < 0.65) banner(b.B, q.x, q.y, q.z, rnd() * 3, 0.9, [0x1fb5a8, 0xe2b041][Math.floor(rnd() * 2)]);
      else if (k < 0.8) { b.B.add(S.geo.cyl24, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.3, q.z).multiply(new THREE.Matrix4().makeScale(0.8, 0.6, 0.8)), 0xd8cdb8); for (let i = 0; i < 3; i++) flower(b.B, q.x + (rnd() - 0.5) * 0.8, q.y + 0.6, q.z + (rnd() - 0.5) * 0.8, rnd, [0xff86b0, 0xffd23c]); }
      else rock(b.B, q.x, q.y, q.z, 0.3, rnd, 0xe2b041);
    },
    vista(b, box, rnd) {
      const pal = { wall: 0xf6f2ea, window: 0x9feaff, trim: 0xe2b041, glass: 0x5fd8cc };
      scatter(b, box, rnd, 46, 10, 130, (x, y, z) => tower(b.B, x, y - 30, z, 2.5 + rnd() * 3, 40 + rnd() * 50, pal, rnd), 9);
      scatter(b, box, rnd, 20, 15, 80, (x, y, z) => block(b.B, x, y - 30, z, 8 + rnd() * 8, 20 + rnd() * 18, 8 + rnd() * 8, rnd() * 3, { wall: 0xefe8dc, window: 0xffe3a0, trim: 0xe2b041 }), 12);
      scatter(b, box, rnd, 12, 50, 150, (x, y, z) => cloud(b.B, x, y + 30 + rnd() * 25, z, 3, rnd, 0xffe8d0), 30);
    },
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
    id: 'glodverket', genSeed: 4, land: {
      top: 0x6a5850, top2: 0x7a6252, cliff: 0x4a3c38, cliff2: 0x5e4438, low: 0xff7a30, relief: 1.1,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.15) tank(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.8, [0x8a6a4a, 0x6a7280, 0xa05a3a][Math.floor(rnd() * 3)]); else if (k < 0.3) chimney(b.B, q.x, q.y, q.z, 0.8, 8 + rnd() * 10); else if (k < 0.7) rock(b.B, q.x, q.y, q.z, 0.6 + rnd(), rnd, 0x2a2228); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 1 + rnd(), rnd, 0x241c1c); },
      landmark(b, q, rnd) { chimney(b.B, q.x, q.y, q.z, 2, 30 + rnd() * 20); tank(b.B, q.x + 8, q.y, q.z, 2, 0x8a6a4a); tank(b.B, q.x - 7, q.y, q.z + 5, 1.6, 0x6a7280); block(b.B, q.x, q.y, q.z - 12, 14, 12, 10, rnd() * 3, { wall: 0x3a3f4a, window: 0xff9a3a, trim: 0xffb02e }); },
    },
    features: { run: 2, hop: 2, mover: 3, spinner: 2, elevator: 2, rail: 2, ring: 1, climb: 1, yard: 1, turn: 2 }, name: 'Glödverket', blurb: 'Ett gjuteri över en sjö av lava.',
    style: 'slab', seed: 67, gravity: 1,
    sky: { top: 0x1a0f1f, horizon: 0x8a3a2a, bottom: 0xff7a3a, sun: 0xffa060 },
    fog: { color: 0x5a2a24, near: 40, far: 240 },
    sun: { color: 0xffb080, intensity: 2.2, dir: [0.4, 0.7, 0.3] }, hemi: { sky: 0xff9a6a, ground: 0x3a2020, intensity: 0.9 },
    floor: { kind: 'lava', color: 0xff5a10 },
    planets: [{ color: 0xff8a5a, size: 45, az: 1.4, el: 0.4 }],
    music: { root: 146.8, scale: [0, 1, 3, 5, 7, 8], bpm: 120, wave: 'sawtooth' },
    pal: { top: 0x5a6270, rock: 0x3a3f4a, under: 0x24272e, trim: 0xffb02e, light: 0xff7a2a, seams: 0x464c58, pad: 0xffb02e, rampTop: 0x6a7280 },
    edge(b, q, rnd, a) {
      const k = rnd();
      if (k < 0.25) { tank(b.B, q.x, q.y, q.z, 0.45, 0x8a6a4a); b.solid(q, 0.7, 2.5); }
      else if (k < 0.45) lamp(b.B, q.x, q.y, q.z, 1, 0xffa040, 0x24272e);
      else if (k < 0.6) { b.B.add(S.geo.box, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.5, q.z), 0x8a5a3a); }
      else if (k < 0.75) pipe(b.B, q.x, q.y + 0.4, q.z, q.x + Math.cos(a.yaw) * 2, q.y + 0.4, q.z - Math.sin(a.yaw) * 2, 0.22, 0xb08a5a);
      else rock(b.B, q.x, q.y, q.z, 0.4, rnd, 0x2a2228);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 22, 10, 100, (x, y, z) => chimney(b.B, x, y - 20, z, 1.6 + rnd(), 30 + rnd() * 25), 12);
      scatter(b, box, rnd, 18, 10, 90, (x, y, z) => tank(b.B, x, y - 20, z, 2 + rnd() * 2, [0x8a6a4a, 0x6a7280, 0xa05a3a][Math.floor(rnd() * 3)]), 12);
      scatter(b, box, rnd, 26, 10, 100, (x, y, z) => { const yy = y - 26 + rnd() * 14, ex = x + (rnd() - 0.5) * 30, ez = z + (rnd() - 0.5) * 30; if (b.areas.some((ar) => Math.hypot(ar.cx - ex, ar.cz - ez) < 26)) return; pipe(b.B, x, yy, z, ex, yy + (rnd() - 0.5) * 6, ez, 0.8 + rnd(), 0x7a5a4a); }, 10);
      scatter(b, box, rnd, 20, 15, 110, (x, y, z) => block(b.B, x, y - 20, z, 10 + rnd() * 8, 14 + rnd() * 20, 10 + rnd() * 8, rnd() * 3, { wall: 0x3a3f4a, window: 0xff9a3a, trim: 0xffb02e }), 12);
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
    id: 'korallrev', land: {
      top: 0x7cc65a, top2: 0x9bd06a, cliff: 0x9a8a7a, cliff2: 0x6a5f58, low: 0xf2e0a8, base: -4, relief: 0.9,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.5) palm(b.B, q.x, q.y, q.z, 1 + rnd() * 0.4, rnd); else if (k < 0.7) rock(b.B, q.x, q.y, q.z, 0.5 + rnd(), rnd, 0xa89888); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.8 + rnd(), rnd, 0x8a7a6a); },
      shore(b, q, rnd) { if (rnd() < 0.4) palm(b.B, q.x, q.y, q.z, 1.1, rnd); else rock(b.B, q.x, q.y, q.z, 0.4, rnd, 0xc8b8a0); },
      landmark(b, q, rnd) { lighthouse(b.B, q.x, q.y, q.z, 1.4); },
    },
    features: { run: 2, hop: 3, mover: 2, bounce: 2, ring: 3, rail: 2, glide: 1, climb: 1, yard: 1, turn: 2 }, name: 'Korallrev', blurb: 'Palmöar, fyrar och turkost vatten.',
    style: 'island', seed: 79, gravity: 1,
    sky: { top: 0x2f8fe8, horizon: 0xa8f0ff, bottom: 0xd8fbff, sun: 0xfff6d0 },
    fog: { color: 0xb8ecff, near: 70, far: 340 },
    sun: { color: 0xfff4dc, intensity: 2.9, dir: [0.2, 0.9, 0.4] }, hemi: { sky: 0xc0f0ff, ground: 0xe8d8a8, intensity: 1.1 },
    floor: { kind: 'water', color: 0x22c4c8 },
    planets: [{ color: 0xffffff, size: 26, az: -1.2, el: 0.4 }, { color: 0xffc8a0, size: 12, az: -0.8, el: 0.55 }],
    music: { root: 220, scale: [0, 2, 4, 7, 9], bpm: 104, wave: 'triangle' },
    pal: { top: 0xf2e0a8, top2: 0xe8d090, edge: 0x7cc65a, rock: 0x9a8a7a, rock2: 0x6a5f58, tufts: 0x7cc65a, flowers: [0xff6f61, 0xffd23c], trim: 0xb08a5a, pad: 0xff6f9a, rampTop: 0xe8d8a8 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.35) { palm(b.B, q.x, q.y, q.z, 0.8 + rnd() * 0.3, rnd); b.solid(q, 0.3, 3); }
      else if (k < 0.55) coral(b.B, q.x, q.y, q.z, 0.8, rnd);
      else if (k < 0.7) rock(b.B, q.x, q.y, q.z, 0.5, rnd, 0xa89888);
      else if (k < 0.8) lamp(b.B, q.x, q.y, q.z, 0.9, 0xfff1c4, 0x8a6a48);
      else { b.B.add(S.geo.cyl, 'std', new THREE.Matrix4().makeTranslation(q.x, q.y + 0.4, q.z).multiply(new THREE.Matrix4().makeScale(0.4, 0.8, 0.4)), 0x9a6a3a); }
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 30, 10, 120, (x, y, z) => {
        const yy = b.floorY + 0.2, r = 4 + rnd() * 8;
        island(b.B, x, yy + 1, z, r, 4, b.pal, Math.floor(rnd() * 999), rnd, true);
        for (let i = 0; i < Math.floor(r / 3); i++) palm(b.B, x + (rnd() - 0.5) * r, yy + 1, z + (rnd() - 0.5) * r, 1.4, rnd);
      }, 12);
      scatter(b, box, rnd, 5, 30, 90, (x, y, z) => { const yy = b.floorY + 1; island(b.B, x, yy, z, 5, 4, b.pal, 5, rnd, true); lighthouse(b.B, x, yy, z, 1.3); }, 25);
      scatter(b, box, rnd, 10, 10, 90, (x, y, z) => boat(b.B, x, b.floorY + 0.2, z, rnd() * 6, 1.2), 12);
      scatter(b, box, rnd, 14, 60, 160, (x, y, z) => cloud(b.B, x, y + 30 + rnd() * 30, z, 3 + rnd() * 2, rnd), 30);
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
    id: 'kristall', land: {
      top: 0x5a4a7a, top2: 0x6a5a8a, cliff: 0x3a2f55, cliff2: 0x241c3a, low: 0x1a0a30, relief: 1.2,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.5) crystal(b.B, q.x, q.y, q.z, 0.7 + rnd() * 1.2, rnd, [0xb084f5, 0x6fe0ff, 0xff86d8][Math.floor(rnd() * 3)], [0xd8b0ff, 0x9ff6ff, 0xffb0e8][Math.floor(rnd() * 3)]); else if (k < 0.75) mushroom(b.B, q.x, q.y, q.z, 0.6 + rnd() * 0.6, rnd, 0x4fc3f7, 0xd8c8ff, 0xb0f8ff); },
      slope(b, q, rnd) { crystal(b.B, q.x, q.y, q.z, 0.6, rnd, 0x8a5ad5, 0xd8b0ff); },
      landmark(b, q, rnd) { crystal(b.B, q.x, q.y, q.z, 4 + rnd() * 3, rnd, 0x8a5ad5, 0xd8b0ff); },
    },
    features: { run: 2, hop: 2, spinner: 3, elevator: 2, ring: 3, rail: 2, climb: 1, yard: 1, turn: 2 }, name: 'Kristallgrottan', blurb: 'Glödande kristaller i en lila natt.',
    style: 'island', seed: 83, gravity: 1, stars: true,
    sky: { top: 0x0d0620, horizon: 0x4a2a7a, bottom: 0x7a4ab0, sun: 0xd0a0ff },
    fog: { color: 0x2a1a4a, near: 35, far: 230 },
    sun: { color: 0xc8a8ff, intensity: 1.6, dir: [0.3, 0.8, 0.2] }, hemi: { sky: 0x9a7aff, ground: 0x2a1a3a, intensity: 1.3 },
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
    id: 'molno', land: {
      top: 0x8fd06a, top2: 0xb8e07a, cliff: 0xd8b8c8, cliff2: 0xa888a8, low: 0xffe0d0,
      flat(b, q, rnd, far) { const k = rnd(); if (k < 0.5) tree(b.B, q.x, q.y, q.z, 0.9 + rnd() * 0.5, rnd, { trunk: 0x8a6a5a, leaves: [0xff9ac1, 0xffc0d8, 0xffffff] }); else if (k < 0.65) rock(b.B, q.x, q.y, q.z, 0.5, rnd, 0xd8b8c8); else if (!far) for (let i = 0; i < 5; i++) flower(b.B, q.x + (rnd() - 0.5) * 2, q.y, q.z + (rnd() - 0.5) * 2, rnd, b.pal.flowers); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 0.8, rnd, 0xc8a8b8); },
      landmark(b, q, rnd) { cottage(b.B, q.x, q.y, q.z, rnd() * 6, 1.1, rnd, { roof: 0x5a7ad8 }); balloon(b.B, q.x + 6, q.y + 14 + rnd() * 10, q.z, 1.4, rnd); },
    },
    features: { run: 2, hop: 2, glide: 3, rail: 3, ring: 2, bounce: 2, mover: 1, climb: 1, yard: 1, turn: 2 }, name: 'Molnö', blurb: 'Himlaöar och luftballonger i solnedgången.',
    style: 'island', seed: 97, gravity: 1,
    sky: { top: 0x3a3a9a, horizon: 0xffa070, bottom: 0xffd0a0, sun: 0xffc080 },
    fog: { color: 0xf8b890, near: 70, far: 360 },
    sun: { color: 0xffc8a0, intensity: 2.6, dir: [0.8, 0.3, 0.3] }, hemi: { sky: 0xffc0b0, ground: 0x8a6a9a, intensity: 1.1 },
    floor: { kind: 'cloud', color: 0xffe0d0 },
    planets: [{ color: 0xffe8d8, size: 70, az: -2.2, el: 0.2 }],
    music: { root: 207.6, scale: [0, 2, 4, 7, 9, 11], bpm: 96, wave: 'triangle' },
    pal: { top: 0x8fd06a, top2: 0xb8e07a, edge: 0x6ab055, rock: 0xd8b8c8, rock2: 0xa888a8, tufts: 0x8fd06a, flowers: [0xffffff, 0xff9ac1, 0xffd23c], trim: 0xd8a85a, pad: 0xff6fa8, rampTop: 0xe8d0b0 },
    edge(b, q, rnd) {
      const k = rnd();
      if (k < 0.3) { tree(b.B, q.x, q.y, q.z, 0.8, rnd, { trunk: 0x8a6a5a, leaves: [0xff9ac1, 0xffc0d8, 0xffffff] }); b.solid(q, 0.3, 3); }
      else if (k < 0.45) banner(b.B, q.x, q.y, q.z, rnd() * 3, 1, [0xff5d73, 0xffc145, 0x4fc3f7][Math.floor(rnd() * 3)]);
      else if (k < 0.6) lamp(b.B, q.x, q.y, q.z, 1, 0xfff1c4, 0x8a6a5a);
      else if (k < 0.75) rock(b.B, q.x, q.y, q.z, 0.4, rnd, 0xd8b8c8);
      else for (let i = 0; i < 4; i++) flower(b.B, q.x + (rnd() - 0.5), q.y, q.z + (rnd() - 0.5), rnd, b.pal.flowers);
    },
    vista(b, box, rnd) {
      scatter(b, box, rnd, 18, 10, 100, (x, y, z) => balloon(b.B, x, y - 10 + rnd() * 30, z, 1.3 + rnd(), rnd), 12);
      skyIslands(b, box, rnd, 28, (x, y, z) => (rnd() < 0.5 ? tree(b.B, x, y, z, 1.4, rnd, { leaves: [0xff9ac1, 0xffc0d8] }) : cottage(b.B, x, y, z, rnd() * 6, 0.9, rnd, { roof: 0x5a7ad8 })));
      scatter(b, box, rnd, 30, 40, 170, (x, y, z) => cloud(b.B, x, y + 18 + rnd() * 40, z, 3 + rnd() * 4, rnd, 0xfff0e8), 40);
    },
    script(b) {
      b.start(16, 12)
        .ground(12, 8).crates('w3').nuts(4)
        .gap(5).plat(6).gap(5, 1).plat(6).crates('w2')
        .gap(4).ground(12, 8).checkpoint()
        .rail(50, -4, 8).ground(12, 8).crates('m2 w2').hint('Långt ner till nästa ö. Håll in ✕ och glid!')
        .gap(11, -4).ground(10, 7)
        .ring(16, 1).ground(10, 7).checkpoint()
        .bounce(6).ground(12, 8).crates('w3 b1')
        .branch(1, (s) => s.gap(10, -3).plat(5).ring(15, 0).plat(6).gear())
        .rail(46, 2, -7).ground(12, 8).crates('w4 g1')
        .corner(70, 5)
        .mover(15, 4.5, 5, 1).ground(10, 7).gap(6, 1).ground(16, 10).crates('w3');
    },
  },
  {
    id: 'station', land: {
      top: 0x8a8f98, top2: 0xa0a4aa, cliff: 0x5a5e66, cliff2: 0x44474e, low: 0x2a2c33, relief: 1.1,
      flat(b, q, rnd) { const k = rnd(); if (k < 0.55) rock(b.B, q.x, q.y, q.z, 0.4 + rnd() * 1.4, rnd, 0x6a6e76); else if (k < 0.62) antenna(b.B, q.x, q.y, q.z, 0.8); else if (k < 0.68) dome(b.B, q.x, q.y, q.z, 2 + rnd() * 2, {}); },
      slope(b, q, rnd) { rock(b.B, q.x, q.y, q.z, 1 + rnd(), rnd, 0x50545c); },
      landmark(b, q, rnd) { dome(b.B, q.x, q.y, q.z, 7, {}); dome(b.B, q.x + 11, q.y, q.z + 3, 4, {}); antenna(b.B, q.x - 8, q.y, q.z, 2.4); tank(b.B, q.x + 4, q.y, q.z - 9, 1.2, 0xe8eef3); },
    },
    features: { run: 2, hop: 2, longjump: 2, spinner: 2, rail: 3, elevator: 2, ring: 2, mover: 2, bounce: 1, yard: 1, turn: 2 }, name: 'Stjärnstationen', blurb: 'En rymdstation bland stjärnorna. Här hoppar du längre.',
    style: 'slab', seed: 101, gravity: 0.72, stars: true,
    sky: { top: 0x02030a, horizon: 0x1a2a5a, bottom: 0x2a3a7a, sun: 0xe0f0ff },
    fog: { color: 0x0a1230, near: 80, far: 420 },
    sun: { color: 0xe8f0ff, intensity: 2.4, dir: [0.6, 0.5, -0.4] }, hemi: { sky: 0x8aa8ff, ground: 0x2a2a3a, intensity: 1.1 },
    floor: { kind: 'void', color: 0x050814 },
    planets: [{ color: 0x5aa0ff, size: 120, az: 1.9, el: -0.05, ring: true }, { color: 0xd8d0c0, size: 22, az: -0.6, el: 0.45 }],
    music: { root: 164.8, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 100, wave: 'square' },
    pal: { top: 0xc8d2dc, rock: 0x7a8696, under: 0x4a5462, trim: 0x4fc3f7, light: 0x7ff4ff, seams: 0xaab6c4, pad: 0x4fc3f7, rampTop: 0xd8e0e8 },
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
