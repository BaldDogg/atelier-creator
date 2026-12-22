#!/usr/bin/env python3
"""Rebuild the offline demo assets. Requires Python 3.10+ and Pillow.

Only CC0 graphical data is read from MakeHuman; no MakeHuman program code is
copied or imported. Vertex numbering is retained for targets and asset fitting.
"""

import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
import urllib.request
import zipfile

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "src"
REVISION = "a8bc2d54ff0ac92e78ff71431b1023eda42bf482"
SOURCES = {
    "makehuman.tgz": (
        f"https://codeload.github.com/makehumancommunity/makehuman/tar.gz/{REVISION}",
        "f3b7c08a02a0780db1ca06e1a39e32aa375b469371f89c6d735c84e07ba4c33c",
    ),
    "system-assets.zip": (
        "https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip",
        "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107",
    ),
    "three.tgz": (
        "https://registry.npmjs.org/three/-/three-0.188.0.tgz",
        "6a831e501974e52888e996ef7f02dd6e4d964e469717f3171249a14049d8b8d9",
    ),
}


def source(cache, name):
    url, expected = SOURCES[name]
    path = cache / name
    if not path.exists():
        partial = path.with_suffix(".partial")
        print("Downloading", url, flush=True)
        urllib.request.urlretrieve(url, partial)
        partial.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Checksum mismatch: {path}; remove it and retry")
    return path


def obj(text, body_only=False):
    vertices, uvs, faces = [], [], []
    group = ""
    for line in text.splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == "v":
            vertices.append([float(v) for v in fields[1:4]])
        elif fields[0] == "vt":
            uvs.append([float(v) for v in fields[1:3]])
        elif fields[0] == "g":
            group = fields[1]
        elif fields[0] == "f" and (not body_only or group == "body"):
            face = [tuple(int(v) - 1 for v in f.split("/")[:2]) for f in fields[1:]]
            for i in range(1, len(face) - 1):
                faces.extend((face[0], face[i], face[i + 1]))
    # Split UV seams without losing the original MakeHuman vertex identity.
    lookup, refs, texcoords, indices = {}, [], [], []
    for pair in faces:
        if pair not in lookup:
            lookup[pair] = len(refs)
            refs.append(pair[0])
            texcoords.extend(uvs[pair[1]])
        indices.append(lookup[pair])
    return {"vertices": vertices, "refs": refs, "uv": texcoords, "indices": indices}


def fitting(text):
    rows, scales = [], {}
    in_vertices = False
    for line in text.splitlines():
        f = line.split()
        if not f or f[0].startswith("#"):
            continue
        if f[0] in ("x_scale", "y_scale", "z_scale"):
            scales[f[0][0]] = [int(f[1]), int(f[2]), float(f[3])]
        elif f[0] == "verts":
            in_vertices = True
        elif in_vertices and f[0].isdigit():
            if len(f) == 1:
                rows.append([int(f[0])] * 3 + [1, 0, 0, 0, 0, 0])
            elif len(f) == 9:
                rows.append([int(v) for v in f[:3]] + [float(v) for v in f[3:]])
            else:
                break
        elif in_vertices and rows and f[0] not in ("material",):
            break
    return {"rows": rows, "scales": scales}


def hidden_vertices(text):
    if "\ndelete_verts" not in text:
        return []
    tokens = re.findall(r"\d+|-", text.split("\ndelete_verts", 1)[1])
    result, i = set(), 0
    while i < len(tokens):
        start = int(tokens[i])
        if i + 2 < len(tokens) and tokens[i + 1] == "-":
            result.update(range(start, int(tokens[i + 2]) + 1))
            i += 3
        else:
            result.add(start)
            i += 1
    return sorted(result)


def fitted_vertices(fit, body):
    scales = [abs(body[r[0]][i] - body[r[1]][i]) / r[2]
              for i, axis in enumerate("xyz") for r in [fit["scales"][axis]]]
    return [[sum(body[row[k]][axis] * row[k + 3] for k in range(3)) + row[6 + axis] * scales[axis]
             for axis in range(3)] for row in fit["rows"]]


def mesh_components(mesh):
    parents = list(range(len(mesh["vertices"])))

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for i in range(0, len(mesh["indices"]), 3):
        ids = [mesh["refs"][j] for j in mesh["indices"][i:i + 3]]
        for vertex in ids[1:]:
            parents[root(vertex)] = root(ids[0])
    groups = {}
    for vertex in set(mesh["refs"]):
        groups.setdefault(root(vertex), []).append(vertex)
    return [root(i) for i in range(len(parents))], groups


def clothing_parts(mesh, fit, body, hidden):
    """Separate the authored disconnected top and bottom, retaining UVs/fitting."""
    coords = fitted_vertices(fit, body)
    components, groups = mesh_components(mesh)
    assert len(groups) == 2, "Expected disconnected upper and lower garments"
    ordered = sorted(groups, key=lambda r: sum(coords[i][1] for i in groups[r]) / len(groups[r]), reverse=True)
    result = []
    for part, component in zip(("top", "bottom"), ordered):
        selected = [i for i in range(0, len(mesh["indices"]), 3)
                    if components[mesh["refs"][mesh["indices"][i]]] == component]
        refs, uv, indices, lookup = [], [], [], {}
        for face in selected:
            for old in mesh["indices"][face:face + 3]:
                if old not in lookup:
                    lookup[old] = len(refs)
                    refs.append(mesh["refs"][old])
                    uv.extend(mesh["uv"][old * 2:old * 2 + 2])
                indices.append(lookup[old])
        boundary = (min if part == "top" else max)(coords[i][1] for i in groups[component])
        mask = [i for i in hidden if (body[i][1] >= boundary if part == "top" else body[i][1] <= boundary)]
        result.append({"refs": refs, "uv": uv, "indices": indices, "fit": fit, "bodyMask": mask})
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache/character-atelier-sources")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    assets, vendor = ROOT / "assets", ROOT / "vendor"
    assets.mkdir(exist_ok=True)
    vendor.mkdir(exist_ok=True)
    mh = tarfile.open(source(args.cache, "makehuman.tgz"))
    system = zipfile.ZipFile(source(args.cache, "system-assets.zip"))
    three = tarfile.open(source(args.cache, "three.tgz"))

    def read_mh(path):
        return mh.extractfile(f"makehuman-{REVISION}/{path}").read()

    def data(path):
        return read_mh("makehuman/data/" + path).decode("utf-8")

    def target(path):
        result = {}
        for line in data("targets/" + path + ".target").splitlines():
            f = line.split()
            if len(f) == 4 and f[0].isdigit():
                result[int(f[0])] = [float(v) for v in f[1:]]
        return result

    def combined(paths):
        result = {}
        for path in paths:
            for vertex, delta in target(path).items():
                old = result.setdefault(vertex, [0, 0, 0])
                for axis in range(3):
                    old[axis] += delta[axis]
        return [v for vertex, delta in sorted(result.items()) for v in [vertex, *delta]]

    body = obj(data("3dobjs/base.obj"), body_only=True)
    for i, delta in target("macrodetails/caucasian-female-young").items():
        body["vertices"][i] = [a + b for a, b in zip(body["vertices"][i], delta)]

    def pair(folder, stem, minus="decr", plus="incr"):
        return ([f"{folder}/{stem}-{minus}"], [f"{folder}/{stem}-{plus}"])

    def bilateral(folder, stem, minus="decr", plus="incr"):
        return ([f"{folder}/{side}-{stem}-{minus}" for side in ("l", "r")],
                [f"{folder}/{side}-{stem}-{plus}" for side in ("l", "r")])

    morphs = {
        "shoulders": pair("measure", "measure-shoulder-dist"),
        "waist": pair("measure", "measure-waist-circ"),
        "hips": pair("hip", "hip-scale-horiz"),
        "headWidth": pair("head", "head-scale-horiz"),
        "headHeight": pair("head", "head-scale-vert"),
        "jaw": pair("chin", "chin-width"),
        "chin": pair("chin", "chin-height"),
        "cheeks": bilateral("cheek", "cheek-bones"),
        "eyeSize": bilateral("eyes", "eye-scale"),
        "eyeDistance": bilateral("eyes", "eye-trans", "in", "out"),
        "eyeTilt": bilateral("eyes", "eye-corner1", "down", "up"),
        "noseWidth": pair("nose", "nose-scale-horiz"),
        "noseLength": pair("nose", "nose-scale-vert"),
        "mouthWidth": pair("mouth", "mouth-scale-horiz"),
        "lips": (["mouth/mouth-upperlip-volume-decr", "mouth/mouth-lowerlip-volume-decr"],
                 ["mouth/mouth-upperlip-volume-incr", "mouth/mouth-lowerlip-volume-incr"]),
        "headDepth": pair("head", "head-scale-depth"),
        "headOffset": pair("head", "head-trans", "backward", "forward"),
        "headFat": pair("head", "head-fat"),
        "foreheadSlope": pair("forehead", "forehead-trans", "backward", "forward"),
        "foreheadHeight": pair("forehead", "forehead-scale-vert"),
        "cheekHollow": bilateral("cheek", "cheek-inner"),
        "chinProjection": pair("chin", "chin-prominent"),
        "jawForward": pair("chin", "chin-prognathism"),
        "eyeHeight": bilateral("eyes", "eye-trans", "down", "up"),
        "browHeight": pair("eyebrows", "eyebrows-trans", "down", "up"),
        "browTilt": pair("eyebrows", "eyebrows-angle", "down", "up"),
        "noseDepth": pair("nose", "nose-scale-depth"),
        "noseHeight": pair("nose", "nose-trans", "down", "up"),
        "noseBridge": pair("nose", "nose-hump"),
        "nostrilWidth": pair("nose", "nose-nostrils-width"),
        "noseTip": pair("nose", "nose-point", "down", "up"),
        "mouthHeight": pair("mouth", "mouth-trans", "down", "up"),
        "mouthDepth": pair("mouth", "mouth-trans", "backward", "forward"),
        "upperLip": pair("mouth", "mouth-upperlip-volume"),
        "lowerLip": pair("mouth", "mouth-lowerlip-volume"),
        "smile": pair("mouth", "mouth-angles", "down", "up"),
        "earSize": bilateral("ears", "ear-scale"),
        "earAngle": bilateral("ears", "ear-rot", "backward", "forward"),
        "earPoint": bilateral("ears", "ear-shape", "round", "pointed"),
        "arms": (["measure/measure-upperarm-length-decr", "measure/measure-lowerarm-length-decr"],
                 ["measure/measure-upperarm-length-incr", "measure/measure-lowerarm-length-incr"]),
        "legs": (["armslegs/upperlegs-height-decr", "armslegs/lowerlegs-height-decr"],
                 ["armslegs/upperlegs-height-incr", "armslegs/lowerlegs-height-incr"]),
        "chest": (["breast/female-young-averagemuscle-averageweight-mincup-averagefirmness"],
                  ["breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness"]),
    }
    body["targets"] = {name: [combined(lo), combined(hi)] for name, (lo, hi) in morphs.items()}
    # Use the complete adult-female muscle/weight grid so simultaneous sliders
    # interpolate the authored combinations rather than adding incompatible ends.
    body["macroTargets"] = {}
    for muscle in ("min", "average", "max"):
        for weight in ("min", "average", "max"):
            name = f"{muscle}muscle-{weight}weight"
            body["macroTargets"][name] = combined([f"macrodetails/universal-female-young-{name}"])
    body["source"] = REVISION
    eyes = obj(data("eyes/high-poly/high-poly.obj"))
    eyes["fit"] = fitting(data("eyes/high-poly/high-poly.mhclo"))
    del eyes["vertices"]
    body["eyes"] = eyes
    for name in ("short01", "bob01", "ponytail01", "bob02", "afro01", "short02", "short03", "short04", "braid01", "long01"):
        prefix = f"hair/{name}/{name}"
        mesh = obj(system.read(prefix + ".obj").decode())
        mesh["fit"] = fitting(system.read(prefix + ".mhclo").decode())
        del mesh["vertices"]
        assert len(mesh["fit"]["rows"]) > max(mesh["refs"]), f"Incomplete fitting: {name}"
        write_json(assets / (name + ".json"), mesh)
        diffuse = next(line.split()[1] for line in system.read(prefix + ".mhmat").decode().splitlines() if line.startswith("diffuseTexture "))
        texture(system.read(f"hair/{name}/{diffuse}"), assets / (name + ".webp"), 1024)
        texture(system.read(prefix + ".thumb"), assets / (name + "-preview.webp"), 128)
    for outfit, name in (("casual", "female_casualsuit01"), ("sport", "female_sportsuit01"), ("classic", "female_elegantsuit01")):
        prefix = f"clothes/{name}/{name}"
        description = system.read(prefix + ".mhclo").decode()
        fit = fitting(description)
        mesh = obj(system.read(prefix + ".obj").decode())
        assert len(fit["rows"]) == len(mesh["vertices"]), f"Incomplete fitting: {name}"
        top, bottom = clothing_parts(mesh, fit, body["vertices"], hidden_vertices(description))
        write_json(assets / (outfit + "Top.json"), top)
        write_json(assets / (outfit + "Bottom.json"), bottom)
        texture(system.read(prefix + "_diffuse.png"), assets / (outfit + ".webp"), 1024)
        texture(system.read(prefix + "_normal.png"), assets / (outfit + "-normal.webp"), 1024)
    for asset, name in (("leatherShoes", "shoes01"), ("boots", "shoes02")):
        prefix = f"clothes/{name}/{name}"
        description = system.read(prefix + ".mhclo").decode()
        mesh = obj(system.read(prefix + ".obj").decode())
        mesh["fit"] = fitting(description)
        assert len(mesh["fit"]["rows"]) == len(mesh["vertices"]), f"Incomplete fitting: {name}"
        mesh["bodyMask"] = hidden_vertices(description)
        components, groups = mesh_components(mesh)
        assert len(groups) == 4, f"Expected two shoes and two separate socks: {name}"
        coords = fitted_vertices(mesh["fit"], body["vertices"])
        socks = set(sorted(groups, key=lambda r: sum(coords[i][1] for i in groups[r]) / len(groups[r]))[-2:])
        mesh["withoutSocksIndices"] = [index for i in range(0, len(mesh["indices"]), 3)
                                       if components[mesh["refs"][mesh["indices"][i]]] not in socks
                                       for index in mesh["indices"][i:i + 3]]
        shoe_top = max(coords[mesh["refs"][i]][1] for i in mesh["withoutSocksIndices"])
        mesh["withoutSocksMask"] = [i for i in mesh["bodyMask"] if body["vertices"][i][1] <= shoe_top]
        del mesh["vertices"]
        write_json(assets / (asset + ".json"), mesh)
        texture(system.read(prefix + "_diffuse.png"), assets / (asset + ".webp"), 1024)
    texture(system.read("skins/young_caucasian_female2/young_lightskinned_female_diffuse2.png"), assets / "skin.webp", 2048)
    write_json(assets / "female.json", body)
    texture(system.read("skins/young_caucasian_female_special_suit/young_caucasian_female_special_suit.png"),
            assets / "suit.webp", 2048)
    texture(read_mh("makehuman/data/eyes/materials/brown_eye.png"), assets / "eyes.webp", 512)
    (assets / "LICENSE-CC0.txt").write_bytes(read_mh("LICENSE.ASSETS.md"))
    for filename, member in (
        ("three.module.js", "build/three.module.js"),
        ("three.core.js", "build/three.core.js"),
        ("OrbitControls.js", "examples/jsm/controls/OrbitControls.js"),
        ("RoomEnvironment.js", "examples/jsm/environments/RoomEnvironment.js"),
        ("LICENSE-three.txt", "LICENSE"),
    ):
        (vendor / filename).write_bytes(three.extractfile("package/" + member).read())
    (assets / "sources.json").write_text(json.dumps({
        "makehumanRevision": REVISION, "threeVersion": "0.188.0",
        "archives": {name: {"url": url, "sha256": sha} for name, (url, sha) in SOURCES.items()},
    }, indent=2) + "\n")
    print("Prepared", len(body["refs"]), "render vertices,", len(body["targets"]), "paired morphs")


def write_json(path, value):
    # Round graphical data to micrometre precision after decimetre -> metre conversion.
    def rounded(v):
        if isinstance(v, float):
            return round(v, 5)
        if isinstance(v, list):
            return [rounded(x) for x in v]
        if isinstance(v, dict):
            return {k: rounded(x) for k, x in v.items()}
        return v
    path.write_text(json.dumps(rounded(value), separators=(",", ":")) + "\n")


def texture(contents, path, size):
    image = Image.open(io.BytesIO(contents))
    image.thumbnail((size, size), Image.Resampling.LANCZOS)
    image.save(path, "WEBP", quality=90)


if __name__ == "__main__":
    main()
