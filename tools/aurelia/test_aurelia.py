# SPDX-License-Identifier: GPL-3.0-or-later
"""Tests of Aurelia's blockout: the files are well formed and up to date, both routes can be
walked and jumped, every object stands on a floor, and the material catalog is one OpenRAC takes.

    python3 -m unittest discover -s tools/aurelia -p 'test_*.py'
"""
from __future__ import annotations

import json
import math
import struct
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))

import build_aurelia  # noqa: E402
import layout  # noqa: E402
import textures  # noqa: E402
from geometry import Builder  # noqa: E402

MAX_GAP = 2.5  # units across a jump
MAX_UP = 0.8  # units up a jump
MAX_RAMP = 25.0  # degrees

# OpenRAC's Material Studio fields (port/materials/schema.cpp): name -> (kind, minimum, maximum).
FIELDS = {
    "type": ("text", ("lit", "glass-lit", "lit-fur", "lit-wet-fur", "foliage", "original")),
    "shading": ("text", ("standard", "foliage", "water")),
    "surface.tint": ("colour", 0, 1), "surface.diffuse_scale": ("number", 0, 1),
    "surface.roughness": ("number", 0.04, 1), "surface.reflectivity": ("number", 0, 1),
    "surface.metallic": ("number", 0, 1), "reflection.strength": ("number", 0, 4),
    "reflection.tint": ("colour", 0, 1), "reflection.opacity": ("number", 0, 1),
    "glass.transmission": ("number", 0, 1), "glass.tint": ("colour", 0, 1),
    "emission.runtime_intensity": ("number", 0, math.inf), "emission.bake_intensity": ("number", 0, math.inf),
    "emission.use_base_texture": ("boolean",), "foliage.transmission": ("number", 0, 1),
    "foliage.thickness": ("number", 0, 4), "foliage.normal_bend": ("number", 0, 1),
}


def read_glb(path: Path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<3I", data)
    assert (magic, version, length) == (0x46546C67, 2, len(data)), path
    size, kind = struct.unpack_from("<I4s", data, 12)
    assert kind == b"JSON" and size % 4 == 0
    doc = json.loads(data[20:20 + size])
    bsize, kind = struct.unpack_from("<I4s", data, 20 + size)
    assert kind == b"BIN\0" and bsize == len(data) - 28 - size
    return doc, data[28 + size:]


def accessor(doc, binary, index):
    a = doc["accessors"][index]
    view = doc["bufferViews"][a["bufferView"]]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    dtype = np.float32 if a["componentType"] == 5126 else np.uint16
    raw = binary[view["byteOffset"]:view["byteOffset"] + view["byteLength"]]
    return np.frombuffer(raw, dtype=dtype).reshape(a["count"], width)


def rect_gap(a, b):
    """The distance across, between two rectangles (x0, x1, y0, y1)."""
    dx = max(0.0, max(a[0], b[0]) - min(a[1], b[1]))
    dy = max(0.0, max(a[2], b[2]) - min(a[3], b[3]))
    return math.hypot(dx, dy)


def floor_under(triangles: np.ndarray, x: float, y: float, z: float):
    """The highest floor at or below z + 1 under (x, y), and that triangle's facing (its corners
    counter-clockwise, as the game reads collision): a ray straight down through the triangles."""
    origin = np.array([x, y, z + 1.0])
    direction = np.array([0.0, 0.0, -1.0])
    v0, v1, v2 = triangles[:, 0], triangles[:, 1], triangles[:, 2]
    e1, e2 = v1 - v0, v2 - v0
    p = np.cross(direction, e2)
    det = np.einsum("ij,ij->i", e1, p)
    ok = np.abs(det) > 1e-9
    inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
    t_vec = origin - v0
    u = np.einsum("ij,ij->i", t_vec, p) * inv
    q = np.cross(t_vec, e1)
    v = (q @ direction) * inv
    t = np.einsum("ij,ij->i", e2, q) * inv
    hit = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t >= 0)
    if not hit.any():
        return None, None
    nearest = np.nonzero(hit)[0][np.argmin(t[hit])]
    normal = np.cross(e1[nearest], e2[nearest])
    return float(origin[2] - t[nearest]), normal / np.linalg.norm(normal)


def segment_blocked(triangles: np.ndarray, p, q) -> bool:
    """Whether the straight line from p to q passes through any of the triangles."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    d = q - p
    v0, v1, v2 = triangles[:, 0], triangles[:, 1], triangles[:, 2]
    e1, e2 = v1 - v0, v2 - v0
    h = np.cross(d, e2)
    det = np.einsum("ij,ij->i", e1, h)
    ok = np.abs(det) > 1e-9
    inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
    sv = p - v0
    u = np.einsum("ij,ij->i", sv, h) * inv
    qv = np.cross(sv, e1)
    v = (qv @ d) * inv
    t = np.einsum("ij,ij->i", e2, qv) * inv
    return bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < 1 - 1e-6)).any())


def closest(rect, point):
    """The point of an axis-aligned rectangle (x0, x1, y0, y1) nearest to point (x, y)."""
    x0, x1, y0, y1 = rect
    return (min(max(point[0], x0), x1), min(max(point[1], y0), y1))


def city_triangles() -> np.ndarray:
    b = Builder()
    layout.city(b)
    return np.array([t for _, t, _ in b.triangles()])


class Files(unittest.TestCase):
    def test_models_read_back(self):
        for path in sorted((ROOT / "aurelia" / "models").glob("*.glb")):
            with self.subTest(model=path.name):
                doc, binary = read_glb(path)
                for image in doc["images"]:
                    view = doc["bufferViews"][image["bufferView"]]
                    self.assertEqual(binary[view["byteOffset"]:view["byteOffset"] + 8], b"\x89PNG\r\n\x1a\n")
                for mesh in doc["meshes"]:
                    for prim in mesh["primitives"]:
                        pos = accessor(doc, binary, prim["attributes"]["POSITION"])
                        idx = accessor(doc, binary, prim["indices"])
                        col = accessor(doc, binary, prim["attributes"]["COLOR_0"])
                        self.assertEqual(prim["mode"], 4)
                        self.assertEqual(len(idx) % 3, 0)
                        self.assertLess(int(idx.max()), len(pos))
                        self.assertTrue(np.isfinite(pos).all())
                        self.assertTrue(((col >= 0) & (col <= 1)).all())
                        a = doc["accessors"][prim["attributes"]["POSITION"]]
                        np.testing.assert_allclose(a["min"], pos.min(axis=0), atol=1e-4)
                        np.testing.assert_allclose(a["max"], pos.max(axis=0), atol=1e-4)

    def test_files_are_up_to_date(self):
        """The committed files are what the generator makes now from the committed pictures: JSON
        the same, models the same but for the last bits of a coordinate."""
        with tempfile.TemporaryDirectory() as tmp:
            build_aurelia.build(Path(tmp), source=ROOT)
            made = sorted(p.relative_to(tmp) for p in Path(tmp).rglob("*") if p.is_file())
            self.assertTrue(made)
            for rel in made:
                with self.subTest(file=str(rel)):
                    committed = ROOT / rel
                    self.assertTrue(committed.is_file(), f"{rel} is not in the repository: run build_aurelia.py")
                    if rel.suffix == ".glb":
                        same_model(self, committed, Path(tmp) / rel)
                    else:
                        self.assertEqual(committed.read_bytes(), (Path(tmp) / rel).read_bytes(),
                                         f"{rel} is out of date: run tools/aurelia/build_aurelia.py")

    def test_pictures_match_their_generator(self):
        """The committed pictures are what textures.py makes, within two levels of 255 a channel."""
        for name, maker in textures.MAKERS.items():
            with self.subTest(picture=name):
                committed = textures.read(ROOT / "aurelia" / "textures" / "source" / f"{name}.png").astype(int)
                self.assertLessEqual(int(np.abs(committed - textures.rgba8(maker()).astype(int)).max()), 2)


def same_model(test, a_path: Path, b_path: Path):
    a_doc, a_bin = read_glb(a_path)
    b_doc, b_bin = read_glb(b_path)

    def shape(doc):
        doc = json.loads(json.dumps(doc))
        for accessor_ in doc["accessors"]:
            accessor_.pop("min", None)
            accessor_.pop("max", None)
        return doc

    test.assertEqual(shape(a_doc), shape(b_doc), f"{a_path.name}: out of date, run build_aurelia.py")
    for i, a in enumerate(a_doc["accessors"]):
        x, y = accessor(a_doc, a_bin, i), accessor(b_doc, b_bin, i)
        np.testing.assert_allclose(x, y, atol=1e-4, err_msg=f"{a_path.name}: accessor {i} is out of date")
    for image in a_doc["images"]:
        view = a_doc["bufferViews"][image["bufferView"]]
        test.assertEqual(a_bin[view["byteOffset"]:view["byteOffset"] + view["byteLength"]],
                         b_bin[view["byteOffset"]:view["byteOffset"] + view["byteLength"]])


class Routes(unittest.TestCase):
    def check_jumps(self, jumps):
        for (name_a, *a), (name_b, *b) in zip(jumps, jumps[1:]):
            with self.subTest(jump=f"{name_a} to {name_b}"):
                self.assertLessEqual(rect_gap(a[:4], b[:4]), MAX_GAP)
                self.assertLessEqual(b[4] - a[4], MAX_UP)

    def test_skyway_jumps(self):
        self.check_jumps(layout.SKYWAY_JUMPS)

    def test_undercity_jumps(self):
        self.check_jumps(layout.UNDERCITY_JUMPS)

    def test_jumps_are_clear(self):
        """Nothing stands in the way of a jump: the line between two neighbouring floors, a little
        above them, crosses no wall."""
        tris = city_triangles()
        for jumps in (layout.SKYWAY_JUMPS, layout.UNDERCITY_JUMPS):
            for (name_a, *a), (name_b, *b) in zip(jumps, jumps[1:]):
                with self.subTest(jump=f"{name_a} to {name_b}"):
                    ca = ((a[0] + a[1]) / 2, (a[2] + a[3]) / 2)
                    cb = ((b[0] + b[1]) / 2, (b[2] + b[3]) / 2)
                    pa, pb = closest(a[:4], cb), closest(b[:4], ca)
                    for lift in (0.6, 1.2, 1.8):
                        start = (pa[0], pa[1], a[4] + lift)
                        end = (pb[0], pb[1], b[4] + lift)
                        self.assertFalse(segment_blocked(tris, start, end), f"blocked {lift} above the floor")

    def test_the_way_back_is_clear(self):
        """From under the garden's north-west gap, along the courtyard to the plaza and the pad."""
        tris = city_triangles()
        walk = [(322.0, 17.0), (300.0, 17.0), (66.0, 17.0), (62.0, 10.0), (40.0, 0.0), (6.0, -2.0)]
        for (x0, y0), (x1, y1) in zip(walk, walk[1:]):
            with self.subTest(leg=((x0, y0), (x1, y1))):
                for lift in (0.6, 1.2):
                    self.assertFalse(segment_blocked(tris, (x0, y0, lift), (x1, y1, lift)))

    def test_ramps_are_walkable(self):
        for name, start, end, width in layout.RAMPS:
            with self.subTest(ramp=name):
                run = math.dist(start[:2], end[:2])
                self.assertLessEqual(math.degrees(math.atan2(abs(end[2] - start[2]), run)), MAX_RAMP)

    def test_spiral(self):
        s = layout.SPIRAL
        mid = (s["inner"] + s["outer"]) / 2
        length = math.radians(abs(s["sweep"])) * mid
        self.assertLessEqual(math.degrees(math.atan2(s["z1"] - s["z0"], length)), 10.0)
        for g0, g1 in s["gaps"]:
            with self.subTest(gap=(g0, g1)):
                a, b = layout.spiral_point(g0), layout.spiral_point(g1)
                self.assertLessEqual(math.dist(a[:2], b[:2]), MAX_GAP)
                self.assertLessEqual(b[2] - a[2], MAX_UP)
        start = layout.spiral_point(0.0)
        ramp_end = next(r for r in layout.RAMPS if r[0] == "to the Sun Tower")[2]
        self.assertLess(math.dist(start, ramp_end), 0.6)
        end = layout.spiral_point(abs(s["sweep"]))
        _, x0, x1, y0, y1, z = layout.LANDING
        self.assertTrue(x0 <= end[0] <= x1 and abs(end[1] - y1) < 0.6 and abs(end[2] - z) < 0.01)

    def test_objects_stand_on_floors(self):
        b = Builder()
        layout.city(b)
        tris = np.array([t for _, t, _ in b.triangles()])
        p = build_aurelia.placements()
        spots = [("start", p["ratchet_start"]["position"])]
        spots += [(f"bolt crate {i}", c["position"]) for i, c in enumerate(p["bolt_crates"])]
        spots += [(f"ammo crate {i}", c["position"]) for i, c in enumerate(p["ammo_crates"])]
        spots += [(f"{e['role']} enemy {i}", e["position"]) for i, e in enumerate(p["enemies"]) if e["role"] != "flying"]
        for name, (x, y, z) in spots:
            with self.subTest(spot=name):
                floor, normal = floor_under(tris, x, y, z)
                self.assertIsNotNone(floor, f"{name}: no floor under it")
                self.assertLess(abs(floor - z), 0.35, f"{name}: the floor is at {floor}")
                self.assertGreater(normal[2], 0.5, f"{name}: its floor faces down, so the game would not stand on it")
        x, y, z = p["platinum_bolt"]["position"]
        floor, normal = floor_under(tris, x, y, z)
        self.assertAlmostEqual(floor, layout.GARDEN_Z + 1.0, places=3)
        self.assertGreater(normal[2], 0.5)

    def test_routes_walk_on_floors_facing_up(self):
        """Along both routes, every step is on a floor that faces up: the game's collision is
        one-sided, so a floor wound the wrong way would let Ratchet fall through."""
        b = Builder()
        layout.city(b)
        tris = np.array([t for _, t, _ in b.triangles()])
        steps = [(x, y, z) for _, x0, x1, y0, y1, z in layout.SKYWAY_JUMPS + layout.UNDERCITY_JUMPS
                 for x, y in (((x0 + x1) / 2, (y0 + y1) / 2),)]
        steps += [tuple((np.array(s) + np.array(e)) / 2) for _, s, e, _ in layout.RAMPS]
        steps += [layout.spiral_point(a) for a in range(5, 540, 20)
                  if not any(g0 - 1 <= a <= g1 + 1 for g0, g1 in layout.SPIRAL["gaps"])]
        for x, y, z in steps:
            with self.subTest(step=(round(x, 1), round(y, 1), round(z, 1))):
                floor, normal = floor_under(tris, x, y, z + 0.5)
                self.assertIsNotNone(floor)
                self.assertLess(abs(floor - z), 0.6)
                self.assertGreater(normal[2], 0.5)


class Look(unittest.TestCase):
    def test_catalogs(self):
        folders = sorted((ROOT / "aurelia-look" / "assets").glob("level_*"))
        self.assertEqual(len(folders), 19)
        texts = {f.name: (f / "material-overrides.json").read_text() for f in folders}
        self.assertEqual(len(set(texts.values())), 1, "every level has the same catalog")
        catalog = json.loads(next(iter(texts.values())))
        self.assertEqual(catalog["version"], 1)
        made = {name: textures.identity(textures.read(ROOT / "aurelia" / "textures" / "source" / f"{name}.png"))
                for name in textures.MAKERS}
        for rule in catalog["overrides"]:
            with self.subTest(rule=rule["id"]):
                self.assertIn(rule["material"], catalog["presets"])
                self.assertIn(rule["match"]["texture_rgba_sha256"], made.values())
        for name, preset in catalog["presets"].items():
            for key, value in flatten(preset):
                with self.subTest(preset=name, field=key):
                    self.assertIn(key, FIELDS)
                    kind = FIELDS[key]
                    if kind[0] == "text":
                        self.assertIn(value, kind[1])
                    elif kind[0] == "number":
                        self.assertTrue(kind[1] <= value <= kind[2])
                    elif kind[0] == "colour":
                        self.assertTrue(len(value) == 3 and all(kind[1] <= c <= kind[2] for c in value))
                    else:
                        self.assertIsInstance(value, bool)


def flatten(preset, prefix=""):
    for key, value in preset.items():
        if isinstance(value, dict):
            yield from flatten(value, f"{prefix}{key}.")
        else:
            yield f"{prefix}{key}", value


if __name__ == "__main__":
    unittest.main()
