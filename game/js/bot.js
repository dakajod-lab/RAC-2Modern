// Test bots that play a planet with the real physics. runBot plays every jump, rail, ring and
// moving platform on its own, from the ground before it. runFull plays the whole main route from the
// ship to the portal without stopping, and measures how long it takes. Used only by tests.
import * as THREE from 'three';
import { fwd } from './util.js';

const V = () => new THREE.Vector3();
const TESTED = ['gap', 'mover', 'elevator', 'spinner', 'rail', 'ring', 'bounce', 'lift', 'ride', 'door'];
const WALK = ['start', 'ground', 'plat', 'corner', 'stairs', 'ramp', 'gate', 'belt', 'press', 'goal'];

// Which moving piece belongs to each route entry.
function index(route) {
  const c = { mover: 0, spinner: 0 };
  return route.map((seg) => ({
    mover: seg.kind === 'mover' || seg.kind === 'elevator' ? c.mover++ : -1,
    spinner: seg.kind === 'spinner' ? c.spinner++ : -1,
  }));
}

// Play one transition from where the hero stands. Returns {ok, why, t}.
function play(game, seg, prev, ids, maxT) {
  const G = game.G, player = game.player, cam = game.cam, dt = 1 / 60;
  const kind = seg.kind, F = fwd(seg.yaw), edge = prev.p.clone(), target = seg.p.clone();
  const side = new THREE.Vector3(-Math.cos(seg.yaw), 0, Math.sin(seg.yaw));
  const along = V().subVectors(target, edge).dot(F), dy = target.y - edge.y;
  const mover = ids.mover >= 0 ? G.out.movers[ids.mover].c : null;
  const disc = ids.spinner >= 0 ? G.out.spinners[ids.spinner].c : null;
  const current = mover || disc;
  let phase = 0, t = 0, jumped = 0;
  maxT = maxT || (kind === 'ride' ? 30 : kind === 'mover' || kind === 'elevator' ? 40 : 14);
  while (t < maxT) {
    cam.yaw = seg.yaw; cam.idle = 0;
    const s = V().subVectors(player.pos, edge).dot(F);
    const past = V().subVectors(player.pos, target).dot(F);
    const lateral = V().subVectors(player.pos, edge).dot(side);
    const inp = { moveX: player.grounded ? Math.max(-1, Math.min(1, -lateral * 0.5)) : 0, moveY: 0, jumpPressed: false, jumpHeld: false, zipPressed: false };
    if (kind === 'gap' || kind === 'bounce' || kind === 'spinner') {
      inp.moveY = past > 1.8 ? 0 : 1;
      if (kind === 'gap') {
        const single = along <= 4.6 && dy <= 1.0;
        if (player.grounded && s > -0.35 && jumped === 0) { inp.jumpPressed = true; inp.jumpHeld = true; jumped = 1; }
        else if (jumped >= 1 && !player.grounded) {
          inp.jumpHeld = true;
          if (!single && jumped === 1 && player.vel.y < 1.5) { inp.jumpPressed = true; jumped = 2; }
          if (single && past < 0) inp.jumpHeld = player.vel.y > 0 || along > 4;
        }
      }
      if (kind === 'spinner') {
        const sc = V().set(player.pos.x - disc.cx, 0, player.pos.z - disc.cz).dot(F);
        const on = player.groundC === disc;
        inp.moveX = 0;
        if (player.grounded && !on && s > -0.4 && jumped === 0) { inp.jumpPressed = true; jumped = 1; }
        if (on && sc > disc.r - 1.0 && jumped < 2) { inp.jumpPressed = true; jumped = 2; }
        if (!player.grounded) inp.jumpHeld = true;
      }
    } else if (kind === 'rail') {
      if (t === 0 && s > -3) jumped = -1; // too close: take a few steps back for the run-up
      if (jumped < 0) { inp.moveY = -0.8; if (s < -4.6) jumped = 0; } else inp.moveY = phase === 0 ? 1 : 0;
      if (phase === 0 && jumped === 0 && player.grounded && s > -3.6) { inp.jumpPressed = true; inp.jumpHeld = true; phase = 1; }
      if (player.state === 'rail') phase = 2;
      if (phase === 2 && player.state !== 'rail' && !player.grounded) inp.jumpHeld = true;
    } else if (kind === 'ring') {
      inp.moveY = phase === 0 ? (s < -1.5 ? 1 : s > -0.7 ? -0.6 : 0) : 0;
      if (phase === 0 && s >= -1.6 && s <= -0.6 && player.grounded) { player.yaw = seg.yaw; inp.zipPressed = true; phase = 1; }
      if (phase === 1 && player.state === 'zip') jumped = 1;
      if (phase === 1 && player.state !== 'zip') { phase = jumped ? 2 : 0; }
      if (phase === 2 && !player.grounded) inp.jumpHeld = true;
    } else if (kind === 'mover') {
      const mc = new THREE.Vector3(mover.cx, mover.top, mover.cz);
      const mAlong = V().subVectors(mc, edge).dot(F), half = mover.r || mover.hz;
      const on = player.groundC === mover;
      if (phase === 0) { inp.moveY = s < -0.7 ? 0.6 : 0; if (player.grounded && s > -0.9 && mAlong - half < 0.8) phase = 1; }
      if (phase === 1) {
        const rel = V().set(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F);
        inp.moveY = rel < -0.3 ? 1 : 0;
        if (player.grounded && !on) inp.jumpPressed = true; if (on) phase = 2; if (!player.grounded) inp.jumpHeld = player.vel.y > 0;
      }
      if (phase === 2) {
        const rel = V().set(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F);
        inp.moveY = rel < -0.3 ? 0.6 : 0; inp.moveX = 0;
        if (on && V().subVectors(target, mc).dot(F) - half < 1.2) phase = 3;
      }
      if (phase === 3) {
        inp.moveY = 0.8; inp.moveX = 0;
        const rel = V().set(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F);
        if (player.grounded && on && rel > half - 0.9) inp.jumpPressed = true;
        if (!player.grounded) inp.jumpHeld = player.vel.y > 0;
      }
    } else if (kind === 'elevator') {
      const on = player.groundC === mover;
      const rel = V().set(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F);
      if (phase === 0) { inp.moveY = s < -0.7 ? 0.6 : 0; if (Math.abs(mover.top - edge.y) < 0.15 && s > -1) phase = 1; }
      if (phase === 1) { inp.moveY = rel < 0 ? 0.6 : 0; if (on && Math.abs(rel) < 0.6) phase = 2; if (!on && player.grounded && s > -0.3) inp.jumpPressed = true; }
      if (phase === 2) { inp.moveY = 0; inp.moveX = 0; if (on && mover.top > target.y - 0.4) phase = 3; }
      if (phase === 3) { inp.moveY = 1; if (player.grounded && on && target.y - mover.top > 0.3) inp.jumpPressed = true; }
    }
    else if (kind === 'lift') {
      // to the middle of the fan, jump, hold, and forward at the top
      const mid = -2.7; if (phase === 0) { inp.moveY = Math.max(-1, Math.min(1, (mid - s) * 0.8)); if (player.grounded && Math.abs(s - mid) < 0.4) { inp.jumpPressed = inp.jumpHeld = true; phase = 1; } }
      else { inp.jumpHeld = true; inp.moveX = Math.max(-1, Math.min(1, -lateral * 0.5)); inp.moveY = player.pos.y > target.y + 0.5 ? (past > 1.6 ? 0 : 1) : Math.max(-1, Math.min(1, (mid - s) * 0.6)); if (player.grounded && past < -0.6 && player.pos.y < edge.y + 1) { phase = 0; } }
    } else if (kind === 'ride') {
      const r = seg.ride, on = player.groundC === r.c, d = V().subVectors(r.mesh.position, player.pos); d.y = 0;
      if (r.state === 'wait' && !on) { cam.yaw = Math.atan2(d.x, d.z); inp.moveX = 0; inp.moveY = 1; } else if (r.state === 'there') { inp.moveY = past > 1.8 ? 0 : 1; if (on && past > -1) inp.jumpPressed = true; } else { inp.moveX = 0; inp.moveY = 0; }
    }
    game.step(1, inp, dt);
    t += dt;
    if (G.done) return { ok: true, t };
    // landed on a bounce pad, which throws the hero on to the next piece
    if (kind === 'gap' && player.vel.y > 11 && jumped && V().subVectors(player.pos, target).dot(F) > -3.5) return { ok: true, t };
    const past2 = V().subVectors(player.pos, target).dot(F);
    if (player.grounded && player.groundC !== current && past2 > -0.6 && (kind !== 'rail' || phase === 2)) {
      const c = player.groundC;
      if (Math.abs(player.pos.y - target.y) < 0.6 || (c && c.crate && Math.abs(player.pos.y - target.y - 1) < 0.3)) return { ok: true, t };
    }
    if (player.pos.y < Math.min(edge.y, target.y) - 4) return { ok: false, why: 'fell', t };
  }
  return { ok: false, why: 'timeout', t };
}

// Walk on solid ground towards a point.
function walk(game, to, maxT = 20, near = 0.8) {
  const player = game.player, cam = game.cam, dt = 1 / 60;
  let t = 0;
  while (t < maxT) {
    const d = V().subVectors(to, player.pos); d.y = 0;
    if (d.length() < near) return { ok: true, t };
    cam.yaw = Math.atan2(d.x, d.z); cam.idle = 0;
    game.step(1, { moveX: 0, moveY: Math.min(1, d.length() / 2 + 0.3) }, dt);
    t += dt;
    if (game.G.done) return { ok: true, t };
    if (player.pos.y < to.y - 4) return { ok: false, why: 'fell', t };
  }
  return { ok: false, why: 'timeout', t };
}

// Hit a button with the hammer until it gives in.
function press(game, button) {
  const player = game.player, out = V().subVectors(player.pos, button.pos); out.y = 0; let t = 0;
  const near = button.pos.clone().addScaledVector(out.normalize(), (button.r || 0.45) + 1.0); let r = walk(game, near, 15, 0.35); t += r.t;
  for (let k = 0; k < 14 && !button.done; k++) { const d = V().subVectors(button.pos, player.pos); game.cam.yaw = Math.atan2(d.x, d.z); player.yaw = game.cam.yaw; game.step(1, { attackPressed: true }); game.step(28, {}); t += 29 / 60; }
  return { ok: button.done, why: 'button', t };
}
// The hero opens the door and walks through; or starts the heart and waits for the portal.
function door(game, seg) {
  const r = press(game, seg.button); if (!r.ok) return r; let t = r.t; game.step(70, {}); t += 70 / 60;
  const F = fwd(seg.yaw), c = walk(game, seg.p.clone().addScaledVector(F, -3.4), 12, 0.6), w = walk(game, seg.p.clone().addScaledVector(F, -0.7), 12, 0.6); return { ok: w.ok, why: w.why, t: t + c.t + w.t };
}
function heart(game, seg) {
  const a = walk(game, seg.p.clone().addScaledVector(fwd(seg.yaw), -3.4), 15, 0.6), r = press(game, seg.button); let t = a.t + r.t; for (let k = 0; k < 700 && !game.G.open; k++) { game.step(1, {}); t += 1 / 60; } return { ok: r.ok && game.G.open, why: 'heart', t };
}

export function runBot(game, levelIndex, onlyKinds) {
  game.load(levelIndex);
  const G = game.G, route = G.route, player = game.player, ids = index(route);
  const results = [];
  for (let i = 1; i < route.length; i++) {
    const seg = route[i], prev = route[i - 1];
    if (!TESTED.includes(seg.kind) || (onlyKinds && !onlyKinds.includes(seg.kind))) continue;
    if (['spinner', 'mover', 'elevator'].includes(prev.kind)) continue; // covered by the piece before
    const F = fwd(seg.yaw);
    const back = seg.kind === 'door' ? V().subVectors(seg.p, prev.p).dot(F) * -0.1 + 0.2 : seg.kind === 'rail' ? 6 : seg.kind === 'bounce' ? 5 : seg.kind === 'ring' ? 1.5 : 2.5;
    player.place(prev.p.clone().addScaledVector(F, -back).add(new THREE.Vector3(0, 0.3, 0)), seg.yaw);
    player.respawn.copy(player.pos); G.fade = 0; G.done = false;
    game.step(10, {});
    const r = seg.kind === 'door' ? door(game, seg) : play(game, seg, prev, ids[i]);
    const gc = player.groundC;
    results.push({ i, kind: seg.kind, ok: r.ok, why: r.why || '', at: prev.p.toArray().map(Math.round), t: +r.t.toFixed(1),
      end: r.ok ? undefined : player.pos.toArray().map((v) => +v.toFixed(2)), state: r.ok ? undefined : player.state, vy: +player.vel.y.toFixed(2), on: r.ok || !gc ? undefined : { type: gc.type, top: +gc.top.toFixed(2), crate: !!gc.crate, r: gc.r, hx: gc.hx } });
  }
  return results;
}

// Play the main route from the ship to the portal in one go, without side paths or crates.
export function runFull(game, levelIndex) {
  game.load(levelIndex);
  const G = game.G, route = G.route, player = game.player, ids = index(route);
  let t = 0, inBranch = false, last = route[0];
  const fails = [];
  let length = 0;
  for (let i = 1; i < route.length; i++) {
    const seg = route[i];
    if (seg.kind === 'branchStart') { inBranch = true; continue; }
    if (seg.kind === 'resume') { inBranch = false; continue; }
    if (inBranch) continue;
    length += seg.p.distanceTo(last.p);
    let r;
    if (seg.kind === 'door') r = door(game, seg); else if (seg.kind === 'heart') r = heart(game, seg);
    else if (WALK.includes(seg.kind)) {
      // Walk to the end of this piece, then line up with the next one.
      const F = fwd(seg.yaw);
      r = walk(game, seg.p.clone().addScaledVector(F, -1.2), 25, 0.7);
    } else {
      r = play(game, seg, last, ids[i]);
    }
    t += r.t;
    if (!r.ok) {
      fails.push({ i, kind: seg.kind, why: r.why, at: seg.p.toArray().map(Math.round) });
      player.place(seg.p.clone().addScaledVector(fwd(seg.yaw), 1.5).add(new THREE.Vector3(0, 0.3, 0)), seg.yaw);
      G.fade = 0;
    }
    last = seg;
    if (G.done) break;
  }
  if (!G.done && G.out.goal) { // round the heart to the portal
    const g = G.out.goal.pos, h = G.out.heart; if (h) { const d = V().subVectors(g, h.pos); d.y = 0; d.normalize(); t += walk(game, h.pos.clone().add(new THREE.Vector3(d.z * 3.6, 0, -d.x * 3.6)), 12, 0.8).t; } t += walk(game, g, 20, 1).t; }
  return { seconds: +t.toFixed(1), done: G.done, fails, crates: G.out.crates.length, length: Math.round(length) };
}
