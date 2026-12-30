// Surface detail for everything that has no texture of its own: grey patterns painted when the game
// starts (grass, rock strata, sand ripples, snow, moss, metal panels, stone tiles, regolith), laid on
// in world space from three sides, so tops get one pattern and walls another without any uvs.
import * as THREE from 'three';

const S = 256;

function periodicNoise(seed, cells) {
  const g = new Float32Array(cells * cells);
  let a = seed >>> 0;
  for (let i = 0; i < g.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; g[i] = a / 4294967296; }
  return (x, y) => {
    const fx = (x / S) * cells, fy = (y / S) * cells;
    const xi = Math.floor(fx), yi = Math.floor(fy), u = fx - xi, v = fy - yi;
    const s = (t) => t * t * (3 - 2 * t);
    const at = (i, j) => g[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)];
    const a0 = at(xi, yi), b0 = at(xi + 1, yi), c0 = at(xi, yi + 1), d0 = at(xi + 1, yi + 1);
    return (a0 * (1 - s(u)) + b0 * s(u)) * (1 - s(v)) + (c0 * (1 - s(u)) + d0 * s(u)) * s(v);
  };
}
function fbm(seed) {
  const o = [periodicNoise(seed, 4), periodicNoise(seed + 1, 8), periodicNoise(seed + 2, 16), periodicNoise(seed + 3, 32), periodicNoise(seed + 4, 64)];
  return (x, y, n = 5) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += o[i](x, y) * a; t += a; a *= 0.5; } return s / t; };
}

function make(draw) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const px = new Float32Array(S * S).fill(0.5);
  draw(px, g);
  for (let i = 0; i < S * S; i++) {
    const v = Math.max(0, Math.min(255, px[i] * 255));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const each = (px, fn) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) px[y * S + x] = fn(x, y); };
// Draw a shape at x, y and its wrapped copies, so the texture tiles.
function wrapped(x, y, fn) { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(x + dx, y + dy); }
function stamp(px, cx, cy, r, value, soft = 1) {
  wrapped(cx, cy, (x0, y0) => {
    for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
      if (x < 0 || y < 0 || x >= S || y >= S) continue;
      const d = Math.hypot(x - x0, y - y0) / r; if (d > 1) continue;
      const k = (1 - d ** (2 / soft)); px[y * S + x] += (value - px[y * S + x]) * k;
    }
  });
}

// Cells of random size: the distance to the nearest and second nearest point, and a number per cell.
function cells(seed, gx, gy) {
  const pts = []; let a = seed * 7919 + 17;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < gx * gy; i++) pts.push([0.15 + rnd() * 0.7, 0.15 + rnd() * 0.7, rnd()]);
  return (x, y) => {
    const fx = (x / S) * gx, fy = (y / S) * gy, ix = Math.floor(fx), iy = Math.floor(fy);
    let f1 = 9, f2 = 9, id = 0, dy1 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[((iy + j + gy * 2) % gy) * gx + ((ix + i + gx * 2) % gx)];
      const dx = ix + i + p[0] - fx, dy = iy + j + p[1] - fy, d = Math.hypot(dx, dy);
      if (d < f1) { f2 = f1; f1 = d; id = p[2]; dy1 = dy; } else if (d < f2) f2 = d;
    }
    return [f1, f2, id, dy1];
  };
}

export function makeDetails() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const T = {};
  T.grass = make((px) => {
    // clumps of light and dark grass, then blades on top
    const n = fbm(11), m = fbm(12);
    each(px, (x, y) => 0.3 + n(x * 2, y * 2) * 0.25 + (m(x * 4, y * 4) > 0.55 ? 0.14 : 0));
    for (let i = 0; i < 3400; i++) {
      const x = rnd() * S, y = rnd() * S, l = 3 + rnd() * 6, v = rnd() < 0.45 ? 0.18 : 0.85, a = -1.25 + rnd() * 0.5;
      for (let k = 0; k < l; k++) wrapped(x + Math.cos(a) * k * 0.6, y + Math.sin(a) * k, (xx, yy) => { const ix = Math.floor(xx), iy = Math.floor(yy); if (ix >= 0 && iy >= 0 && ix < S && iy < S) px[iy * S + ix] = px[iy * S + ix] * 0.4 + v * 0.6; });
    }
  });
  T.rock = make((px) => {
    const n = fbm(21), m = fbm(22);
    each(px, (x, y) => { const band = Math.sin((y / S) * Math.PI * 2 * 6 + n(x, y) * 6) * 0.5 + 0.5; return 0.32 + band * 0.22 + m(x, y) * 0.3; });
    for (let i = 0; i < 26; i++) { // cracks
      let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28;
      for (let k = 0; k < 40; k++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a); y += Math.sin(a); wrapped(x, y, (xx, yy) => { const ix = Math.floor(xx), iy = Math.floor(yy); if (ix >= 0 && iy >= 0 && ix < S && iy < S) px[iy * S + ix] *= 0.55; }); }
    }
  });
  T.strata = make((px) => {
    // layers of different thickness and brightness, wavy edges, speckle and a few cracks
    const n = fbm(31), m = fbm(32);
    const edges = [0]; let y = 0;
    while (y < S) { y += 10 + rnd() * 34; edges.push(Math.min(S, y)); }
    edges[edges.length - 1] = S;
    const vals = edges.map(() => 0.32 + rnd() * 0.36);
    each(px, (x, yy) => {
      const w = yy + (n(x, yy) - 0.5) * 14;
      let k = 0; while (k < edges.length - 1 && edges[k + 1] <= ((w % S) + S) % S) k++;
      const e0 = edges[k], e1 = edges[k + 1] ?? S, ww = ((w % S) + S) % S;
      const edge = Math.min(ww - e0, e1 - ww);
      return vals[k] + (m(x * 2, yy * 2) - 0.5) * 0.22 - (edge < 2 ? 0.1 : 0) + (ww - e0 < 4 ? 0.06 : 0);
    });
    for (let i = 0; i < 40; i++) {
      let x = rnd() * S, yy = rnd() * S;
      for (let k = 0; k < 14 + rnd() * 20; k++) { x += (rnd() - 0.5) * 1.5; yy += 1; wrapped(x, yy, (xx, y2) => { const ix = Math.floor(xx), iy = Math.floor(y2); if (ix >= 0 && iy >= 0 && ix < S && iy < S) px[iy * S + ix] *= 0.6; }); }
    }
  });
  T.sand = make((px) => {
    const n = fbm(41);
    each(px, (x, y) => 0.45 + Math.sin((x / S) * Math.PI * 2 * 9 + n(x, y) * 5 + (y / S) * Math.PI * 2 * 2) * 0.1 + n(x * 3, y * 3) * 0.18);
  });
  T.snow = make((px) => {
    const n = fbm(51);
    each(px, (x, y) => 0.55 + n(x, y) * 0.2);
    for (let i = 0; i < 500; i++) { const x = Math.floor(rnd() * S), y = Math.floor(rnd() * S); px[y * S + x] = 0.95; }
  });
  T.moss = make((px) => {
    const n = fbm(61), m = fbm(62);
    each(px, (x, y) => 0.35 + (n(x, y) > 0.5 ? 0.25 : 0) + m(x * 2, y * 2) * 0.2);
  });
  T.regolith = make((px) => {
    const n = fbm(71);
    each(px, (x, y) => 0.42 + n(x, y) * 0.25);
    for (let i = 0; i < 60; i++) { // little craters: dark floor, bright rim
      const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 12;
      stamp(px, x, y, r * 1.25, 0.72, 2); stamp(px, x, y, r, 0.3, 1);
    }
  });
  T.panel = make((px) => {
    const n = fbm(81);
    each(px, (x, y) => 0.55 + n(x * 2, y * 2) * 0.08);
    const P = S / 2;
    each(px, (x, y) => {
      const lx = x % P, ly = y % P, v = px[y * S + x];
      if (lx < 3 || ly < 3) return 0.18;                 // seams
      if (lx < 7 || ly < 7) return v + 0.18;              // bevel highlight
      if (lx > P - 6 || ly > P - 6) return v - 0.12;      // shadow edge
      const rx = Math.min(lx, P - lx), ry = Math.min(ly, P - ly);
      if (Math.hypot(rx - 12, ry - 12) < 3.2) return 0.85; // rivets
      if (lx > P * 0.3 && lx < P * 0.7 && ly > P * 0.42 && ly < P * 0.58) return v - 0.08; // inset plate
      return v;
    });
  });
  T.tile = make((px) => {
    const n = fbm(91);
    const P = S / 4;
    each(px, (x, y) => {
      const tx = Math.floor(x / P), ty = Math.floor(y / P), lx = x % P, ly = y % P;
      if (lx < 2 || ly < 2) return 0.2;
      const shade = ((tx * 7 + ty * 13) % 5) * 0.04;
      return 0.5 + shade + n(x * 3, y * 3) * 0.12 - (lx < 4 || ly < 4 ? -0.08 : 0);
    });
  });
  // Soft painted lawn: broad patches and faint dabs, no single blades.
  T.lawn = make((px) => {
    const n = fbm(101), m = fbm(102);
    each(px, (x, y) => 0.36 + n(x, y, 3) * 0.24 + (m(x * 3, y * 3, 3) - 0.5) * 0.12);
    for (let i = 0; i < 420; i++) stamp(px, rnd() * S, rnd() * S, 2 + rnd() * 4, rnd() < 0.5 ? 0.42 : 0.6, 1.4);
  });
  // Cliffs of big rounded boulders, light on top and dark in the cracks between them.
  T.crag = make((px) => {
    const c = cells(3, 6, 3), n = fbm(111), w = fbm(112), m = fbm(113);
    each(px, (x, y) => {
      const wx = x + (w(x, y, 4) - 0.5) * 60, wy = y + (w(y, x, 4) - 0.5) * 60;
      const [a, b, id, dy] = c(wx, wy), e = b - a, open = Math.max(0, (m(x, y, 2) - 0.42) * 3);
      // broad soft shading on each boulder, thin cracks that come and go, a few level seams
      const seam = Math.abs(((wy / S) * 5 + n(x, y, 2) * 0.8) % 1 - 0.5) < 0.03 ? 0.05 : 0;
      return 0.42 + id * 0.1 + dy * -0.24 + (n(x, y, 4) - 0.5) * 0.3 - Math.max(0, 1 - e / 0.1) * 0.2 * Math.min(1, open) - Math.max(0, 1 - e / 0.4) * 0.07 - seam;
    });
  });
  // Paving in large uneven polygons with a pale groove between them.
  // Glazed square tiles with a small diamond where four corners meet.
  T.tile = make((px) => {
    const H = S / 4, n = fbm(151);
    each(px, (x, y) => { const lx = x % H, ly = y % H, dx = Math.min(lx, H - lx), dy = Math.min(ly, H - ly), id = ((Math.floor(x / H) * 3 + Math.floor(y / H) * 5) % 7) / 7; return dx + dy < H * 0.17 ? 0.2 : dx < 2 || dy < 2 ? 0.3 : 0.5 + id * 0.08 + (n(x, y, 3) - 0.5) * 0.06; });
  });
  T.pave = make((px) => {
    const c = cells(5, 5, 5), n = fbm(121);
    each(px, (x, y) => { const [a, b, id] = c(x, y), e = b - a; return 0.47 + id * 0.08 + (n(x, y, 3) - 0.5) * 0.12 + (e < 0.07 ? 0.1 : e < 0.13 ? -0.12 : 0); });
  });
  // Weathered blocks of cut stone.
  T.blocks = make((px) => {
    const n = fbm(131), m = fbm(132), H = S / 4, W = S / 2;
    each(px, (x, y) => {
      const r = Math.floor(y / H), lx = (x + (r % 2) * W / 2) % W, ly = y % H, id = ((Math.floor(((x + (r % 2) * W / 2) % S) / W) * 5 + r * 3) % 7) / 7;
      return 0.45 + id * 0.07 + (n(x, y, 3) - 0.5) * 0.3 + (m(x * 4, y * 4, 3) - 0.5) * 0.08 - (lx < 3 || ly < 3 ? 0.13 : 0);
    });
  });
  // A mass of small leaves.
  T.leaf = make((px) => {
    const c = cells(9, 18, 18), n = fbm(141);
    each(px, (x, y) => { const [a, b, id, dy] = c(x, y); return 0.28 + id * 0.26 - dy * 0.22 + (n(x, y, 3) - 0.5) * 0.35 - (b - a < 0.1 ? 0.12 : 0); });
  });
  T.flat = make((px) => { const n = fbm(5); each(px, (x, y) => 0.45 + n(x, y) * 0.1); });
  return T;
}

// Lay detail textures over a material: top for upward faces, side for walls, in world space.
// The top pattern is also sampled at a much larger scale, so the repeats don't show.
export function applyDetail(material, D, cfg) {
  if (!cfg) return material;
  const top = D[cfg.top] || D.flat, side = D[cfg.side] || D.rock;
  const scale = cfg.scale ?? 0.22, sideScale = cfg.sideScale ?? scale, strength = cfg.strength ?? 0.5;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.dTop = { value: top }; sh.uniforms.dSide = { value: side };
    sh.uniforms.dScale = { value: new THREE.Vector2(scale, sideScale) }; sh.uniforms.dStrength = { value: strength };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDPos; varying vec3 vDNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vDNrm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D dTop; uniform sampler2D dSide; uniform vec2 dScale; uniform float dStrength; varying vec3 vDPos; varying vec3 vDNrm;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float dFade = 1.0 - smoothstep(70.0, 260.0, length(vDPos - cameraPosition));
        if (dFade > 0.01) {
          // the top pattern only on ground that is fairly flat, so it never stretches down a slope
          vec3 an = abs(normalize(vDNrm));
          float wy = smoothstep(0.5, 0.8, an.y);
          vec2 sxz = pow(an.xz + 0.001, vec2(4.0)); sxz /= (sxz.x + sxz.y);
          float dy = texture2D(dTop, vDPos.xz * dScale.x).r * 0.7 + texture2D(dTop, vDPos.zx * dScale.x * 0.19 + 0.37).r * 0.3;
          float dx = texture2D(dSide, vec2(vDPos.z, vDPos.y) * dScale.y).r;
          float dz = texture2D(dSide, vec2(vDPos.x, vDPos.y) * dScale.y).r;
          float d = dy * wy + (dx * sxz.x + dz * sxz.y) * (1.0 - wy);
          diffuseColor.rgb *= mix(1.0, d * 2.0, dStrength * dFade);
        }`);
  };
  const key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => key + 'detail' + cfg.top + cfg.side + scale + sideScale + strength;
  material.needsUpdate = true;
  return material;
}
