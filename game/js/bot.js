// A test bot that plays every jump, rail, ring and moving platform of a planet with the real
// physics, from the ground before it to the ground after it. Used only by automated tests.
import * as THREE from 'three';
import { fwd } from './util.js';

export function runBot(game, levelIndex, onlyKinds, trace) {
  game.load(levelIndex);
  const G = game.G, route = G.route, player = game.player, cam = game.cam;
  const results = [];
  const counters = { mover: 0, spinner: 0, rail: 0, ring: 0 };
  const dt = 1 / 60;
  const testKinds = ['gap', 'mover', 'elevator', 'spinner', 'rail', 'ring', 'bounce'];
  for (let i = 1; i < route.length; i++) {
    const seg = route[i], prev = route[i - 1];
    const kind = seg.kind;
    const moverIndex = kind === 'mover' || kind === 'elevator' ? counters.mover++ : -1;
    if (kind === 'spinner') counters.spinner++;
    if (kind === 'rail') counters.rail++;
    if (kind === 'ring') counters.ring++;
    if (!testKinds.includes(kind) || (onlyKinds && !onlyKinds.includes(kind))) continue;
    if (['spinner', 'mover', 'elevator'].includes(prev.kind)) continue; // covered by the test of the piece before
    const F = fwd(seg.yaw);
    const edge = prev.p.clone();
    const target = seg.p.clone();
    const back = kind === 'rail' ? 6 : kind === 'bounce' ? 5 : kind === 'ring' ? 1.5 : 2.5;
    player.place(edge.clone().addScaledVector(F, -back).add(new THREE.Vector3(0, 0.3, 0)), seg.yaw);
    player.respawn.copy(player.pos); G.fade = 0; G.done = false;
    game.step(10, {});
    const d = new THREE.Vector3().subVectors(target, edge); const along = d.dot(F); const dy = target.y - edge.y;
    const mover = moverIndex >= 0 ? G.out.movers[moverIndex].c : null;
    let ok = false, why = 'timeout', phase = 0, t = 0, jumped = 0;
    const maxT = kind === 'mover' || kind === 'elevator' ? 40 : 12;
    while (t < maxT) {
      cam.yaw = seg.yaw; cam.idle = 0;
      const s = new THREE.Vector3().subVectors(player.pos, edge).dot(F); // along from the takeoff edge
      const inp = { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, zipPressed: false };
      if (kind === 'gap' || kind === 'bounce' || kind === 'spinner') {
        const pastTarget = new THREE.Vector3().subVectors(player.pos, target).dot(F);
        inp.moveY = pastTarget > 1.8 ? 0 : 1;
        if (kind === 'gap') {
          const single = along <= 4.6 && dy <= 1.0;
          if (player.grounded && s > -0.35 && jumped === 0) { inp.jumpPressed = true; inp.jumpHeld = true; jumped = 1; }
          else if (jumped >= 1 && !player.grounded) {
            inp.jumpHeld = true;
            if (!single && jumped === 1 && player.vel.y < 1.5) { inp.jumpPressed = true; jumped = 2; }
            if (single && pastTarget < 0) inp.jumpHeld = player.vel.y > 0 || along > 4;
          }
        }
        if (kind === 'spinner') {
          const c = G.out.spinners[counters.spinner - 1].c;
          const sc = new THREE.Vector3(player.pos.x - c.cx, 0, player.pos.z - c.cz).dot(F);
          const onDisc = player.groundC === c;
          if (player.grounded && !onDisc && s > -0.4 && jumped === 0) { inp.jumpPressed = true; jumped = 1; }
          if (onDisc && sc > c.r - 1.0 && jumped < 2) { inp.jumpPressed = true; jumped = 2; }
          if (!player.grounded) inp.jumpHeld = true;
        }
      } else if (kind === 'rail') {
        inp.moveY = phase === 0 ? 1 : 0;
        if (phase === 0 && player.grounded && s > -3.6) { inp.jumpPressed = true; inp.jumpHeld = true; phase = 1; }
        if (player.state === 'rail') phase = 2;
        if (phase === 2 && player.state !== 'rail' && !player.grounded) inp.jumpHeld = true;
      } else if (kind === 'ring') {
        if (phase === 0) { inp.zipPressed = true; phase = 1; }
        if (phase === 1 && player.state !== 'zip' && !player.zip) { phase = 2; }
        if (phase === 2 && !player.grounded) inp.jumpHeld = true;
      } else if (kind === 'mover') {
        const mc = new THREE.Vector3(mover.cx, mover.top, mover.cz);
        const mAlong = new THREE.Vector3().subVectors(mc, edge).dot(F);
        const half = mover.r || mover.hz;
        const onMover = player.groundC === mover;
        if (phase === 0) { inp.moveY = s < -0.7 ? 0.5 : 0; if (player.grounded && s > -0.9 && mAlong - half < 0.8) { phase = 1; } }
        if (phase === 1) { inp.moveY = 1; if (player.grounded && !onMover) inp.jumpPressed = true; if (onMover) phase = 2; if (!player.grounded) inp.jumpHeld = player.vel.y > 0; }
        if (phase === 2) {
          const mc2 = new THREE.Vector3().subVectors(player.pos, new THREE.Vector3(mover.cx, 0, mover.cz)); mc2.y = 0;
          const rel = mc2.dot(F);
          inp.moveY = rel < -0.3 ? 0.6 : 0;
          const toTarget = new THREE.Vector3().subVectors(target, mc).dot(F) - half;
          if (onMover && toTarget < 1.2) { phase = 3; }
        }
        if (phase === 3) {
          inp.moveY = 0.8;
          const rel = new THREE.Vector3(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F);
          if (player.grounded && player.groundC === mover && rel > half - 0.9) inp.jumpPressed = true;
          if (!player.grounded) inp.jumpHeld = player.vel.y > 0;
        }
      } else if (kind === 'elevator') {
        const onIt = player.groundC === mover;
        if (phase === 0) { inp.moveY = 0; if (Math.abs(mover.top - edge.y) < 0.15) phase = 1; }
        if (phase === 1) { const rel = new THREE.Vector3(player.pos.x - mover.cx, 0, player.pos.z - mover.cz).dot(F); inp.moveY = rel < 0 ? 0.6 : 0; if (onIt && Math.abs(rel) < 0.6) phase = 2; if (!onIt && player.grounded && s > -0.3) inp.jumpPressed = true; }
        if (phase === 2) { inp.moveY = 0; if (onIt && mover.top > target.y - 0.4) phase = 3; }
        if (phase === 3) { inp.moveY = 1; if (player.grounded && player.groundC === mover && target.y - mover.top > 0.3) inp.jumpPressed = true; }
      }
      game.step(1, inp, dt);
      t += dt;
      if (trace && Math.round(t * 60) % 6 === 0) trace.push([kind, +t.toFixed(2), phase, +player.pos.x.toFixed(2), +player.pos.y.toFixed(2), +player.pos.z.toFixed(2), player.grounded, player.groundC === mover, mover ? +mover.cx.toFixed(2) : 0, mover ? +mover.cz.toFixed(2) : 0, inp.moveY, inp.jumpPressed]);
      if (G.done) { ok = true; why = ''; break; }
      const pastTarget = new THREE.Vector3().subVectors(player.pos, target).dot(F);
      const current = mover || (kind === 'spinner' ? G.out.spinners[counters.spinner - 1].c : null);
      if (player.grounded && player.groundC !== current && pastTarget > -0.6 && (kind !== 'rail' || phase === 2)) {
        const c = player.groundC;
        if (Math.abs(player.pos.y - target.y) < 0.6 || (c && c.crate && Math.abs(player.pos.y - target.y - 1) < 0.3)) { ok = true; why = ''; break; }
      }
      if (player.pos.y < Math.min(edge.y, target.y) - 4) { why = 'fell'; break; }
    }
    results.push({ i, kind, ok, why, at: [Math.round(edge.x), Math.round(edge.y), Math.round(edge.z)], along: +along.toFixed(1), dy: +dy.toFixed(1), t: +t.toFixed(1), end: [+player.pos.x.toFixed(1), +player.pos.y.toFixed(1), +player.pos.z.toFixed(1)] });
  }
  return results;
}
