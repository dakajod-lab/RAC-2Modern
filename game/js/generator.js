// Lays out a planet from its story: four parts, each with a plan of pieces, steering around what is
// already built. Each part starts with a sign and a checkpoint and ends with a yard of crates. The last
// one ends at the heart of the place, and the portal.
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

// Lays out a story. A plan is a list of words, run in order: the ops above and in `places` below, with
// options after a colon ('run:w3 m1', 'hop:3', 'press:2'), or ['hint', text]. The way turns by itself
// after a few pieces and wherever something is in front.
export function buildStory(b, L) {
  const S = L.place, R = rng(L.genSeed ?? L.seed * 7919 + 13), O = ops(b, R, L), r = (a, c) => R.range(a, c), low = L.gravity < 1 ? 1.25 : 1;
  const cr = (c) => { if (c && /[wmbg]\d/.test(c)) b.crates(c); };
  let z = null, lastTurn = 0, since = 0; b.squeezed = [];
  const ride = () => { const [v, t] = S.ride, len = r(42, 56), h = Math.round(r(-2, 3)), bend = (R.chance(0.5) ? 1 : -1) * r(4, 9); return { len: len + 10, hw: 4 + Math.abs(bend), dy: h, go: () => b.ride(len, h, bend, b.vehicles[v], t ? b.tracks[t] : null).floor(10, 8) }; };
  const places = {
    run: (c) => { const len = r(11, 17), w = r(7.5, 9), bridge = b.organic && !c && R.chance(0.45); return { len, hw: w / 2, dy: 0, go: () => { b.ground(len, bridge ? 6 : w, { bridge }); cr(c); if (R.chance(0.6)) b.nuts(4); } }; },
    floor: (c) => { const len = r(11, 15); return { len, hw: 4.5, dy: 0, go: () => { b.floor(len, 8.4); cr(c); if (R.chance(0.6)) b.nuts(4); } }; },
    gap: (d) => ({ len: d * low + 9, hw: 3.5, dy: 0, go: () => b.gap(d * low).ground(9, 7) }),
    hop: (k) => { const steps = Array.from({ length: k }, () => [r(3.5, 5) * low, Math.round(r(-0.8, 1.0) * 10) / 10, r(5, 6.4)]); return { len: steps.reduce((q, [d, , e]) => q + d + e, 0), hw: 3.5, dy: steps.reduce((q, [, h]) => q + h, 0), go: () => steps.forEach(([d, h, e], n) => { b.gap(d, h).plat(e); if (n === k - 1 && R.chance(0.6)) b.crates('w2'); }) }; },
    hall: () => { const len = r(24, 30); return { len, hw: 8, dy: 0, go: () => { b.hall(len, { w: 14, inside: z.inside || S.inside }).nuts(5); if (R.chance(0.7)) b.crates('w2', R.chance(0.5) ? 1 : -1, 0.2); } }; },
    belt: () => { const len = r(15, 20); return { len, hw: 4, dy: 0, go: () => b.belt(len, 3.4).nuts(4) }; },
    'belt-': () => { const len = r(13, 17); return { len, hw: 4, dy: 0, go: () => b.belt(len, -3.2).nuts(4) }; },
    press: (n) => ({ len: n * 5.2 + 3, hw: 5, dy: 0, go: () => b.presses(n) }),
    door: () => ({ len: 9, hw: 5, dy: 0, go: () => b.door(8) }),
    lift: () => { const rise = r(7, 10); return { len: 17, hw: 4, dy: rise, go: () => b.lift(rise).floor(10, 8) }; },
    ride,
    secret: () => { const f = b.yaw, tryS = (sd) => { const p = b.at(6, 0), y = f - sd * Math.PI / 2; return b.fits(p.clone().addScaledVector({ x: Math.sin(y), y: 0, z: Math.cos(y) }, 5), y, 34, 5, 1, 1); }, sd = tryS(1) ? 1 : tryS(-1) ? -1 : 0; return { len: 12, hw: 4, dy: 0, bad: !sd, go: () => b.ground(12, 8).crates('w3').branch(sd || 1, (q) => q.gap(4).plat(5).gap(4.5, 1).plat(5).crates('w2').gap(4).plat(6).gear()) }; },
  };
  const make = (word) => { const [n, arg] = word.split(':'), f = places[n]; if (f) return f(arg === undefined ? (n === 'hop' ? 3 : n === 'press' ? 3 : n === 'gap' ? 4 : null) : /^[\d.]+$/.test(arg) ? +arg : arg); return O[n](); };
  const swing = () => { const sign = R.chance(0.72) ? (lastTurn ? -lastTurn : R.chance(0.5) ? 1 : -1) : lastTurn || 1; if (turn(b, R, sign)) { lastTurn = sign; since = 0; return true; } return false; };
  const lay = (word) => {
    let op = make(word); if (since >= 2 + Math.floor(R() * 2)) { swing(); op = make(word); }
    for (let k = 0; k < 5; k++) { if (!op.bad && b.fits(b.p, b.yaw, op.len, op.hw, op.dy)) { op.go(); since++; return; } if (!swing()) { b.floor(8, 7); } op = make(word); }
    b.squeezed.push(word); op.go(); since++;
  };
  b.start(16, 12);
  S.zones.forEach((q, n) => {
    z = q; b.zones.push({ ...q, n, from: b.capsules.length });
    if (n) { if (!b.fits(b.p, b.yaw, 11, 5)) swing(); }
    b.gate(q.name, n + 1, 10, 8); const g = b.last; b.out.zones.push({ n, name: q.name, say: q.say, pos: { x: g.cx, y: g.y, z: g.cz } }); if (n) b.checkpoint(); since++;
    for (const it of q.plan) { if (Array.isArray(it)) b.hint(it[1]); else lay(it); }
    if (n < 3) { const y = O.yard(); if (!b.fits(b.p, b.yaw, y.len, y.hw)) swing(); y.go(); }
  });
  // the finale
  const F = S.final, ahead = (d) => b.p.clone().add({ x: Math.sin(b.yaw) * d, y: 0, z: Math.cos(b.yaw) * d });
  b.floor(9, 8); b.checkpoint();
  if (F.kind === 'spiral') {
    const R0 = 9.3 / (2 * Math.sin((Math.PI * 0.98) / 9)), mid = (d) => b.p.clone().add({ x: Math.cos(b.yaw) * d * R0, y: 0, z: -Math.sin(b.yaw) * d * R0 });
    let dir = F.dir, ok = false; for (let k = 0; k < 9 && !ok; k++) { for (const d of [F.dir, -F.dir]) if (!ok && b.clearCircle(mid(d), R0 + 5, 3)) { dir = d; ok = true; } if (!ok) { if (!turn(b, R, k % 2 ? 1 : -1)) b.floor(10, 7); else if (k % 3 === 2) b.floor(14, 7); } }
    if (!ok) b.squeezed.push('spiral'); b.spiral({ dir, steps: 9, dy: 1, bounces: [2, 6], tower: F.tower, top: 17 });
  } else {
    let ok = false; for (let k = 0; k < 9 && !ok; k++) { if (b.fits(b.p, b.yaw, 14, 4) && b.fits(ahead(15), b.yaw, 31, 13)) ok = true; else if (!turn(b, R, k % 2 ? 1 : -1)) b.floor(10, 7); }
    if (!ok) b.squeezed.push('arena'); b.gap(4); b.plat(19, { built: true });
  }
  b.heart(S.heart, null); const H = b.out.heart, q = H.pos;
  if (F.over) F.over(b, q); if (F.behind) { const [fn, d, rad] = F.behind; const m = q.clone().add({ x: Math.sin(b.yaw) * d, y: 0, z: Math.cos(b.yaw) * d }); b.keep.push({ x: m.x, z: m.z, r: rad }); fn(b, q); }
  const tall = F.kind === 'spiral'; H.view = b.lookBack(q, tall ? 17 : 15, tall ? 5 : 5, 9, tall ? 5 : 11); H.say = F.say;
  b.goal(q.clone().add({ x: Math.sin(b.yaw) * 5.6, y: 0, z: Math.cos(b.yaw) * 5.6 }));
}
