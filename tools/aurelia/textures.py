# SPDX-License-Identifier: GPL-3.0-or-later
"""Aurelia's textures, made from numbers: every one tiles. Noise is a sum of sine waves with
whole-number frequencies, so it repeats exactly at the edges.

    python3 tools/aurelia/textures.py     writes aurelia/textures/source/<material>.png and
                                          aurelia/textures/flight_picture.png

The models are built from the written pictures, so they stay the same bytes on every computer
(floating-point sines and PNG compressors differ a little between them).
"""
from __future__ import annotations

import hashlib
import io
import struct

import numpy as np
from PIL import Image

SIZE = 256


def _grid(size=SIZE):
    y, x = np.mgrid[0:size, 0:size] / size
    return x, y


def noise(seed: int, size=SIZE, octaves=((2, 1.0), (4, 0.5), (8, 0.25), (16, 0.125)), waves=6):
    """Tileable noise in about -1..1."""
    rng = np.random.default_rng(seed)
    x, y = _grid(size)
    out = np.zeros((size, size))
    total = 0.0
    for freq, amp in octaves:
        for _ in range(waves):
            fx, fy = rng.integers(-freq, freq + 1, size=2)
            if fx == 0 and fy == 0:
                fx = freq
            out += amp * np.sin(2 * np.pi * (fx * x + fy * y) + rng.uniform(0, 2 * np.pi))
            total += amp
    return out / total * 2.2


def _tiles(cols, rows, size=SIZE, offset_rows=False, line=0.035):
    """Per-pixel (tile id, distance to the nearest grout line in tile units)."""
    x, y = _grid(size)
    row = np.floor(y * rows)
    shift = (row % 2) * 0.5 if offset_rows else 0.0
    u = (x * cols + shift) % cols
    v = y * rows
    col = np.floor(u)
    fu, fv = u - col, v - row
    edge = np.minimum(np.minimum(fu, 1 - fu) / rows * cols, np.minimum(fv, 1 - fv))
    return (row * 1000 + col).astype(np.int64), edge < line


def _per_tile(ids, seed, spread):
    rng = np.random.default_rng(seed)
    table = {}
    out = np.zeros(ids.shape)
    for key in np.unique(ids):
        table[key] = rng.uniform(-spread, spread)
    for key, value in table.items():
        out[ids == key] = value
    return out


def _rgb(base, shade):
    """base colour (3,) times a brightness map, as 0..1 floats (h, w, 3)."""
    return np.clip(np.asarray(base)[None, None, :] * shade[..., None], 0, 1)


def porcelain():
    ids, grout = _tiles(2, 2, line=0.012)
    shade = 1.0 + 0.035 * noise(11) + _per_tile(ids, 12, 0.025)
    img = _rgb((0.94, 0.92, 0.87), shade)
    img[grout] = (0.80, 0.76, 0.69)
    return img


def paving():
    ids, grout = _tiles(4, 8, offset_rows=True, line=0.06)
    shade = 1.0 + 0.08 * noise(21) + _per_tile(ids, 22, 0.07)
    img = _rgb((0.86, 0.74, 0.58), shade)
    img[grout] = (0.55, 0.45, 0.35)
    return img


def brass():
    x, y = _grid()
    streak = noise(31, octaves=((1, 0.4), (32, 0.6)), waves=8)
    brushed = 0.06 * np.sin(2 * np.pi * (64 * y + 0.15 * streak))
    return _rgb((0.80, 0.62, 0.30), 1.0 + brushed + 0.05 * noise(32))


def glass():
    ids, frame = _tiles(2, 2, line=0.03)
    x, y = _grid()
    shade = 0.9 + 0.12 * (1 - y) + 0.03 * noise(41)
    img = _rgb((0.46, 0.76, 0.80), shade)
    img[frame] = (0.76, 0.6, 0.32)
    return img


def garden():
    leaves = noise(51, octaves=((4, 1.0), (16, 0.6), (32, 0.4)), waves=8)
    img = _rgb((0.33, 0.55, 0.24), 1.0 + 0.18 * leaves)
    rng = np.random.default_rng(52)
    x, y = _grid()
    for _ in range(70):  # small flowers, kept whole across the edges
        cx, cy = rng.uniform(0, 1, 2)
        colour = (0.98, 0.95, 0.88) if rng.uniform() < 0.5 else (0.93, 0.55, 0.62)
        dx = np.minimum(abs(x - cx), 1 - abs(x - cx))
        dy = np.minimum(abs(y - cy), 1 - abs(y - cy))
        img[(dx * dx + dy * dy) < (1.6 / SIZE) ** 2] = colour
    return img


def canal():
    ids, grout = _tiles(4, 8, offset_rows=True, line=0.05)
    shade = 1.0 + 0.07 * noise(61) + _per_tile(ids, 62, 0.06)
    img = _rgb((0.47, 0.52, 0.56), shade)
    img[grout] = (0.30, 0.33, 0.36)
    return img


def water():
    x, y = _grid()
    ripple = noise(71, octaves=((3, 1.0), (6, 0.6), (12, 0.3)), waves=7)
    return _rgb((0.16, 0.47, 0.56), 1.0 + 0.14 * ripple)


def solar():
    ids, line = _tiles(4, 4, line=0.04)
    shade = 1.0 + 0.1 * noise(81) + _per_tile(ids, 82, 0.05)
    img = _rgb((0.12, 0.18, 0.34), shade)
    img[line] = (0.82, 0.66, 0.30)
    return img


def awning():
    x, y = _grid()
    stripe = (np.floor(x * 8) % 2) == 0
    img = np.where(stripe[..., None], np.array([0.87, 0.46, 0.36]), np.array([0.96, 0.91, 0.82]))
    return np.clip(img * (1 + 0.03 * noise(91))[..., None], 0, 1)


def lantern():
    x, y = _grid()
    d = np.hypot(np.minimum(x, 1 - x) - 0.5, np.minimum(y, 1 - y) - 0.5)
    glow = 1.0 - 0.25 * np.clip(d / 0.5, 0, 1)
    return _rgb((1.0, 0.86, 0.52), glow)


def platinum():
    x, y = _grid()
    brushed = 0.05 * np.sin(2 * np.pi * (48 * x + 0.2 * noise(101, octaves=((2, 1.0),), waves=4)))
    return _rgb((0.88, 0.89, 0.91), 1.0 + brushed + 0.03 * noise(102))


def metal_dark():
    ids, seam = _tiles(2, 2, line=0.02)
    shade = 1.0 + 0.06 * noise(111) + _per_tile(ids, 112, 0.04)
    img = _rgb((0.29, 0.31, 0.34), shade)
    img[seam] = (0.18, 0.19, 0.21)
    return img


MAKERS = {"porcelain": porcelain, "paving": paving, "brass": brass, "glass": glass, "garden": garden,
          "canal": canal, "water": water, "solar": solar, "awning": awning, "lantern": lantern,
          "platinum": platinum, "metal_dark": metal_dark}


def rgba8(img: np.ndarray) -> np.ndarray:
    """A float image (h, w, 3 or 4) as 8-bit RGBA."""
    if img.shape[2] == 3:
        img = np.concatenate([img, np.ones(img.shape[:2] + (1,))], axis=2)
    return np.round(np.clip(img, 0, 1) * 255).astype(np.uint8)


def png(pixels: np.ndarray) -> bytes:
    """PNG bytes of 8-bit RGBA pixels, the same for the same pixels."""
    out = io.BytesIO()
    Image.fromarray(pixels, "RGBA").save(out, format="PNG", optimize=False, compress_level=9)
    return out.getvalue()


def identity(pixels: np.ndarray) -> str:
    """OpenRAC's texture_rgba_sha256 (port/materials/identity.cpp): SHA-256 of the width and height
    as little-endian 32-bit words, then the RGBA bytes."""
    h, w = pixels.shape[:2]
    return hashlib.sha256(struct.pack("<II", w, h) + pixels.tobytes()).hexdigest()


def flight_picture(size=128) -> np.ndarray:
    """The planet the ship flies to: a warm dusk world with city lights, transparent around it."""
    y, x = (np.mgrid[0:size, 0:size] + 0.5) / size * 2 - 1
    r2 = x * x + y * y
    inside = r2 <= 0.86 ** 2
    z = np.sqrt(np.clip(0.86 ** 2 - r2, 0, None)) / 0.86
    nx, ny = x / 0.86, y / 0.86
    sun = np.clip(-0.75 * nx - 0.35 * ny + 0.55 * z, 0, 1)
    land = noise(131, size=size, octaves=((2, 1.0), (5, 0.5), (11, 0.25)), waves=6)
    day = np.where(land[..., None] > 0.15, np.array([0.93, 0.86, 0.70]), np.array([0.28, 0.56, 0.62]))
    dusk = np.array([0.20, 0.13, 0.30])
    colour = dusk[None, None, :] * (1 - sun[..., None]) + day * sun[..., None]
    rng = np.random.default_rng(132)
    lights = (rng.uniform(0, 1, (size, size)) > 0.985) & (land > 0.15) & (sun < 0.25)
    colour[lights] = (1.0, 0.82, 0.45)
    rim = np.clip((r2 - 0.78 ** 2) / (0.86 ** 2 - 0.78 ** 2), 0, 1) * inside
    colour = colour * (1 - 0.45 * rim[..., None]) + np.array([1.0, 0.75, 0.45]) * 0.45 * rim[..., None] * sun[..., None]
    halo = np.clip(1 - (np.sqrt(r2) - 0.86) / 0.1, 0, 1) * (~inside)
    alpha = np.where(inside, 1.0, 0.55 * halo)
    colour = np.where(inside[..., None], colour, np.array([1.0, 0.78, 0.5]))
    return rgba8(np.concatenate([colour, alpha[..., None]], axis=2))


def write_all(root) -> list:
    """Writes every material's picture and the flight picture under root; returns the paths."""
    from pathlib import Path
    root = Path(root)
    folder = root / "aurelia" / "textures" / "source"
    folder.mkdir(parents=True, exist_ok=True)
    written = []
    for name, maker in MAKERS.items():
        path = folder / f"{name}.png"
        path.write_bytes(png(rgba8(maker())))
        written.append(path)
    path = root / "aurelia" / "textures" / "flight_picture.png"
    path.write_bytes(png(flight_picture()))
    written.append(path)
    return written


def read(path) -> np.ndarray:
    """A PNG's pixels as 8-bit RGBA."""
    return np.asarray(Image.open(path).convert("RGBA"))


if __name__ == "__main__":
    import sys
    from pathlib import Path
    for written in write_all(Path(__file__).resolve().parent.parent.parent):
        print(written)
    sys.exit(0)
