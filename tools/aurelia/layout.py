# SPDX-License-Identifier: GPL-3.0-or-later
"""Aurelia's layout: every walkable surface, wall and prop, in the game's axes (x and y across,
z up, about a metre a unit). The origin is the middle of the landing pad, where the template
level's ship lands; the build translates everything onto the template's ship.

Two routes leave the fountain plaza and meet at the Crown Garden, where the platinum bolt is:

- the skyway (north): ramps over garden terraces, a ramp around the Sun Tower with two gaps,
  five solar sails to jump, a bridge, and a drop from a balcony into the garden;
- the undercity (south): a ramp down to the canal market, cargo platforms over the dock basin,
  and two ramps up the pump station to a bridge into the garden.

Ramps are at most 25 degrees, jumps at most 2.5 units across and 0.8 up (checked by
test_aurelia.py). A fall from the skyway lands in the north courtyard; a fall in the canal or the
basin has a ramp back up. Railings keep the player off the outer edges.
"""
from __future__ import annotations

import math

from geometry import Builder

SPIRAL_CENTRE = (128.0, 40.0)
SPIRAL = {"inner": 10.0, "outer": 14.5, "start_angle": 180.0, "sweep": -540.0, "z0": 9.0, "z1": 20.0,
          "gaps": [(150.0, 161.0), (330.0, 341.0)], "segments": 108}
GARDEN = (205.0, 0.0)
GARDEN_RADIUS = 18.0
GARDEN_Z = 6.0
BOLT = (205.0, 0.0, 7.8)

# The jumps of each route, in order: (name, rectangle x0, x1, y0, y1, top z). Checked by the tests.
SAILS = [("sail 1", 149.75, 154.25, 33.75, 38.25, 20.5), ("sail 2", 156.25, 160.75, 30.75, 35.25, 21.2),
         ("sail 3", 162.75, 167.25, 33.75, 38.25, 21.9), ("sail 4", 169.25, 173.75, 36.75, 41.25, 21.2),
         ("sail 5", 175.75, 180.25, 33.75, 38.25, 20.5)]
DOCKS = [("dock 1", 152.0, 156.0, -41.0, -37.0, -8.0), ("dock 2", 158.5, 162.5, -44.0, -40.0, -7.6),
         ("dock 3", 165.0, 169.0, -40.5, -36.5, -8.0), ("dock 4", 171.5, 175.5, -43.5, -39.5, -7.6)]
LANDING = ("east landing", 138.0, 148.0, 32.0, 40.0, 20.0)
BRIDGE = ("sky bridge", 182.0, 203.0, 34.0, 38.0, 20.5)
STREET_END = ("street", 56.0, 150.0, -44.0, -34.0, -8.0)
QUAY = ("quay", 178.0, 192.0, -54.0, -34.0, -8.0)
SKYWAY_JUMPS = [LANDING] + SAILS + [BRIDGE]
UNDERCITY_JUMPS = [STREET_END] + DOCKS + [QUAY]

# Ramps: (name, start, end, width). Checked by the tests: at most 25 degrees.
RAMPS = [
    ("to terrace 1", (66.0, 24.0, 0.0), (76.0, 24.0, 3.0), 6.0),
    ("to terrace 2", (90.0, 24.0, 3.0), (98.0, 24.0, 6.0), 6.0),
    ("to the Sun Tower", (115.5, 30.0, 6.0), (115.5, 40.0, 9.0), 5.0),
    ("down to the balcony", (205.0, 31.0, 20.5), (205.0, 18.0, 15.0), 5.0),
    ("down to the canal", (62.0, -14.0, 0.0), (62.0, -34.0, -8.0), 12.0),
    ("canal steps west", (86.0, -46.0, -12.0), (95.0, -46.0, -8.0), 4.0),
    ("canal steps east", (126.0, -46.0, -12.0), (135.0, -46.0, -8.0), 4.0),
    ("basin back up", (153.0, -62.0, -14.0), (153.0, -48.0, -8.0), 4.0),
    ("pump station 1", (187.0, -53.0, -8.0), (187.0, -37.0, -1.0), 6.0),
    ("pump station 2", (192.0, -34.0, -1.0), (208.0, -34.0, 6.0), 6.0),
]


def city(b: Builder):
    """What the player walks on and bumps into: imported with collision."""
    # The landing pad, the promenade and the fountain plaza, on the west district's base.
    b.slab("paving", -12, 74, -14, 14, 0.0, thickness=14, side_material="porcelain")
    b.cylinder("solar", (0, 0), 9.0, 0.0, 0.25, segments=40, side_material="brass")
    b.annulus("brass", (0, 0), 9.0, 9.6, 0.3, 0.3, segments=40)
    b.cylinder("paving", (56, 0), 14.0, 0.0, 0.08, segments=48, side_material="brass")
    b.annulus("porcelain", (56, 0), 3.2, 4.0, 0.8, 0.8, segments=24)  # fountain basin
    b.cylinder("porcelain", (56, 0), 0.8, 0.0, 3.2, segments=16)
    b.cylinder("brass", (56, 0), 1.7, 3.2, 3.6, segments=16)
    b.railing("porcelain", [(-12, 14), (-12, -14)], z=0.0)
    b.railing("porcelain", [(-12, 14), (58, 14)], z=0.0)
    for x in (16, 28, 40):  # benches
        for y in (-6.5, 6.5):
            b.box("brass", (x, y, 0.25), (3.0, 0.8, 0.5))

    # North courtyard: under the skyway, and back from the garden.
    b.slab("paving", 58, 214, 14, 62, 0.0, thickness=14, side_material="porcelain")
    b.railing("porcelain", [(58, 14), (58, 62), (214, 62), (214, 22)], z=0.0)
    b.slab("garden", 64, 72, 40, 58, 0.6, thickness=0.6, side_material="porcelain")  # planters
    b.slab("garden", 150, 170, 48, 56, 0.6, thickness=0.6, side_material="porcelain")
    b.slab("porcelain", 76, 90, 18, 30, 3.0, thickness=3, side_material="porcelain")  # terrace 1
    b.slab("porcelain", 98, 118, 18, 30, 6.0, thickness=6, side_material="porcelain")  # terrace 2
    b.slab("garden", 78, 88, 28, 29.6, 3.6, thickness=0.6)
    b.slab("garden", 100, 112, 28, 29.6, 6.6, thickness=0.6)

    # The Sun Tower and the ramp around it.
    cx, cy = SPIRAL_CENTRE
    b.cylinder("porcelain", (cx, cy), SPIRAL["inner"], 0.0, 62.0, segments=48)
    spiral(b)
    b.slab("paving", *LANDING[1:5], LANDING[5], thickness=1.0, side_material="brass")
    for _, x0, x1, y0, y1, z in SAILS:
        b.slab("solar", x0, x1, y0, y1, z, thickness=0.4, side_material="brass")
    b.slab("paving", *BRIDGE[1:5], BRIDGE[5], thickness=0.8, side_material="brass")
    b.railing("glass", [(182, 34), (200, 34)], z=20.5, height=1.1, width=0.2)
    b.railing("glass", [(182, 38), (200, 38)], z=20.5, height=1.1, width=0.2)
    b.cylinder("porcelain", (205, 36), 6.0, 0.0, 19.7, segments=32)  # the lookout tower
    b.cylinder("paving", (205, 36), 6.4, 19.7, 20.5, segments=32, side_material="brass")
    b.ring_railing("glass", (205, 36), 6.1, 20.5, a0=0, a1=360, height=1.1, gaps=((160, 200), (245, 295)))
    b.annulus("paving", GARDEN, 15.0, 19.0, 15.0, 0.6, a0=60, a1=120, segments=16, side_material="brass")
    b.ring_railing("glass", GARDEN, 18.8, 15.0, a0=60, a1=120, height=1.1, gaps=((81, 99),), segments=12)
    b.slope_railing("glass", (202.3, 30.5, 20.5), (202.3, 18.8, 15.0))
    b.slope_railing("glass", (207.7, 30.5, 20.5), (207.7, 18.8, 15.0))

    # Walls that keep the routes apart: the central block and the south blocks.
    b.slab("porcelain", 74, 196, -14, 14, 45.0, thickness=59, side_material="porcelain")
    b.slab("porcelain", -12, 56, -34, -14, 6.0, thickness=20)
    b.slab("porcelain", 68, 192, -34, -14, 6.0, thickness=20)

    # The canal market, the canal and the dock basin.
    b.slab("paving", *STREET_END[1:5], STREET_END[5], thickness=4.0, side_material="canal")
    b.railing("brass", [(56, -44), (56, -34)], z=-8.0)
    b.slab("canal", 56, 150, -64, -44, -12.0, thickness=2.0)
    b.slab("canal", 56, 214, -70, -64, -6.0, thickness=10.0)
    b.slab("canal", 150, 194, -64, -34, -14.0, thickness=2.0)
    b.slab("canal", 95, 98, -48, -44, -8.0, thickness=4.0)
    b.slab("canal", 135, 138, -48, -44, -8.0, thickness=4.0)
    b.slab("canal", 148, 156, -48, -44, -8.0, thickness=6.0)
    for x in range(64, 148, 12):  # market stall counters along the wall
        b.box("brass", (x + 3, -35.4, -7.45), (4.0, 1.2, 1.1))
    for _, x0, x1, y0, y1, z in DOCKS:
        b.slab("metal_dark", x0, x1, y0, y1, z, thickness=0.8)

    # The pump station and the bridge into the garden.
    b.slab("canal", *QUAY[1:5], QUAY[5], thickness=6.0)
    b.box("porcelain", (203, -49.5, -3.0), (18, 25, 22))  # the station
    b.slab("canal", 184, 192, -37, -31, -1.0, thickness=13.0)
    b.slab("paving", 208, 216, -37, -24, 6.0, thickness=20.0, side_material="porcelain")
    b.slab("paving", 208, 214, -24, -14, 6.0, thickness=1.0, side_material="brass")
    b.slope_railing("brass", (192, -31.2, -1.0), (208, -31.2, 6.0))
    b.railing("brass", [(208, -31), (208, -24)], z=6.0)
    b.railing("brass", [(216, -37), (216, -24), (214, -24)], z=6.0)
    b.railing("brass", [(208, -24), (208, -15)], z=6.0)
    b.railing("brass", [(214, -24), (214, -16)], z=6.0)

    # Every ramp of both routes.
    for name, start, end, w in RAMPS:
        stone = name.startswith(("canal steps", "basin"))
        b.ramp("canal" if stone else "paving", start, end, w, thickness=2.0 if stone else 1.0,
               side_material="canal" if stone else "brass")

    # The Crown Garden.
    gx, gy = GARDEN
    b.cylinder("garden", GARDEN, GARDEN_RADIUS, -14.0, GARDEN_Z, segments=64, side_material="porcelain")
    b.cylinder("platinum", GARDEN, 1.4, GARDEN_Z, GARDEN_Z + 1.0, segments=24, side_material="brass")
    b.ring_railing("porcelain", GARDEN, 17.6, GARDEN_Z, height=1.0, gaps=((105, 125), (275, 305)), segments=64)
    for i in range(8):
        a = math.radians(22.5 + 45 * i)
        b.cylinder("brass", (gx + 16 * math.cos(a), gy + 16 * math.sin(a)), 0.5, GARDEN_Z, 14.0, segments=12)


def spiral(b: Builder):
    """The ramp around the Sun Tower, clockwise, in runs between its two gaps."""
    s = SPIRAL
    total = abs(s["sweep"])
    edges = [0.0] + [v for gap in s["gaps"] for v in gap] + [total]
    for run0, run1 in zip(edges[0::2], edges[1::2]):
        segments = max(1, round(s["segments"] * (run1 - run0) / total))
        z0 = s["z0"] + (s["z1"] - s["z0"]) * run0 / total
        z1 = s["z0"] + (s["z1"] - s["z0"]) * run1 / total
        b.annulus("paving", SPIRAL_CENTRE, s["inner"], s["outer"], z0, 0.8, a0=s["start_angle"] - run0,
                  a1=s["start_angle"] - run1, segments=segments, side_material="brass", z_end=z1)


def spiral_point(swept: float, radius: float | None = None):
    """The middle of the spiral ramp's walk, swept degrees from its start, and its height."""
    s = SPIRAL
    r = radius if radius is not None else (s["inner"] + s["outer"]) / 2
    a = math.radians(s["start_angle"] - swept)
    z = s["z0"] + (s["z1"] - s["z0"]) * swept / abs(s["sweep"])
    return (SPIRAL_CENTRE[0] + r * math.cos(a), SPIRAL_CENTRE[1] + r * math.sin(a), z)


def decor(b: Builder):
    """What is only to look at: imported without collision."""
    # Water and the lower city far below.
    b.slab("water", 56, 150, -64, -44, -10.5, thickness=0.1)
    b.slab("water", 150, 194, -64, -34, -12.5, thickness=0.1)
    b.cylinder("water", (56, 0), 3.2, 0.0, 0.6, segments=24)
    # Lanterns along the promenade, the plaza, the street and the garden.
    lamps = [(x, y, 0.0) for x in range(12, 44, 8) for y in (-4.6, 4.6)]
    lamps += [(56 + 12.8 * math.cos(math.radians(a)), 12.8 * math.sin(math.radians(a)), 0.0) for a in range(0, 360, 45)]
    lamps += [(x, -43.3, -8.0) for x in range(62, 150, 10)]
    lamps += [(205 + 13 * math.cos(math.radians(a)), 13 * math.sin(math.radians(a)), GARDEN_Z) for a in range(0, 360, 60)]
    for x, y, z in lamps:
        b.cylinder("brass", (x, y), 0.12, z, z + 3.2, segments=8)
        b.box("lantern", (x, y, z + 3.5), (0.5, 0.5, 0.6))
    # Market awnings over the counters.
    for x in range(64, 148, 12):
        b.box("awning", (x + 3, -36.0, -4.6), (4.6, 2.6, 0.15))
    # Garden: shrubs in the planters and on the terraces, the pergola ring.
    for cx, cy, z in ((68, 44, 0.6), (68, 52, 0.6), (155, 52, 0.6), (165, 52, 0.6), (83, 28.8, 3.6),
                      (106, 28.8, 6.6), (196, 6, GARDEN_Z), (214, -6, GARDEN_Z), (205, 11, GARDEN_Z)):
        b.cylinder("garden", (cx, cy), 1.3, z, z + 1.8, segments=10)
        b.cylinder("garden", (cx, cy), 0.8, z + 1.8, z + 2.6, segments=10)
    b.annulus("brass", GARDEN, 15.6, 16.4, 14.4, 0.4, segments=64)
    b.annulus("glass", GARDEN, 9.0, 15.6, 14.3, 0.1, segments=64)
    # The Sun Tower's bands and crown, the lookout's top.
    cx, cy = SPIRAL_CENTRE
    for z in range(25, 62, 9):
        b.annulus("brass", (cx, cy), 10.0, 10.6, float(z), 0.6, segments=48)
    b.cylinder("glass", (cx, cy), 7.0, 62.0, 70.0, segments=32)
    b.cylinder("brass", (cx, cy), 7.6, 70.0, 71.0, segments=32)
    b.cylinder("brass", (cx, cy), 1.0, 71.0, 92.0, segments=8)
    b.cylinder("glass", (205, 36), 4.0, 21.3, 25.0, segments=16)
    b.cylinder("brass", (205, 36), 4.6, 25.0, 25.5, segments=16)
    # Sail masts.
    for _, x0, x1, y0, y1, z in SAILS:
        b.cylinder("brass", ((x0 + x1) / 2, (y0 + y1) / 2), 0.25, 0.0, z - 0.4, segments=8)
    # Shopfronts: glass between brass pillars on the walls along the promenade and the canal street.
    for x in range(-10, 54, 6):
        b.box("glass", (x + 3, -13.85, 1.9), (5.2, 0.3, 3.2))
        b.box("brass", (x, -13.8, 3.0), (0.5, 0.4, 6.0))
    for x in range(70, 194, 6):
        b.box("glass", (x + 3, -34.15, -6.1), (5.2, 0.3, 3.2))
        b.box("brass", (x, -34.2, -5.0), (0.5, 0.4, 6.0))
    for x in range(-6, 54, 12):  # planters along the top of the wall
        b.box("garden", (x + 3, -16.0, 6.5), (8.0, 2.5, 1.0))

    # Window bands on the central block, and towers on it.
    for z in range(4, 44, 6):
        b.box("glass", (135, -14.1, z + 1.0), (118, 0.3, 1.6))
        b.box("glass", (135, 14.1, z + 1.0), (118, 0.3, 1.6))
        b.box("glass", (73.9, 0, z + 1.0), (0.3, 24, 1.6))
    b.box("brass", (135, 0, 45.3), (124, 30, 0.6))
    for (x, y, r, top) in ((100, 0, 9, 84), (140, -3, 11, 100), (172, 4, 7, 78)):
        tower(b, x, y, r, 45.0, top)


def skyline(b: Builder):
    """The far sea and the towers rising from it all around: only to look at, and the first thing to
    leave out if a level runs out of room."""
    b.grid("water", -150, 370, -150, 190, -40.0, step=40.0)
    skyline = [(-70, -40, 9, 62), (-86, 6, 12, 88), (-66, 44, 8, 54), (-30, 104, 10, 70), (40, 118, 13, 96),
               (110, 112, 9, 66), (170, 120, 12, 90), (236, 104, 8, 58), (286, 50, 11, 82), (296, -6, 9, 64),
               (282, -64, 12, 92), (226, -124, 9, 60), (150, -132, 13, 98), (76, -128, 9, 64), (6, -110, 11, 76),
               (-52, -96, 8, 52)]
    for x, y, r, top in skyline:
        tower(b, x, y, r, -40.0, top)


def tower(b: Builder, x, y, r, z0, top, segments=16):
    """A porcelain tower: a wide base, a setback upper part with a garden at the step, thin glass
    bands, a glass crown and a brass cap."""
    step = z0 + (top - z0) * 0.62
    b.cylinder("porcelain", (x, y), r, z0, step, segments=segments)
    b.cylinder("porcelain", (x, y), r * 0.72, step, top, segments=segments)
    b.annulus("garden", (x, y), r * 0.72, r - 0.2, step + 0.5, 0.5, segments=segments)
    z = z0 + 10
    while z < top - 4:
        radius = r if z < step else r * 0.72
        b.annulus("glass", (x, y), radius, radius + 0.15, z + 1.0, 1.0, segments=segments)
        z += 9
    b.cylinder("glass", (x, y), r * 0.55, top, top + 5, segments=segments)
    b.cylinder("brass", (x, y), r * 0.6, top + 5, top + 5.5, segments=segments)


def platinum_bolt(b: Builder):
    """The prize: a hex bolt about 0.9 units long, standing on its axis (z), its middle at 0."""
    for i in range(6):  # the hex head
        a0, a1 = math.radians(60 * i + 30), math.radians(60 * i + 90)
        p = [(0.36 * math.cos(a0), 0.36 * math.sin(a0)), (0.36 * math.cos(a1), 0.36 * math.sin(a1))]
        b.polygon("platinum", [(p[0][0], p[0][1], 0.2), (p[1][0], p[1][1], 0.2), (p[1][0], p[1][1], 0.45),
                               (p[0][0], p[0][1], 0.45)])
    hexagon = [(0.36 * math.cos(math.radians(60 * i + 30)), 0.36 * math.sin(math.radians(60 * i + 30))) for i in range(6)]
    b.polygon("platinum", [(x, y, 0.45) for x, y in hexagon])
    b.polygon("platinum", [(x, y, 0.2) for x, y in hexagon][::-1])
    b.cylinder("platinum", (0, 0), 0.17, -0.45, 0.2, segments=16)
    for k in range(6):
        b.annulus("platinum", (0, 0), 0.17, 0.215, -0.38 + 0.1 * k, 0.04, segments=16)


def hover_car(b: Builder):
    """A small hover car, its middle at 0, facing +x."""
    b.box("porcelain", (0, 0, 0), (3.2, 1.7, 0.7))
    b.box("glass", (-0.2, 0, 0.6), (1.6, 1.4, 0.5))
    b.box("brass", (0, 0, -0.2), (3.4, 1.8, 0.12))
    for y in (-0.9, 0.9):
        b.cylinder("metal_dark", (-1.3, y), 0.3, -0.5, -0.1, segments=10)
        b.cylinder("lantern", (-1.3, y), 0.18, -0.6, -0.5, segments=10)
