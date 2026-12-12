# Extracted reusable modules

These ES modules are an audited extraction from `reina-roja` without modifying its files. They have no package dependency and are renderer-neutral. Inject `scene`, `camera`, `domElement`, collision callbacks, and world callbacks from the host application.

## Source map

| Capability | Original source |
| --- | --- |
| Seeds, hash, smooth noise, FBM, climate, terrain elevation | `reina-roja/index.html` lines 997–1117; equivalent high-performance raster baker in `engine-wasm/src/lib.rs` lines 88–230 |
| Isometric LOD constants/projection and materials | `index.html` lines 836–849, 953–983, 1125–1189 |
| First-person mesh sampling/chunks | `index.html` lines 8260–8293 and 8980–9073 |
| Lighting/day cycle | `index.html` lines 10812–10882 |
| Controller, collision resolution, gravity and bob | `index.html` lines 10961–11022 and 11278–11376 |
| Mouse look, pitch/yaw and hand sway | `index.html` lines 12724–12731 |
| Camera bob/FOV | `index.html` lines 12865–12890 |

## Minimal loop

```js
import { createWorldGenerator } from './world_generator.js';
import { createPlayerMechanics } from './player_mechanics.js';

const world = createWorldGenerator({ scene, camera, domElement: canvas, config: { seed: 7391 } });
const player = createPlayerMechanics({
  scene, camera, domElement: canvas,
  getFloor: (x, z) => world.sampleHeight(x / world.config.tileSize, z / world.config.tileSize),
  isSolid: (x, z, radius) => physics.overlapsCapsule(x, z, radius),
});
player.attachInput();

const terrain = world.createHeightfieldChunk(0, 0, 0); // upload typed arrays with your renderer
let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.1); previous = now;
  player.update(dt);
  player.applyCamera(canvas.clientWidth / canvas.clientHeight);
  const lighting = world.sampleDayLighting((now / 1000) / world.config.dayCycleSeconds);
  renderer.render(scene, camera, terrain, lighting);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

## Deliberately excluded / differences

- The modules preserve the original unmounted controller values. Horse movement, equipment blocking, arrows, inventory, armies, UI, buildings, roads, bridges, and state mutations were game-specific and were removed.
- The original collision routine tested game building boxes, generated trees, bridges, and water. Supply `isSolid` and `getFloor` from the new host; `sampleHeight` preserves only the procedural ground, not building pads or bridge decks.
- The source uses custom WebGL2 shaders and canvas palette/raster rendering, not Three.js or a pre-existing material class. `CORE_RAMPS`, `sampleSurfaceMaterial`, and `sampleDayLighting` expose the exact terrain palettes and light constants; the host must map them to its renderer's material/shader API.
- The source's pixel-art isometric chunk baker is supplied separately as Rust/WASM and includes raster stamping/foam/foliage. This extraction provides a scalable 3D typed-array heightfield instead; it does not reproduce that canvas/WASM rasterizer.
- `applyIsometricCamera` describes the original screen-space isometric projection and supports a compatible injected camera, but it cannot conjure a framework-specific orthographic camera. Configure camera orientation/projection in the host renderer.
- No "Epic Terrain" features were invented. The retained sampler already combines warped multi-octave continents, ridges, canyons, rivers, climate biomes, deserts, glaciers, and a 22-unit elevation ceiling. Increase scale/elevation only through a consciously versioned config/profile after validating seams and gameplay traversal.


