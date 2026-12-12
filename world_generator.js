/**
 * Reusable terrain core extracted from reina-roja/index.html.
 * No renderer, UI, faction, road, building, or global game state is retained.
 */

export const DEFAULT_WORLD_CONFIG = Object.freeze({
  seed: 7391,
  // Original isometric canvas projection.
  tileWidth: 24, tileHeight: 12, elevationPixels: 7.4, maxElevation: 22,
  // Original first-person terrain mesh units.
  tileSize: 6, heightMultiplier: 2.2, chunkCells: 16, sampleSubdivisions: 4,
  lods: [
    { id: 0, label: 'LOD Macro', chunkCells: 64, sub: 1, resScale: 0.25, trees: false, micro: false, maxCache: 44 },
    { id: 1, label: 'LOD Medio', chunkCells: 32, sub: 2, resScale: 0.50, trees: true, micro: false, maxCache: 52 },
    { id: 2, label: 'LOD Ultra', chunkCells: 16, sub: 4, resScale: 1.00, trees: true, micro: true, maxCache: 60 },
    { id: 3, label: 'LOD Detalle', chunkCells: 8, sub: 8, resScale: 2.00, trees: true, micro: true, maxCache: 80 },
  ],
  meshLodSubdivisions: [8, 4, 2, 0.5],
  dayCycleSeconds: 2400,
  cloudCycleSeconds: 420,
});

export const CORE_RAMPS = Object.freeze({
  ocean: [[40,58,70],[51,73,87],[64,88,102],[80,105,118],[100,124,135],[124,146,154]],
  coldOcean: [[36,56,74],[48,74,94],[64,94,116],[84,116,138],[108,140,160],[138,168,184]],
  warmOcean: [[36,68,78],[46,86,96],[60,106,114],[78,128,134],[102,150,152],[132,174,174]],
  wetCoast: [[66,65,57],[84,82,71],[103,99,86],[122,117,101],[141,136,118]],
  sand: [[116,110,91],[139,132,109],[161,153,128],[181,173,146],[199,191,165]],
  ochreField: [[121,104,56],[146,128,69],[173,154,84],[198,180,101],[217,200,122],[230,215,145]],
  amberField: [[112,88,52],[136,109,63],[161,132,76],[185,156,92],[205,178,112]],
  olive: [[54,67,45],[69,85,55],[86,104,67],[107,124,81],[128,143,98],[148,161,115]],
  highland: [[38,49,36],[50,63,45],[64,78,55],[81,94,68],[99,110,82]],
  cliff: [[40,35,30],[54,47,40],[70,61,51],[88,77,65],[109,96,81],[129,115,98]],
  peak: [[64,62,57],[84,81,75],[107,103,95],[132,128,118],[158,154,143],[184,180,169]],
  tundraGround: [[70,84,82],[92,108,106],[120,136,135],[154,168,169],[188,200,202],[216,226,230]],
  tundraSnow: [[128,146,158],[158,176,188],[186,202,212],[210,222,230],[230,238,242],[244,248,252]],
  glacierIce: [[104,136,158],[132,164,184],[160,188,206],[188,210,224],[214,230,238],[236,245,250]],
  iceCliff: [[42,54,68],[58,74,90],[78,96,114],[104,124,142],[134,154,170],[168,186,200]],
  desertSand: [[144,118,74],[170,142,92],[194,166,114],[214,189,136],[230,208,160],[242,224,182]],
  desertDune: [[132,100,60],[158,122,76],[184,146,94],[206,169,116],[224,190,138]],
  redCliff: [[72,44,32],[96,60,42],[122,78,54],[148,98,68],[172,120,86],[194,144,108]],
  savannaGrass: [[116,100,52],[142,122,64],[168,146,78],[190,168,96],[210,189,118]],
  savannaEarth: [[108,74,50],[132,92,62],[156,112,76],[178,134,94],[198,156,114]],
  borealGround: [[34,50,40],[46,66,52],[60,84,66],[76,102,80],[96,120,96],[116,138,112]],
});

const DAY_KEYS = [
  { p:0.00, sunC:[1.34,.72,.32], sky:[.64,.32,.26], gnd:[.24,.11,.16], zen:[.84,.52,.36], fog:[.98,.60,.28], night:.36, sunset:.88 },
  { p:.07, sunC:[1.02,.92,.76], sky:[.46,.60,.74], gnd:[.30,.28,.22], zen:[.22,.50,.72], fog:[.56,.78,.86], night:0, sunset:.08 },
  { p:.25, sunC:[1,.94,.80], sky:[.44,.58,.72], gnd:[.30,.29,.23], zen:[.16,.45,.64], fog:[.46,.74,.84], night:0, sunset:0 },
  { p:.40, sunC:[1.14,.84,.50], sky:[.52,.50,.58], gnd:[.28,.23,.19], zen:[.26,.48,.64], fog:[.78,.74,.62], night:.06, sunset:.28 },
  { p:.475,sunC:[1.42,.72,.25], sky:[.68,.26,.22], gnd:[.22,.08,.14], zen:[.96,.74,.44], fog:[.98,.52,.20], night:.38, sunset:1 },
  { p:.53, sunC:[.82,.28,.22], sky:[.32,.15,.24], gnd:[.12,.06,.11], zen:[.22,.12,.26], fog:[.58,.22,.24], night:.78, sunset:.62 },
  { p:.60, sunC:[.20,.28,.46], sky:[.16,.21,.35], gnd:[.08,.09,.14], zen:[.02,.05,.12], fog:[.07,.11,.19], night:1, sunset:0 },
  { p:.92, sunC:[.20,.28,.46], sky:[.16,.21,.35], gnd:[.08,.09,.14], zen:[.02,.05,.12], fog:[.07,.11,.19], night:1, sunset:0 },
  { p:.97, sunC:[.92,.44,.26], sky:[.38,.22,.26], gnd:[.15,.09,.14], zen:[.28,.20,.34], fog:[.72,.38,.30], night:.68, sunset:.72 },
];

const BAYER4 = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Creates an isolated world service. scene/camera/domElement are deliberately injected, never read globally. */
export function createWorldGenerator({ scene = null, camera = null, domElement = null, config = {} } = {}) {
  const cfg = { ...DEFAULT_WORLD_CONFIG, ...config };
  const ramps = config.ramps || CORE_RAMPS;
  const seed = config.seed ?? cfg.seed;

  // Exact hash/noise constants from the source terrain sampler.
  function hash2D(ix, iy, localSeed = seed) {
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(localSeed | 0, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function smoothNoise(x, y, localSeed = seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(ix, iy, localSeed), b = hash2D(ix + 1, iy, localSeed);
    const c = hash2D(ix, iy + 1, localSeed), d = hash2D(ix + 1, iy + 1, localSeed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y, localSeed = seed, octaves = 4) {
    let value = 0, amplitude = .5, frequency = 1, normalizer = 0;
    for (let i = 0; i < octaves; i++) { value += smoothNoise(x * frequency, y * frequency, localSeed + i * 97) * amplitude; normalizer += amplitude; amplitude *= .5; frequency *= 2.03; }
    return value / normalizer;
  }
  function sampleClimate(gx, gy) {
    const jitter = (smoothNoise(gx * .035, gy * .035, seed + 2909) - .5) * .14;
    const rawTemperature = fbm(gx * .0062 + 4.2, gy * .0062 - 1.7, seed + 2111, 2);
    const rawHumidity = fbm(gx * .0060 - 2.3, gy * .0060 + 3.5, seed + 2503, 2);
    const temperature = clamp(.5 + (rawTemperature - .5) * 2.25 + jitter, 0, 1);
    const humidity = clamp(.5 + (rawHumidity - .5) * 2.15 + jitter * .85, 0, 1);
    const biome = temperature < .38 ? (humidity < .50 ? 2 : 1) : temperature > .61 ? (humidity < .50 ? 3 : 4) : humidity > .56 ? 5 : 0;
    return { biome, temperature, humidity };
  }
  function sampleTerrain(gx, gy) {
    const wx = gx + (fbm(gx * .016, gy * .016, seed + 31, 3) - .5) * 32;
    const wy = gy + (fbm(gx * .016, gy * .016, seed + 73, 3) - .5) * 32;
    const macro = fbm(wx * .0082, wy * .0082, seed + 101, 4), mid = fbm(wx * .022, wy * .022, seed + 157, 3), fine = smoothNoise(gx * .065, gy * .065, seed + 193);
    const landRaw = macro * .68 + mid * .24 + fine * .08;
    const rwx = gx + (fbm(gx * .024, gy * .024, seed + 349, 2) - .5) * 20, rwy = gy + (fbm(gx * .024, gy * .024, seed + 389, 2) - .5) * 20;
    const riverField = Math.abs(fbm(rwx * .0125, rwy * .0125, seed + 431, 3) - .5);
    const riverWidth = .026 + smoothstep(.46, .34, landRaw) * .024;
    const riverCarve = smoothstep(riverWidth * 2.4, 0, riverField) * smoothstep(.68, .44, landRaw);
    const climate = sampleClimate(gx, gy), landMask = (landRaw - .425) - riverCarve * .24;
    const moisture = fbm(gx * .028, gy * .028, seed + 409, 3);
    if (landMask <= 0) return { isWater:true, h:0, depth:clamp(-landMask * 4.2, .05, 1), shoreDist:-landMask * 22, moisture, meadowNoise:.5, forestMask:0, ...climate };
    const inland = landMask * 28, mountains = smoothstep(.44, .75, fbm(wx * .0105, wy * .0105, seed + 521, 3));
    const ridge1 = Math.pow(clamp(1 - Math.abs(fbm(wx * .036, wy * .036, seed + 211, 3) * 2 - 1), 0, 1), 1.65);
    const ridge2 = Math.pow(clamp(1 - Math.abs(fbm(gx * .088, gy * .088, seed + 263, 2) * 2 - 1), 0, 1), 1.55);
    const hills = fbm(wx * .026, wy * .026, seed + 283, 3), canyon = Math.pow(Math.abs(fbm(wx * .038, wy * .038, seed + 317, 3) * 2 - 1), .72);
    let elevation = .55 + hills * 3.8 + smoothstep(0, 4.5, inland) * 1.4;
    elevation += mountains * (5.8 + ridge1 * 12.6 + ridge2 * 3.2 - (1 - canyon) * 3.4) + (1 - mountains) * (ridge1 * 2.4 + ridge2 * .9);
    const desertWeight = smoothstep(.55, .72, climate.temperature) * smoothstep(.56, .40, climate.humidity);
    const glacierWeight = smoothstep(.43, .27, climate.temperature) * smoothstep(.56, .40, climate.humidity);
    if (desertWeight) elevation = lerp(elevation, elevation * .74 + Math.sin(gx * .24 + gy * .14 + hills * 4) * .40 + .45, desertWeight);
    if (glacierWeight) elevation = lerp(elevation, elevation * .82 + Math.sin(gx * .16 - gy * .18) * .24 + .30, glacierWeight);
    if (elevation > 1.3) elevation += Math.sin(elevation * 1.12) * .34 * smoothstep(.6, 2.8, inland);
    const cliff = smoothstep(.45, .66, smoothNoise(gx * .045, gy * .045, seed + 503)), shoreRamp = smoothstep(0, 2.4, inland);
    elevation *= .28 + .72 * (shoreRamp * (1 - cliff) + (.48 + .52 * shoreRamp) * cliff);
    return { isWater:false, h:clamp(elevation, .25, cfg.maxElevation), depth:0, shoreDist:inland, moisture, meadowNoise:fbm(wx * .042, wy * .042, seed + 601, 3), forestMask:fbm(gx * .052, gy * .052, seed + 1511, 3), ...climate };
  }
  function isoToWorld(gx, gy, h = 0) { return { x:(gx - gy) * (cfg.tileWidth / 2), y:(gx + gy) * (cfg.tileHeight / 2) - h * cfg.elevationPixels }; }
  function groundRamp(biome, slope, h, effectiveHeight, inland, meadow, moisture, gx, gy, noise = 0) {
    if (biome === 2) return slope > 1.95 && h > 2.2 ? ramps.iceCliff : inland < .75 && h < 1.5 ? ramps.glacierIce : meadow + noise * .12 > .52 || effectiveHeight > 7.5 ? ramps.tundraSnow : ramps.glacierIce;
    if (biome === 1) return inland < .65 && h < 1.4 || slope > 2.05 && h > 2.4 ? ramps.iceCliff : effectiveHeight > 7.2 || meadow + noise * .10 > .55 ? ramps.tundraSnow : ramps.tundraGround;
    if (biome === 3) return slope > 1.95 && h > 2.2 || effectiveHeight > 11.5 ? ramps.redCliff : meadow + Math.sin(gx * .32 + gy * .18) * .12 > .52 ? ramps.desertSand : ramps.desertDune;
    if (biome === 4) return inland < .65 && h < 1.4 ? ramps.sand : slope > 2.05 && h > 2.4 || effectiveHeight > 12.5 ? ramps.redCliff : meadow + (.5 - moisture) * .3 > .52 ? ramps.savannaGrass : ramps.savannaEarth;
    if (biome === 5) return inland < .65 && h < 1.4 ? ramps.wetCoast : slope > 2.1 && h > 2.4 ? ramps.cliff : effectiveHeight > 13 ? ramps.tundraSnow : effectiveHeight > 9.5 ? ramps.highland : ramps.borealGround;
    return inland < .65 && h < 1.4 ? ramps.wetCoast : slope > 2.15 && h > 2.4 ? ramps.cliff : effectiveHeight < 2 && inland < 2.2 ? ramps.sand : effectiveHeight < 5.5 && slope < 1.35 ? (meadow + (.5 - moisture) * .35 + noise * .08 > .60 ? ramps.ochreField : meadow + (.5 - moisture) * .35 + noise * .08 > .50 ? ramps.amberField : ramps.olive) : effectiveHeight < 9.5 ? (moisture < .35 && meadow > .56 && slope < 1.2 ? ramps.amberField : ramps.olive) : effectiveHeight < 14.5 ? ramps.highland : ramps.peak;
  }
  function pickRamp(ramp, value, px = 0, py = 0) { const scaled = clamp(value, 0, .999) * (ramp.length - 1), low = Math.floor(scaled), fraction = scaled - low, threshold = (BAYER4[((py & 3) + 4) & 3][((px & 3) + 4) & 3] + .5) / 16; return ramp[fraction > threshold ? Math.min(ramp.length - 1, low + 1) : low]; }
  function sampleSurfaceMaterial(gx, gy, slope = 0) { const s = sampleTerrain(gx, gy); const grain = (smoothNoise(gx * 1.7, gy * 1.7, 515) - .5) * .3 + (smoothNoise(gx * .45, gy * .45, 516) - .5) * .22; if (s.isWater) return { ...s, ramp:ramps.ocean, color:mixColor(pickRamp(ramps.sand, .4 + grain), pickRamp(ramps.ocean, .2), clamp(s.depth * 2.2, 0, 1)) }; const detail = (smoothNoise(gx * .28, gy * .28, seed + 401) - .5) * 1.3, ramp = groundRamp(s.biome, slope, s.h, s.h + detail, s.shoreDist, s.meadowNoise, s.moisture, gx, gy, detail); return { ...s, ramp, color:pickRamp(ramp, .6 + grain, Math.round(gx * cfg.tileSize), Math.round(gy * cfg.tileSize)) }; }
  // Exact first-person base terrain height; runtime pads/bridges/roads were intentionally game-specific and removed.
  function sampleHeight(gx, gy) { const s = sampleTerrain(gx, gy); return s.isWater ? -.3 - s.depth * 4 : s.h * cfg.heightMultiplier + .05 + (smoothNoise(gx * 3.1, gy * 3.1, 77) - .5) * .14 + (smoothNoise(gx * 6.8, gy * 6.8, 91) - .5) * .06; }
  function createHeightfieldChunk(cx, cy, lod = 0) {
    const subdivisions = cfg.meshLodSubdivisions[lod] ?? cfg.meshLodSubdivisions.at(-1), cells = Math.round(cfg.chunkCells * subdivisions), step = 1 / subdivisions, vertexCount = (cells + 1) ** 2;
    const positions = new Float32Array(vertexCount * 3), normals = new Float32Array(vertexCount * 3), colors = new Uint8Array(vertexCount * 3), indices = new (vertexCount > 65535 ? Uint32Array : Uint16Array)(cells * cells * 6);
    for (let z = 0; z <= cells; z++) for (let x = 0; x <= cells; x++) { const i = z * (cells + 1) + x, gx = cx * cfg.chunkCells + x * step, gy = cy * cfg.chunkCells + z * step, hL = sampleHeight(gx - step, gy), hR = sampleHeight(gx + step, gy), hU = sampleHeight(gx, gy - step), hD = sampleHeight(gx, gy + step), nx = hL - hR, nz = hU - hD, nl = Math.hypot(nx, 2 * cfg.tileSize * step, nz), surface = sampleSurfaceMaterial(gx, gy, Math.hypot((hR - hL) / cfg.heightMultiplier * .5 / step, (hD - hU) / cfg.heightMultiplier * .5 / step)), p = i * 3; positions[p] = gx * cfg.tileSize; positions[p+1] = sampleHeight(gx, gy); positions[p+2] = gy * cfg.tileSize; normals[p] = nx / nl; normals[p+1] = 2 * cfg.tileSize * step / nl; normals[p+2] = nz / nl; colors[p] = surface.color[0]; colors[p+1] = surface.color[1]; colors[p+2] = surface.color[2]; }
    for (let z = 0, q = 0; z < cells; z++) for (let x = 0; x < cells; x++) { const a = z * (cells + 1) + x, b = a + 1, d = a + cells + 1, c = d + 1; indices.set([a,b,c,a,c,d], q); q += 6; }
    return { cx, cy, lod, positions, normals, colors, indices, center:[(cx + .5) * cfg.chunkCells * cfg.tileSize, 0, (cy + .5) * cfg.chunkCells * cfg.tileSize] };
  }
  function sampleDayLighting(progress, cloudPhase = .35, cold = 0) { progress = ((progress % 1) + 1) % 1; let a = DAY_KEYS.at(-1), b = DAY_KEYS[0], span = 1 - a.p + b.p, offset = progress >= a.p ? progress - a.p : 1 - a.p + progress; for (let i=0;i<DAY_KEYS.length-1;i++) if (progress >= DAY_KEYS[i].p && progress <= DAY_KEYS[i+1].p) { a=DAY_KEYS[i]; b=DAY_KEYS[i+1]; span=b.p-a.p; offset=progress-a.p; break; } const t=smoothstep(0,1,offset/Math.max(.0001,span)), v3=k=>a[k].map((v,i)=>lerp(v,b[k][i],t)), night=lerp(a.night,b.night,t), sunset=lerp(a.sunset,b.sunset,t), isDay=progress<.51, arc=(isDay?progress/.5:(progress-.5)/.5)*Math.PI, raw=[Math.cos(arc)*.94,Math.max(.06,Math.sin(arc)*.86+.04),isDay?.34:-.38], l=Math.hypot(...raw)||1; return { sun:raw.map(v=>v/l), sunColor:v3('sunC'), sky:v3('sky'), ground:v3('gnd'), zenith:v3('zen'), fog:v3('fog'), night, sunset, cloud:.52+.36*Math.sin(cloudPhase*Math.PI*2), cold }; }
  function getIsometricCamera(targetGX = 0, targetGY = 0, zoom = 1) { const target = isoToWorld(targetGX, targetGY); return { projection:'orthographic-isometric', target, zoom, tileWidth:cfg.tileWidth, tileHeight:cfg.tileHeight, elevationPixels:cfg.elevationPixels }; }
  function applyIsometricCamera(targetGX, targetGY, zoom = 1) { const pose = getIsometricCamera(targetGX, targetGY, zoom); if (camera) { camera.zoom = zoom; if (camera.position?.set) camera.position.set(pose.target.x, pose.target.y, camera.position.z); if (camera.updateProjectionMatrix) camera.updateProjectionMatrix(); } return pose; }
  return { scene, camera, domElement, config:cfg, ramps, hash2D, smoothNoise, fbm, sampleClimate, sampleTerrain, sampleHeight, isoToWorld, groundRamp, pickRamp, sampleSurfaceMaterial, createHeightfieldChunk, sampleDayLighting, getIsometricCamera, applyIsometricCamera };
}

function mixColor(a, b, t) { return [Math.round(lerp(a[0],b[0],t)), Math.round(lerp(a[1],b[1],t)), Math.round(lerp(a[2],b[2],t))]; }


