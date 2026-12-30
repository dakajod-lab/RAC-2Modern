// Keeping the picture cheap. Scenery lies in squares of land. Squares near the hero get the full
// materials, those further away a simple one that looks almost the same, and only what stands close
// to the camera can dissolve in front of the hero.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';

const CELL = 80;

// The sky as seen by simple materials: three colours, the sun, and how strong it is.
const SKY = { sT: { value: new THREE.Color() }, sH: { value: new THREE.Color() }, sB: { value: new THREE.Color() }, sK: { value: 0.55 }, sSun: { value: new THREE.Vector3() }, sSunC: { value: new THREE.Color() } };
export function setSkyLight(L, k = 0.55) {
  SKY.sT.value.set(L.sky.top); SKY.sH.value.set(L.sky.horizon); SKY.sB.value.set(L.sky.bottom); SKY.sK.value = k;
  SKY.sSun.value.set(...L.sun.dir).normalize(); SKY.sSunC.value.set(L.sun.color).multiplyScalar(L.sun.intensity * 0.3);
}

// A simple stand-in for a standard material: same colours, pictures and surface patterns, plain
// light, and a cheap guess at how the sky reflects in it.
export function cheapen(src, see = null) {
  const store = src.userData.simple ||= {}, id = see ? 'see' : 'far';
  if (store[id]) return store[id];
  if (!src.isMeshStandardMaterial) { if (see || !src.userData.solid) return src; return (store[id] = src.userData.solid); }
  const m = new THREE.MeshLambertMaterial({
    color: src.color, map: src.map, emissive: src.emissive, emissiveMap: src.emissiveMap, emissiveIntensity: src.emissiveIntensity,
    vertexColors: src.vertexColors, side: src.side, flatShading: src.flatShading, transparent: src.transparent, opacity: src.opacity,
    alphaTest: src.alphaTest, depthWrite: src.depthWrite, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, polygonOffsetUnits: src.polygonOffsetUnits,
  });
  const metal = src.metalness, shine = Math.max(0, 1 - src.roughness * 1.35), base = src.userData.base || src.onBeforeCompile.bind(src), baseKey = src.userData.baseKey ?? src.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    if (base) base(sh, r);
    Object.assign(sh.uniforms, SKY);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 sT, sH, sB, sSun, sSunC; uniform float sK;\nvec3 skyAt(float y){ return y > 0.0 ? mix(sH, sT, sqrt(y)) : mix(sH, sB, min(1.0, -y * 2.0)); }')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * ${(1 - metal * 0.75).toFixed(3)} * sK * mix(mix(sH, sB, 0.5), mix(sH, sT, 0.45), wn.y * 0.5 + 0.5);
          ${metal > 0.05 ? `reflectedLight.directDiffuse *= ${(1 - metal * 0.6).toFixed(3)};` : ''}
          ${shine > 0.05 || metal > 0.05 ? `vec3 ve = normalize(vViewPosition), rr = inverseTransformDirection(reflect(-ve, normal), viewMatrix);
          float fr = pow(1.0 - clamp(dot(normal, ve), 0.0, 1.0), 4.0), su = pow(max(dot(rr, sSun), 0.0), ${(6 + shine * 90).toFixed(1)});
          vec3 tintR = mix(vec3(0.04 + 0.6 * fr) * ${shine.toFixed(3)}, diffuseColor.rgb, ${metal.toFixed(3)});
          reflectedLight.indirectDiffuse += tintR * (skyAt(rr.y) * sK * 1.4 + sSunC * su * ${(0.5 + shine * 2).toFixed(2)});` : ''}
        }`);
  };
  m.customProgramCacheKey = () => baseKey + 'simple' + metal.toFixed(2) + shine.toFixed(2);
  if (see) see(m);
  m.userData.of = src;
  return (store[id] = m);
}
// Light that pulses has to reach the stand-ins too.
export function setGlow(m, v) { m.emissiveIntensity = v; const s = m.userData.simple; if (s) for (const k in s) s[k].emissiveIntensity = v; }

// Merges geometries into one per square of land, each around its own centre, so that the renderer can
// skip what is behind the camera and draw the rest from near to far.
export function mergeByPlace(list) {
  const cells = new Map();
  for (const g of list) {
    const p = g.attributes.position, h = p.count >> 1, k = Math.round((p.getX(0) + p.getX(h)) / 2 / CELL) + ',' + Math.round((p.getZ(0) + p.getZ(h)) / 2 / CELL);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(g);
  }
  return [...cells.values()].map((l) => centred(mergeGeometries(l, false)));
}
// Around whole metres, so that nothing shifts.
function centred(g) {
  g.computeBoundingSphere(); const c = g.boundingSphere.center, at = new THREE.Vector3(Math.round(c.x), 0, Math.round(c.z)); g.translate(-at.x, -at.y, -at.z); g.computeBoundingSphere(); return { g, at };
}
// Cuts one large mesh into squares, keeping its points and normals.
export function splitByPlace(g) {
  const p = g.attributes.position, ix = g.index.array, cells = new Map();
  for (let i = 0; i < ix.length; i += 3) { const k = Math.round(p.getX(ix[i]) / CELL) + ',' + Math.round(p.getZ(ix[i]) / CELL); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(ix[i], ix[i + 1], ix[i + 2]); }
  return [...cells.values()].map((l) => {
    const map = new Map(), idx = new Uint32Array(l.length), use = [];
    l.forEach((v, i) => { let n = map.get(v); if (n === undefined) { n = use.length; map.set(v, n); use.push(v); } idx[i] = n; });
    const o = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize, arr = new Float32Array(use.length * s); use.forEach((v, i) => { for (let k = 0; k < s; k++) arr[i * s + k] = a.array[v * s + k]; }); o.setAttribute(name, new THREE.BufferAttribute(arr, s, a.normalized)); }
    o.setIndex(new THREE.BufferAttribute(idx, 1)); return centred(o);
  });
}

export class Lod {
  constructor(see) { this.see = see; this.cells = []; this.t = 0; }
  // Adds one square to the scene and keeps an eye on how far away it is.
  add(parent, { g, at }, material, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(g, material); m.position.copy(at); m.castShadow = cast; m.receiveShadow = receive;
    m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m);
    this.cells.push({ m, full: material, cast, receive, mid: g.boundingSphere.center.clone().add(at), r: g.boundingSphere.radius });
    return m;
  }
  // full: how far out the full materials go. reach: how far anything is drawn.
  update(dt, at, full, reach = Infinity, force = false) {
    this.t -= dt; if (this.t > 0 && !force) return; this.t = 0.2;
    for (const c of this.cells) {
      const p = c.mid, d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) - c.r;
      c.m.visible = d < reach; if (!c.m.visible) continue;
      const want = d < full ? c.full : cheapen(c.full, d < 14 ? this.see : null); if (c.m.material !== want) c.m.material = want;
      c.m.castShadow = c.cast && d < 40; c.m.receiveShadow = c.receive && d < 34;
    }
  }
  // Every material the squares may switch to, for compiling before play.
  materials() { const s = new Set(); for (const c of this.cells) { s.add(c.full); s.add(cheapen(c.full, this.see)); s.add(cheapen(c.full)); } return [...s]; }
}
