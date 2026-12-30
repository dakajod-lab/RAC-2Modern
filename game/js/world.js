// Collision for the game: boxes and ramps turned about the vertical axis, cylinders, and things
// that move. The hero is a vertical cylinder; floors are the tops of these shapes.
import * as THREE from 'three';

export const TERRAIN = { terrain: true, top: 0, bottom: -1e9, type: 'terrain' };

export class World {
  constructor() {
    this.colliders = [];
    this.rails = [];
    this.rings = [];
    this.crates = [];
    this.checkpoints = [];
    this.nuts = [];
    this.updaters = [];
    this.winds = []; // columns of rising air: {x, z, r, y0, y1, v}
    this.hero = null; // whoever vehicles wait for
    this.killY = -30;
  }

  // A box centred at (cx, cz), half sizes hx (across) and hz (along), turned by yaw, from bottom to top.
  box(cx, cz, hx, hz, yaw, bottom, top, extra = {}) {
    const c = { type: 'box', cx, cz, hx, hz, yaw, bottom, top, cos: Math.cos(yaw), sin: Math.sin(yaw), ...extra };
    this.colliders.push(c);
    return c;
  }

  // Like a box, but the top rises from h0 at local -hz to h1 at local +hz.
  ramp(cx, cz, hx, hz, yaw, bottom, h0, h1, extra = {}) {
    const c = this.box(cx, cz, hx, hz, yaw, bottom, Math.max(h0, h1), extra);
    c.type = 'ramp'; c.h0 = h0; c.h1 = h1;
    return c;
  }

  cyl(cx, cz, r, bottom, top, extra = {}) {
    const c = { type: 'cyl', cx, cz, r, bottom, top, ...extra };
    this.colliders.push(c);
    return c;
  }

  setYaw(c, yaw) { c.yaw = yaw; c.cos = Math.cos(yaw); c.sin = Math.sin(yaw); }

  // Local coordinates of a world point in a box's frame.
  local(c, x, z) {
    const dx = x - c.cx, dz = z - c.cz;
    // local x axis = (cos, 0, -sin), local z axis = (sin, 0, cos)
    return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos];
  }

  // Height of the top of c at (x, z), or -Infinity if (x, z) is not over it. margin widens the footprint.
  topAt(c, x, z, margin = 0) {
    if (c.dead) return -Infinity;
    if (c.type === 'cyl') {
      const dx = x - c.cx, dz = z - c.cz;
      return dx * dx + dz * dz <= (c.r + margin) ** 2 ? c.top : -Infinity;
    }
    const [lx, lz] = this.local(c, x, z);
    if (Math.abs(lx) > c.hx + margin || Math.abs(lz) > c.hz + margin) return -Infinity;
    if (c.type === 'ramp') {
      const t = Math.min(1, Math.max(0, (lz + c.hz) / (2 * c.hz)));
      return c.h0 + (c.h1 - c.h0) * t;
    }
    return c.top;
  }

  // The land, as a floor and as walls. Inside walkways the walkway's own collider counts instead.
  setTerrain(t, areas) {
    this.terrain = t;
    this.areaHash = new Map();
    for (const a of areas) {
      const r = Math.hypot(a.hx, a.hz) + 2;
      for (let i = Math.floor((a.cx - r) / 20); i <= Math.floor((a.cx + r) / 20); i++)
        for (let j = Math.floor((a.cz - r) / 20); j <= Math.floor((a.cz + r) / 20); j++) {
          const k = i * 100003 + j; if (!this.areaHash.has(k)) this.areaHash.set(k, []); this.areaHash.get(k).push(a);
        }
    }
  }

  terrainAt(x, z) {
    if (!this.terrain) return -Infinity;
    const list = this.areaHash.get(Math.floor(x / 20) * 100003 + Math.floor(z / 20));
    if (list) for (const a of list) {
      const dx = x - a.cx, dz = z - a.cz;
      if (a.round) { if (Math.hypot(dx, dz) < a.hx + 1.5) return -Infinity; continue; }
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw);
      if (Math.abs(dx * c - dz * s) < a.hx + 1.5 && Math.abs(dx * s + dz * c) < a.hz + 1.5) return -Infinity;
    }
    return this.terrain.height(x, z);
  }

  // The highest floor under (x, z) no higher than maxY. Returns [height, collider].
  ground(x, z, maxY, margin) {
    let best = -Infinity, hit = null;
    const th = this.terrainAt(x, z);
    if (th <= maxY) { best = th; hit = TERRAIN; }
    for (const c of this.colliders) {
      if (c.dead || c.noFloor) continue;
      const t = this.topAt(c, x, z, margin);
      if (t > best && t <= maxY) { best = t; hit = c; }
    }
    return [best, hit];
  }

  // The lowest ceiling over (x, z) between y0 and y1.
  ceiling(x, z, y0, y1, r) {
    let best = Infinity;
    for (const c of this.colliders) {
      if (c.dead || c.bottom < y0 || c.bottom > y1) continue;
      if (this.topAt(c, x, z, -r * 0.3) === -Infinity) continue;
      if (c.bottom < best) best = c.bottom;
    }
    return best;
  }

  // Push a cylinder (x, z, radius r, feet y, height h) out of walls. Returns the new [x, z].
  pushOut(x, z, r, y, h, step) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (c.dead || c.noWall) continue;
        if (c.bottom >= y + h - 0.05) continue;
        if (c.type === 'cyl') {
          if (c.top <= y + step) continue;
          const dx = x - c.cx, dz = z - c.cz, d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m && d > 1e-6) { x = c.cx + (dx / d) * m; z = c.cz + (dz / d) * m; }
          continue;
        }
        let [lx, lz] = this.local(c, x, z);
        if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) continue;
        // Height of the top at the nearest point of the footprint.
        const nx = Math.max(-c.hx, Math.min(c.hx, lx)), nz = Math.max(-c.hz, Math.min(c.hz, lz));
        let top = c.top;
        if (c.type === 'ramp') top = c.h0 + (c.h1 - c.h0) * ((nz + c.hz) / (2 * c.hz));
        if (top <= y + step) continue;
        const dx = lx - nx, dz = lz - nz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-6) { lx = nx + (dx / d) * r; lz = nz + (dz / d) * r; }
        else {
          // Inside: leave by the nearest side.
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          if (px < pz) lx = Math.sign(lx || 1) * (c.hx + r); else lz = Math.sign(lz || 1) * (c.hz + r);
        }
        // back to world: x = cx + lx*cos + lz*sin, z = cz - lx*sin + lz*cos
        x = c.cx + lx * c.cos + lz * c.sin;
        z = c.cz - lx * c.sin + lz * c.cos;
      }
    }
    return [x, z];
  }

  update(t, dt) {
    for (const u of this.updaters) u(t, dt);
  }
}

// A collider that moves along a path given by fn(t) -> {x, y, z}. Keeps how far it moved in this frame,
// so whatever stands on it moves along.
export function makeMover(world, c, mesh, fn) {
  c.dx = 0; c.dy = 0; c.dz = 0; c.dyaw = 0;
  const h = c.top - c.bottom;
  world.updaters.push((t) => {
    const p = fn(t);
    c.dx = p.x - c.cx; c.dz = p.z - c.cz; c.dy = p.y - c.top;
    c.cx = p.x; c.cz = p.z; c.top = p.y; c.bottom = p.y - h;
    if (c.type === 'ramp') { const d = c.dy; c.h0 += d; c.h1 += d; }
    if (p.yaw !== undefined) { c.dyaw = p.yaw - (c.yaw || 0); world.setYaw(c, p.yaw); }
    if (mesh) { mesh.position.set(p.x, p.y, p.z); if (p.yaw !== undefined) mesh.rotation.y = p.yaw; }
  });
  return c;
}

// A rail: a smooth curve through points, ridden at a set speed.
export function makeRail(world, points) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const length = curve.getLength();
  const n = Math.max(8, Math.ceil(length / 1.0));
  const samples = curve.getSpacedPoints(n);
  const rail = { curve, length, samples, n };
  world.rails.push(rail);
  return rail;
}
