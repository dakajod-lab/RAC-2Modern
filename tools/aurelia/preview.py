#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Pictures of Aurelia's blockout, drawn here with a small z-buffer: no game, no engine.

    python3 tools/aurelia/preview.py [--out docs/images]

aurelia-overview.png  the city from the south, in the evening light
aurelia-plaza.png     from the landing pad, at Ratchet's height
aurelia-roofs.png     from behind the east landing, over the first roofs to jump
aurelia-harbour.png   from above the quay, over the warehouse roofs
aurelia-map.png       from above: both routes (gold high, green low), enemies (red; a ring flies),
                      bolt crates (amber), ammo crates (blue), the start (white) and the bolt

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


def top_down(tris, cols, x0=-20, x1=362, y0=-100, y1=156, scale=3.0, ceiling=50):
    w, h = int((x1 - x0) * scale), int((y1 - y0) * scale)
    sx = (tris[..., 0] - x0) * scale
    sy = (y1 - tris[..., 1]) * scale
    keep = tris[..., 2].max(axis=1) < ceiling  # leave out the tall towers, so the routes show
    image = np.ones((h, w, 3)) * np.array([0.16, 0.36, 0.44])
    zbuf = np.full((h, w), -1e9)
    rasterize(np.stack([sx, sy], axis=-1)[keep], tris[..., 2][keep], cols[keep], image, zbuf)
    return image, (x0, y1, scale)


def to_png(image, path):
    Image.fromarray(np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), "RGB").save(path, optimize=True)


def centre(jump):
    _, x0, x1, y0, y1, _ = jump
    return ((x0 + x1) / 2, (y0 + y1) / 2)


def routes():
    """Both routes as lines across the map, from the layout's own jumps, ramps and spiral."""
    sky = [(5, -3), (40, 0), (62, 12), (66, 24), (76, 24), (90, 24), (98, 24), (115.5, 30), (115.5, 40)]
    sky += [layout.spiral_point(a)[:2] for a in range(0, int(abs(layout.SPIRAL["sweep"])) + 1, 15)]
    sky += [centre(j) for j in layout.SKYWAY_JUMPS]
    sky += [layout.LOOKOUT, (layout.LOOKOUT[0], 18), (layout.BOLT[0], layout.BOLT[1] + 4)]
    low = [(5, -3), (40, 0), (56, -10), (62, -14), (62, -34), (75, -39), (148, -39)]
    low += [centre(j) for j in layout.UNDERCITY_JUMPS[1:]]
    low += [(312, -53), (312, -37), (317, -34), (333, -34), (337, -30), (336, -16), (331, -4)]
    return sky, low


def route_map(tris, cols, path):
    import build_aurelia
    image, (x0, y1, scale) = top_down(tris, cols)
    pil = Image.fromarray(np.round(np.clip(image, 0, 1) * 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(pil)

    def px(x, y):
        return ((x - x0) * scale, (y1 - y) * scale)

    sky, low = routes()
    draw.line([px(*p) for p in sky], fill=(239, 159, 39), width=4)
    draw.line([px(*p) for p in low], fill=(29, 158, 117), width=4)
    places = build_aurelia.placements()

    def square(x, y, colour, r=5):
        cx, cy = px(x, y)
        draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=colour, outline=(40, 30, 20), width=1)

    for crate in places["bolt_crates"]:
        square(*crate["position"][:2], (216, 160, 70))
    for crate in places["ammo_crates"]:
        square(*crate["position"][:2], (70, 170, 200))
    for enemy in places["enemies"]:
        cx, cy = px(*enemy["position"][:2])
        if enemy["role"] == "flying":
            draw.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], outline=(226, 75, 74), width=3)
        else:
            draw.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(226, 75, 74), outline=(80, 20, 20), width=1)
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
    views = {
        "aurelia-overview.png": dict(eye=(120, -250, 300), target=(180, 25, 0), fov=52),
        "aurelia-plaza.png": dict(eye=(6, -2, 1.6), target=(56, 0, 4), fov=70),
        "aurelia-roofs.png": dict(eye=(146, 20, 33.0), target=(166, 88, 24), fov=62),
        "aurelia-harbour.png": dict(eye=(186, -40, 6.0), target=(240, -70, -6.0), fov=62),
    }
    for name, view in views.items():
        to_png(perspective(tris, cols, **view), args.out / name)
        print(args.out / name)
    route_map(tris, cols, args.out / "aurelia-map.png")
    print(args.out / "aurelia-map.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
