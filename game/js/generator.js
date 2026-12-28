// Makes a planet long: after its hand-written opening, adds acts of pieces picked from the planet's
// features until the main route is long enough, steering around what is already built. Each act ends
// with a crate yard and a checkpoint, and the last one with the portal.
import { rng } from './util.js';

const CRATES = ['w3', 'w2 m1', 'w4', 'b1 w3', 'm2', 'w3 m1', 'w2 b1'];
const YARDS = ['w6 m2 b1', 'w5 b2 m1', 'w6 g1 m1', 'w4 m3 b1'];

// Each op: how far straight ahead it reaches, how wide, how much it rises, and how to build it.
function ops(b, R, L) {
  const r = (a, c) => R.range(a, c);
  const i = (a, c) => Math.floor(R.range(a, c + 1));
  const cr = () => (R.chance(0.65) ? CRATES[i(0, CRATES.length - 1)] : null);
  const low = L.gravity < 1 ? 1.25 : 1;
  return {
    run: () => {
      const len = r(10, 18), w = r(7, 9), c = cr(), bridge = b.organic && R.chance(0.3);
      return { len, hw: w / 2, dy: 0, go: () => { b.ground(len, bridge ? 6 : w, { bridge }); if (c) b.crates(c); if (R.chance(0.5)) b.nuts(4); } };
    },
    hop: () => {
      const k = i(2, 4), steps = [];
      for (let n = 0; n < k; n++) steps.push([r(3.5, 5) * low, Math.round(r(-0.8, 1.0) * 10) / 10, r(5, 6.5)]);
      const len = steps.reduce((s, [d, , z]) => s + d + z, 0), dy = steps.reduce((s, [, h]) => s + h, 0);
      return { len, hw: 3.5, dy, go: () => { steps.forEach(([d, h, z], n) => { b.gap(d, h).plat(z); if (n === k - 1 && R.chance(0.6)) b.crates('w2'); }); } };
    },
    longjump: () => { const d = r(6, 7.5) * low, h = Math.round(r(0, 1) * 10) / 10; return { len: d + 10, hw: 3.5, dy: h, go: () => b.gap(d, h).ground(10, 7).crates(cr() || 'w2') }; },
    glide: () => { const d = r(9, 11), h = -r(3, 4); return { len: d + 12, hw: 4, dy: h, go: () => b.gap(d, h).ground(12, 8) }; },
    climb: () => { const n = i(3, 5), rise = r(0.5, 0.7); return { len: n * 1.8 + 10, hw: 3, dy: n * rise, go: () => b.stairs(n, rise, 1.8, 5).ground(10, 7) }; },
    ramp: () => { const rise = r(2.5, 3.5); return { len: 20, hw: 3, dy: rise, go: () => b.ramp(10, rise, 5).ground(10, 7) }; },
    mover: () => { const span = r(12, 15), per = r(4, 5.5), h = R.chance(0.4) ? 1 : 0; return { len: span + 10, hw: 3.5, dy: h, go: () => b.mover(span, 4, per, h).ground(10, 7) }; },
    elevator: () => { const rise = r(5, 7); return { len: 15.5, hw: 3.5, dy: rise, go: () => b.elevator(rise, 5).ground(10, 7) }; },
    spinner: () => { const rad = r(4, 5), sp = (R.chance(0.5) ? 1 : -1) * r(0.7, 1.3); return { len: 2 * rad + 11.6, hw: rad, dy: 0, go: () => b.spinner(rad, sp).ground(10, 7) }; },
    rail: () => { const len = r(30, 46), h = Math.round(r(-3, 1)), bend = (R.chance(0.5) ? 1 : -1) * r(3, 7); return { len: len + 8, hw: 3 + Math.abs(bend), dy: h, go: () => b.rail(len, h, bend).ground(12, 8).crates(cr() || 'w3') }; },
    ring: () => { const d = r(14, 16), h = Math.round(r(-1, 1)); return { len: d + 10, hw: 3.5, dy: h, go: () => b.ring(d, h).ground(10, 7) }; },
    bounce: () => { const rise = r(4, 6); return { len: 21, hw: 4, dy: rise, go: () => b.ground(8, 7).bounce(rise).ground(12, 8).crates(cr() || 'w3') }; },
    yard: () => { const c = YARDS[i(0, YARDS.length - 1)]; return { len: 18, hw: 6, dy: 0, go: () => { b.ground(18, 12).crates(c, -1, 0.35).crates(R.chance(0.5) ? 'w3' : 'm1 w2', 1, 0.75).nuts(5); } }; },
  };
}

function pick(R, weights) {
  const list = Object.entries(weights), total = list.reduce((s, [, w]) => s + w, 0);
  let x = R() * total;
  for (const [k, w] of list) { x -= w; if (x <= 0) return k; }
  return list[0][0];
}

// Turn at a round hub to a direction with room ahead. Returns false if every way is blocked.
function turn(b, R, prefer = 0) {
  const r = 5, base = [60, 90, 40, 120, 150];
  const sign = prefer || (R.chance(0.5) ? 1 : -1);
  const tries = [];
  for (const d of base) tries.push(sign * d, -sign * d);
  for (const deg of tries) {
    const hubP = b.at(0), yaw2 = b.yaw + (deg * Math.PI) / 180;
    if (!b.fits(hubP, b.yaw, 2 * r, r)) return false;
    const c = b.at(r);
    const exit = c.clone().add({ x: Math.sin(yaw2) * r, y: 0, z: Math.cos(yaw2) * r });
    if (b.fits(exit, yaw2, 30, 4, 0, 1)) { b.corner(deg, r); return true; }
  }
  return false;
}

export function extendLevel(b, L, target = 1320) {
  const R = rng(L.genSeed ?? L.seed * 7919 + 13);
  const O = ops(b, R, L);
  const acts = 3;
  const startY = b.route[0].p.y;
  let lastTurn = 0;
  for (let a = 0; a < acts; a++) {
    const goal = b.mainLength + (target - b.mainLength) / (acts - a);
    let guard = 0, fails = 0, straight = 0;
    while (b.mainLength < goal && guard++ < 90) {
      let name = pick(R, L.features);
      // Wind through the land instead of running in a line: turn after a few pieces.
      if (straight >= 2 + Math.floor(R() * 2)) name = 'turn';
      const y = b.p.y - startY;
      if (y < -8 && ['glide', 'hop', 'run', 'ring'].includes(name)) name = L.features.elevator ? 'elevator' : 'climb';
      if (y > 30 && ['climb', 'elevator', 'bounce', 'ramp'].includes(name)) name = 'run';
      if (name === 'yard' && R.chance(0.6)) name = 'run';
      if (name === 'turn') {
        const sign = R.chance(0.7) ? (lastTurn ? -lastTurn : 1) : (lastTurn || 1);
        if (turn(b, R, sign)) { lastTurn = sign; straight = 0; }
        else straight = 0;
        continue;
      }
      const op = O[name]();
      if (b.fits(b.p, b.yaw, op.len, op.hw, op.dy)) { op.go(); fails = 0; straight++; continue; }
      // Blocked straight ahead: turn somewhere free and try again.
      if (!turn(b, R)) { if (++fails > 6) break; }
    }
    const yard = O.yard();
    if (!b.fits(b.p, b.yaw, yard.len, yard.hw)) turn(b, R);
    yard.go();
    b.checkpoint();
  }
  if (!b.fits(b.p, b.yaw, 20, 5)) turn(b, R);
  b.gap(4).ground(18, 11).crates('w3 g1', -1, 0.3).goal();
}
