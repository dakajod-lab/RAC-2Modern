// Weather: rain falling around the camera, with now and then a flash of lightning, and smoke rising
// from chimneys.
import * as THREE from 'three';

export function makeRain(scene, opts = {}) {
  const n = opts.count ?? 1400, len = opts.length ?? 0.9, wind = opts.wind ?? [1.5, 0];
  const pos = new Float32Array(n * 6), speed = new Float32Array(n);
  const R = 26, H = 18;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 2 * R, y = (Math.random() - 0.5) * 2 * H, z = (Math.random() - 0.5) * 2 * R;
    pos.set([x, y, z, x - wind[0] * 0.03, y - len, z - wind[1] * 0.03], i * 6);
    speed[i] = 24 + Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: opts.color ?? 0xd8ecff, transparent: true, opacity: opts.opacity ?? 0.38, depthWrite: false }));
  lines.frustumCulled = false; lines.userData.sky = true;
  scene.add(lines);
  let flash = 0, next = 6 + Math.random() * 8;
  return {
    // Moves the drops; returns how bright a lightning flash is right now (0 when none).
    update(dt, c) {
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        let x = pos[o] + wind[0] * dt, y = pos[o + 1] - speed[i] * dt, z = pos[o + 2] + wind[1] * dt;
        if (y - c.y < -H) y += 2 * H; if (y - c.y > H) y -= 2 * H;
        if (x - c.x > R) x -= 2 * R; if (x - c.x < -R) x += 2 * R;
        if (z - c.z > R) z -= 2 * R; if (z - c.z < -R) z += 2 * R;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
        pos[o + 3] = x - wind[0] * 0.03; pos[o + 4] = y - len; pos[o + 5] = z - wind[1] * 0.03;
      }
      geo.attributes.position.needsUpdate = true;
      if (!opts.lightning) return 0;
      next -= dt;
      if (next < 0) { flash = 1; next = 7 + Math.random() * 10; }
      flash = Math.max(0, flash - dt * 4);
      // two quick flickers
      return flash > 0.55 ? flash : flash > 0.3 ? 0 : flash * 1.6;
    },
  };
}

export function makeSmoke(scene, sources, map, color = 0x6a5a5a) {
  const puffs = [];
  for (const s of sources.slice(0, 48)) {
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, opacity: 0 }));
      scene.add(sp);
      puffs.push({ sp, s, age: k * 1.2 + Math.random(), life: 6 });
    }
  }
  return {
    update(dt) {
      for (const p of puffs) {
        p.age += dt;
        if (p.age > p.life) p.age -= p.life;
        const t = p.age / p.life, sc = (1.2 + t * 5) * p.s.s;
        p.sp.position.set(p.s.x + t * 4, p.s.y + t * 12 * p.s.s, p.s.z + t * 1.5);
        p.sp.scale.set(sc, sc, 1);
        p.sp.material.opacity = Math.min(1, t * 6) * (1 - t) * 0.55;
      }
    },
  };
}
