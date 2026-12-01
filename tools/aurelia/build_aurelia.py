#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Builds Aurelia's blockout: the models, the placements and the material catalog of the
aurelia-look mod, from the pictures textures.py wrote. Everything is made here from numbers;
nothing comes from a disc.

    python3 tools/aurelia/build_aurelia.py [--out REPO]

Writes, under the repository:

    aurelia/models/aurelia_city.glb     what the player walks on (import with collision)
    aurelia/models/aurelia_decor.glb    what is only to look at (import without collision)
    aurelia/models/aurelia_skyline.glb  the far sea and towers around the city (without collision)
    aurelia/models/platinum_bolt.glb    the prize, skinned to one joint with an idle bob, to draw on
                                        the gold bolt's class (a skin: rc1_skin in the editor)
    aurelia/models/hover_car.glb        a moving prop for the traffic
    aurelia/placements.json             where the start, the bolt, crates, enemies and cars go
    aurelia-look/assets/level_NN/material-overrides.json   the modern look, levels 0 to 18

The same run writes the same bytes.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import glb  # noqa: E402
import layout  # noqa: E402
import textures  # noqa: E402
from geometry import Builder  # noqa: E402

# The modern look, per material: OpenRAC's Material Studio properties (port/materials/schema.cpp).
LOOK = {
    "porcelain": {"type": "lit", "shading": "standard", "surface": {"roughness": 0.3, "reflectivity": 0.05}},
    "paving": {"type": "lit", "shading": "standard", "surface": {"roughness": 0.78, "reflectivity": 0.04}},
    "brass": {"type": "lit", "shading": "standard",
              "surface": {"roughness": 0.3, "reflectivity": 0.04, "metallic": 1.0}},
    "glass": {"type": "glass-lit", "shading": "standard", "surface": {"roughness": 0.06, "reflectivity": 0.04},
              "reflection": {"strength": 1.0, "tint": [1, 1, 1], "opacity": 1.0},
              "glass": {"transmission": 0.6, "tint": [0.62, 0.9, 0.92]}},
    "garden": {"type": "foliage", "shading": "foliage", "surface": {"roughness": 0.85, "reflectivity": 0.04},
               "foliage": {"transmission": 0.3, "thickness": 0.8, "normal_bend": 0.1}},
    "canal": {"type": "lit", "shading": "standard", "surface": {"roughness": 0.82, "reflectivity": 0.04}},
    "water": {"type": "lit", "shading": "water", "surface": {"roughness": 0.18, "reflectivity": 0.02},
              "reflection": {"strength": 1.0}},
    "solar": {"type": "lit", "shading": "standard",
              "surface": {"roughness": 0.16, "reflectivity": 0.06, "metallic": 0.25}},
    "awning": {"type": "lit", "shading": "standard", "surface": {"roughness": 0.9, "reflectivity": 0.04}},
    "lantern": {"type": "lit", "shading": "standard", "surface": {"roughness": 0.5, "reflectivity": 0.04},
                "emission": {"use_base_texture": True, "runtime_intensity": 3.0, "bake_intensity": 2.0}},
    "platinum": {"type": "lit", "shading": "standard",
                 "surface": {"roughness": 0.14, "reflectivity": 0.04, "metallic": 1.0}},
    "metal_dark": {"type": "lit", "shading": "standard",
                   "surface": {"roughness": 0.42, "reflectivity": 0.04, "metallic": 0.85}},
}
TEMPLATE_LEVELS = range(19)  # Ratchet & Clank's levels 0 to 18: the rules match Aurelia's textures only


def placements() -> dict:
    """The gameplay objects. Roles, not class numbers: the build picks a class the template has.
    Objects on the routes' floors are placed by the floor's name, so they follow the layout."""
    def on(name, dx=0.0, dy=0.0, dz=0.0):
        x, y, z = layout.floor(name)
        return [round(x + dx, 3), round(y + dy, 3), round(z + dz, 3)]

    deck = layout.BRIDGE[5]
    sky = [[82.0, 26.0, 3.0], [104.0, 22.0, 6.0], [round(v, 3) for v in layout.spiral_point(90.0)],
           on("east landing", -2, -2), on("roof 3"), on("roof 6"), on("roof 9"), on("roof 11", -3), on("roof 14"),
           on("roof 16"), [330.0, 55.0, deck], [330.0, 17.0, 15.0]]
    low = [[80.0, -38.0, -8.0], [115.0, -40.0, -8.0], [185.0, -45.0, -8.0], on("warehouse 3"), on("warehouse 5"),
           on("warehouse 7"), on("warehouse 9"), on("warehouse 11", 3), [300.0, -45.0, -8.0], [314.0, -35.5, -1.0],
           [337.0, -30.0, 6.0]]

    def enemy(role, position, yaw, route):
        return {"role": role, "position": [float(v) for v in position], "yaw": float(yaw), "route": route}

    return {
        "about": "Aurelia's gameplay objects, in the game's axes (z up, about a metre a unit). The origin is the "
                 "middle of the landing pad: move everything by (the template ship's position - pad) at build "
                 "time. Roles name what a class must do; the build picks one the template level has.",
        "pad": [0.0, 0.0, 0.0],
        "ratchet_start": {"position": [5.0, -3.0, 0.0], "yaw": 0.0},
        "platinum_bolt": {"position": list(layout.BOLT), "role": "gold bolt",
                          "skin": "aurelia/models/platinum_bolt.glb"},
        "bolt_crates": [{"position": p, "route": "skyway"} for p in sky]
                       + [{"position": p, "route": "undercity"} for p in low],
        "ammo_crates": [{"position": [52.0, -8.0, 0.0], "route": "plaza"},
                        {"position": [114.0, 26.0, 6.0], "route": "skyway"},
                        {"position": on("roof 4", -4), "route": "skyway"},
                        {"position": on("roof 13", 3), "route": "skyway"},
                        {"position": [140.0, -37.0, -8.0], "route": "undercity"},
                        {"position": on("warehouse 6", -3), "route": "undercity"},
                        {"position": on("warehouse 12"), "route": "undercity"}],
        "enemies": [
            enemy("ground", (86, 22, 3.0), 180, "skyway"),
            enemy("ground", on("east landing", 2), 180, "skyway"),
            enemy("flying", on("roof 2", dz=5), 225, "skyway"),
            enemy("ground", on("roof 4", 3), 270, "skyway"),
            enemy("ground", on("roof 8"), 270, "skyway"),
            enemy("ranged", on("roof 11", 3), 180, "skyway"),
            enemy("flying", on("hover pad 2", dz=5), 180, "skyway"),
            enemy("ground", on("roof 15"), 90, "skyway"),
            enemy("ranged", on("roof 17"), 180, "skyway"),
            enemy("flying", on("sail 3", dz=5), 180, "skyway"),
            enemy("ground", (90, -39, -8.0), 180, "undercity"),
            enemy("ground", (108, -37, -8.0), 180, "undercity"),
            enemy("ground", (128, -41, -8.0), 180, "undercity"),
            enemy("ground", (181, -44, -8.0), 180, "undercity"),
            enemy("ground", on("warehouse 2"), 180, "undercity"),
            enemy("ground", on("warehouse 4"), 90, "undercity"),
            enemy("ranged", on("warehouse 6", 3), 180, "undercity"),
            enemy("ground", on("warehouse 8"), 270, "undercity"),
            enemy("ground", on("warehouse 11"), 90, "undercity"),
            enemy("ranged", on("warehouse 13"), 0, "undercity"),
            enemy("ground", (306, -48, -8.0), 180, "undercity"),
            enemy("ranged", (315, -34.5, -1.0), 180, "undercity"),
            enemy("ranged", (337, -28, 6.0), 270, "undercity"),
        ],
        "props": [
            {"model": "aurelia/models/hover_car.glb", "position": [100.0, -54.0, -4.0], "yaw": 0.0,
             "move": {"axis": [1, 0, 0], "distance": 40.0, "speed": 0.35, "phase": 0.0}},
            {"model": "aurelia/models/hover_car.glb", "position": [110.0, -57.0, -2.5], "yaw": 180.0,
             "move": {"axis": [1, 0, 0], "distance": 40.0, "speed": 0.3, "phase": 2.0}},
            {"model": "aurelia/models/hover_car.glb", "position": [268.0, -92.0, 6.0], "yaw": 0.0,
             "move": {"axis": [1, 0, 0], "distance": 60.0, "speed": 0.25, "phase": 1.0}},
            {"model": "aurelia/models/hover_car.glb", "position": [200.0, 132.0, 33.0], "yaw": 0.0,
             "move": {"axis": [1, 0, 0], "distance": 90.0, "speed": 0.2, "phase": 1.0}},
            {"model": "aurelia/models/hover_car.glb", "position": [300.0, 80.0, 34.0], "yaw": 90.0,
             "move": {"axis": [0, 1, 0], "distance": 50.0, "speed": 0.25, "phase": 0.5}},
        ],
        "planet": {"name": "Aurelia", "flight_picture": "aurelia/textures/flight_picture.png"},
        "routes": {
            "skyway": ["plaza", "north courtyard", "terrace 1", "terrace 2", "Sun Tower ramp (three gaps)",
                       "east landing", "roof district: seventeen roofs, two beams, two hover pads", "five solar sails",
                       "sky bridge", "lookout", "balcony", "drop into the garden"],
            "undercity": ["plaza", "ramp down to the canal", "canal market", "four hover platforms", "quay",
                          "harbour: thirteen warehouse roofs, a plank, two hover pads", "pump quay",
                          "pump station ramps", "top deck", "bridge into the garden"],
        },
    }


def build(root: Path, source: Path = None) -> dict:
    """Builds into root, from the pictures under source (default: root) that textures.py wrote."""
    source = source or root
    pictures_in = source / "aurelia" / "textures" / "source"
    pngs = {name: (pictures_in / f"{name}.png").read_bytes() for name in textures.MAKERS}
    made = {name: textures.read(pictures_in / f"{name}.png") for name in textures.MAKERS}

    def write_model(path: Path, mesh_name: str, fill, animations=None) -> dict:
        b = Builder()
        fill(b)
        prims = b.primitives()
        used = sorted({p.material for p in prims})
        materials = [glb.Material(m, pngs[m]) for m in used]
        data = glb.write(path, [glb.Mesh(mesh_name, prims)], materials, animations=animations)
        triangles = sum(len(p.indices) // 3 for p in prims)
        return {"file": str(path.relative_to(root)), "bytes": len(data), "triangles": triangles, "materials": used}

    models = root / "aurelia" / "models"
    models.mkdir(parents=True, exist_ok=True)
    report = [
        write_model(models / "aurelia_city.glb", "Aurelia city", layout.city),
        write_model(models / "aurelia_decor.glb", "Aurelia decor", layout.decor),
        write_model(models / "aurelia_skyline.glb", "Aurelia skyline", layout.skyline),
        write_model(models / "platinum_bolt.glb", "Platinum bolt", layout.platinum_bolt,
                    animations=[glb.Animation("idle", [0.0, 1.0, 2.0],
                                              [(0.0, 0.0, 0.0), (0.0, 0.0, 0.08), (0.0, 0.0, 0.0)])]),
        write_model(models / "hover_car.glb", "Hover car", layout.hover_car),
    ]
    (root / "aurelia" / "placements.json").write_text(json.dumps(placements(), indent=2) + "\n")

    catalog = {"version": 1,
               "presets": {f"aurelia-{name}": LOOK[name] for name in sorted(LOOK)},
               "overrides": [{"id": f"aurelia-{name}", "name": f"Aurelia {name.replace('_', ' ')}",
                              "match": {"texture_rgba_sha256": textures.identity(made[name])},
                              "material": f"aurelia-{name}"} for name in sorted(LOOK)]}
    text = json.dumps(catalog, indent=2) + "\n"
    for level in TEMPLATE_LEVELS:
        folder = root / "aurelia-look" / "assets" / f"level_{level:02}"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "material-overrides.json").write_text(text)
    return {"models": report, "textures": {n: textures.identity(px) for n, px in made.items()}}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=HERE.parent.parent, help="the repository (default: this one)")
    args = parser.parse_args(argv)
    report = build(args.out.resolve())
    for m in report["models"]:
        print(f"{m['file']}: {m['triangles']} triangles, {m['bytes'] / 1024:.0f} KiB, {', '.join(m['materials'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
