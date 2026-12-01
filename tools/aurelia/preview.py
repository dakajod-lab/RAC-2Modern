#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Pictures of Aurelia's blockout, drawn here with a small z-buffer: no game, no engine.

    python3 tools/aurelia/preview.py [--out docs/images]

aurelia-overview.png  the city from the south-west, in the evening light
aurelia-plaza.png     from the landing pad, at Ratchet's height
aurelia-map.png       from above, with both routes, the start and the bolt

Each material is drawn in its texture's average colour times the baked light of its face, as the
classic renderer would show the blockout; the modern look is OpenRAC's to draw.
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import layout  # noqa: E402
import textures  # noqa: E402
from geometry import Builder, light  # noqa: E402

SKY_TOP = np.array([0.36, 0.42, 0.62])
SKY_LOW = np.array([0.98, 0.78, 0.52])


def scene():
    b = Builder()
    layout.city(b)
    layout.decor(b)
    layout.skyline(b)
    base = {name: textures.rgba8(maker())[..., :3].reshape(-1, 3).mean(axis=0) / 255
            for name, maker in textures.MAKERS.items()}
    tris, cols = [], []
    for material, tri, n in b.triangles():
        tris.append(tri)
        lit = light(n)[:3]
        if material in ("lantern",):
            lit = np.ones(3) * 1.15
        cols.append(np.clip(base[material] * lit * 1.08, 0, 1))
    return np.array(tris), np.array(cols)


def sky(w, h, horizon=0.55):
    t = np.clip(np.linspace(0, 1, h) / horizon, 0, 1)[:, None]
    rows = SKY_TOP * (1 - t) + SKY_LOW * t
    return np.repeat(rows[:, None, :], w, axis=1)


def rasterize(screen, depth, colours, image, zbuf):
    """screen: (n, 3, 2) pixels; depth: (n, 3), nearer is larger; draws into image and zbuf."""
    h, w = zbuf.shape
    for (a, b, c), (da, db, dc), col in zip(screen, depth, colours):
        x0, x1 = int(max(0, math.floor(min(a[0], b[0], c[0])))), int(min(w - 1, math.ceil(max(a[0], b[0], c[0]))))
        y0, y1 = int(max(0, math.floor(min(a[1], b[1], c[1])))), int(min(h - 1, math.ceil(max(a[1], b[1], c[1]))))
        if x0 > x1 or y0 > y1:
            continue
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1] + 0.5
        w0 = ((b[0] - xs) * (c[1] - ys) - (b[1] - ys) * (c[0] - xs)) / area
        w1 = ((c[0] - xs) * (a[1] - ys) - (c[1] - ys) * (a[0] - xs)) / area
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not inside.any():
            continue
        d = w0 * da + w1 * db + w2 * dc
        region = zbuf[y0:y1 + 1, x0:x1 + 1]
        nearer = inside & (d > region)
        region[nearer] = d[nearer]
        image[y0:y1 + 1, x0:x1 + 1][nearer] = col


def clip_near(cam, near=0.5):
    """Triangles in camera space (n, 3, 3) cut at z = near; returns triangles and their source index."""
    out, source = [], []
    front = cam[..., 2] > near
    whole = front.all(axis=1)
    out.extend(cam[whole])
    source.extend(np.nonzero(whole)[0])
    for i in np.nonzero(front.any(axis=1) & ~whole)[0]:
        poly = []
        tri = cam[i]
        for j in range(3):
            a, b = tri[j], tri[(j + 1) % 3]
            if a[2] > near:
                poly.append(a)
            if (a[2] > near) != (b[2] > near):
                t = (near - a[2]) / (b[2] - a[2])
                poly.append(a + (b - a) * t)
        for k in range(1, len(poly) - 1):
            out.append(np.array([poly[0], poly[k], poly[k + 1]]))
            source.append(i)
    return np.array(out), np.array(source)


def perspective(tris, cols, eye, target, size=(1280, 720), fov=50.0, fog=900.0):
    w, h = size
    eye, target = np.asarray(eye, float), np.asarray(target, float)
    f = target - eye
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    rel = tris - eye
    cam, source = clip_near(np.stack([rel @ r, rel @ u, rel @ f], axis=-1))
    focal = (h / 2) / math.tan(math.radians(fov) / 2)
    sx = w / 2 + cam[..., 0] / cam[..., 2] * focal
    sy = h / 2 - cam[..., 1] / cam[..., 2] * focal
    dist = np.linalg.norm(cam, axis=2).mean(axis=1)
    k = 1 - np.exp(-dist / fog)
    haze = SKY_LOW * 0.85 + SKY_TOP * 0.15
    colours = cols[source] * (1 - k[:, None]) + haze * k[:, None]
    image = sky(w, h)
    zbuf = np.zeros((h, w))
    rasterize(np.stack([sx, sy], axis=-1), 1.0 / cam[..., 2], colours, image, zbuf)
    return image


def top_down(tris, cols, x0=-20, x1=232, y0=-74, y1=68, scale=4.0):
    w, h = int((x1 - x0) * scale), int((y1 - y0) * scale)
    sx = (tris[..., 0] - x0) * scale
    sy = (y1 - tris[..., 1]) * scale
    keep = (tris[..., 2].max(axis=1) < 40)  # leave out tower tops, so the routes show
    image = np.ones((h, w, 3)) * np.array([0.16, 0.36, 0.44])
    zbuf = np.full((h, w), -1e9)
    rasterize(np.stack([sx, sy], axis=-1)[keep], tris[..., 2][keep], cols[keep], image, zbuf)
    return image, (x0, y1, scale)


def to_png(image, path):
    Image.fromarray(np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), "RGB").save(path, optimize=True)


def route_map(tris, cols, path):
    image, (x0, y1, scale) = top_down(tris, cols)
    pil = Image.fromarray(np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(pil)

    def px(x, y):
        return ((x - x0) * scale, (y1 - y) * scale)

    sky_route = [(5, -3), (40, 0), (62, 12), (66, 24), (76, 24), (90, 24), (98, 24), (115.5, 30), (115.5, 40)]
    sky_route += [layout.spiral_point(s)[:2] for s in range(0, 541, 15)]
    sky_route += [(143, 36), (152, 36), (158.5, 33), (165, 36), (171.5, 39), (178, 36), (192, 36), (205, 36),
                  (205, 18), (205, 4)]
    low_route = [(5, -3), (40, 0), (56, -10), (62, -14), (62, -34), (75, -39), (150, -39), (154, -39),
                 (160.5, -42), (167, -38.5), (173.5, -41.5), (182, -45), (187, -53), (187, -37), (192, -34),
                 (208, -34), (211, -30), (211, -16), (206, -4)]
    draw.line([px(*p) for p in sky_route], fill=(239, 159, 39), width=5)
    draw.line([px(*p) for p in low_route], fill=(29, 158, 117), width=5)
    for (x, y), colour in (((5, -3), (255, 255, 255)), (layout.BOLT[:2], (230, 232, 240))):
        cx, cy = px(x, y)
        draw.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=colour, outline=(40, 40, 40), width=2)
    pil.save(path, optimize=True)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=HERE.parent.parent / "docs" / "images")
    args = parser.parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)
    tris, cols = scene()
    to_png(perspective(tris, cols, eye=(40, -150, 200), target=(112, 0, 0), fov=50),
           args.out / "aurelia-overview.png")
    to_png(perspective(tris, cols, eye=(6, -2, 1.6), target=(56, 0, 4), fov=70), args.out / "aurelia-plaza.png")
    route_map(tris, cols, args.out / "aurelia-map.png")
    for name in ("aurelia-overview.png", "aurelia-plaza.png", "aurelia-map.png"):
        print(args.out / name)
    return 0


if __name__ == "__main__":
    sys.exit(main())
