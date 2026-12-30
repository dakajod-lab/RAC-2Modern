// How the hero moves: running, jumping, a double jump, gliding with Dot, swings, the ground slam,
// rails and zip rings.
import * as THREE from 'three';
import { fwd, right, angleDiff, clamp } from './util.js';

export const P = {
  run: 9.0, accel: 70, airAccel: 32, friction: 14,
  jump: 12.0, djump: 10.5, grav: 32, maxFall: 30, glideFall: 3.0,
  R: 0.42, H: 1.6, step: 0.8,
  railSpeed: 15, zipSpeed: 20, slam: 30,
};

export class Player {
  constructor() {
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.grounded = false;
    this.groundC = null;
    this.jumps = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.jumpHeld = 0;
    this.state = 'normal';
    this.attackT = 0; this.attackHit = false; this.combo = 0; this.comboT = 0;
    this.flipT = 0;
    this.gliding = false;
    this.rail = null; this.railS = 0;
    this.zip = null;
    this.events = [];
    this.respawn = new THREE.Vector3();
    this.respawnYaw = 0;
    this.gravityScale = 1;
    this.airTime = 0; this.hurtT = 0; this.aimT = 0; this.aimYaw = 0; this.aimPitch = 0; this.alive = true;
    this.lastSafe = new THREE.Vector3();
  }

  place(p, yaw) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.state = 'normal'; this.rail = null; this.zip = null; this.jumps = 0;
    this.grounded = false; this.groundC = null; this.gliding = false; this.groundY = p.y; this.hurtT = this.aimT = 0;
  }

  emit(name, data) { this.events.push({ name, data }); }

  update(dt, inp, camYaw, world) {
    const g = P.grav * this.gravityScale;
    if (this.hurtT > 0) { this.hurtT -= dt; inp = { ...inp, moveX: 0, moveY: 0, jumpPressed: false, attackPressed: false, zipPressed: false }; } // knocked back
    if (this.aimT > 0) this.aimT -= dt;
    this.buffer = inp.jumpPressed ? 0.13 : Math.max(0, this.buffer - dt);
    this.jumpHeld = inp.jumpHeld ? this.jumpHeld + dt : 0;
    if (this.comboT > 0) this.comboT -= dt; else this.combo = 0;

    // Carried by what we stand on.
    if (this.grounded && this.groundC) {
      const c = this.groundC;
      if (c.belt) { this.pos.x += c.belt.x * dt; this.pos.z += c.belt.z * dt; }
      if (c.dx !== undefined) { this.pos.x += c.dx; this.pos.z += c.dz; this.pos.y += Math.max(0, c.dy); }
      if (c.spin) {
        const a = c.spin * dt, dx = this.pos.x - c.cx, dz = this.pos.z - c.cz;
        const ca = Math.cos(a), sa = Math.sin(a);
        this.pos.x = c.cx + dx * ca + dz * sa; this.pos.z = c.cz - dx * sa + dz * ca;
        this.yaw += a;
      }
    }

    if (this.state === 'rail') return this.updateRail(dt, inp, world);
    if (this.state === 'zip') return this.updateZip(dt, inp, world);

    // Wanted direction from the stick, turned by the camera.
    const f = fwd(camYaw), r = right(camYaw);
    const mx = inp.moveX, my = inp.moveY;
    const want = new THREE.Vector3().addScaledVector(f, my).addScaledVector(r, mx);
    let mag = Math.min(1, want.length());
    if (mag > 0.05) want.normalize(); else { want.set(0, 0, 0); mag = 0; }
    const attacking = this.attackT > 0 && this.grounded;
    const speed = P.run * mag * (attacking ? 0.35 : 1);

    if (this.state === 'slam') {
      this.vel.x *= 0.8; this.vel.z *= 0.8;
    } else {
      const ax = this.grounded ? P.accel : P.airAccel;
      const tx = want.x * speed, tz = want.z * speed;
      const dvx = tx - this.vel.x, dvz = tz - this.vel.z, dl = Math.hypot(dvx, dvz);
      const maxDv = (mag > 0 ? ax : (this.grounded ? P.friction * P.run : P.airAccel * 0.4)) * dt;
      if (dl > maxDv) { this.vel.x += (dvx / dl) * maxDv; this.vel.z += (dvz / dl) * maxDv; }
      else { this.vel.x = tx; this.vel.z = tz; }
      if (this.aimT > 0) this.yaw += angleDiff(this.yaw, this.aimYaw) * Math.min(1, dt * 24); // turned to what he shoots at
      else if (mag > 0.1) {
        const target = Math.atan2(want.x, want.z);
        this.yaw += angleDiff(this.yaw, target) * Math.min(1, dt * (this.grounded ? 14 : 7));
      }
    }

    // Jumps.
    this.coyote = this.grounded ? 0.12 : Math.max(0, this.coyote - dt);
    if (this.buffer > 0 && this.state === 'normal') {
      if (this.grounded || this.coyote > 0) {
        this.vel.y = this.groundC && this.groundC.bounce ? this.groundC.bounce : P.jump;
        this.jumps = 1; this.grounded = false; this.coyote = 0; this.buffer = 0;
        this.emit('jump');
      } else if (this.jumps < 2) {
        this.vel.y = P.djump; this.jumps = 2; this.buffer = 0; this.flipT = 0.45;
        this.emit('djump');
      }
    }
    // A short tap gives a lower jump.
    if (!inp.jumpHeld && this.vel.y > 4 && this.jumps === 1 && !this.bounced) this.vel.y -= g * 1.2 * dt;

    // Gliding: hold jump while falling.
    this.gliding = !this.grounded && inp.jumpHeld && this.vel.y < 0 && this.jumps >= 1 && this.state === 'normal';
    if (this.flipT > 0) this.flipT -= dt;

    // Attacks.
    if (this.attackT > 0) {
      this.attackT -= dt;
      if (!this.attackHit && this.attackT < 0.2) { this.attackHit = true; this.emit('hit', { combo: this.combo }); }
    }
    if (inp.attackPressed && this.state === 'normal') {
      const [gh] = world.ground(this.pos.x, this.pos.z, this.pos.y + 0.1, 0);
      if (!this.grounded && this.pos.y - gh > 1.4) {
        this.state = 'slam'; this.vel.set(0, 4, 0); this.slamWait = 0.12; this.emit('slamStart');
      } else if (this.attackT <= 0.08) {
        this.combo = (this.combo % 3) + 1; this.comboT = 0.7;
        this.attackT = 0.32; this.attackHit = false; this.emit('swing', { combo: this.combo });
      }
    }
    if (this.state === 'slam') {
      this.slamWait -= dt;
      if (this.slamWait <= 0) this.vel.y = -P.slam;
    }

    // Zip rings.
    if (inp.zipPressed && this.state === 'normal') {
      const ring = this.nearestRing(world);
      if (ring) this.startZip(ring);
    }

    // Gravity.
    if (this.state !== 'slam' || this.slamWait <= 0) {
      if (!this.grounded) this.vel.y -= g * dt;
    }
    // rising air under Dot's umbrella
    this.lifted = false;
    if (!this.grounded && inp.jumpHeld && this.state === 'normal') for (const w of world.winds) if (this.pos.y > w.y0 && this.pos.y < w.y1 && Math.hypot(this.pos.x - w.x, this.pos.z - w.z) < w.r) {
      this.gliding = this.lifted = true; this.bounced = true; const v = Math.min(w.v, (w.y1 - this.pos.y) * 3); this.vel.y += (v - this.vel.y) * Math.min(1, dt * 6);
    }
    if (this.gliding) this.vel.y = Math.max(this.vel.y, -P.glideFall);
    this.vel.y = Math.max(this.vel.y, -P.maxFall);

    this.move(dt, world);

    // Rails: catch one while falling onto it.
    if (!this.grounded && this.vel.y <= 2 && this.state !== 'slam') this.tryRail(world);
    this.airTime = this.grounded ? 0 : this.airTime + dt;
  }

  move(dt, world) {
    const wasGrounded = this.grounded;
    const oldY = this.pos.y;
    // Horizontal, in small steps so fast moves don't pass through thin walls.
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vel.x, this.vel.z) * dt) / 0.3));
    for (let i = 0; i < steps; i++) {
      let x = this.pos.x + (this.vel.x * dt) / steps, z = this.pos.z + (this.vel.z * dt) / steps;
      [x, z] = world.pushOut(x, z, P.R, this.pos.y, P.H, P.step);
      // Steep land is a wall: slide along it.
      if (world.terrainAt(x, z) > this.pos.y + 0.55) {
        if (world.terrainAt(x, this.pos.z) <= this.pos.y + 0.55) z = this.pos.z;
        else if (world.terrainAt(this.pos.x, z) <= this.pos.y + 0.55) x = this.pos.x;
        else { x = this.pos.x; z = this.pos.z; }
      }
      this.pos.x = x; this.pos.z = z;
    }
    // Vertical.
    const [gh, gc] = world.ground(this.pos.x, this.pos.z, this.pos.y + P.step, P.R * 0.45);
    let ny = this.pos.y + this.vel.y * dt;
    if (this.vel.y > 0) {
      const ceil = world.ceiling(this.pos.x, this.pos.z, this.pos.y + P.H - 0.2, ny + P.H, P.R);
      if (ny + P.H > ceil) { ny = ceil - P.H; this.vel.y = 0; }
    }
    // Stay on the floor when walking down small steps and slopes.
    if (wasGrounded && this.vel.y <= 0 && gh > -Infinity && this.pos.y - gh < 0.45) ny = Math.min(ny, gh);
    if (ny <= gh && this.vel.y <= 0.01) {
      ny = gh;
      if (!this.grounded) {
        this.emit('land', { speed: -this.vel.y, slam: this.state === 'slam', collider: gc });
        if (this.state === 'slam') this.state = 'normal';
      }
      this.grounded = true; this.groundC = gc; this.jumps = 0; this.bounced = false;
      this.vel.y = 0;
      if (gc && gc.bounce) {
        this.vel.y = gc.bounce; this.grounded = false; this.jumps = 1; this.bounced = true;
        this.emit('bounce');
      }
      if (gc && !gc.unsafe && gc.dx === undefined && !gc.spin && !gc.crate) this.lastSafe.set(this.pos.x, gh, this.pos.z);
    } else {
      this.grounded = false; this.groundC = null;
    }
    this.pos.y = ny;
    if (this.grounded) this.groundY = ny;
    // Falling far below the last floor, into a ravine, counts as a fall.
    if (this.pos.y < world.killY || (this.groundY !== undefined && this.pos.y < this.groundY - 12)) this.emit('fall');
    return oldY;
  }

  nearestRing(world) {
    let best = null, bd = 17;
    const f = fwd(this.yaw);
    for (const ring of world.rings) {
      const d = ring.pos.distanceTo(this.pos);
      if (d > bd) continue;
      const to = ring.pos.clone().sub(this.pos); to.y = 0; to.normalize();
      if (to.dot(f) < -0.2 && d > 5) continue;
      bd = d; best = ring;
    }
    return best;
  }

  startZip(ring) {
    const a = this.pos.clone(), b = ring.target.clone();
    const ctrl = ring.pos.clone().add(new THREE.Vector3(0, -2.0, 0));
    const len = a.distanceTo(ring.pos) + ring.pos.distanceTo(b);
    this.zip = { a, b, ctrl, ring, t: 0, dur: Math.max(0.6, len / P.zipSpeed) };
    this.state = 'zip'; this.vel.set(0, 0, 0); this.gliding = false;
    this.emit('zip', { ring });
  }

  updateZip(dt) {
    const z = this.zip;
    z.t += dt / z.dur;
    const t = Math.min(1, z.t), u = 1 - t;
    const p = new THREE.Vector3()
      .addScaledVector(z.a, u * u).addScaledVector(z.ctrl, 2 * u * t).addScaledVector(z.b, t * t);
    const d = p.clone().sub(this.pos);
    if (d.x * d.x + d.z * d.z > 1e-4) this.yaw = Math.atan2(d.x, d.z);
    this.pos.copy(p);
    if (t >= 1) {
      this.state = 'normal'; this.zip = null; this.jumps = 1;
      const f = fwd(this.yaw);
      this.vel.set(f.x * 4, 3, f.z * 4);
      this.emit('zipEnd');
    }
  }

  tryRail(world) {
    for (const rail of world.rails) {
      const s = rail.samples;
      for (let i = 0; i < s.length - 1; i++) {
        const a = s[i], b = s[i + 1];
        const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz;
        let t = l2 > 0 ? ((this.pos.x - a.x) * abx + (this.pos.z - a.z) * abz) / l2 : 0;
        t = clamp(t, 0, 1);
        const px = a.x + abx * t, pz = a.z + abz * t, py = a.y + (b.y - a.y) * t;
        const dh = Math.hypot(this.pos.x - px, this.pos.z - pz);
        const dy = this.pos.y - py;
        if (dh < 1.1 && dy > -0.5 && dy < 1.3) {
          if (i >= s.length - 3) continue; // too near the end to bother
          this.rail = rail; this.railS = (i + t) / rail.n;
          this.state = 'rail'; this.jumps = 1; this.gliding = false;
          this.vel.set(0, 0, 0);
          this.emit('railOn');
          return true;
        }
      }
    }
    return false;
  }

  updateRail(dt, inp, world) {
    const rail = this.rail;
    this.railS += (P.railSpeed * dt) / rail.length;
    const s = Math.min(1, this.railS);
    const p = rail.curve.getPointAt(s), tan = rail.curve.getTangentAt(s);
    this.pos.copy(p);
    this.yaw = Math.atan2(tan.x, tan.z);
    const leave = (up) => {
      this.state = 'normal'; this.rail = null;
      this.vel.set(tan.x * P.railSpeed * 0.75, up, tan.z * P.railSpeed * 0.75);
      this.emit('railOff');
    };
    if (inp.jumpPressed) { leave(P.jump); this.jumps = 1; this.emit('jump'); return; }
    if (s >= 1) leave(4);
  }
}
