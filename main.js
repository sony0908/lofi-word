import { createWorldGenerator } from './world_generator.js';
import { createPlayerMechanics } from './player_mechanics.js';

const canvas = document.querySelector('#world');
const context = canvas.getContext('2d', { alpha: false });
const biomeLabel = document.querySelector('#biome');
const coordinates = document.querySelector('#coordinates');
const biomeNames = ['Autumn valley', 'Frozen tundra', 'Glacier', 'Golden desert', 'Dry savanna', 'Boreal forest'];
const world = createWorldGenerator({ domElement: canvas });
const player = createPlayerMechanics({
  domElement: canvas,
  getFloor: (x, z) => world.sampleHeight(x / world.config.tileSize, z / world.config.tileSize),
  // This preview permits water traversal; replace with physics geometry in production.
  isSolid: () => false,
});

player.state.x = 8;
player.state.z = 8;
player.state.y = world.sampleHeight(8 / world.config.tileSize, 8 / world.config.tileSize);
player.attachInput();
canvas.addEventListener('click', () => player.requestPointerLock());

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
}

function color(sample) {
  const base = world.sampleSurfaceMaterial(sample.gx, sample.gy, sample.slope).color;
  return `rgb(${base[0]} ${base[1]} ${base[2]})`;
}

function draw() {
  resize();
  const { width, height } = canvas;
  const pixel = Math.max(4, Math.ceil(width / 180));
  const tilesX = Math.ceil(width / pixel) + 2;
  const tilesY = Math.ceil(height / pixel) + 2;
  const centerGX = player.state.x / world.config.tileSize;
  const centerGY = player.state.z / world.config.tileSize;
  const scale = .26;
  context.fillStyle = '#203b43';
  context.fillRect(0, 0, width, height);
  for (let y = 0; y < tilesY; y++) for (let x = 0; x < tilesX; x++) {
    const gx = centerGX + (x - tilesX / 2) * scale;
    const gy = centerGY + (y - tilesY / 2) * scale;
    const here = world.sampleTerrain(gx, gy);
    const east = world.sampleTerrain(gx + .3, gy);
    const south = world.sampleTerrain(gx, gy + .3);
    here.gx = gx; here.gy = gy;
    here.slope = Math.hypot(east.h - here.h, south.h - here.h) / .3;
    context.fillStyle = color(here);
    context.fillRect(x * pixel, y * pixel, pixel + 1, pixel + 1);
  }
  const sample = world.sampleTerrain(centerGX, centerGY);
  biomeLabel.textContent = biomeNames[sample.biome];
  coordinates.textContent = `${centerGX.toFixed(1)}, ${centerGY.toFixed(1)} · elevation ${sample.h.toFixed(1)}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, .1);
  last = now;
  player.update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
