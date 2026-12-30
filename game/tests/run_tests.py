"""Play-tests Nilo & Dot in a headless Chrome.

For every planet: the script builds without a jump that is too far, a bot plays every jump,
rail, zip ring, bounce pad, moving platform, fan, ride and door with the game's own physics, and a
second bot plays the whole main route from the ship, through the four parts of the story and the
heart of the place, to the portal, and times it. Then it checks crates, the star gear, checkpoints,
falling, the heart and the portal on the first planet, buttons, doors, belts and presses, the enemies
on every planet, the weapons and the weapon wheel, and the automatic graphics level.

    python game/tests/run_tests.py            # uses Chrome at CHROME or /usr/bin/google-chrome
"""
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[1]
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
# The bot plays perfectly and skips crates and side paths; a person takes about twice as long and
# breaks over a hundred crates, so two minutes for the bot is well over five for a person.
MIN_BOT_SECONDS = 120

FUNCTIONS = """(() => {
  const g = window.__game; g.load(0); g.step(5, {});
  const G = g.G, P = g.player, V = P.pos.constructor, out = {};
  // Stand beside a crate, on free ground, facing it.
  const near = (c) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, x = c.pos.x + Math.sin(a) * 1.3, z = c.pos.z + Math.cos(a) * 1.3, y = c.pos.y - 0.5;
      const [gy] = G.world.ground(x, z, y + 0.3, 0); const [px, pz] = G.world.pushOut(x, z, 0.42, y, 1.6, 0.8);
      if (Math.abs(gy - y) < 0.05 && Math.hypot(px - x, pz - z) < 0.01) { P.place(new V(x, y + 0.01, z), a + Math.PI); g.step(10, {}); return; }
    }
  };
  const bottom = (c) => !G.crates.some((o) => o !== c && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 0.3 && o.pos.y < c.pos.y);
  const hit = () => { g.step(1, { attackPressed: true }); g.step(30, {}); };
  const wood = G.crates.find((x) => x.kind === 'wood' && bottom(x)); near(wood); hit();
  out.woodBreaks = wood.dead; g.step(120, {}); out.nutsCollected = G.stats.nuts > 0;
  const metal = G.crates.find((x) => x.kind === 'metal' && !x.dead && bottom(x)); near(metal); hit();
  out.metalSurvivesOneHit = !metal.dead; hit(); out.metalBreaksOnTwo = metal.dead;
  const boom = G.crates.find((x) => x.kind === 'boom' && !x.dead && bottom(x)); near(boom); hit();
  out.boomFuseLit = boom.fuse > 0; g.step(120, {}); out.boomExplodes = boom.dead;
  P.place(G.out.gear.pos.clone().add(new V(0, -1.4, 0)), 0); g.step(5, {}); out.starGear = G.stats.gear;
  const cp = G.out.checkpoints.find((x) => x.mesh);
  P.place(cp.trigger.clone(), 0); g.step(5, {}); out.checkpoint = cp.mesh.active;
  P.place(new V(cp.pos.x, G.world.killY - 1, cp.pos.z), 0); g.step(90, {});
  out.respawnAtCheckpoint = P.pos.distanceTo(cp.pos) < 0.5;
  P.place(G.out.goal.pos.clone(), 0); g.step(5, {}); out.portalWaitsForTheHeart = !G.done && !G.open;
  const h = G.out.heart, back = h.base.rotation.y;
  P.place(new V(h.pos.x + Math.sin(back) * 2.6, h.pos.y + 0.05, h.pos.z + Math.cos(back) * 2.6), back + Math.PI); g.step(10, {});
  hit(); hit(); out.heartNeedsThreeHits = !h.done; hit(); out.heartStarts = h.done && !!G.cine;
  g.step(520, {}); out.placeHasPower = G.power.v === 1 && G.open && G.out.goal.mesh.root.visible;
  P.place(G.out.goal.pos.clone(), 0); g.step(5, {}); out.goal = G.done;
  return out;
})()"""

# Buttons, doors, belts and presses, each played by hand on a planet that has them.
PLACES = """(() => {
  const g = window.__game, P = g.player, V = P.pos.constructor, out = {};
  g.peaceful = true; g.load(0); let G = g.G;
  const d = G.out.doors[0], s = d.button, f = new V(d.side.z, 0, -d.side.x), c = d.leaves[0].home.clone().add(d.leaves[1].home).multiplyScalar(0.5);
  if (f.dot(s.pos.clone().sub(c)) > 0) f.negate(); const yaw = Math.atan2(f.x, f.z), through = () => P.pos.clone().sub(c).dot(f);
  const walk = () => { P.place(c.clone().addScaledVector(f, -2).add(new V(0, 0.05, 0)), yaw); g.cam.yaw = yaw; g.step(36, { moveY: 1 }); };
  walk(); out.doorIsShut = through() < 0;
  P.place(s.pos.clone().addScaledVector(f, -1.4).add(new V(0, 0.05, 0)), yaw); g.step(1, { attackPressed: true }); g.step(100, {}); out.buttonOpensDoor = s.done && d.open === 1;
  walk(); out.doorLetsThrough = through() > 0.5;
  const belt = G.areas.find((a) => a.kind === 'belt'); P.place(new V(belt.cx, belt.y + 0.05, belt.cz), 0); g.step(5, {}); const from = P.pos.clone(); g.step(60, {}); const moved = P.pos.distanceTo(from); out.beltCarries = moved > 2 && moved < 5;
  g.peaceful = false; g.load(5); G = g.G; for (const e of G.enemies.list) e.dead = true; G.enemies.list.length = 0; const q = G.out.presses[0]; P.place(q.c.clone().add(new V(0, 0.05, 0)), q.yaw); G.safe = 0; let hurt = false; for (let k = 0; k < 260 && !hurt; k++) { g.step(1, {}); hurt = G.hp < 4; } out.pressHurts = hurt;
  g.step(200, {}); out.pressLetsGo = G.hp === 3;
  return out;
})()"""

# Enemies: every planet has some, none ever leaves its piece of ground, each kind can hurt the hero
# and be beaten, and four hits send the hero back to the checkpoint with all hearts.
ENEMIES = """(i) => {
  const g = window.__game; g.load(i); const V = g.player.pos.constructor, G = g.G, P = g.player, W = G.world;
  let strayed = 0, hits = 0; const list = [...G.enemies.list];
  for (const e of list) {
    let p = null;
    for (let k = 0; k < 24 && !p; k++) { const a = k * 2.4, r = 1.6 + (k % 4) * 0.5, x = e.home.x + Math.sin(a) * r, z = e.home.z + Math.cos(a) * r, gr = W.ground(x, z, e.floorY + 0.5, 0); if (Math.abs(gr[0] - e.floorY) < 0.1 && !(gr[1] && gr[1].crate)) p = new V(x, e.floorY + 0.02, z); }
    if (!p) continue; let hit = false; P.place(p, 0); G.safe = 0;
    for (let k = 0; k < 840 && !hit; k++) {
      g.step(1, {}); hit = G.hp < 4; const y = W.ground(e.pos.x, e.pos.z, e.floorY + 1, 0)[0];
      if (![e.pos.x, e.pos.y, e.pos.z].every(isFinite) || (e.kind !== 'surran' && !e.dead && Math.abs(y - e.floorY) > 0.4)) strayed++;
    }
    if (hit) hits++; G.hp = 4; G.fade = 0;
  }
  return { count: list.length, hits, strayed };
}"""
FIGHT = """(() => {
  const g = window.__game, out = {}; g.load(2); const V = g.player.pos.constructor, G = g.G, P = g.player, E = G.enemies, a = E.list[0].area, c = new V(a.cx, a.y, a.cz);
  for (const e of E.list) { e.dead = true; } E.list.length = 0;
  const fresh = (kind) => { for (const e of E.list) e.dead = true; E.list.length = 0; const e = E.add(kind, c.clone(), a, 0); e.cool = 99; return e; };
  for (const kind of ['skramla', 'studsis', 'surran']) {
    const e = fresh(kind); const n = G.stats.foes; if (kind === 'surran') { e.pos.y = e.floorY + 0.42; E.set(e, 'stuck', 99); }
    for (let k = 0; k < 3 && !e.dead; k++) { P.place(new V(e.pos.x, a.y + 0.01, e.pos.z - 1.1), 0); G.safe = 9; g.step(4, {}); g.step(1, { attackPressed: true }); g.step(45, {}); }
    out['hammerBeats_' + kind] = e.dead && G.stats.foes === n + 1;
  }
  let e = fresh('skramla'); P.place(new V(c.x, a.y + 3.2, c.z), 0); g.step(1, { attackPressed: true }); g.step(60, {}); out.slamBeats = e.dead;
  e = fresh('skramla'); P.place(new V(c.x, a.y + 2.2, c.z), 0); let up = false; for (let k = 0; k < 60; k++) { g.step(1, {}); up = up || P.vel.y > 6; } out.stompBeatsAndBounces = e.dead && up;
  fresh('skramla').cool = 99; P.respawn.copy(c); G.hp = 4;
  for (let k = 0; k < 3; k++) { G.safe = 0; g.hurtHero(c); g.step(40, {}); } out.losesHearts = G.hp === 1;
  G.safe = 0; g.hurtHero(c); g.step(120, {}); out.backWithAllHearts = G.hp === 4 && P.pos.distanceTo(c) < 1.5;
  G.safe = 0; g.hurtHero(c); g.hurtHero(c); out.safeAfterHit = G.hp === 3;
  return out;
})()"""
# The five weapons: each does its own thing to an enemy, ammunition comes back, and changing places over
# a pit leaves the enemy there.
WEAPONS = """(() => {
  const g = window.__game, out = {}; g.load(5); const P = g.player, V = P.pos.constructor, G = g.G, E = G.enemies, A = g.arms;
  const a = G.areas.filter((q) => q.built && !q.hall && q.kind === 'ground' && q.hx > 3.5 && q.hz > 5)[3], F = new V(Math.sin(a.yaw), 0, Math.cos(a.yaw)), mid = new V(a.cx, a.y, a.cz);
  for (const c of G.crates) if (c.pos.distanceTo(mid) < 16) { c.dead = c.c.dead = true; } E.calm = true;
  const at = (d) => mid.clone().addScaledVector(F, d);
  const set = (id, kind, d = 2.5) => { for (const e of E.list) e.dead = true; E.list.length = 0; for (const b of A.bubbles) b.gone = true; A.bubbles.length = A.bombs.length = A.shots.length = 0; const e = E.add(kind, at(d), a, 0); e.cool = 99; A.pick(id); for (const k in A.ammo) A.ammo[k] = A.get(k).ammo; P.place(at(-3.5).add(new V(0, 0.05, 0)), a.yaw); P.respawn.copy(P.pos); g.cam.yaw = a.yaw; G.safe = 0; G.hp = 4; g.step(15, {}); return e; };
  const shoot = (n = 1, hold = false) => { g.step(1, { firePressed: true, fireHeld: hold }); g.step(n, { fireHeld: hold }); };
  let e = set('skrallan', 'studsis', 0); shoot(20); out.shotgunBeatsClose = e.dead || e.state === 'die';
  e = set('skrallan', 'studsis', 4.5); shoot(20); out.shotgunWeakerFar = e.hp === 1;
  for (const k of ['skramla', 'studsis', 'surran']) { e = set('nitspruten', k); let n = 0; while (!(e.dead || e.state === 'die') && n++ < 200) g.step(1, { fireHeld: true }); out['rivetsBeat_' + k] = n < 200 && n > 12; }
  out.rivetsCostAmmo = A.ammo.nitspruten < 56;
  e = set('dundraren', 'studsis'); const e2 = E.add('skramla', at(4.2), a, 0); e2.cool = 99; shoot(70); out.bombBeatsBoth = [e, e2].every((q) => q.dead || q.state === 'die');
  e = set('bubblaren', 'studsis'); shoot(60); out.bubbleHolds = e.state === 'held' && e.pos.y > a.y + 0.7; const b = A.bubbles[0], top = b.p.y + b.r;
  P.place(new V(b.p.x, top + 0.6, b.p.z), a.yaw); P.jumps = 1; let y = 0; for (let k = 0; k < 70; k++) { g.step(1, { jumpHeld: true }); y = Math.max(y, P.pos.y); } out.bubbleBounces = y > top + 3; P.place(at(-3.5), a.yaw);
  g.step(420, {}); out.bubbleLetsGo = b.gone && !e.bubble && e.state !== 'held';
  e = set('bytaren', 'skramla'); const p0 = P.pos.clone(), q0 = e.pos.clone(); shoot(30); out.swapChangesPlaces = P.pos.distanceTo(q0) < 1 && e.pos.distanceTo(p0) < 1 && !e.dead;
  // over the edge of the world, beside the floor
  e = set('bytaren', 'studsis'); const S = new V(F.z, 0, -F.x); let pit = null; for (const s of [1, -1]) for (let d = 6; d < 16 && !pit; d += 1) { const q = at(0).addScaledVector(S, s * d); if (G.world.ground(q.x, q.z, a.y + 1, 0)[0] < a.y - 6) pit = q; }
  out.foundPit = !!pit; if (pit) { P.place(pit.clone().add(new V(0, 2, 0)), Math.atan2(e.pos.x - pit.x, e.pos.z - pit.z)); g.cam.yaw = P.yaw; const n = G.stats.foes; A.goalT = 0; g.step(2, {}); shoot(200); out.swapOverPitDropsEnemy = e.dead && G.stats.foes === n + 1; out.swapSavesNilo = Math.abs(P.pos.y - a.y) < 0.3 && G.hp === 4; }
  for (const q of E.list) q.dead = true; E.list.length = 0; A.pick('bytaren'); A.ammo.bytaren = 3; P.place(at(-3), a.yaw); g.step(30, {}); shoot(3); out.swapNeedsSomeone = A.ammo.bytaren === 3;
  A.pick('skrallan'); A.ammo.skrallan = 0; shoot(5); out.emptyDoesNotFire = A.shots.length === 0; g.step(560, {}); out.ammoComesBack = A.ammo.skrallan === 8;
  const h = G.out.heart; P.place(new V(h.pos.x + Math.sin(h.base.rotation.y) * 4, h.pos.y + 0.05, h.pos.z + Math.cos(h.base.rotation.y) * 4), h.base.rotation.y + Math.PI); A.pick('nitspruten'); for (let k = 0; k < 60; k++) g.step(1, { fireHeld: true }); out.heartWantsTheHammer = h.hits === 0;
  return out;
})()"""
# The wheel, with a pretend DualSense: hold triangle, point with the left stick, let go.
PAD = """() => { const p = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; window.__pad = p; navigator.getGamepads = () => [p]; }"""
WHEEL = """(() => {
  const g = window.__game, p = window.__pad, out = {}, f = (n = 1) => { for (let i = 0; i < n; i++) g.frame(); }, press = (i, on) => { p.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
  g.load(0); f(3); g.arms.pick('skrallan'); const T = () => g.G.stats.time, t0 = T(); press(3, true); f(2); out.triangleOpensWheel = g.wheel.on; const t1 = T(); f(10); out.gameStandsStill = T() === t1 && t1 - t0 < 0.2;
  const got = ['skrallan', 'nitspruten', 'bytaren', 'bubblaren', 'dundraren'].map((id, i) => { const a = i * Math.PI * 2 / 5; p.axes[0] = Math.sin(a); p.axes[1] = -Math.cos(a); f(2); p.axes[0] = p.axes[1] = 0; f(1); press(3, false); f(1); const ok = g.arms.sel.id === id && !g.wheel.on; press(3, true); f(2); return ok; });
  out.stickPicksAllFive = got.every(Boolean); press(3, false); f(2); const was = g.arms.sel.id; press(1, true); f(12); out.circleFires = g.arms.ammo[was] < g.arms.get(was).ammo; press(1, false); f(1); return out;
})()"""
# The automatic graphics level, played against pretend computers: milliseconds per frame per level.
AUTO = """(() => {
  const run = (start, ms, frames = 6000) => { const a = new window.__game.AutoLevel(start); for (let i = 0; i < frames; i++) a.frame(ms[a.level]); return a.level; };
  return {
    slowGoesDown: run(3, [9, 15, 26, 44, 80]) === 1, verySlowGoesToLowest: run(3, [20, 45, 80, 120, 200]) === 0,
    fastGoesUp: run(2, [16.7, 16.7, 16.7, 16.7, 16.7]) === 4, staysWhereItFits: run(3, [16.7, 16.7, 16.7, 16.7, 40]) === 3,
    keepsQualityIfItDoesNotHelp: run(3, [33, 33, 33, 33, 33]) >= 3,
  };
})()"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(GAME))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    server = serve()
    url = f"http://127.0.0.1:{server.server_address[1]}/index.html?test"
    failures = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 480, "height": 270})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("window.__game", timeout=120000)
        count = page.evaluate("window.__game.LEVELS.length")
        for i in range(count):
            built = page.evaluate(f"window.__game.warnings({i})")
            story = page.evaluate("(i) => { const S = window.__game.LEVELS[i].place; return [S.title, S.goal, S.final.say, ...S.zones.flatMap((z) => [z.name, z.say])].filter((t) => t && t.length > 3).length; }", i)
            name = page.evaluate(f"window.__game.LEVELS[{i}].name")
            if built["warnings"] or not built["gear"] or not built["goal"] or built["squeezed"] or built["zones"] != 4 or story != 11:
                failures.append(f"{name}: {built}, {story} story texts")
            results = page.evaluate(f"window.__game.bot({i})")
            bad = [r for r in results if not r["ok"]]
            full = page.evaluate(f"window.__game.full({i})")
            print(f"{i + 1:2}. {name}: {built['length']} m route, {built['crates']} crates, "
                  f"{len(results) - len(bad)}/{len(results)} jumps and rides played, "
                  f"start to portal in {full['seconds']:.0f} s by the bot")
            failures += [f"{name}: {json.dumps(r)}" for r in bad]
            if not full["done"] or full["fails"] or full["seconds"] < MIN_BOT_SECONDS:
                failures.append(f"{name}: the bot's full run {full}")
        checks = page.evaluate(FUNCTIONS)
        for k, v in checks.items():
            print(f"    {k}: {'ok' if v else 'FAILED'}")
            if not v:
                failures.append(f"function {k}")
        for i in range(count):
            r = page.evaluate(ENEMIES, i)
            print(f"    enemies on planet {i + 1}: {r['count']}, {r['hits']} landed a hit, {r['strayed']} strayed")
            if r["count"] < 5 or r["strayed"] or r["hits"] < r["count"] * 0.6:
                failures.append(f"enemies on planet {i + 1}: {r}")
        for script in (PLACES, FIGHT, WEAPONS, AUTO):
            for k, v in page.evaluate(script).items():
                print(f"    {k}: {'ok' if v else 'FAILED'}")
                if not v:
                    failures.append(f"function {k}")
        page.evaluate(PAD)
        for k, v in page.evaluate(WHEEL).items():
            print(f"    {k}: {'ok' if v else 'FAILED'}")
            if not v:
                failures.append(f"function {k}")
        failures += [f"page error: {e}" for e in errors]
        browser.close()
    server.shutdown()
    if failures:
        print("\n".join(["", "Failures:"] + failures))
        sys.exit(1)
    print("All tests passed.")


if __name__ == "__main__":
    main()
