// Static scenery is merged into one mesh per material, so a detailed level stays cheap to draw.
import * as THREE from 'three';
import { mergeGeometries } from './addons/BufferGeometryUtils.js';

const tmp = new THREE.Color();

export function makeMaterials() {
  return {
    std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 }),
    flat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    foliage: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.6 }),
  };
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
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const src = g.attributes.color ? g.attributes.color.array : null;
    const out = new Float32Array(n * 3);
    tmp.set(color);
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
      m.castShadow = key !== 'glow' && key !== 'glass';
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
