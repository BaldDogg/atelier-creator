# Original 3D assets — Underhive market

Four low-poly baked game meshes authored specifically for the Uley prototype, in Blender 4.3: armoured Munitorum cargo container, ribbed pressure generator, stocked market kiosk, and sculpted reliquary with hollow skull eye sockets. Each has geometry for rivets, panels, edge bevels, cables, reliefs and metal patina. Materials use baked per-vertex weathering with an independent emissive material. No external models or media used.

- Author: this project's artwork pipeline, with original source in build.py. May be used and modified as part of this game's codebase; no additional third-party assets or attribution requirements.
- Regenerate: `blender -b -t 2 -P mmo/client/models/build.py`.
- Assets are compact JSON with base64-encoded indexed triangle mesh buffers (16-bit quantized positions/indices, normalized 8-bit normals and per-vertex colors). They do not require a separate GLTF loader or network dependency.
- Meshes are scaled to the shared world props' bounds; all player collision stays defined by world.json. The wall reliefs decorate existing gateway pillars.

## Vaulted checkpoint landmark kit

The upgraded Mercatus VII and Porta VII gates use three additional original
Blender-baked models: tapered octagonal buttresses with recessed lancet tracery,
a pointed vault built from layered chamfered cast ribs and individually plated
voussoirs, and a vox checkpoint pedestal with sculpted controls, cable runs and
lit screens. These replace simple fallback geometry; the existing ground
collision and quest coordinates do not change. The gate arches are overhead.

Build the procedural seamless surface materials first
(`python3 build_landmark_textures.py`, NumPy and Pillow), then build the meshes
(`blender -b -t 3 -P build_landmarks.py`). Landmark JSON files contain a
gzip-compressed, base64-encoded indexed mesh payload with explicit vertex
normals, linearly tinted colors, and metre-scale UV coordinates. The browser
uses native DecompressionStream; three texture maps are tiled albedo, normal
and roughness maps. All models and surface materials were authored for this
project, with no imported third-party artwork.

Set `LANDMARK_PREVIEW=/tmp/landmarks.png` and run
`blender -b -t 4 -P preview_landmarks.py` to inspect the exact mesh buffers and
material maps in an offline preview. The final in-game view also includes the
existing signs, banners, environment lights, real Aquila models and character
models. `node test.mjs` validates packed meshes, UVs, draw/triangle count,
pier collision bounds and overhead clearance.
