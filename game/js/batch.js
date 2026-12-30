// Static scenery is merged into one mesh per material, so a detailed level stays cheap to draw.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';
import { makeDetails, applyDetail } from './detail.js';
import { cardTexture } from './cards.js';

const tmp = new THREE.Color();

let details = null;
export const getDetails = () => (details ||= makeDetails());

// ground and cliff are the land (top pattern on flat ground, the side pattern on walls), deck is
// built floor. Every material but glow and glass gets some surface pattern.
const groundCfg = (detail = {}) => ({ top: 'grass', side: 'strata', scale: 0.24, sideScale: 0.085, strength: 0.55, ...(detail.ground || {}) });

// The land's own material: grass colour and rock colour per vertex, chosen per pixel by how steep
// the ground is, with a ragged edge from the rock pattern.
export function makeTerrainMaterial(detail = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  applyDetail(m, getDetails(), groundCfg(detail));
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rockColor; varying vec3 vRock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = rockColor;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <color_fragment>', `{
        vec2 rq = vDPos.xz + vDPos.y * vec2(0.8, 0.6);
        float rag = texture2D(dSide, rq * 0.05).r + texture2D(dTop, rq * 0.04).r - 1.0;
        float rk = 1.0 - smoothstep(0.66, 0.74, normalize(vDNrm).y + rag * 0.12);
        diffuseColor.rgb *= mix(vColor, vRock, rk);
      }`);
  };
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + 'terrain';
  return m;
}

export function makeMaterials(detail = {}) {
  const D = getDetails();
  const ground = groundCfg(detail);
  const deck = { top: 'panel', side: 'panel', scale: 0.25, strength: 0.4, ...(detail.deck || {}) };
  const m = {
    std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 }),
    flat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    foliage: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.6 }),
    ground: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }),
    cliff: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }),
    deck: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: deck.rough ?? 0.5, metalness: deck.metal ?? 0.3 }),
    crag: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    path: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    card: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: cardTexture(), alphaTest: 0.42, side: THREE.DoubleSide }),
  };
  applyDetail(m.crag, D, { top: 'flat', side: 'crag', scale: 0.2, sideScale: 0.13, strength: 0.8 });
  applyDetail(m.stone, D, { top: 'flat', side: 'blocks', scale: 0.12, sideScale: 0.14, strength: 0.7 });
  applyDetail(m.leaf, D, { top: 'leaf', side: 'leaf', scale: 0.3, strength: 0.85 });
  applyDetail(m.path, D, { top: 'lawn', side: 'flat', scale: 0.2, strength: 0.6 });
  applyDetail(m.ground, D, ground);
  applyDetail(m.cliff, D, { ...ground, sideScale: ground.sideScale * 1.6 });
  applyDetail(m.deck, D, deck);
  applyDetail(m.std, D, { top: 'flat', side: 'flat', scale: 0.3, strength: 0.35 });
  applyDetail(m.flat, D, { top: 'rock', side: 'rock', scale: 0.18, strength: 0.45 });
  applyDetail(m.metal, D, { top: 'panel', side: 'panel', scale: 0.5, strength: 0.22 });
  applyDetail(m.foliage, D, { top: 'moss', side: 'moss', scale: 0.6, strength: 0.3 });
  return m;
}

export class Batch {
  constructor(materials, rnd = Math.random) {
    this.mats = materials;
    this.lists = {};
    this.rnd = rnd;
  }

  // Add a geometry with a transform and a colour. jitter varies the colour per triangle, for a painted look.
  // A geometry that already has vertex colours is tinted by color.
  add(geo, key, matrix, color = 0xffffff, jitter = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color' && !(name === 'uv' && key === 'card')) g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const src = g.attributes.color ? g.attributes.color.array : null;
    const out = new Float32Array(n * 3);
    tmp.set(color);
    // lights are brighter than white, so they glow and nothing else does
    if (key === 'glow') tmp.multiplyScalar(1.9);
    for (let i = 0; i < n; i += 3) {
      const j = jitter ? 1 + (this.rnd() - 0.5) * jitter : 1;
      for (let k = 0; k < 3 && i + k < n; k++) {
        const o = (i + k) * 3;
        out[o] = (src ? src[o] : 1) * tmp.r * j;
        out[o + 1] = (src ? src[o + 1] : 1) * tmp.g * j;
        out[o + 2] = (src ? src[o + 2] : 1) * tmp.b * j;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    (this.lists[key] ||= []).push(g);
    return g;
  }

  build(parent) {
    const meshes = [];
    for (const [key, list] of Object.entries(this.lists)) {
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      const m = new THREE.Mesh(merged, this.mats[key]);
      m.castShadow = key !== 'glow' && key !== 'glass' && key !== 'ground' && key !== 'path';
      m.receiveShadow = key !== 'glow';
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      parent.add(m);
      meshes.push(m);
      list.forEach((g) => g.dispose());
    }
    this.lists = {};
    return meshes;
  }
}

// Colour every vertex of a geometry by a function of its position and normal.
export function paint(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, nrm = g.attributes.normal;
  const c = new Float32Array(p.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    fn(col, p.getX(i), p.getY(i), p.getZ(i), nrm ? nrm.getY(i) : 1, i);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
