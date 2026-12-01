# SPDX-License-Identifier: GPL-3.0-or-later
"""Aurelia's layout: every walkable surface, wall and prop, in the game's axes (x and y across,
z up, about a metre a unit). The origin is the middle of the landing pad, where the template
level's ship lands; the build translates everything onto the template's ship.

Two routes leave the fountain plaza and meet at the Crown Garden, where the platinum bolt is:

- the skyway (north): ramps over garden terraces, two and a half turns of ramp around the Sun
  Tower with three gaps, then across the roof district (seventeen roofs, two beams over streets,
  two hover pads over others), five solar sails, a bridge to the lookout, and a drop from a
  balcony into the garden;
- the undercity (south): a ramp down to the canal market, hover platforms over the dock basin,
  then across the roofs of thirteen harbour warehouses (a plank, two hover pads), down to the pump
  quay and up the pump station to a bridge into the garden.

Ramps are at most 25 degrees, jumps at most 2.5 units across and 0.8 up (checked by
test_aurelia.py). A fall from the skyway lands in the north courtyard, a walk from the terraces;
a fall in the canal, the basin or the harbour has a ramp back up to where that section starts.
Railings keep the player off the outer edges.
"""
from __future__ import annotations

import math

from geometry import Builder

SPIRAL_CENTRE = (128.0, 40.0)
SPIRAL = {"inner": 10.0, "outer": 14.5, "start_angle": 180.0, "sweep": -900.0, "z0": 9.0, "z1": 24.0,
          "gaps": [(150.0, 161.0), (390.0, 401.0), (630.0, 641.0)], "segments": 180}
GARDEN = (330.0, 0.0)
GARDEN_RADIUS = 18.0
GARDEN_Z = 6.0
BOLT = (330.0, 0.0, 7.8)
LOOKOUT = (330.0, 52.0)


def chain(first, steps):
    """Floors that follow each other, from first (name, x0, x1, y0, y1, z) and steps of
    (direction N/S/E/W, gap, length along it, width across, offset across, rise, name).
    Each floor starts gap units past the last one, its middle moved offset across, rise higher."""
    floors = [first]
    for direction, gap, length, width, offset, rise, name in steps:
        _, x0, x1, y0, y1, z = floors[-1]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        if direction == "E":
            nx0, nx1, ny0, ny1 = x1 + gap, x1 + gap + length, cy + offset - width / 2, cy + offset + width / 2
        elif direction == "W":
            nx0, nx1, ny0, ny1 = x0 - gap - length, x0 - gap, cy + offset - width / 2, cy + offset + width / 2
        elif direction == "N":
            nx0, nx1, ny0, ny1 = cx + offset - width / 2, cx + offset + width / 2, y1 + gap, y1 + gap + length
        else:
            nx0, nx1, ny0, ny1 = cx + offset - width / 2, cx + offset + width / 2, y0 - gap - length, y0 - gap
        floors.append((name, nx0, nx1, ny0, ny1, round(z + rise, 3)))
    return floors[1:]


# The jumps of each route, in order: (name, rectangle x0, x1, y0, y1, top z). Checked by the tests:
# each one at most MAX_GAP across from the last and MAX_UP above it.
LANDING = ("east landing", 138.0, 148.0, 32.0, 40.0, 24.0)
_SKY = chain(LANDING, [
    ("E", 2.0, 10, 12, 4, 0.5, "roof 1"), ("N", 2.0, 12, 10, 6, 0.7, "roof 2"), ("N", 2.0, 12, 14, 4, 0.7, "roof 3"),
    ("N", 0.0, 8, 2, 0, 0.0, "beam 1"), ("N", 0.0, 12, 14, 0, 0.0, "roof 4"), ("E", 2.0, 10, 12, 4, -2.4, "roof 5"),
    ("E", 2.0, 10, 12, 6, 0.7, "roof 6"), ("N", 2.0, 12, 10, 2, 0.7, "roof 7"), ("N", 2.5, 3, 3, 0, 0.4, "hover pad 1"),
    ("N", 2.5, 12, 12, 2, 0.5, "roof 8"), ("E", 2.0, 10, 12, -2, 0.7, "roof 9"), ("E", 2.0, 12, 10, -4, -0.7, "roof 10"),
    ("E", 0.0, 8, 2, 0, 0.0, "beam 2"), ("E", 0.0, 12, 12, 0, 0.0, "roof 11"), ("S", 2.0, 12, 10, 2, -0.7, "roof 12"),
    ("S", 2.0, 12, 12, 4, -0.7, "roof 13"), ("E", 2.5, 3, 3, 2, 0.4, "hover pad 2"), ("E", 2.5, 12, 12, -2, 0.5, "roof 14"),
    ("S", 2.0, 12, 12, -2, 0.7, "roof 15"), ("S", 2.0, 12, 12, 2, -0.7, "roof 16"), ("S", 2.0, 10, 12, 0, -0.7, "roof 17"),
    ("E", 2.0, 4.5, 4.5, -2, 0.5, "sail 1"), ("E", 2.0, 4.5, 4.5, -3, 0.7, "sail 2"), ("E", 2.0, 4.5, 4.5, 3, 0.7, "sail 3"),
    ("E", 2.0, 4.5, 4.5, 3, -0.7, "sail 4"), ("E", 2.0, 4.5, 4.5, -3, -0.7, "sail 5"),
    ("E", 2.0, 18, 4, -3, -0.4, "sky bridge"),
])
ROOFS = [f for f in _SKY if not f[0].startswith(("sail", "sky bridge"))]
SAILS = [f for f in _SKY if f[0].startswith("sail")]
BRIDGE = _SKY[-1]
STREET_END = ("street", 56.0, 150.0, -44.0, -34.0, -8.0)
DOCKS = [("dock 1", 152.0, 156.0, -41.0, -37.0, -8.0), ("dock 2", 158.5, 162.5, -44.0, -40.0, -7.6),
         ("dock 3", 165.0, 169.0, -40.5, -36.5, -8.0), ("dock 4", 171.5, 175.5, -43.5, -39.5, -7.6)]
QUAY = ("quay", 178.0, 192.0, -54.0, -34.0, -8.0)
WAREHOUSES = chain(QUAY, [
    ("E", 2.0, 10, 12, -2, 0.5, "warehouse 1"), ("E", 2.0, 10, 12, -6, 0.7, "warehouse 2"),
    ("S", 2.0, 12, 10, 0, 0.7, "warehouse 3"), ("S", 0.0, 6, 2, 0, 0.0, "plank 1"), ("S", 0.0, 10, 12, 0, 0.0, "warehouse 4"),
    ("E", 2.0, 10, 10, 2, 0.7, "warehouse 5"), ("E", 2.5, 3, 3, 0, 0.4, "hover pad 3"),
    ("E", 2.5, 12, 12, 2, 0.5, "warehouse 6"), ("N", 2.0, 10, 12, 2, 0.7, "warehouse 7"),
    ("N", 2.0, 10, 12, 4, -0.7, "warehouse 8"), ("E", 2.0, 12, 12, 2, 0.7, "warehouse 9"),
    ("S", 2.0, 10, 12, 0, -0.7, "warehouse 10"), ("S", 2.0, 10, 12, 2, 0.7, "warehouse 11"),
    ("E", 2.5, 3, 3, 0, 0.4, "hover pad 4"), ("E", 2.5, 12, 12, -2, 0.5, "warehouse 12"),
    ("N", 2.0, 15, 16, 8, 0.7, "warehouse 13"),
])
PUMP_QUAY = ("pump quay", 296.0, 319.0, -54.0, -34.0, -8.0)
SKYWAY_JUMPS = [LANDING] + _SKY
UNDERCITY_JUMPS = [STREET_END] + DOCKS + [QUAY] + WAREHOUSES + [PUMP_QUAY]

# Ramps: (name, start, end, width). Checked by the tests: at most 25 degrees.
RAMPS = [
    ("to terrace 1", (66.0, 24.0, 0.0), (76.0, 24.0, 3.0), 6.0),
    ("to terrace 2", (90.0, 24.0, 3.0), (98.0, 24.0, 6.0), 6.0),
    ("to the Sun Tower", (115.5, 30.0, 6.0), (115.5, 40.0, 9.0), 5.0),
    ("down to the balcony", (330.0, 46.5, BRIDGE[5]), (330.0, 18.0, 15.0), 5.0),
    ("down to the canal", (62.0, -14.0, 0.0), (62.0, -34.0, -8.0), 12.0),
    ("canal steps west", (86.0, -46.0, -12.0), (95.0, -46.0, -8.0), 4.0),
    ("canal steps east", (126.0, -46.0, -12.0), (135.0, -46.0, -8.0), 4.0),
    ("basin back up", (153.0, -62.0, -14.0), (153.0, -48.0, -8.0), 4.0),
    ("harbour back up", (206.0, -37.0, -14.0), (192.0, -37.0, -8.0), 4.0),
    ("pump station 1", (312.0, -53.0, -8.0), (312.0, -37.0, -1.0), 6.0),
    ("pump station 2", (317.0, -34.0, -1.0), (333.0, -34.0, 6.0), 6.0),
]


def floor(name):
    """A route floor by name: its middle (x, y) and its top z."""
    for f in SKYWAY_JUMPS + UNDERCITY_JUMPS:
        if f[0] == name:
            return ((f[1] + f[2]) / 2, (f[3] + f[4]) / 2, f[5])
    raise KeyError(name)


# Low houses in the courtyard, with garden roofs: below the roofs the route jumps (no way up from
# them), and clear of the boulevard back to the plaza. (x0, x1, y0, y1, height)
HOUSES = [(166, 186, 20, 32, 10.0), (196, 214, 22, 36, 12.0), (222, 240, 20, 32, 8.0), (282, 300, 22, 36, 11.0),
          (180, 200, 46, 62, 9.0), (206, 230, 60, 84, 12.0), (280, 300, 70, 92, 10.0), (290, 318, 110, 140, 12.0),
          (120, 146, 64, 82, 9.0), (110, 140, 120, 146, 11.0), (74, 100, 70, 100, 8.0), (148, 180, 112, 146, 10.0),
          (205, 232, 138, 148, 9.0)]


def building(b: Builder, x0, x1, y0, y1, roof, base=0.0, roof_material="paving", walls="porcelain"):
    """A block from base up to a flat roof the player can walk on."""
    b.slab(roof_material, x0, x1, y0, y1, roof, thickness=roof - base, side_material=walls)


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

    # The north courtyard: under the skyway, and the way back from the garden.
    b.slab("paving", 58, 352, 14, 150, 0.0, thickness=14, side_material="porcelain")
    b.railing("porcelain", [(58, 14), (58, 150), (352, 150), (352, 20)], z=0.0)
    for x0, x1, y0, y1 in ((64, 72, 40, 58), (90, 110, 120, 128), (250, 270, 136, 144), (270, 290, 120, 128),
                           (304, 322, 90, 98)):
        b.slab("garden", x0, x1, y0, y1, 0.6, thickness=0.6, side_material="porcelain")  # planters
    building(b, 76, 90, 18, 30, 3.0)  # terrace 1
    building(b, 98, 118, 18, 30, 6.0)  # terrace 2
    b.slab("garden", 78, 88, 28, 29.6, 3.6, thickness=0.6)
    b.slab("garden", 100, 112, 28, 29.6, 6.6, thickness=0.6)

    # The Sun Tower and the ramp around it.
    b.cylinder("porcelain", SPIRAL_CENTRE, SPIRAL["inner"], 0.0, 62.0, segments=48)
    spiral(b)
    b.slab("paving", *LANDING[1:5], LANDING[5], thickness=1.0, side_material="brass")

    # The roof district: buildings from the courtyard up to their roofs, a beam, a hover pad.
    for name, x0, x1, y0, y1, z in ROOFS:
        if name.startswith("beam"):
            b.slab("brass", x0, x1, y0, y1, z, thickness=0.5)
        elif name.startswith("hover pad"):
            b.slab("solar", x0, x1, y0, y1, z, thickness=0.4, side_material="brass")
        else:
            building(b, x0, x1, y0, y1, z, roof_material="porcelain")
    for x0, x1, y0, y1, height in HOUSES:
        building(b, x0, x1, y0, y1, height, roof_material="garden")
    for _, x0, x1, y0, y1, z in SAILS:
        b.slab("solar", x0, x1, y0, y1, z, thickness=0.4, side_material="brass")
    b.slab("paving", *BRIDGE[1:5], BRIDGE[5], thickness=0.8, side_material="brass")
    b.railing("glass", [(BRIDGE[1], BRIDGE[3]), (BRIDGE[2] - 2, BRIDGE[3])], z=BRIDGE[5], height=1.1, width=0.2)
    b.railing("glass", [(BRIDGE[1], BRIDGE[4]), (BRIDGE[2] - 2, BRIDGE[4])], z=BRIDGE[5], height=1.1, width=0.2)
    deck = BRIDGE[5]
    b.cylinder("porcelain", LOOKOUT, 6.0, 0.0, deck - 0.8, segments=32)  # the lookout tower
    b.cylinder("paving", LOOKOUT, 6.4, deck - 0.8, deck, segments=32, side_material="brass")
    b.ring_railing("glass", LOOKOUT, 6.1, deck, a0=0, a1=360, height=1.1, gaps=((160, 200), (245, 295)))
    b.annulus("paving", GARDEN, 15.0, 19.0, 15.0, 0.6, a0=60, a1=120, segments=16, side_material="brass")
    b.ring_railing("glass", GARDEN, 18.8, 15.0, a0=60, a1=120, height=1.1, gaps=((81, 99),), segments=12)
    lx = LOOKOUT[0]
    b.slope_railing("glass", (lx - 2.7, 46.0, deck), (lx - 2.7, 18.8, 15.0), pieces=16)
    b.slope_railing("glass", (lx + 2.7, 46.0, deck), (lx + 2.7, 18.8, 15.0), pieces=16)

    # Walls that keep the routes apart: the central block and the south blocks.
    b.slab("porcelain", 74, 321, -14, 14, 45.0, thickness=59, side_material="porcelain")
    b.slab("porcelain", -12, 56, -34, -14, 6.0, thickness=20)
    b.slab("porcelain", 68, 317, -34, -14, 6.0, thickness=20)

    # The canal market, the canal and the dock basin.
    b.slab("paving", *STREET_END[1:5], STREET_END[5], thickness=4.0, side_material="canal")
    b.railing("brass", [(56, -44), (56, -34)], z=-8.0)
    b.slab("canal", 56, 150, -64, -44, -12.0, thickness=2.0)
    b.slab("canal", 56, 192, -70, -64, -6.0, thickness=10.0)
    b.slab("canal", 150, 194, -64, -34, -14.0, thickness=2.0)
    b.slab("canal", 95, 98, -48, -44, -8.0, thickness=4.0)
    b.slab("canal", 135, 138, -48, -44, -8.0, thickness=4.0)
    b.slab("canal", 148, 156, -48, -44, -8.0, thickness=6.0)
    for x in range(64, 148, 12):  # market stall counters along the wall
        b.box("brass", (x + 3, -35.4, -7.45), (4.0, 1.2, 1.1))
    for _, x0, x1, y0, y1, z in DOCKS:
        b.slab("metal_dark", x0, x1, y0, y1, z, thickness=0.8)
    b.slab("canal", *QUAY[1:5], QUAY[5], thickness=6.0)

    # The harbour: its floor, its walls, and the warehouses whose roofs the route crosses.
    b.slab("canal", 192, 345, -90, -34, -14.0, thickness=2.0)
    b.slab("canal", 176, 192, -96, -70, -6.0, thickness=10.0)
    b.slab("canal", 176, 351, -96, -90, -6.0, thickness=10.0)
    b.slab("canal", 345, 351, -90, -34, 6.0, thickness=22.0)
    for name, x0, x1, y0, y1, z in WAREHOUSES:
        if name.startswith("plank"):
            b.slab("brass", x0, x1, y0, y1, z, thickness=0.5)
        elif name.startswith("hover pad"):
            b.slab("solar", x0, x1, y0, y1, z, thickness=0.4, side_material="brass")
        else:
            building(b, x0, x1, y0, y1, z, base=-14.0, roof_material="metal_dark", walls="canal")

    # The pump station and the bridge into the garden.
    b.slab("canal", *PUMP_QUAY[1:5], PUMP_QUAY[5], thickness=6.0)
    b.box("porcelain", (328, -49.5, -3.0), (18, 25, 22))  # the station
    b.slab("canal", 309, 317, -37, -31, -1.0, thickness=13.0)
    b.slab("paving", 333, 341, -37, -24, 6.0, thickness=20.0, side_material="porcelain")
    b.slab("paving", 333, 339, -24, -14, 6.0, thickness=1.0, side_material="brass")
    b.slope_railing("brass", (317, -31.2, -1.0), (333, -31.2, 6.0))
    b.railing("brass", [(333, -31), (333, -24)], z=6.0)
    b.railing("brass", [(341, -37), (341, -24), (339, -24)], z=6.0)
    b.railing("brass", [(333, -24), (333, -15)], z=6.0)
    b.railing("brass", [(339, -24), (339, -16)], z=6.0)

    # Every ramp of both routes.
    for name, start, end, w in RAMPS:
        stone = name.startswith(("canal steps", "basin", "harbour"))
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


def facade(b: Builder, x0, x1, y0, y1, top, base, step=4.0):
    """Window bands around a block, from just above its base to just under its top."""
    z = base + 3.0
    while z < top - 1.5:
        b.box("glass", ((x0 + x1) / 2, y0 - 0.06, z), (x1 - x0 - 1.0, 0.12, 1.2))
        b.box("glass", ((x0 + x1) / 2, y1 + 0.06, z), (x1 - x0 - 1.0, 0.12, 1.2))
        b.box("glass", (x0 - 0.06, (y0 + y1) / 2, z), (0.12, y1 - y0 - 1.0, 1.2))
        b.box("glass", (x1 + 0.06, (y0 + y1) / 2, z), (0.12, y1 - y0 - 1.0, 1.2))
        z += step


def trim(b: Builder, x0, x1, y0, y1, top):
    """A brass band around a roof's edge, just under it, so the edge reads from a jump away."""
    for (cx, cy, sx, sy) in (((x0 + x1) / 2, y0 - 0.1, x1 - x0 + 0.4, 0.2), ((x0 + x1) / 2, y1 + 0.1, x1 - x0 + 0.4, 0.2),
                             (x0 - 0.1, (y0 + y1) / 2, 0.2, y1 - y0), (x1 + 0.1, (y0 + y1) / 2, 0.2, y1 - y0)):
        b.box("brass", (cx, cy, top - 0.2), (sx, sy, 0.36))


def decor(b: Builder):
    """What is only to look at: imported without collision."""
    # Water.
    b.slab("water", 56, 150, -64, -44, -10.5, thickness=0.1)
    b.slab("water", 150, 345, -90, -34, -12.5, thickness=0.1)
    b.cylinder("water", (56, 0), 3.2, 0.0, 0.6, segments=24)
    # Lanterns along the promenade, the plaza, the street, the courtyard's boulevard and the garden.
    lamps = [(x, y, 0.0) for x in range(12, 44, 8) for y in (-4.6, 4.6)]
    lamps += [(56 + 12.8 * math.cos(math.radians(a)), 12.8 * math.sin(math.radians(a)), 0.0) for a in range(0, 360, 45)]
    lamps += [(x, -43.3, -8.0) for x in range(62, 150, 10)]
    lamps += [(x, 16.5, 0.0) for x in range(124, 312, 16)]
    lamps += [(GARDEN[0] + 13 * math.cos(math.radians(a)), GARDEN[1] + 13 * math.sin(math.radians(a)), GARDEN_Z)
              for a in range(0, 360, 60)]
    for x, y, z in lamps:
        b.cylinder("brass", (x, y), 0.12, z, z + 3.2, segments=8)
        b.box("lantern", (x, y, z + 3.5), (0.5, 0.5, 0.6))
    # Market awnings over the counters.
    for x in range(64, 148, 12):
        b.box("awning", (x + 3, -36.0, -4.6), (4.6, 2.6, 0.15))
    # Garden: shrubs in the planters and on the terraces, the pergola ring.
    shrubs = [(68, 44, 0.6), (68, 52, 0.6), (95, 124, 0.6), (105, 124, 0.6), (155, 132, 0.6), (165, 132, 0.6),
              (275, 124, 0.6), (285, 124, 0.6), (305, 94, 0.6), (315, 94, 0.6), (83, 28.8, 3.6), (106, 28.8, 6.6),
              (GARDEN[0] - 9, 6, GARDEN_Z), (GARDEN[0] + 9, -6, GARDEN_Z), (GARDEN[0], 11, GARDEN_Z)]
    for cx, cy, z in shrubs:
        b.cylinder("garden", (cx, cy), 1.3, z, z + 1.8, segments=10)
        b.cylinder("garden", (cx, cy), 0.8, z + 1.8, z + 2.6, segments=10)
    b.annulus("brass", GARDEN, 15.6, 16.4, 14.4, 0.4, segments=64)
    b.annulus("glass", GARDEN, 9.0, 15.6, 14.3, 0.1, segments=64)
    # The Sun Tower's bands and crown, the lookout's top.
    cx, cy = SPIRAL_CENTRE
    for z in range(int(SPIRAL["z1"]) + 4, 62, 8):  # above the top of the ramp
        b.annulus("brass", (cx, cy), 10.0, 10.6, float(z), 0.6, segments=48)
    b.cylinder("glass", (cx, cy), 7.0, 62.0, 70.0, segments=32)
    b.cylinder("brass", (cx, cy), 7.6, 70.0, 71.0, segments=32)
    b.cylinder("brass", (cx, cy), 1.0, 71.0, 92.0, segments=8)
    b.cylinder("glass", LOOKOUT, 4.0, BRIDGE[5] + 0.8, BRIDGE[5] + 4.5, segments=16)
    b.cylinder("brass", LOOKOUT, 4.6, BRIDGE[5] + 4.5, BRIDGE[5] + 5.0, segments=16)
    # Roof district: window bands, a mast on every roof, a glowing ring under each hover pad.
    for name, x0, x1, y0, y1, z in ROOFS:
        if name.startswith("beam"):
            continue
        if name.startswith("hover pad"):
            b.annulus("lantern", ((x0 + x1) / 2, (y0 + y1) / 2), 0.6, 1.2, z - 0.45, 0.1, segments=16)
            continue
        facade(b, x0, x1, y0, y1, z, 0.0)
        trim(b, x0, x1, y0, y1, z)
        b.cylinder("brass", (x1 - 0.8, y1 - 0.8), 0.12, z, z + 4.0, segments=6)
        b.box("lantern", (x1 - 0.8, y1 - 0.8, z + 4.2), (0.35, 0.35, 0.35))
    for x0, x1, y0, y1, height in HOUSES:
        facade(b, x0, x1, y0, y1, height, 0.0)
        trim(b, x0, x1, y0, y1, height)
    for _, x0, x1, y0, y1, z in SAILS:  # sail masts
        b.cylinder("brass", ((x0 + x1) / 2, (y0 + y1) / 2), 0.25, 0.0, z - 0.4, segments=8)
    # Harbour: warehouse doors, cranes, moored boats, the hover pad's ring.
    for name, x0, x1, y0, y1, z in WAREHOUSES:
        if name.startswith("hover pad"):
            b.annulus("lantern", ((x0 + x1) / 2, (y0 + y1) / 2), 0.6, 1.2, z - 0.45, 0.1, segments=16)
        elif not name.startswith("plank"):
            b.box("metal_dark", ((x0 + x1) / 2, y0 - 0.1, -11.0), (4.0, 0.2, 5.0))  # a loading door
    for x, y in ((198, -70), (300, -86), (334, -80)):
        b.box("brass", (x, y, 4.0), (1.0, 1.0, 36.0))  # crane mast
        b.box("brass", (x, y - 6, 22.5), (1.0, 16.0, 1.0))  # its jib
        b.box("metal_dark", (x, y - 13, 18.0), (2.0, 2.0, 2.0))  # its load
    for x, y in ((199, -82), (226, -66), (318, -82), (336, -86)):
        b.box("metal_dark", (x, y, -12.0), (9.0, 3.5, 1.6))
        b.box("porcelain", (x - 1.5, y, -10.6), (3.0, 2.6, 1.2))
    # Shopfronts: glass between brass pillars on the walls along the promenade and the canal street.
    for x in range(-10, 54, 6):
        b.box("glass", (x + 3, -13.85, 1.9), (5.2, 0.3, 3.2))
        b.box("brass", (x, -13.8, 3.0), (0.5, 0.4, 6.0))
    for x in range(70, 314, 6):
        b.box("glass", (x + 3, -34.15, -6.1), (5.2, 0.3, 3.2))
        b.box("brass", (x, -34.2, -5.0), (0.5, 0.4, 6.0))
    for x in range(-6, 54, 12):  # planters along the top of the wall
        b.box("garden", (x + 3, -16.0, 6.5), (8.0, 2.5, 1.0))

    # Window bands on the central block, and towers on it.
    for z in range(4, 44, 6):
        b.box("glass", (197.5, -14.1, z + 1.0), (245, 0.3, 1.6))
        b.box("glass", (197.5, 14.1, z + 1.0), (245, 0.3, 1.6))
        b.box("glass", (73.9, 0, z + 1.0), (0.3, 24, 1.6))
    b.box("brass", (197.5, 0, 45.3), (251, 30, 0.6))
    for (x, y, r, top) in ((100, 0, 9, 84), (150, -3, 11, 100), (200, 4, 8, 80), (250, -2, 10, 94), (295, 3, 7, 76)):
        tower(b, x, y, r, 45.0, top)


def skyline(b: Builder):
    """The far sea and the towers rising from it all around: only to look at, and the first thing to
    leave out if a level runs out of room."""
    b.grid("water", -200, 560, -240, 320, -40.0, step=40.0)
    skyline_towers = [(-90, -50, 9, 62), (-110, 10, 12, 88), (-86, 66, 8, 54), (-40, 150, 10, 70),
                      (40, 196, 13, 96), (130, 210, 9, 66), (220, 200, 12, 90), (310, 186, 8, 58),
                      (400, 140, 11, 82), (436, 60, 9, 64), (440, -30, 12, 92), (400, -120, 9, 60),
                      (320, -170, 13, 98), (230, -180, 9, 64), (140, -170, 11, 76), (50, -150, 8, 52),
                      (-30, -120, 10, 72)]
    for x, y, r, top in skyline_towers:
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
