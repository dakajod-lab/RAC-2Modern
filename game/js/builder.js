// Lays out a planet from a short script, like a turtle walking forward: ground, gaps, ramps,
// moving platforms, rails, zip rings, crates. Checks every jump against what the hero can do.
import * as THREE from 'three';
import { fwd, right, rng, mat, fbm } from './util.js';
import { Batch, makeMaterials, seeThrough } from './batch.js';
import { World, makeMover, makeRail } from './world.js';
import { islandGeo, island, slab, geo, roundBox } from './props.js';
import { paint } from './batch.js';
import { installPlaces } from './places.js';
import { RIDES, TRACKS, back } from './stories.js';
import { makeCrateMesh, makeCheckpoint, makeGoal, makeRing, makeRailMesh, makeStarGear, makeShip, makeNut } from './models.js';
import { P } from './player.js';
import { makeTerrain } from './terrain.js';
import { spikes, rockColumn } from './kit.js';
import { buildCity } from './city.js';
import { grandPieces } from './grand.js';
import { setLow } from './wonders.js';
import { Lod, splitByPlace } from './lod.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// What a jump can cover, with some room to spare.
export function canJump(d, dy, g = 1) {
  d *= g; dy *= g;
  if (dy > 2.9) return false;
  const reach = dy <= 1.1 ? 8.5 : 8.5 - (dy - 1.1) * 1.4;
  return d <= reach + Math.max(0, -dy) * 1.6;
}

export class Builder {
  constructor(scene, biome, tex, seed, quality = 'high') {
    this.quality = quality;
    this.scene = scene;
    this.biome = biome;
    this.tex = tex;
    this.rnd = rng(seed);
    this.mats = makeMaterials(biome.detail);
    this.B = new Batch(this.mats, this.rnd);
    this.world = new World();
    this.p = V(0, 0, 0);
    this.yaw = 0;
    this.areas = [];
    this.reserved = [];
    this.warnings = [];
    this.route = [];
    this.out = { crates: [], checkpoints: [], rings: [], rails: [], movers: [], spinners: [], nuts: [], hints: [], goal: null, gear: null, start: null, animated: [], presses: [], switches: [], doors: [], rides: [], heart: null, zones: [] };
    this.dynMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
    this.dynMatSmooth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
    this.seg = 0;
    this.deco = rng(seed * 7 + 3); // for decoration that must not change where the crates end up
    this.windmills = [];
    this.capsules = [];
    this.keep = []; this.halls = []; this.zones = []; this.power = { v: 0.12 }; this.eye = null;
    this.live = []; this.lod = new Lod(seeThrough); // things that move on their own
    this.pillars = []; // rock pieces and metal decks, which get something to stand on in finish()
    this.piers = [];
    this._w = 6;
    this.markP = null;
    this.mainLength = 0;
    this.inBranch = false;
  }

  // Keep track of the space each piece takes, so new pieces don't run into old ones.
  addCapsule(a, b, hw, kind) { this.capsules.push({ a: a.clone(), b: b.clone(), hw, kind, built: !!this._built }); this._built = false; }

  // Would a straight piece from p along yaw, length len, half width hw, rising dy, stay clear?
  fits(p, yaw, len, hw, dy = 0, skip = 2) {
    const F = fwd(yaw), n = Math.max(1, Math.ceil(len / 2));
    const list = this.capsules.slice(0, Math.max(0, this.capsules.length - skip));
    for (let i = 0; i <= n; i++) {
      const t = i / n, qx = p.x + F.x * len * t, qz = p.z + F.z * len * t, qy = p.y + dy * t;
      for (const c of list) {
        const abx = c.b.x - c.a.x, abz = c.b.z - c.a.z, l2 = abx * abx + abz * abz;
        let u = l2 > 0 ? ((qx - c.a.x) * abx + (qz - c.a.z) * abz) / l2 : 0;
        u = Math.max(0, Math.min(1, u));
        const cx = c.a.x + abx * u, cz = c.a.z + abz * u, cy = c.a.y + (c.b.y - c.a.y) * u;
        if (Math.abs(qy - cy) > 11) continue;
        if (Math.hypot(qx - cx, qz - cz) < hw + c.hw + 3) return false;
      }
    }
    return true;
  }

  get pal() { return this.biome.pal; }
  get organic() { return this.biome.style === 'island'; }
  F() { return fwd(this.yaw); }
  R() { return right(this.yaw); }
  at(dz, dx = 0, dy = 0) { return this.p.clone().addScaledVector(this.F(), dz).addScaledVector(this.R(), dx).addScaledVector(UP, dy); }
  reserve(p, r = 1.5) { this.reserved.push({ p: p.clone(), r }); }
  mark(kind) {
    this.route.push({ kind, p: this.p.clone(), yaw: this.yaw });
    if (kind === 'branchStart') this.inBranch = true;
    if (kind === 'resume') this.inBranch = false;
    if (this.markP && kind !== 'branchStart' && kind !== 'resume') {
      this.addCapsule(this.markP, this.p, this._w / 2, this._capKind || kind);
      this._capKind = null;
      if (!this.inBranch) this.mainLength += this.markP.distanceTo(this.p);
    }
    this.markP = this.p.clone();
  }

  // A piece of solid ground, shaped like this planet's style.
  addGround(c, len, w, opts = {}) {
    const y = this.p.y, depth = opts.depth || (this.organic ? 3 + w * 0.4 : 1.4);
    const area = { cx: c.x, cz: c.z, y, yaw: this.yaw, hx: w / 2, hz: len / 2, kind: opts.kind || 'ground', round: !!opts.round, built: !!opts.built, hall: !!opts.hall, at: this.capsules.length };
    if (opts.built) {
      // laid by the people of the place: plates in their own colours
      const fp = this.st.floor, d = 0.9; this._built = true;
      if (opts.round) {
        const r = w / 2; this.B.add(paint(new THREE.CylinderGeometry(r, r * 0.9, d, 36), (col, px, py, pz, ny) => col.set(ny > 0.7 ? fp.top : fp.rock)), 'deck', mat([c.x, y - d / 2, c.z]), 0xffffff, 0.02);
        this.B.add(new THREE.TorusGeometry(r - 0.06, 0.12, 6, 44), 'metal', mat([c.x, y - 0.02, c.z], [Math.PI / 2, 0, 0]), fp.trim); if (fp.light) this.B.add(new THREE.TorusGeometry(r - 0.5, 0.05, 5, 44), 'glow', mat([c.x, y + 0.02, c.z], [Math.PI / 2, 0, 0]), fp.light);
        this.world.cyl(c.x, c.z, r, y - d, y); if (!opts.noLeg) this.piers.push([c.x, c.z, Math.min(r * 0.45, 1.6), y - d]);
      } else {
        slab(this.B, c.x, y, c.z, w / 2, len / 2, this.yaw, d, opts.bare ? { ...fp, seams: null, light: null } : fp, this.rnd); this.world.box(c.x, c.z, w / 2, len / 2, this.yaw, y - d, y, opts.belt ? { belt: opts.belt } : {});
        for (const k of len > 16 ? [-0.3, 0.3] : [0]) { const q = c.clone().addScaledVector(this.F(), k * len); this.piers.push([q.x, q.z, Math.min(w * 0.22, 1.8), y - d]); }
      }
    } else if (opts.bridge && this.pal.bridge === 'rope') {
      // A hanging bridge of planks and rope, on wooden posts.
      this.ropeBridge(c, w, len, y);
      this.world.box(c.x, c.z, w / 2, len / 2, this.yaw, y - 0.5, y);
      this._capKind = 'bridge';
    } else if (opts.bridge || (!this.organic && !opts.round && this.pal.rails && opts.kind !== 'pad')) {
      // A metal walkway with railings: over a ravine on the nature planets, along the streets in a city.
      const bp = opts.bridge ? { top: 0x8a96a6, rock: 0x4a5462, under: 0x2e3540, trim: 0xffc845, light: 0xffc845, seams: 0x6a7686 } : this.pal;
      slab(this.B, c.x, y, c.z, w / 2, len / 2, this.yaw, opts.bridge ? 0.9 : depth, bp, this.rnd);
      this.world.box(c.x, c.z, w / 2, len / 2, this.yaw, y - (opts.bridge ? 0.9 : depth), y);
      this.railings(c, w, len, y, opts.bridge ? 0xffc845 : this.pal.trim, opts.bridge ? null : this.pal.railStyle);
      if (!opts.bridge && this.pal.lawn) this.lawnStrips(c, w, len, y);
      if (opts.bridge) {
        this._capKind = 'bridge';
        for (const s2 of [-1, 1]) for (const e of [-1, 1]) {
          const q = c.clone().addScaledVector(this.R(), s2 * (w / 2 - 0.3)).addScaledVector(this.F(), e * (len / 2 - 0.4));
          this.B.add(geo.cyl, 'metal', mat([q.x, y - 8, q.z], [0, 0, 0], [0.25, 16, 0.25]), 0x4a5462);
        }
      }
    } else if (this.organic) {
      if (opts.round) {
        const r = w / 2;
        island(this.B, c.x, y + ((this.seg * 0.618) % 1) * 0.024, c.z, r, depth, this.pal, this.seg++, this.rnd);
        this.pillars.push([c.x, c.z, r, y]);
        this.world.cyl(c.x, c.z, r * 0.96, y - depth, y);
      } else {
        const r = w / 2;
        const n = Math.max(1, Math.ceil((len - 2 * r) / (r * 1.05)) + 1);
        for (let i = 0; i < n; i++) {
          const t = n === 1 ? 0.5 : i / (n - 1);
          const along = r + (len - 2 * r) * t;
          const q = this.p.clone().addScaledVector(this.F(), along);
          const rr = r * (n > 1 ? 1.08 : 1);
          island(this.B, q.x, y + ((this.seg * 0.618) % 1) * 0.024, q.z, rr, depth * (0.8 + this.rnd() * 0.4), this.pal, this.seg++, this.rnd);
          this.world.cyl(q.x, q.z, rr * 0.95, y - depth, y);
          this.pillars.push([q.x, q.z, rr, y]);
        }
        if (this.pal.path) this.dirtPath(c, w, len, y);
        // fill between the islands so the walk is smooth
        this.world.box(c.x, c.z, w * 0.42, Math.max(0.1, len / 2 - r * 0.6), this.yaw, y - 1, y, { noWall: true });
      }
    } else if (opts.round) {
      const r = w / 2;
      const g = paint(new THREE.CylinderGeometry(r, r * 0.92, depth, 32), (col, px, py, pz, ny) => col.set(ny > 0.7 ? this.pal.top : this.pal.rock));
      this.B.add(g, 'deck', mat([c.x, y - depth / 2, c.z]), 0xffffff, 0.03);
      if (this.pal.light !== null) this.B.add(new THREE.TorusGeometry(r - 0.1, 0.08, 6, 40), 'glow', mat([c.x, y + 0.01, c.z], [Math.PI / 2, 0, 0]), this.pal.light || 0x7ff4ff);
      else {
        this.B.add(new THREE.TorusGeometry(r - 0.25, 0.3, 4, 40), 'std', mat([c.x, y - 0.18, c.z], [Math.PI / 2, 0, 0]), this.pal.kerb);
        for (let i = 0; this.pal.chevrons && i < 8; i++) this.B.add(geo.cyl, 'std', mat([c.x + Math.sin(i * 0.785) * (r - 0.3), y + 0.1, c.z + Math.cos(i * 0.785) * (r - 0.3)], [0, i * 0.785, 0], [0.26, 0.06, 0.34]), this.pal.chevrons);
      }
      this.world.cyl(c.x, c.z, r, y - depth, y);
    } else {
      slab(this.B, c.x, y, c.z, w / 2, len / 2, this.yaw, depth, this.pal, this.rnd);
      this.world.box(c.x, c.z, w / 2, len / 2, this.yaw, y - depth, y);
      this.piers.push([c.x, c.z, Math.min(w * 0.3, 2), y - depth]);
    }
    this.areas.push(area);
    this.last = area;
    return area;
  }

  // Railings along both long sides of a walkway: posts, a top rail and a glowing strip. Only to look at.
  railings(c, w, len, y, color = 0xe2b041, style = null) {
    const F = this.F(), R = this.R(), n = Math.max(2, Math.round(len / 2));
    if (style) {
      // stone: a low wall of thick posts and a broad rail. steel: a chunky yellow tube on dark brackets.
      const china = style === 'china', stone = china || style === 'stone', m = Math.max(2, Math.round(len / (stone ? 1.6 : 2.2)));
      for (const sd of [-1, 1]) {
        const mid = c.clone().addScaledVector(R, sd * (w / 2 - 0.12));
        if (stone) this.B.add(roundBox(china ? 0.3 : 0.42, china ? 0.14 : 0.2, 1, 0.06), china ? 'gloss' : 'stone', mat([mid.x, y + 0.86, mid.z], [0, this.yaw, 0], [1, 1, len]), color);
        else this.B.add(geo.cyl, 'metal', mat([mid.x, y + 0.92, mid.z], [Math.PI / 2, this.yaw, 0], [0.15, len, 0.15]), color);
        for (let i = 0; i <= m; i++) {
          const q = mid.clone().addScaledVector(F, -len / 2 + 0.25 + (len - 0.5) * (i / m)), big = i % 3 === 0;
          if (china) { // small vases, and a gilded knob on every third
            this.B.add(geo.sphereLo, 'gloss', mat([q.x, y + 0.36, q.z], [0, 0, 0], [0.19, 0.27, 0.19]), big ? 0x2747a6 : color);
            this.B.add(geo.cyl, 'gloss', mat([q.x, y + 0.42, q.z], [0, 0, 0], [0.08, 0.8, 0.08]), color);
            if (big) this.B.add(geo.sphereLo, 'metal', mat([q.x, y + 1.02, q.z], [0, 0, 0], 0.15), 0xe0ac3c);
          } else if (stone) {
            this.B.add(geo.cyl, 'stone', mat([q.x, y + 0.42, q.z], [0, 0, 0], [big ? 0.22 : 0.11, 0.8, big ? 0.22 : 0.11]), color);
            if (big) this.B.add(geo.sphereLo, 'metal', mat([q.x, y + 1.08, q.z], [0, 0, 0], 0.17), 0xb08c3c);
          } else {
            this.B.add(roundBox(0.34, 1.0, 0.4, 0.08), 'std', mat([q.x, y + 0.45, q.z], [0, this.yaw, 0]), 0x23283a);
            this.B.add(geo.cyl, 'metal', mat([q.x, y + 0.92, q.z], [Math.PI / 2, this.yaw, 0], [0.23, 0.3, 0.23]), 0x2c3248);
          }
        }
      }
      return;
    }
    for (const sd of [-1, 1]) {
      const mid = c.clone().addScaledVector(R, sd * (w / 2 - 0.08));
      this.B.add(geo.box, 'metal', mat([mid.x, y + 1.0, mid.z], [0, this.yaw, 0], [0.08, 0.08, len - 0.2]), color);
      this.B.add(geo.box, 'glow', mat([mid.x, y + 0.5, mid.z], [0, this.yaw, 0], [0.04, 0.05, len - 0.4]), this.pal.light || 0x7ff4ff);
      for (let i = 0; i <= n; i++) {
        const q = mid.clone().addScaledVector(F, -len / 2 + 0.1 + (len - 0.2) * (i / n));
        this.B.add(geo.box, 'metal', mat([q.x, y + 0.5, q.z], [0, this.yaw, 0], [0.07, 1.0, 0.07]), 0x3a4452);
      }
    }
  }

  // A worn path along the middle of the ground, with ragged edges and flat stones laid in it.
  dirtPath(c, w, len, y) {
    const F = this.F(), R = this.R(), n = Math.max(3, Math.round(len / 1.2)), pos = [], col = [], c1 = new THREE.Color(this.pal.path), c3 = new THREE.Color(this.pal.top), c2 = c3.clone().lerp(c1, 0.35);
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const o = c.clone().addScaledVector(F, -len / 2 + 0.3 + (len - 0.6) * i / n), m = (fbm(o.x * 0.2, o.z * 0.2, 2) - 0.4) * 1.2, hw = w * 0.19 + this.deco() * 0.4;
      rows.push([-hw - 0.5, -hw, hw, hw + 0.5].map((x) => o.clone().addScaledVector(R, x + m)));
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const cc = [k === 0 ? c2 : c1, k === 2 ? c2 : c1], e0 = i === 0 ? c3 : null, e1 = i === n - 1 ? c3 : null, a = rows[i][k], b = rows[i][k + 1], d = rows[i + 1][k], e = rows[i + 1][k + 1];
      for (const [q, z] of [[a, e0 || cc[0]], [d, e1 || cc[0]], [b, e0 || cc[1]], [b, e0 || cc[1]], [d, e1 || cc[0]], [e, e1 || cc[1]]]) { pos.push(q.x, y + 0.035, q.z); col.push(z.r, z.g, z.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const p = g.attributes.position.array, k = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) { [p[i + 3 + j], p[i + 6 + j]] = [p[i + 6 + j], p[i + 3 + j]]; [k[i + 3 + j], k[i + 6 + j]] = [k[i + 6 + j], k[i + 3 + j]]; } g.computeVertexNormals(); }
    this.B.add(g, 'path', null, 0xffffff);
    for (let i = 0; i < len * 0.8; i++) {
      const q = c.clone().addScaledVector(F, (this.deco() - 0.5) * (len - 1)).addScaledVector(R, (this.deco() - 0.5) * w * 0.42), k = 0.18 + this.deco() * 0.32;
      this.B.add(geo.dodeca, 'flat', mat([q.x, y + 0.02, q.z], [0, this.deco() * 6, 0], [k * 1.3, 0.07, k]), 0xa89c84, 0.12);
    }
  }

  // Strips of lawn along both sides of a stone walkway, with flowers and leafy plants.
  lawnStrips(c, w, len, y) {
    if (w < 6) return;
    const F = this.F(), R = this.R(), sw = w * 0.2, q = (sd, along) => c.clone().addScaledVector(R, sd * (w / 2 - 0.45 - sw / 2)).addScaledVector(F, along);
    for (const sd of [-1, 1]) {
      const m = q(sd, 0);
      this.B.add(geo.box, 'path', mat([m.x, y + 0.02, m.z], [0, this.yaw, 0], [sw, 0.06, len - 1]), this.pal.lawn, 0.05);
      this.B.add(geo.box, 'stone', mat([m.x - R.x * sd * sw / 2, y + 0.04, m.z - R.z * sd * sw / 2], [0, this.yaw, 0], [0.16, 0.12, len - 1]), this.pal.kerb);
      for (let i = 0; i < len * 0.7; i++) {
        const g = q(sd, (this.deco() - 0.5) * (len - 1.6));
        const k = this.deco();
        if (k < 0.45) spikes(this.B, g.x, y, g.z, 0.35 + this.deco() * 0.35, this.deco);
        else this.B.add(geo.octa, 'std', mat([g.x + (this.deco() - 0.5) * sw * 0.8, y + 0.09, g.z], [0, k * 9, 0], [0.13, 0.05, 0.13]), k < 0.8 ? 0xe89a90 : 0xe8d8b0);
      }
    }
  }

  ropeBridge(c, w, len, y) {
    const F = this.F(), R = this.R(), yaw = this.yaw, n = Math.max(4, Math.round(len / 0.75));
    const wood = this.pal.wood ?? 0xa8774a, wood2 = this.pal.wood2 ?? 0x8a5e38, rope = this.pal.rope ?? 0xd8c08a;
    for (let i = 0; i < n; i++) {
      const q = c.clone().addScaledVector(F, -len / 2 + (i + 0.5) * (len / n));
      this.B.add(geo.box, 'std', mat([q.x, y - 0.12, q.z], [0, yaw + (this.rnd() - 0.5) * 0.04, 0], [w - 0.1 - this.rnd() * 0.3, 0.24, len / n - 0.12]), i % 2 ? wood : wood2, 0.12);
    }
    for (const sd of [-1, 1]) {
      // stringers under the planks, posts at the ends, and a sagging rope rail
      const mid = c.clone().addScaledVector(R, sd * (w / 2 - 0.35));
      this.B.add(geo.box, 'std', mat([mid.x, y - 0.34, mid.z], [0, yaw, 0], [0.22, 0.2, len]), wood2);
      for (const e of [-1, 1]) {
        const q = c.clone().addScaledVector(R, sd * (w / 2 + 0.1)).addScaledVector(F, e * (len / 2 - 0.2));
        this.B.add(geo.cyl, 'std', mat([q.x, y - 2.6, q.z], [0, 0, 0], [0.18, 6.2, 0.18]), wood2, 0.1);
        this.B.add(geo.sphereLo, 'std', mat([q.x, y + 0.55, q.z], [0, 0, 0], 0.2), wood);
      }
      const k = 10;
      for (let i = 0; i < k; i++) {
        const t0 = i / k, t1 = (i + 1) / k;
        const sag = (t) => 1.25 - Math.sin(t * Math.PI) * 0.45;
        const a = c.clone().addScaledVector(R, sd * (w / 2 + 0.1)).addScaledVector(F, -len / 2 + 0.2 + (len - 0.4) * t0); a.y = y + sag(t0);
        const bb = c.clone().addScaledVector(R, sd * (w / 2 + 0.1)).addScaledVector(F, -len / 2 + 0.2 + (len - 0.4) * t1); bb.y = y + sag(t1);
        const m = a.clone().add(bb).multiplyScalar(0.5), d = bb.clone().sub(a);
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        this.B.add(geo.cyl6, 'std', new THREE.Matrix4().compose(m, q, V(0.05, d.length(), 0.05)), rope);
        // hangers down to the planks
        if (i % 2 === 0) this.B.add(geo.cyl6, 'std', mat([a.x, (a.y + y) / 2, a.z], [0, 0, 0], [0.03, a.y - y, 0.03]), rope);
      }
    }
  }

  // A vending machine by the ship, the kind every planet has.
  kiosk(q, yaw) {
    const M = (lx, ly, lz) => { const co = Math.cos(yaw), si = Math.sin(yaw); return [q.x + lx * co + lz * si, q.y + ly, q.z - lx * si + lz * co]; };
    this.B.add(roundBox(1.6, 2.4, 1.0, 0.12), 'std', mat(M(0, 1.2, 0), [0, yaw, 0]), 0x1f9e94);
    this.B.add(geo.box, 'glow', mat(M(0, 1.55, 0.51), [0, yaw, 0], [1.2, 0.9, 0.02]), 0x8ff6ff);
    this.B.add(geo.box, 'metal', mat(M(0, 2.45, 0), [0, yaw, 0], [1.8, 0.2, 1.2]), 0xff8a2a);
    this.B.add(geo.box, 'metal', mat(M(0.45, 0.7, 0.52), [0, yaw, 0], [0.4, 0.25, 0.04]), 0x2e3745);
    this.B.add(geo.torus, 'glow', mat(M(0, 3.1, 0), [Math.PI / 2, 0, 0], 0.35), 0xffd34a);
    this.B.add(geo.cyl6, 'glow', mat(M(0, 3.1, 0), [0, 0, 0], [0.12, 0.3, 0.12]), 0xffd34a);
    this.world.box(q.x, q.z, 0.8, 0.5, yaw, q.y, q.y + 2.5);
  }

  start(len = 16, w = 12) {
    this.addGround(this.at(len / 2), len, w, { kind: 'pad' });
    const c = this.at(len * 0.36, -w * 0.22);
    // Landing pad with the ship.
    const padG = paint(new THREE.CylinderGeometry(3.6, 3.8, 0.25, 40), (col, x, y, z, ny) => col.set(ny > 0.7 ? 0x55606e : 0x2e3745));
    this.B.add(padG, 'metal', mat([c.x, this.p.y + 0.12, c.z]), 0xffffff);
    this.B.add(new THREE.TorusGeometry(3.2, 0.09, 6, 48), 'glow', mat([c.x, this.p.y + 0.26, c.z], [Math.PI / 2, 0, 0]), 0xffc845);
    this.world.cyl(c.x, c.z, 3.7, this.p.y - 0.5, this.p.y + 0.25, { noWall: true });
    const ship = makeShip();
    ship.root.position.set(c.x, this.p.y + 0.25, c.z);
    ship.root.rotation.y = this.yaw + Math.PI * 0.62;
    this.scene.add(ship.root);
    this.world.cyl(c.x, c.z, 1.6, this.p.y, this.p.y + 4);
    this.reserve(c, 5);
    const kq = this.at(len * 0.72, -w / 2 + 1.4);
    this.kiosk(kq, this.yaw + Math.PI / 2);
    this.reserve(kq, 1.8);
    const s = this.at(len - 2.5, w * 0.12, 0);
    this.out.start = { pos: s, yaw: this.yaw };
    this.out.checkpoints.push({ pos: s.clone(), yaw: this.yaw, hidden: true });
    this.p = this.at(len);
    this._w = w;
    this.mark('start');
    return this;
  }

  ground(len, w = 7, opts = {}) {
    this.addGround(this.at(len / 2), len, w, opts);
    this.p = this.at(len);
    this._w = w;
    this.mark('ground');
    return this;
  }

  plat(size = 5, opts = {}) {
    this.addGround(this.at(size / 2), size, size, { round: true, ...opts });
    this.p = this.at(size);
    this._w = size;
    this.mark('plat');
    return this;
  }

  gap(d, dy = 0, nuts = true) {
    if (!canJump(d, dy, this.biome.gravity || 1)) this.warnings.push(`jump ${d} up ${dy} at ${this.p.x.toFixed(0)},${this.p.z.toFixed(0)} is too far`);
    if (nuts) {
      for (let i = 1; i <= 3; i++) {
        const t = i / 4;
        const q = this.at(d * t, 0, dy * t + Math.sin(t * Math.PI) * 2.2 + 1.1);
        this.out.nuts.push(q);
      }
    }
    this.p = this.at(d, 0, dy);
    this._w = 2;
    this.mark('gap');
    return this;
  }

  turn(deg) { this.yaw += (deg * Math.PI) / 180; return this; }

  corner(deg, r = 4.5) {
    const c = this.at(r);
    const hub = this.addGround(c, r * 2, r * 2, { round: true, kind: 'hub' });
    this.turn(deg);
    hub.yaw2 = this.yaw;
    this.p = c.clone().addScaledVector(this.F(), r);
    this._w = 2 * r;
    this.mark('corner');
    return this;
  }

  ramp(len, rise, w = 5) {
    const c = this.at(len / 2), y0 = this.p.y, y1 = y0 + rise;
    const depth = 1.0;
    const g = paint(new THREE.BoxGeometry(w, depth, Math.hypot(len, rise), 1, 1, 1), (col, x, y, z, ny) => col.set(ny > 0.7 ? this.pal.rampTop || this.pal.top : this.pal.rock));
    const ang = Math.atan2(rise, len);
    const m = new THREE.Matrix4().compose(
      V(c.x, (y0 + y1) / 2 - (depth / 2) / Math.cos(ang), c.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, this.yaw, 0, 'YXZ')),
      V(1, 1, 1));
    this.B.add(g, this.organic ? 'cliff' : 'deck', m, 0xffffff, 0.04);
    for (const s of [-1, 1]) {
      const a = this.at(0, s * (w / 2 - 0.15), 0.5), b = this.at(len, s * (w / 2 - 0.15), rise + 0.5);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      this.B.add(geo.box, 'metal', new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, this.yaw, 0, 'YXZ')), V(0.12, 0.12, Math.hypot(len, rise))), this.pal.trim || 0xb08a5a);
    }
    this.world.ramp(c.x, c.z, w / 2, len / 2, this.yaw, Math.min(y0, y1) - 3, y0, y1);
    this.areas.push({ cx: c.x, cz: c.z, y: y0, yaw: this.yaw, hx: w / 2, hz: len / 2, kind: 'ramp' });
    this.p = this.at(len, 0, rise);
    this._w = w;
    this.mark('ramp');
    return this;
  }

  stairs(n, rise = 0.5, depthStep = 1.6, w = 5) {
    for (let i = 0; i < n; i++) {
      const c = this.at(depthStep * (i + 0.5));
      const top = this.p.y + rise * (i + 1);
      const g = paint(roundBox(w, 1.2, depthStep + 0.05, 0.08).clone(), (col, x, y, z, ny) => col.set(ny > 0.7 ? this.pal.rampTop || this.pal.top : this.pal.rock));
      this.B.add(g, this.organic ? 'cliff' : 'deck', mat([c.x, top - 0.6, c.z], [0, this.yaw, 0]), 0xffffff, 0.04);
      this.world.box(c.x, c.z, w / 2, depthStep / 2, this.yaw, top - 3, top);
    }
    this.p = this.at(depthStep * n, 0, rise * n);
    this._w = w;
    this.mark('stairs');
    return this;
  }

  platMesh(size, round) {
    let g;
    if (this.organic) {
      g = islandGeo(size / 2, 2.2, this.pal, this.seg++, 16);
      const m = new THREE.Mesh(g, this.dynMat);
      m.castShadow = m.receiveShadow = true;
      return m;
    }
    g = round ? paint(new THREE.CylinderGeometry(size / 2, size / 2 * 0.85, 0.8, 32), (col, x, y, z, ny) => col.set(ny > 0.7 ? this.pal.top : this.pal.rock))
      : paint(roundBox(size, 0.8, size, 0.15).clone(), (col, x, y, z, ny) => col.set(ny > 0.7 ? this.pal.top : this.pal.rock));
    g.translate(0, -0.4, 0);
    const m = new THREE.Mesh(g, this.dynMatSmooth);
    const lightRing = new THREE.Mesh(round ? new THREE.TorusGeometry(size / 2, 0.06, 6, 40) : new THREE.BoxGeometry(size + 0.02, 0.08, size + 0.02),
      new THREE.MeshBasicMaterial({ color: this.pal.light || 0x7ff4ff, wireframe: false }));
    if (round) lightRing.rotation.x = Math.PI / 2;
    lightRing.position.y = -0.5;
    m.add(lightRing);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // A platform that shuttles across a gap of length span.
  mover(span, size = 4, period = 5, dy = 0) {
    const a = this.at(size / 2 + 0.6), b = this.at(span - size / 2 - 0.6, 0, dy);
    const mesh = this.platMesh(size, this.organic);
    this.scene.add(mesh);
    const c = this.organic ? this.world.cyl(a.x, a.z, size / 2 * 0.95, a.y - 1, a.y, { unsafe: true }) : this.world.box(a.x, a.z, size / 2, size / 2, this.yaw, a.y - 0.8, a.y, { unsafe: true });
    const fn = (t) => { const u = 0.5 - 0.5 * Math.cos((t / period) * Math.PI * 2); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }; };
    makeMover(this.world, c, mesh, fn);
    this.out.movers.push({ mesh, c });
    if (!canJump(0.6, 0) || !canJump(0.6, dy > 0 ? 0 : -dy)) this.warnings.push('mover');
    this.p = this.at(span, 0, dy);
    this._w = size;
    this.mark('mover');
    return this;
  }

  // A platform going up and down by rise. The next ground starts at its far side, at the top.
  elevator(rise, size = 4.5, period = 6) {
    const a = this.at(size / 2 + 0.3);
    const mesh = this.platMesh(size, true);
    this.scene.add(mesh);
    const c = this.organic ? this.world.cyl(a.x, a.z, size / 2 * 0.95, a.y - 1, a.y, { unsafe: true }) : this.world.cyl(a.x, a.z, size / 2, a.y - 0.8, a.y, { unsafe: true });
    const fn = (t) => { const u = 0.5 - 0.5 * Math.cos((t / period) * Math.PI * 2); return { x: a.x, y: a.y + rise * u, z: a.z }; };
    makeMover(this.world, c, mesh, fn);
    this.out.movers.push({ mesh, c });
    this.p = this.at(size + 0.6, 0, rise);
    this._w = size;
    this.mark('elevator');
    return this;
  }

  // A turning disc with bumpers to walk around.
  spinner(r = 4, speed = 0.8) {
    const c = this.at(r + 0.8);
    const grp = new THREE.Group();
    const base = this.platMesh(r * 2, true);
    grp.add(base);
    const bumpMat = new THREE.MeshStandardMaterial({ color: this.pal.trim || 0xe2b041, metalness: 0.6, roughness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, r * 0.8), bumpMat);
      b.position.set(Math.sin(a) * r * 0.5, 0.25, Math.cos(a) * r * 0.5); b.rotation.y = a; b.castShadow = true;
      grp.add(b);
    }
    grp.position.copy(c);
    this.scene.add(grp);
    const col = this.world.cyl(c.x, c.z, r * 0.97, c.y - 1, c.y, { spin: speed, unsafe: true });
    this.out.spinners.push({ mesh: grp, c: col, speed });
    this.p = this.at(2 * r + 1.6);
    this._w = 2 * r;
    this.mark('spinner');
    return this;
  }

  // A rail from the end of this ground over a gap. The next ground must be at least 7 long.
  rail(len, dy = 0, bend = 0) {
    const pts = [];
    const n = Math.max(4, Math.round(len / 6));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(this.at(-2.5 + (len + 2.5) * t, Math.sin(t * Math.PI) * bend, 1.0 + dy * t + Math.sin(t * Math.PI) * Math.min(2, len * 0.04)));
    }
    const rail = makeRail(this.world, pts);
    this.scene.add(makeRailMesh(rail, this.pal.rail, this.pal.rail ? null : undefined));
    // pylons
    for (let i = 1; i < n; i++) {
      const q = pts[i];
      this.B.add(geo.cyl, 'metal', mat([q.x, q.y - 4, q.z], [0, 0, 0], [0.18, 7.6, 0.18]), 0x3a4556);
      this.B.add(geo.box, 'metal', mat([q.x, q.y - 0.25, q.z], [0, this.yaw, 0], [0.9, 0.15, 0.4]), this.pal.trim || 0xe2b041);
    }
    this.reserve(this.at(-2), 2);
    this.out.rails.push(rail);
    this.p = this.at(len - 4, 0, dy);
    this._w = 2 + Math.abs(bend) * 2;
    this.mark('rail');
    return this;
  }

  // A zip ring over a wide gap: the hero swings to the far side.
  ring(d, dy = 0, h = 5) {
    const pos = this.at(d / 2, 0, h + Math.max(0, dy));
    const target = this.at(d + 2.2, 0, dy + 0.05);
    const r = makeRing();
    r.root.position.copy(pos);
    r.root.rotation.y = this.yaw + Math.PI / 2;
    this.scene.add(r.root);
    this.out.rings.push({ pos, target, mesh: r });
    this.world.rings.push({ pos, target, mesh: r });
    this.p = this.at(d, 0, dy);
    this._w = 2;
    this.mark('ring');
    return this;
  }

  // A bounce pad at the end of this ground, up to a ledge rise higher.
  bounce(rise) {
    const q = this.at(-1.6);
    const v = Math.sqrt(2 * P.grav * (rise + 2.2));
    const pad = new THREE.Group();
    const padMat = new THREE.MeshStandardMaterial({ color: this.pal.pad || 0xff4fa0, roughness: 0.35, emissive: this.pal.pad || 0xff4fa0, emissiveIntensity: 0.25 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.25, 24), padMat); top.position.y = 0.2; pad.add(top);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.18, 24), new THREE.MeshStandardMaterial({ color: 0x2e3745, metalness: 0.6, roughness: 0.3 }));
    base.position.y = 0.09; pad.add(base);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 30), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.34; pad.add(ringM);
    pad.position.copy(q); pad.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(pad);
    this.world.cyl(q.x, q.z, 1.0, q.y - 0.2, q.y + 0.33, { bounce: v, noWall: true });
    this.out.animated.push({ kind: 'pad', mesh: top });
    this.reserve(q, 2);
    this.p = this.at(1.2, 0, rise);
    this._w = 2;
    this.mark('bounce');
    return this;
  }

  // Crates on the last ground. spec like 'w4 m1 b1 g1': wood, metal, boom, gold.
  crates(spec, side = 0, along = 0.5) {
    const a = this.last; if (!a) return this;
    const list = [];
    for (const tok of spec.trim().split(/\s+/)) {
      const kind = { w: 'wood', m: 'metal', b: 'boom', g: 'gold' }[tok[0]];
      const n = parseInt(tok.slice(1) || '1', 10);
      for (let i = 0; i < n; i++) list.push(kind);
    }
    const f = fwd(a.yaw), r = right(a.yaw);
    const sx = side || (this.rnd() < 0.5 ? -1 : 1);
    // Crates sit beside the walking line, never on it: the inner crate keeps 0.9 clear of the middle.
    const outer = a.round ? a.hx * 0.62 : a.hx - 0.9;
    const cols = outer - 1.1 >= 1.4 ? 2 : 1;
    const lx = sx * Math.max(1.4 + (cols - 1) * 1.1, outer);
    const lz = a.round ? 0 : (along - 0.5) * a.hz * 1.4;
    const base = V(a.cx, a.y, a.cz).addScaledVector(r, lx).addScaledVector(f, lz);
    const per = (a.round ? 2 : 3) * cols;
    list.forEach((kind, i) => {
      const k = i % per, layer = Math.floor(i / per);
      const rows = a.round ? 2 : 3;
      const row = k % rows, col = Math.floor(k / rows);
      const q = base.clone().addScaledVector(f, (row - (rows - 1) / 2) * 1.1).addScaledVector(r, -sx * col * 1.1).add(V(0, 0.5 + layer * 1.0, 0));
      const spec = { kind, pos: q, yaw: a.yaw + (this.rnd() - 0.5) * 0.3, area: a };
      this.out.crates.push(spec);
      spec.res = { p: q.clone(), r: 1.4 }; this.reserved.push(spec.res);
    });
    return this;
  }

  nuts(n = 5) {
    const a = this.last; if (!a) return this;
    const f = fwd(a.yaw);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.4 * a.hz;
      this.out.nuts.push(V(a.cx, a.y + 1.0, a.cz).addScaledVector(f, t));
    }
    return this;
  }

  checkpoint() {
    const a = this.last;
    const q = V(a.cx, a.y, a.cz).addScaledVector(right(a.yaw), a.round ? 0 : -(a.hx - 1.2)).addScaledVector(fwd(a.yaw), a.round ? 0 : a.hz * 0.3);
    const cp = makeCheckpoint();
    cp.root.position.copy(q);
    this.scene.add(cp.root);
    this.world.cyl(q.x, q.z, 0.35, q.y, q.y + 2.6);
    this.reserve(q, 1.6);
    const spawn = V(a.cx, a.y + 0.05, a.cz).addScaledVector(fwd(a.yaw), a.round ? 0 : a.hz * 0.3);
    this.out.checkpoints.push({ pos: spawn, yaw: a.yaw, mesh: cp, trigger: q });
    return this;
  }

  hint(text) {
    const a = this.last;
    this.out.hints.push({ pos: V(a.cx, a.y, a.cz), r: Math.max(a.hx, a.hz) + 1, text });
    return this;
  }

  gear() {
    const a = this.last;
    const q = V(a.cx, a.y + 1.4, a.cz);
    const g = makeStarGear();
    g.root.position.copy(q);
    this.scene.add(g.root);
    this.out.gear = { pos: q, mesh: g };
    this.reserve(q, 2);
    return this;
  }

  // A side path from the side of the last ground (side 1 right, -1 left). Back on the main path after.
  branch(side, fn) {
    const p = this.p.clone(), yaw = this.yaw, last = this.last;
    const a = this.last;
    // Move crates out of the way of the side path, and keep scenery off it.
    const r = right(a.yaw), c0 = V(a.cx, a.y, a.cz);
    for (const cr of this.out.crates) {
      if (cr.area !== a) continue;
      const off = cr.pos.clone().sub(c0).dot(r);
      if (Math.sign(off) === side || a.round) {
        cr.pos.addScaledVector(r, a.round ? -side * a.hx * 0.8 - off : -2 * off);
        cr.res.p.copy(cr.pos);
      }
    }
    for (let k = 0; k <= 4; k++) this.reserve(c0.clone().addScaledVector(r, side * (a.hx * k) / 4), 1.6);
    this.p = V(a.cx, a.y, a.cz).addScaledVector(right(a.yaw), side * (a.round ? a.hx * 0.95 : a.hx));
    this.yaw = a.yaw - side * Math.PI / 2;
    this.mark('branchStart');
    fn(this);
    this.p = p; this.yaw = yaw; this.last = last;
    this.mark('resume');
    return this;
  }

  goal(at = null) {
    const a = this.last;
    const q = at || V(a.cx, a.y, a.cz);
    const g = makeGoal(this.tex);
    g.root.position.copy(q);
    g.root.rotation.y = a.yaw;
    this.scene.add(g.root);
    this.world.cyl(q.x, q.z, 2.8, q.y - 0.3, q.y + 0.4, { noWall: true });
    this.out.goal = { pos: q, mesh: g };
    this.reserve(q, 4);
    return this;
  }

  // After the script: scenery on the edges of every piece of ground, the backdrop, and the static mesh.
  finish() {
    const b = this.biome, rnd = this.rnd;
    const box = new THREE.Box3();
    for (const a of this.areas) box.expandByPoint(V(a.cx, a.y, a.cz));
    this.bounds = box;
    this.lowest = box.min.y;
    this.floorY = this.lowest - (b.floor.kind === 'void' || b.floor.kind === 'cloud' ? 26 : 12);
    this.world.killY = b.floor.kind === 'void' || b.floor.kind === 'cloud' ? this.lowest - 22 : this.floorY + 0.4;
    const city = b.land && b.land.mode === 'city';
    setLow(this.quality !== 'high');
    if (city) this.city = buildCity(this);
    else {
      // The land around the route.
      this.terrain = makeTerrain(this, this.quality);
      for (const cell of splitByPlace(this.terrain.mesh.geometry)) this.lod.add(this.scene, cell, this.terrain.mesh.material, { cast: this.terrain.mesh.castShadow });
      this.world.setTerrain(this.terrain, this.areas);
      this.supports();
    }
    for (const a of this.areas) {
      if (a.kind === 'ramp' || a.built) continue;
      const f = fwd(a.yaw), r = right(a.yaw);
      const count = Math.round((a.round ? a.hx * 1.4 : a.hz * 0.8) * (b.density || 1));
      for (let i = 0; i < count; i++) {
        let q;
        if (a.round) {
          const ang = rnd() * Math.PI * 2, d = a.hx - 0.7 - rnd() * 0.8;
          q = V(a.cx + Math.cos(ang) * d, a.y, a.cz + Math.sin(ang) * d);
        } else {
          const side = rnd() < 0.5 ? -1 : 1;
          q = V(a.cx, a.y, a.cz).addScaledVector(r, side * (a.hx - 0.6 - rnd() * 0.9)).addScaledVector(f, (rnd() - 0.5) * 2 * (a.hz - 0.8));
        }
        if (this.reserved.some((o) => o.p.distanceTo(q) < o.r + 0.8)) continue;
        if (this.areas.some((o) => o !== a && o.kind !== 'ramp' && this.inCorridor(o, q))) continue;
        if (this.inCorridor(a, q)) continue;
        b.edge(this, q, rnd, a);
      }
    }
    // Scenery out on the land, then the far backdrop.
    this.B.far = false;
    this.noSolid = true;
    if (!city) { settlements(this, rnd); grandPieces(this); landscape(this, rnd); }
    this.B.far = true;
    b.vista(this, box, rnd);
    this.B.far = false;
    this.noSolid = false;
    this.B.build(this.scene, this.lod);
    for (const l of this.live) if (l.build) l.build();
    return this;
  }

  // Rock columns under the ground pieces and steel legs under the decks, down to the land, unless
  // another part of the route passes below.
  supports() {
    const T = this.terrain;
    const under = (x, z, r, y) => this.capsules.some((c) => {
      const dx = c.b.x - c.a.x, dz = c.b.z - c.a.z, l = dx * dx + dz * dz, u = l ? Math.max(0, Math.min(1, ((x - c.a.x) * dx + (z - c.a.z) * dz) / l)) : 0;
      return c.a.y + (c.b.y - c.a.y) * u < y - 4 && Math.hypot(c.a.x + dx * u - x, c.a.z + dz * u - z) < r + c.hw + 2;
    });
    const foot = (x, z, r) => Math.max(this.floorY - 3, Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => T.height(x + a, z + b)).filter(isFinite)) - 1.5);
    this.pillars.forEach(([x, z, r, y], i) => { const f = foot(x, z, r); if (y - f > 2.5 && !under(x, z, r, y)) rockColumn(this.B, x, z, r, y - 0.5, f, this.pal.rock, i * 1.7); });
    for (const [x, z, r, y] of this.piers) {
      const f = foot(x, z, r), h = y - f; if (h < 2.5 || under(x, z, r, y)) continue;
      this.B.add(geo.cyl24, 'metal', mat([x, y - h / 2, z], [0, 0, 0], [r * 0.6, h, r * 0.6]), this.pal.rock);
      for (const k of [0.8, 2.2, h - 1.6]) this.B.add(geo.cyl24, 'metal', mat([x, y - k, z], [0, 0, 0], [r * (k < 1 ? 1.15 : 0.75), 0.5, r * (k < 1 ? 1.15 : 0.75)]), this.pal.under || 0x2e3438);
      for (let k = 0; k < 3; k++) this.B.add(geo.cyl6, 'metal', mat([x + Math.cos(k * 2.1) * r * 0.85, y - h / 2, z + Math.sin(k * 2.1) * r * 0.85], [0, 0, 0], [0.14, h, 0.14]), 0x8a8274);
    }
  }

  // True if q lies on the walking line of an area (kept free of props).
  inCorridor(a, q) {
    const dx = q.x - a.cx, dz = q.z - a.cz;
    if (Math.abs(q.y - a.y) > 3) return false;
    if (a.round) {
      if (Math.hypot(dx, dz) < Math.max(1.6, a.hx - 1.6)) return true;
      for (const y of [a.yaw, a.yaw2 ?? a.yaw]) {
        const rr = right(y);
        if (Math.abs(dx * rr.x + dz * rr.z) < 1.8) return true;
      }
      return false;
    }
    const f = fwd(a.yaw), r = right(a.yaw);
    const lx = dx * r.x + dz * r.z, lz = dx * f.x + dz * f.z;
    return Math.abs(lz) < a.hz + 0.5 && Math.abs(lx) < Math.max(1.6, a.hx - 1.7);
  }

  // A solid post for a prop, so the hero bumps into trees and rocks.
  solid(q, r, h) { if (!this.noSolid) this.world.cyl(q.x, q.z, r, q.y, q.y + h); }
}

export { V };

// Little settlements beside the route, every hundred metres or so where the land is flat: homes,
// outposts, masts and pads, so the route passes places where people live and work.
export function settlements(b, rnd) {
  const T = b.terrain, land = b.biome.land || {};
  if (!land.settle) return;
  const placed = [];
  let dist = 50, last = null;
  b.noSolid = false;
  // ground height at (x, z) if it is flat, dry and off the route, else null
  b.groundAt = (x, z, room = 6) => {
    const y = T.height(x, z);
    if (!isFinite(y) || y < b.floorY + 1 || T.clearance(x, z) < room) return null;
    const g = Math.max(Math.abs(T.height(x + 2, z) - y), Math.abs(T.height(x, z + 2) - y), Math.abs(T.height(x - 2, z) - y), Math.abs(T.height(x, z - 2) - y)) / 2;
    return g < 0.3 ? y : null;
  };
  for (const r of b.route) {
    if (last) dist += r.p.distanceTo(last);
    last = r.p;
    if (dist < 75) continue;
    const R = right(r.yaw);
    let done = false;
    for (const side of rnd() < 0.5 ? [1, -1] : [-1, 1]) {
      for (const off of [18, 24, 30, 38]) {
        const x = r.p.x + R.x * side * off, z = r.p.z + R.z * side * off;
        const y = b.groundAt(x, z, 10);
        if (y === null || y > r.p.y + 6 || y < r.p.y - 14) continue;
        if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < 50)) continue;
        const q = V(x, y, z);
        land.settle(b, q, rnd, Math.atan2(-R.x * side, -R.z * side));
        placed.push(q); done = true; dist = 0;
        break;
      }
      if (done) break;
    }
  }
  b.noSolid = true;
  b.settled = placed.length;
  b.settleSpots = placed;
}

// Props over the open land: denser and detailed near the route, sparse and simple far away, nothing on
// the route's shoulders. Each planet says what grows on flat land, on slopes and by the water, and
// what landmarks stand on its plateaus.
export function landscape(b, rnd) {
  const T = b.terrain, L = b.biome, land = L.land || {};
  const dens = (b.quality === 'high' ? 1 : 0.5) * (land.density ?? 1);
  const lm = [];
  for (let z = T.z0 + 6; z < T.z1 - 6; z += 10) {
    for (let x = T.x0 + 6; x < T.x1 - 6; x += 10) {
      const px = x + (rnd() - 0.5) * 9, pz = z + (rnd() - 0.5) * 9;
      const d = T.clearance(px, pz);
      if (d < 6) continue;
      if (b.settleSpots && b.settleSpots.some((o) => Math.hypot(o.x - px, o.z - pz) < 16)) continue;
      const farAway = d > 22;
      // woods and clearings: plants grow in patches
      const patch = 0.55 + 1.5 * Math.max(0, fbm(px / 90 + L.seed, pz / 90, 2) - 0.3);
      if (rnd() > (farAway ? 0.2 : 0.95) * dens * patch) continue;
      const y = T.height(px, pz);
      if (!isFinite(y) || y < b.floorY + 0.6) continue;
      const g = Math.max(Math.abs(T.height(px + 1.5, pz) - y), Math.abs(T.height(px, pz + 1.5) - y)) / 1.5;
      const q = V(px, y - 0.1, pz);
      b.B.far = farAway;
      if (g > 0.9) { if (land.slope && g < 2 && rnd() < 0.55) { q.y -= g; land.slope(b, q, rnd); } continue; }
      if (y < b.floorY + 3 && land.shore) { land.shore(b, q, rnd); continue; }
      if (land.landmark && g < (land.towns ? 0.3 : 0.15) && d > 18 && d < 140 && rnd() < 0.09 * (land.towns ?? 1) && !lm.some((o) => o.distanceTo(q) < (land.towns ? 38 : 60))) { lm.push(q); land.landmark(b, q, rnd); continue; }
      if (land.flat) land.flat(b, q, rnd, farAway); else L.edge(b, q, rnd, { round: true, yaw: rnd() * 6 });
    }
  }
  b.B.far = false;
}

installPlaces(Builder);
Object.defineProperty(Builder.prototype, 'vehicles', { get: () => RIDES });
Object.defineProperty(Builder.prototype, 'tracks', { get: () => TRACKS });
Builder.prototype.areaZone = function (a) { let z = null; for (const q of this.zones) if (a.at >= q.from) z = q; return z; };
Builder.prototype.lookBack = function (q, d, up, side, look) { return back(this, q, d, up, side, look); };
