# Original 3D assets — Underhive market

Four low-poly baked game meshes authored specifically for the Uley prototype, in Blender 4.3: armoured Munitorum cargo container, ribbed pressure generator, stocked market kiosk, and sculpted reliquary with hollow skull eye sockets. Each has geometry for rivets, panels, edge bevels, cables, reliefs and metal patina. Materials use baked per-vertex weathering with an independent emissive material. No external models or media used.

- Author: this project's artwork pipeline, with original source in build.py. May be used and modified as part of this game's codebase; no additional third-party assets or attribution requirements.
- Regenerate: `blender -b -t 2 -P mmo/client/models/build.py`.
- Assets are compact JSON with base64-encoded indexed triangle mesh buffers (16-bit quantized positions/indices, normalized 8-bit normals and per-vertex colors). They do not require a separate GLTF loader or network dependency.
- Meshes are scaled to the shared world props' bounds; all player collision stays defined by world.json. The wall reliefs decorate existing gateway pillars.
