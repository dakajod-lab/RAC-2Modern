# SPDX-License-Identifier: GPL-3.0-or-later
"""A small glTF 2.0 binary (.glb) writer: triangle meshes, embedded PNG textures, vertex colours.

Positions are written as given. Aurelia's models are in the game's axes (x and y across, z up, about
a metre a unit), as OpenRAC's extractor writes the game's own models (its extractor/gltf.py).

Every primitive has POSITION, NORMAL, TEXCOORD_0 and COLOR_0 and 16-bit indices: a primitive is
split before 65,536 vertices. With a skeleton, the model is skinned to one joint (joint_000) with
every vertex on it, and gets the skeleton's animations, as OpenRAC's skins need (a model drawn on a
moby class's logic: the editor's openrac/tools/skins.py). The output is the same bytes for the same
input.
"""
from __future__ import annotations

import json
import struct
from dataclasses import dataclass, field

import numpy as np

ARRAY_BUFFER = 34962
ELEMENT_ARRAY_BUFFER = 34963
FLOAT = 5126
UNSIGNED_SHORT = 5123
MAX_VERTICES = 65535


@dataclass
class Material:
    name: str
    png: bytes
    double_sided: bool = True
    alpha_mode: str = "OPAQUE"


@dataclass
class Primitive:
    material: str
    positions: np.ndarray  # (n, 3) float32
    normals: np.ndarray  # (n, 3) float32
    uvs: np.ndarray  # (n, 2) float32
    colours: np.ndarray  # (n, 4) float32, 1.0 = the texture as it is
    indices: np.ndarray  # (m,) int, triangles


@dataclass
class Mesh:
    name: str
    primitives: list[Primitive] = field(default_factory=list)


def _split(p: Primitive) -> list[Primitive]:
    """Pieces of at most MAX_VERTICES vertices, by whole triangles."""
    if len(p.positions) <= MAX_VERTICES:
        return [p]
    pieces = []
    tris = p.indices.reshape(-1, 3)
    start = 0
    while start < len(tris):
        used: dict[int, int] = {}
        end = start
        while end < len(tris):
            new = [v for v in tris[end] if v not in used]
            if len(used) + len(set(new)) > MAX_VERTICES:
                break
            for v in tris[end]:
                used.setdefault(int(v), len(used))
            end += 1
        order = np.array(sorted(used, key=used.get), dtype=np.int64)
        remap = np.vectorize(used.get)(tris[start:end]).reshape(-1)
        pieces.append(Primitive(p.material, p.positions[order], p.normals[order], p.uvs[order],
                                p.colours[order], remap))
        start = end
    return pieces


class _Buffer:
    def __init__(self):
        self.data = bytearray()
        self.views: list[dict] = []
        self.accessors: list[dict] = []

    def view(self, payload: bytes, target: int | None) -> int:
        while len(self.data) % 4:
            self.data.append(0)
        entry = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(payload)}
        if target is not None:
            entry["target"] = target
        self.data += payload
        self.views.append(entry)
        return len(self.views) - 1

    def accessor(self, array: np.ndarray, kind: str, component: int, target: int | None, bounds: bool = False) -> int:
        dtype = np.float32 if component == FLOAT else np.uint16
        payload = np.ascontiguousarray(array, dtype=dtype).tobytes()
        entry = {"bufferView": self.view(payload, target), "componentType": component,
                 "count": int(array.shape[0]), "type": kind}
        if bounds:
            entry["min"] = [round(float(v), 6) for v in array.min(axis=0)]
            entry["max"] = [round(float(v), 6) for v in array.max(axis=0)]
        self.accessors.append(entry)
        return len(self.accessors) - 1


@dataclass
class Animation:
    """The joint's translation over time, looped by the game."""
    name: str
    times: list[float]
    translations: list[tuple[float, float, float]]


def write(path, meshes: list[Mesh], materials: list[Material], generator: str = "RAC-2Modern tools/aurelia",
          animations: list[Animation] | None = None) -> bytes:
    """Writes the .glb and returns its bytes; with animations, the model is skinned to one joint."""
    buffer = _Buffer()
    material_index = {m.name: i for i, m in enumerate(materials)}
    gltf: dict = {"asset": {"version": "2.0", "generator": generator}, "scene": 0,
                  "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [],
                  "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987,
                                                                "wrapS": 10497, "wrapT": 10497}]}
    for i, m in enumerate(materials):
        image = buffer.view(m.png, None)
        gltf["images"].append({"name": m.name, "bufferView": image, "mimeType": "image/png"})
        gltf["textures"].append({"sampler": 0, "source": i})
        gltf["materials"].append({"name": m.name, "doubleSided": m.double_sided, "alphaMode": m.alpha_mode,
                                  "pbrMetallicRoughness": {"baseColorTexture": {"index": i},
                                                           "metallicFactor": 0.0, "roughnessFactor": 1.0}})
    for mesh in meshes:
        prims = []
        for p in mesh.primitives:
            if len(p.indices) == 0:
                continue
            for piece in _split(p):
                attrs = {
                    "POSITION": buffer.accessor(piece.positions, "VEC3", FLOAT, ARRAY_BUFFER, bounds=True),
                    "NORMAL": buffer.accessor(piece.normals, "VEC3", FLOAT, ARRAY_BUFFER),
                    "TEXCOORD_0": buffer.accessor(piece.uvs, "VEC2", FLOAT, ARRAY_BUFFER),
                    "COLOR_0": buffer.accessor(piece.colours, "VEC4", FLOAT, ARRAY_BUFFER),
                }
                if animations:
                    count = len(piece.positions)
                    attrs["JOINTS_0"] = buffer.accessor(np.zeros((count, 4)), "VEC4", UNSIGNED_SHORT, ARRAY_BUFFER)
                    weights = np.zeros((count, 4))
                    weights[:, 0] = 1.0
                    attrs["WEIGHTS_0"] = buffer.accessor(weights, "VEC4", FLOAT, ARRAY_BUFFER)
                index = buffer.accessor(piece.indices.reshape(-1, 1), "SCALAR", UNSIGNED_SHORT, ELEMENT_ARRAY_BUFFER)
                gltf["accessors"] = buffer.accessors
                prims.append({"attributes": attrs, "indices": index, "material": material_index[piece.material],
                              "mode": 4})
        if not prims:
            continue
        gltf["meshes"].append({"name": mesh.name, "primitives": prims})
        gltf["nodes"].append({"name": mesh.name, "mesh": len(gltf["meshes"]) - 1})
        gltf["scenes"][0]["nodes"].append(len(gltf["nodes"]) - 1)
    if animations:
        joint = len(gltf["nodes"])
        gltf["nodes"].append({"name": "joint_000"})
        gltf["scenes"][0]["nodes"].append(joint)
        for node in gltf["nodes"][:joint]:
            node["skin"] = 0
        bind = buffer.accessor(np.eye(4).reshape(1, 16), "MAT4", FLOAT, None)
        gltf["skins"] = [{"name": "Skeleton", "joints": [joint], "inverseBindMatrices": bind, "skeleton": joint}]
        gltf["animations"] = []
        for animation in animations:
            times = buffer.accessor(np.array(animation.times).reshape(-1, 1), "SCALAR", FLOAT, None, bounds=True)
            values = buffer.accessor(np.array(animation.translations), "VEC3", FLOAT, None)
            gltf["animations"].append({"name": animation.name,
                                       "samplers": [{"input": times, "output": values, "interpolation": "LINEAR"}],
                                       "channels": [{"sampler": 0, "target": {"node": joint, "path": "translation"}}]})
    gltf["accessors"] = buffer.accessors
    gltf["bufferViews"] = buffer.views
    while len(buffer.data) % 4:
        buffer.data.append(0)
    gltf["buffers"] = [{"byteLength": len(buffer.data)}]
    text = json.dumps(gltf, separators=(",", ":"), sort_keys=True).encode("utf-8")
    text += b" " * ((4 - len(text) % 4) % 4)
    blob = bytes(buffer.data)
    out = (struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(blob))
           + struct.pack("<I4s", len(text), b"JSON") + text
           + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    if path is not None:
        with open(path, "wb") as f:
            f.write(out)
    return out
