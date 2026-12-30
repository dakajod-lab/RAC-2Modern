# SPDX-License-Identifier: GPL-3.0-or-later
"""Blockout shapes for Aurelia, in the game's axes: x and y across, z up, about a metre a unit.

A Builder collects flat-shaded faces per material. UVs are mapped from world space (planar, by the
face's facing), so textures keep their scale across shapes. Vertex colours are a baked light: a low
warm sun from the west-south-west and a sky from above, as the game multiplies a texture by its
vertex colour (1.0 = the texture as it is).
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np

from glb import Primitive

SUN = np.array([-math.cos(math.radians(25)) * math.cos(math.radians(200)),
                -math.cos(math.radians(25)) * math.sin(math.radians(200)),
                math.sin(math.radians(25))])  # points towards the sun: low, west-south-west
SUN = SUN / np.linalg.norm(SUN)

# Units of the world per repeat of each material's texture.
TILE = {"porcelain": 6.0, "paving": 4.0, "brass": 2.0, "glass": 4.0, "garden": 5.0, "canal": 4.0,
        "water": 8.0, "solar": 3.0, "awning": 2.0, "lantern": 1.0, "platinum": 1.0, "metal_dark": 3.0}


def light(normal: np.ndarray) -> np.ndarray:
    """The baked colour of a face facing normal: sun, sky and a little bounce, warm in the sun."""
    sun = max(0.0, float(normal @ SUN))
    sky = 0.5 + 0.5 * float(normal[2])
    value = 0.52 + 0.16 * sky + 0.34 * sun
    warm = np.array([1.0, 0.95, 0.86]) * sun + np.array([0.94, 0.96, 1.0]) * (1 - sun)
    rgb = np.clip(value * warm, 0.4, 1.0)
    return np.array([rgb[0], rgb[1], rgb[2], 1.0])


@dataclass
class Builder:
    """Faces by material; every face gets its own vertices (flat shading)."""
    faces: dict[str, list] = field(default_factory=dict)

    def polygon(self, material: str, points, flip: bool = False):
        """A planar convex polygon, points in order; its normal follows the right-hand rule."""
        pts = [np.asarray(p, dtype=np.float64) for p in points]
        if flip:
            pts = pts[::-1]
        n = np.zeros(3)
        for i in range(len(pts)):  # Newell's method, robust for any convex polygon
            a, b = pts[i], pts[(i + 1) % len(pts)]
            n += np.array([(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]),
                           (a[0] - b[0]) * (a[1] + b[1])])
        length = np.linalg.norm(n)
        if length < 1e-9:
            return
        n /= length
        self.faces.setdefault(material, []).append((pts, n))

    def quad(self, material, a, b, c, d):
        self.polygon(material, [a, b, c, d])

    # Solids --------------------------------------------------------------------------------------

    def hexahedron(self, material, top, bottom, side_material=None, skip=()):
        """Six faces from a top quad and the bottom quad under it, both counter-clockwise seen
        from above. skip names sides to leave out: 'top', 'bottom', 0..3 (the side after corner i)."""
        side = side_material or material
        if "top" not in skip:
            self.polygon(material, top)
        if "bottom" not in skip:
            self.polygon(side, bottom[::-1])
        for i in range(4):
            if i in skip:
                continue
            j = (i + 1) % 4
            self.polygon(side, [bottom[i], bottom[j], top[j], top[i]])

    def box(self, material, center, size, yaw=0.0, side_material=None, skip=()):
        """A box at center (its middle), size (x, y, z) before turning yaw degrees about z."""
        cx, cy, cz = center
        sx, sy, sz = (s / 2 for s in size)
        c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))

        def corner(dx, dy, dz):
            return (cx + dx * c - dy * s, cy + dx * s + dy * c, cz + dz)

        top = [corner(-sx, -sy, sz), corner(sx, -sy, sz), corner(sx, sy, sz), corner(-sx, sy, sz)]
        bottom = [corner(-sx, -sy, -sz), corner(sx, -sy, -sz), corner(sx, sy, -sz), corner(-sx, sy, -sz)]
        self.hexahedron(material, top, bottom, side_material, skip)

    def slab(self, material, x0, x1, y0, y1, top_z, thickness=1.0, side_material=None, skip=()):
        """An axis-aligned floor: x0..x1, y0..y1, its top at top_z."""
        self.box(material, ((x0 + x1) / 2, (y0 + y1) / 2, top_z - thickness / 2),
                 (x1 - x0, y1 - y0, thickness), side_material=side_material, skip=skip)

    def grid(self, material, x0, x1, y0, y1, z, step):
        """A flat, upward-facing floor of square tiles step units across (no thickness)."""
        xs = np.arange(x0, x1, step)
        ys = np.arange(y0, y1, step)
        for x in xs:
            for y in ys:
                xa, ya = float(x), float(y)
                xb, yb = min(xa + step, x1), min(ya + step, y1)
                self.polygon(material, [(xa, ya, z), (xb, ya, z), (xb, yb, z), (xa, yb, z)])

    def ramp(self, material, start, end, width, thickness=1.0, side_material=None):
        """A sloped walkway whose top runs from start to end (both the middle of its top edge)."""
        start, end = np.asarray(start, float), np.asarray(end, float)
        d = end[:2] - start[:2]
        d /= np.linalg.norm(d)
        left = np.array([-d[1], d[0], 0.0]) * width / 2
        top = [start - left, end - left, end + left, start + left]
        down = np.array([0, 0, thickness])
        bottom = [p - down for p in top]
        self.hexahedron(material, top, bottom, side_material)

    def cylinder(self, material, center, radius, z0, z1, segments=32, side_material=None, caps=(True, True),
                 a0=0.0, a1=360.0):
        """A prism around center (x, y) from z0 to z1; a slice when a0..a1 is less than a turn."""
        cx, cy = center
        full = abs(a1 - a0) >= 360.0 - 1e-6
        angles = [math.radians(a0 + (a1 - a0) * i / segments) for i in range(segments + 1)]
        ring = [(cx + radius * math.cos(a), cy + radius * math.sin(a)) for a in angles]
        side = side_material or material
        for i in range(segments):
            (x0, y0), (x1, y1) = ring[i], ring[i + 1]
            self.polygon(side, [(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)])
        outline = ring[:-1] if full else [(cx, cy)] + ring
        if caps[1]:
            self.polygon(material, [(x, y, z1) for x, y in outline])
        if caps[0]:
            self.polygon(side, [(x, y, z0) for x, y in outline][::-1])
        if not full:  # the two cut faces of a slice
            (sx, sy), (ex, ey) = ring[0], ring[-1]
            self.polygon(side, [(cx, cy, z0), (sx, sy, z0), (sx, sy, z1), (cx, cy, z1)])
            self.polygon(side, [(cx, cy, z0), (cx, cy, z1), (ex, ey, z1), (ex, ey, z0)])

    def annulus(self, material, center, r0, r1, z_top, thickness, a0=0.0, a1=360.0, segments=48,
                side_material=None, z_end=None):
        """A ring (or arc of one) from r0 to r1, its top at z_top; with z_end it climbs to z_end."""
        cx, cy = center
        z_end = z_top if z_end is None else z_end
        for i in range(segments):
            t0, t1 = i / segments, (i + 1) / segments
            b0, b1 = math.radians(a0 + (a1 - a0) * t0), math.radians(a0 + (a1 - a0) * t1)
            za, zb = z_top + (z_end - z_top) * t0, z_top + (z_end - z_top) * t1

            def p(r, b, z):
                return (cx + r * math.cos(b), cy + r * math.sin(b), z)
            top = [p(r0, b0, za), p(r1, b0, za), p(r1, b1, zb), p(r0, b1, zb)]
            if a1 < a0:
                top = top[::-1]
            bottom = [(x, y, z - thickness) for x, y, z in top]
            # Sides 0 and 2 are the cuts between segments: only the ends of the ring show them.
            skip = set()
            if i > 0:
                skip.add(2 if a1 < a0 else 0)
            if i < segments - 1:
                skip.add(0 if a1 < a0 else 2)
            self.hexahedron(material, top, bottom, side_material, skip=skip)

    def railing(self, material, points, height=1.0, width=0.35, z=0.0, gaps=()):
        """A low wall along a polyline at floor height z; gaps are (start, end) distances along it."""
        walked = 0.0
        for a, b in zip(points, points[1:]):
            a, b = np.asarray(a, float), np.asarray(b, float)
            length = float(np.linalg.norm(b - a))
            if length < 1e-6:
                continue
            pieces = [(0.0, length)]
            for g0, g1 in gaps:
                g0, g1 = g0 - walked, g1 - walked
                cut = []
                for s, e in pieces:
                    if g1 <= s or g0 >= e:
                        cut.append((s, e))
                        continue
                    if g0 > s:
                        cut.append((s, g0))
                    if g1 < e:
                        cut.append((g1, e))
                pieces = cut
            d = (b - a) / length
            yaw = math.degrees(math.atan2(d[1], d[0]))
            for s, e in pieces:
                if e - s < 0.2:
                    continue
                mid = a + d * (s + e) / 2
                self.box(material, (mid[0], mid[1], z + height / 2), (e - s, width, height), yaw)
            walked += length

    def slope_railing(self, material, start, end, height=1.0, width=0.35, pieces=10):
        """A low wall along a ramp's edge, from start to end (x, y, z of the floor under it)."""
        start, end = np.asarray(start, float), np.asarray(end, float)
        for i in range(pieces):
            a = start + (end - start) * i / pieces
            b = start + (end - start) * (i + 1) / pieces
            d = b[:2] - a[:2]
            length = float(np.linalg.norm(d))
            yaw = math.degrees(math.atan2(d[1], d[0]))
            mid = (a + b) / 2
            top = max(a[2], b[2]) + height
            bottom = min(a[2], b[2])
            self.box(material, (mid[0], mid[1], (top + bottom) / 2), (length + 0.02, width, top - bottom), yaw)

    def ring_railing(self, material, center, radius, z, a0=0, a1=360, height=1.0, gaps=(), segments=48):
        """A railing on a circle; gaps are angle ranges in degrees."""
        pts = []
        for i in range(segments + 1):
            a = math.radians(a0 + (a1 - a0) * i / segments)
            pts.append((center[0] + radius * math.cos(a), center[1] + radius * math.sin(a)))
        per = 2 * math.pi * radius * abs(a1 - a0) / 360 / segments
        gap_lengths = [((g0 - a0) / (a1 - a0) * segments * per, (g1 - a0) / (a1 - a0) * segments * per)
                       for g0, g1 in gaps]
        self.railing(material, pts, height=height, z=z, gaps=gap_lengths)

    # Output ---------------------------------------------------------------------------------------

    def primitives(self) -> list[Primitive]:
        prims = []
        for material in sorted(self.faces):
            positions, normals, uvs, colours, indices = [], [], [], [], []
            scale = TILE.get(material, 4.0)
            for pts, n in self.faces[material]:
                base = len(positions)
                if abs(n[2]) > 0.7:  # floors and ceilings: map x and y
                    t = np.array([1.0, 0.0, 0.0])
                    b = np.array([0.0, 1.0, 0.0])
                else:  # walls: along the wall, and up
                    t = np.cross(np.array([0.0, 0.0, 1.0]), n)
                    t /= np.linalg.norm(t)
                    b = np.array([0.0, 0.0, 1.0])
                colour = light(n)
                for p in pts:
                    positions.append(p)
                    normals.append(n)
                    uvs.append((float(p @ t) / scale, -float(p @ b) / scale))
                    colours.append(colour)
                for i in range(1, len(pts) - 1):
                    indices += [base, base + i, base + i + 1]
            prims.append(Primitive(material, np.array(positions, np.float32), np.array(normals, np.float32),
                                   np.array(uvs, np.float32), np.array(colours, np.float32),
                                   np.array(indices, np.int64)))
        return prims

    def triangles(self):
        """Every triangle as (material, 3x3 points, normal), for previews and checks."""
        for material, faces in self.faces.items():
            for pts, n in faces:
                for i in range(1, len(pts) - 1):
                    yield material, np.array([pts[0], pts[i], pts[i + 1]]), n
