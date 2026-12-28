"""Play-tests Nilo & Dot in a headless Chrome.

For every planet: the script builds without a jump that is too far, a bot plays every jump,
rail, zip ring, bounce pad and moving platform with the game's own physics, and a second bot plays
the whole main route from the ship to the portal and times it. Then it checks crates, the star
gear, checkpoints, falling and the goal on the first planet.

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
  P.place(G.out.goal.pos.clone(), 0); g.step(5, {}); out.goal = G.done;
  return out;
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
            name = page.evaluate(f"window.__game.LEVELS[{i}].name")
            if built["warnings"] or not built["gear"] or not built["goal"]:
                failures.append(f"{name}: {built}")
            results = page.evaluate(f"window.__game.bot({i})")
            bad = [r for r in results if not r["ok"]]
            full = page.evaluate(f"window.__game.full({i})")
            print(f"{i + 1:2}. {name}: {built['length']} m route, {built['crates']} crates, "
                  f"{len(results) - len(bad)}/{len(results)} jumps and rides played, "
                  f"start to portal in {full['seconds']:.0f} s by the bot ({len(full['fails'])} skipped)")
            failures += [f"{name}: {json.dumps(r)}" for r in bad]
            if not full["done"] or full["seconds"] < MIN_BOT_SECONDS:
                failures.append(f"{name}: the bot's full run {full}")
        checks = page.evaluate(FUNCTIONS)
        for k, v in checks.items():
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
