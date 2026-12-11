// Main game entry point: WebGL, spherical terrain streaming, flight, UI and input.
import {
  defaults
} from "./config.js?v=0.16.5-attitude2";

import {
  clamp,
  mix,
  smooth,
  TAU,
  add,
  sub,
  mul,
  dot,
  cross,
  norm
} from "./math.js";

import {
  atmosphereGLSL
} from "./atmosphere.js";

import {
  landscapePixels
} from "./terrain-materials.js";

"use strict";

const canvas = document.querySelector("#world"), gl = canvas.getContext("webgl", {
  alpha: true,
  antialias: true,
  premultipliedAlpha: false
});

if (!gl) {
  document.querySelector("#error").style.display = "block";
  document.querySelector("#error").textContent = "WebGL is unavailable in this browser. Open this file in a hardware-accelerated browser.";
  throw Error("WebGL unavailable");
}

const $ = id => document.getElementById(id);

const copyDefaults = () => JSON.parse(JSON.stringify(defaults));

const settingsSchema = 3, settingsFormat = "Infinite Descent settings", settingsVersion = "0.16.5";

const MAX_CONFIG_SPEED = 29979245800, MAX_CONFIG_KMH = MAX_CONFIG_SPEED * 3.6;

const numberLimits = {
  atmosphereScattering: [ 0, 3 ],
  gravityDefaultRevision: [ 1, 1 ],
  terrainSampleMin: [ .25, 16 ],
  landscapeTextureStrength: [ 0, 2 ],
  treeGeometryPixels: [ 0, 12 ],
  terrainStreamRevision: [ 1, 1 ],
  terrainWorkerCount: [ 0, 6 ],
  treeSpacing: [ 4, 30 ],
  treeDistanceScale: [ 1, 5 ],
  forestDetail: [ 0, 2 ],
  startAltitudeKm: [ .001, 1e6 ],
  gridModelVersion: [ 1, 3 ],
  gridMinOpacity: [ 0, 1 ],
  gridMaxOpacity: [ 0, 1 ],
  gridFadeSpeed: [ 1, 30 ],
  gridVisibleScales: [ 1, 4 ],
  targetFps: [ 30, 240 ],
  renderScale: [ .4, 1 ],
  trailSeconds: [ .5, 180 ],
  trailOpacity: [ 0, 1 ],
  ribbonWidth: [ .2, 8 ],
  erosion: [ 0, 3 ],
  flightModelVersion: [ 1, 1 ],
  airDensity0: [ 0, 5 ],
  airScaleHeight: [ 1e3, 4e4 ],
  brakeDrag: [ 0, 3 ],
  flightInputTime:[.03,.5],flightRecovery:[0,1],
  settingsColumns: [ 1, 8 ],
  maxHeight: [ 0, 1e5 ],
  seed: [ -2147483648, 2147483647 ],
  master: [ 0, 1 ],
  labelOpacityMultiplier: [ 0, 3 ],
  labelMaxPixels: [ 24, 144 ],
  terminal: [ 1, MAX_CONFIG_KMH ],
  multiplier: [ .1, 10 ],
  boost: [ 0, 9806.65 ],
  throttle: [ 0, 1 ],
  brakeStrength: [ 0, 200 ],
  brakeThrottle: [ 0, 1 ],
  machSwitch: [ .5, 1 ],
  cloudCoverage: [ 0, 1 ],
  terrainDetail: [ 0, 2 ],
  distantDetail: [ 1, 4 ],
  terrainPatchMultiplier: [ .5, 4 ],
  terrainMeshDensity: [ .5, 2 ],
  terrainPixelTarget: [ .25, 16 ],
  coastDetail: [ 0, 2 ],
  coastOctaves: [ 1, 16 ],
  coastPersistence: [ .1, .85 ],
  coastLacunarity: [ 1.2, 3.5 ],
  rockRelief: [ 0, 2 ],
  crashSlope: [ 45, 90 ],
  summitWidth: [ 2, 10 ],
  summitCrownRadius: [ 0, 10 ],
  mountainRuggedness: [ 0, 1 ],
  valleyCarving: [ 0, 1 ],
  terrainWarp: [ 0, 1.5 ],
  climbSlope: [ 15, 65 ],
  slideSlope: [ 20, 75 ],
  slideFriction: [ 0, .8 ],
  yokeRange: [ 40, 300 ],
  pilotScale: [ 1.2, 2.3 ],
  fog: [ 1e4, 5e4 ],
  turnRealism: [ 0, 1 ],
  steering: [ .1, 3 ],
  maxG: [ .5, 10 ],
  pitchRate: [ 15, 240 ],
  rollRate: [ 15, 360 ],
  coordination: [ 0, 3 ],
  aeroRevision: [ 3, 3 ],
  glideTrim: [ 6, 20 ],
  normalBankLimit: [ 30, 85 ],
  acroLiftReserve: [ 1.5, 5 ],
  airflowAlignment: [ .5, 4 ],
  cameraRecovery: [ 2, 20 ],
  pilotMass: [ 50, 140 ],
  wingArea: [ .5, 3 ],
  wingIncidence: [ 0, 15 ],
  stallAngle: [ 12, 35 ],
  liftSlope: [ 1, 5 ],
  parasiteDrag: [ .05, .5 ],
  inducedDrag: [ .05, .6 ],
  dragRealism: [ 0, 1 ],
  brakeFlare: [ 0, 25 ],
  gravity: [ 0, 1e12 ],
  planetMass: [ 0, 1e32 ],
  cameraDistance: [ 1, 1e12 ],
  cameraZoomStep: [ -9, 168 ],
  fov: [ 40, 140 ],
  touchDeadzone: [ .05, .35 ],
  touchAxisDeadzone: [ 0, .3 ],
  touchCurve: [ 1, 3 ],
  touchSmoothing: [ 0, .2 ],
  touchOpacity: [ .25, 1 ],
  touchLookSpeed: [ .25, 3 ],
  touchLookReturn: [ .5, 8 ],
  gridGhost: [ 0, 1 ],
  predictionTapeWidth: [ .5, 10 ],
  predictionRibbonWidth: [ .08, 2 ],
  predictionSeconds: [ .5, 120 ],
  predictionOpacity: [ 0, 1 ],
  predictionWarning: [ 1, 30 ],
  walkSpeed: [ .5, MAX_CONFIG_SPEED ],
  runSpeed: [ 3, MAX_CONFIG_SPEED ],
  groundAcceleration: [ .5, 10 ],
  sprintMultiplier: [ 1, 5 ],
  groundDeceleration: [ .5, 15 ],
  jumpSpeed: [ 1, MAX_CONFIG_SPEED ],
  passiveTumble: [ 0, 120 ],
  planetRadius: [ 1, 1e9 ],
  terrainScale: [ 100, 1e5 ],
  octaves: [ 1, 8 ],
  persistence: [ .1, .85 ],
  lacunarity: [ 1.2, 3.5 ],
  landBias: [ -.4, .4 ],
  reliefPower: [ .4, 3 ]
};

const enums = {
  predictionMode: [ "posture", "held" ],
  settingsColumnsMode: [ "auto", "manual" ],
  gravityMode: [ "mass", "surface" ],
  terminalMode: [ "vacuum", "static", "atmospheric" ],
  terrainMesh: [ "low", "balanced", "high", "ultra" ],
  cloudQuality: [ "low", "balanced", "high" ],
  aeroCalibration: [ "terminal", "physical" ],
  brakeMode: [ "air", "powered" ],
  crashMode: [ "summit", "nearby" ],
  gridMode: [ "smart", "auto", "manual" ],
  gridDetail: [ "low", "balanced", "high" ],
  noiseType: [ "perlin", "ridged", "billow" ]
};

function isSettingsObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

// Shared crossing-time slider milestones, in seconds.
const GRID_TIME_MAX=3600;
const GRID_TIME_STOPS=(()=>{
  const stops=[0,.001,.002,.005,.01,.02,.05,.1,.2,.5];
  const append=(first,last,step)=>{for(let v=first;v<=last;v+=step)stops.push(v);};
  append(1,25,1);append(30,60,5);append(70,120,10);
  append(135,180,15);append(200,300,20);append(330,600,30);
  append(660,1200,60);append(1320,1800,120);append(2100,3600,300);
  return Object.freeze(stops);
})();
function normalizeGridTime(value){
  const v=clamp(value,0,GRID_TIME_MAX);
  return v>=1?Math.round(v):v||0;
}
function gridTimeStopIndex(v){
  let lo=0,hi=GRID_TIME_STOPS.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(GRID_TIME_STOPS[mid]<v)lo=mid+1;else hi=mid;}
  return lo>0 && v-GRID_TIME_STOPS[lo-1]<=GRID_TIME_STOPS[lo]-v?lo-1:lo;
}
function validateGridSettings(c, i) {
  // Legacy cutoff fields remain compatible with existing exported settings.
  // Derive soft shoulders from the two user-visible crossing-time endpoints.
  c.gridTimeFullFast[i]=normalizeGridTime(c.gridTimeFullFast[i]);
  c.gridTimeFullSlow[i]=Math.max(c.gridTimeFullFast[i],normalizeGridTime(c.gridTimeFullSlow[i]));
  c.gridTimeFast[i]=c.gridTimeFullFast[i]*.5;
  c.gridTimeSlow[i]=c.gridTimeFullSlow[i]*2;
  c.gridGroundFar[i] = Math.max(.1, c.gridGroundFar[i], c.gridGroundNear[i]);
  c.ranges[i] = Math.max(c.gridRangeMin[i], c.ranges[i]);
  c.gridOpticalFullPx[i] = Math.max(c.gridOpticalMinPx[i], c.gridOpticalFullPx[i]);
  c.gridOpticalMaxPx[i] = Math.max(c.gridOpticalFullPx[i], c.gridOpticalMaxPx[i]);
  if (c.maxPixels[i] > 0) c.maxPixels[i] = Math.max(c.pixels[i], c.maxPixels[i]);
}

function normalizeSettings(saved, strict = false) {
  if (!isSettingsObject(saved)) throw Error("Settings must be a JSON object");
  let result = copyDefaults(), known = 0;
  function invalid(k) {
    if (strict) throw Error("Invalid setting: " + k);
  }
  for (let [ k, d ] of Object.entries(defaults)) {
    if (!Object.prototype.hasOwnProperty.call(saved, k)) continue;
    known++;
    let v = saved[k];
    if (Array.isArray(d)) {
      if (!Array.isArray(v)) {
        invalid(k);
        continue;
      }
      result[k] = d.map((x, i) => {
        if (i >= v.length) return x;
        let q = v[i], id = k + "[" + i + "]";
        if (typeof x === "boolean") {
          if (typeof q === "boolean") return q;
          invalid(id);
          return x;
        }
        if (typeof x === "string") {
          if (k === "gridGroundMode" && [ "distance", "time", "combined" ].includes(q)) return q;
          if (k !== "gridGroundMode" && typeof q === "string" && /^#[0-9a-f]{6}$/i.test(q)) return q.toLowerCase();
          invalid(id);
          return x;
        }
        if (typeof q !== "number" || !Number.isFinite(q)) {
          invalid(id);
          return x;
        }
        if (k === "gridRankRadius") return Math.round(clamp(q, 0, 9));
        if (k === "gridRankWidth") return clamp(q, .5, 12);
        let limits = k === "ranges" || k === "gridRangeMin" ? [ 1, 100 ] : k === "widths" ? [ 625e-6, 1 ] : k === "pixels" ? [ .5, 4 ] : k === "maxPixels" ? [ 0, 64 ] : k.startsWith("gridTime") ? [ 0, GRID_TIME_MAX*2 ] : k === "gridGroundNear" ? [ 0, 100 ] : k === "gridGroundFar" ? [ .1, 100 ] : k.startsWith("gridOptical") ? [ 1, 2048 ] : [ 0, 1 ];
        return k === "ranges" || k === "gridRangeMin" ? Math.round(clamp(q, ...limits)) : clamp(q, ...limits);
      });
      continue;
    }
    if (typeof d === "boolean") {
      if (typeof v === "boolean") result[k] = v; else invalid(k);
    } else if (typeof d === "string") {
      if (typeof v === "string" && (!enums[k] || enums[k].includes(v))) result[k] = v; else invalid(k);
    } else if (typeof v === "number" && Number.isFinite(v)) {
      let q = numberLimits[k] ? clamp(v, ...numberLimits[k]) : v;
      result[k] = [ "seed", "maxHeight", "planetRadius", "octaves", "coastOctaves", "settingsColumns", "terrainWorkerCount", "cameraZoomStep" ].includes(k) ? Math.round(q) : q;
    } else invalid(k);
  }
  if (strict && !known) throw Error("No recognized Infinite Descent settings");
  if (saved.flightModelVersion !== 1) {
    for (const k of [ "pilotMass", "wingArea", "terminalMode", "airDensity0", "airScaleHeight", "brakeDrag", "flightInputTime","flightRecovery","brakeMode", "brakeStrength", "brakeThrottle", "boost", "throttle" ]) result[k] = defaults[k];
  }
  result.flightModelVersion = 1;
  if (saved.predictionStyleRevision !== 1 && saved.predictionStyleRevision !== 2) {
    if (saved.predictionTapeWidth === undefined || saved.predictionTapeWidth === 2.4) result.predictionTapeWidth = 1.6;
    result.predictionTapeGradient = true;
  }
  // Revision 2 brings the prediction back as the AR ribbon; switch it on once.
  if (saved.predictionStyleRevision !== 2) result.prediction = true;
  result.predictionStyleRevision = 2;
  if (!Object.prototype.hasOwnProperty.call(saved, "gravityMode") && !Object.prototype.hasOwnProperty.call(saved, "planetMass") && ((saved.gravity ?? 9.81) !== 9.81 || (saved.planetRadius ?? 6371e3) !== 6371e3)) result.gravityMode = "surface";
  if (saved.gridModelVersion !== 1 && saved.gridModelVersion !== 2) {
    for (const k of [ "gridTimeFast", "gridTimeFullFast", "gridTimeFullSlow", "gridTimeSlow", "gridOpacityMin", "gridOpacityMax", "gridOpacityBelow", "gridOpacityAbove", "gridGroundEnabled", "gridGroundLabelEnabled", "gridGroundMode", "gridGroundNear", "gridGroundFar", "gridGroundOpacity", "gridOpticalAir", "gridOpticalGround", "gridOpticalMinPx", "gridOpticalFullPx", "gridOpticalMaxPx", "gridOpticalOverride", "gridMode", "ranges", "gridRangeMin" ]) result[k] = JSON.parse(JSON.stringify(defaults[k]));
  }
  // Version 2 introduces the smart grid. Existing per-scale tuning is kept for
  // Advanced mode, but every saved profile switches to Smart once.
  if (saved.gridModelVersion !== 2 && saved.gridModelVersion !== 3) result.gridMode = "smart";
  // Version 3 replaces the lattice with nested cube rings; per-rank settings start at defaults.
  result.gridModelVersion = 3;
  if (result.gridMinOpacity > result.gridMaxOpacity) result.gridMinOpacity = result.gridMaxOpacity;
  for (let i = 0; i < 8; i++) validateGridSettings(result, i);
  if (saved.pilotRigRevision !== 1) result.pilotAnimation = true;
  result.pilotRigRevision = 1;
  // Select the new reference-inspired suit once; retain the original as a fallback.
  if (saved.pilotModelRevision !== 3) result.pilotClassicMesh = false;
  result.pilotModelRevision = 3;
  // Legacy vertical values are not silently reinterpreted as horizontal angles.
  if (!Object.prototype.hasOwnProperty.call(saved, "cameraZoomStep") && Number.isFinite(saved.cameraDistance)) result.cameraZoomStep = clamp(Math.round(16 * Math.log10(saved.cameraDistance / 6.8)), -9, 168);
  result.cameraDistance = zoomDistance(result.cameraZoomStep);
  if (saved.fovRevision !== 1) result.fov = 90;
  result.fovRevision = 1;
  if (saved.gravityDefaultRevision !== 1) {
    if ((saved.gravityMode === undefined || saved.gravityMode === "mass") && (saved.planetMass === undefined || saved.planetMass === defaults.planetMass) && (saved.gravity === undefined || saved.gravity === 9.81)) {
      result.gravityMode = "surface";
      result.gravity = defaults.gravity;
    }
  }
  result.gravityDefaultRevision = 1;
  if (saved.terrainStreamRevision !== 1) {
    for (const [ k, old ] of [ [ "distantDetail", 1.5 ], [ "terrainPatchMultiplier", 1.5 ], [ "terrainPixelTarget", 2 ] ]) if (saved[k] === undefined || saved[k] === old) result[k] = defaults[k];
  }
  result.terrainStreamRevision = 1;
  return result;
}

function parseSettingsFile(raw) {
  let doc = JSON.parse(raw);
  if (!isSettingsObject(doc)) throw Error("Expected a settings object");
  if (Object.prototype.hasOwnProperty.call(doc, "settings")) {
    if (doc.format !== settingsFormat || ![ 1, 2, settingsSchema ].includes(doc.schemaVersion)) throw Error("Unsupported settings format or schema version");
    return normalizeSettings(doc.schemaVersion === 1 ? {
      ...doc.settings,
      flightModelVersion: 0
    } : doc.settings, true);
  }
  return normalizeSettings(doc, true);
}

function exportSettingsText() {
  return JSON.stringify({
    format: settingsFormat,
    schemaVersion: settingsSchema,
    gameVersion: settingsVersion,
    settings: normalizeSettings(cfg)
  }, null, 2) + "\n";
}

function importSettingsText(raw) {
  let next = parseSettingsFile(raw);
  cfg = next;
  saveSettings();
  for (let g of allGridBuffers) g.key = "";
  pathStamp = -Infinity;
  return next;
}

function downloadSettings() {
  let blob = new Blob([ exportSettingsText() ], {
    type: "application/json"
  }), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url;
  a.download = "Infinite-Descent-settings-v" + settingsVersion + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
}

let cfg;

try {
  cfg = normalizeSettings(JSON.parse(localStorage.getItem("infiniteDescent.v04") || localStorage.getItem("infiniteDescent.v03") || "{}"));
} catch (e) {
  cfg = copyDefaults();
}

function saveSettings() {
  try {
    localStorage.setItem("infiniteDescent.v04", JSON.stringify(cfg));
  } catch (e) {}
}

const fmt = n => Math.round(n).toLocaleString("en-CA");
// The telemetry strip is deliberately fixed precision; map labels and settings
// retain the compact, unpadded distance formatter.

function formatHudDistance(n) {
  let metres = Math.trunc(n) || 0;
  return (metres < 0 ? "-" : "") + (Math.abs(metres) / 1e3).toLocaleString("en-CA", {
    minimumIntegerDigits: 1,
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
    useGrouping: false
  }) + " km";
}

function hudStat(id, value) {
  let e = $(id);
  if (e.textContent !== value) {
    e.textContent = value;
    let budget = [ "alt", "drop", "dist", "record" ].includes(id) ? 10 : id === "localGravity" ? 10 : 7;
    e.style.setProperty("--stat-scale", String(Math.min(1, budget / value.length)));
  }
}

function formatDistance(n) {
  let metres = Math.trunc(n) || 0;
  if (Math.abs(metres) < 1e3) return metres.toLocaleString("en-CA") + " m";
  return (metres / 1e3).toLocaleString("en-CA", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3
  }) + " km";
}

function hash(x, z) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(cfg.seed, 1597334677) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}

function noise(x, z) {
  let a = Math.floor(x), b = Math.floor(z), u = smooth(x - a), v = smooth(z - b);
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v) * 2 - 1;
}

function fbm(x, z) {
  return noise(x, z) * .57 + noise(x * 2.07 + 13, z * 2.07 - 4) * .27 + noise(x * 4.15 - 9, z * 4.15 + 5) * .11 + noise(x * 8.3, z * 8.3) * .05;
}

function radius() {
  return clamp(Number(cfg.planetRadius) || 6371e3, 1, 1e9);
}

const STANDARD_G = 9.80665, NEWTON_G = 66743e-15, EARTH_MASS = 59722e20, LIGHT_SPEED = 299792458;

const celestialBodies = [ [ "Mercury", 3301e20, 2439500 ], [ "Venus", 4867e21, 6051800 ], [ "Earth", EARTH_MASS, 6371e3 ], [ "Moon", 7346e19, 1737400 ], [ "Mars", 64169e19, 3389500 ], [ "Jupiter", 189813e22, 69911e3 ], [ "Saturn", 5683e23, 58232e3 ], [ "Uranus", 8681e22, 25362e3 ], [ "Neptune", 1024e23, 24622e3 ], [ "Pluto", 1303e19, 1188300 ], [ "Sun", 1.9884e30, 6957e5 ] ];

function gravitationalParameter() {
  return cfg.gravityMode === "mass" ? NEWTON_G * cfg.planetMass : cfg.gravity * radius() ** 2;
}

function effectiveMass() {
  return gravitationalParameter() / NEWTON_G;
}

function gravityAt(alt = 0) {
  let r = Math.max(1, radius() + alt);
  return gravitationalParameter() / (r * r);
}

function escapeSpeed(alt = 0) {
  return Math.sqrt(2 * gravitationalParameter() / Math.max(1, radius() + alt));
}

function gravityConfigKey() {
  return [ cfg.gravityMode, cfg.planetMass, cfg.gravity, radius() ].join(",");
}

function setCelestialPreset(name, includeRadius) {
  let b = celestialBodies.find(b => b[0] === name);
  if (!b) return;
  cfg.gravityMode = "mass";
  cfg.planetMass = b[1];
  if (includeRadius) cfg.planetRadius = b[2];
  pathStamp = -Infinity;
}

function boosterTimeStep(powered) {
  return powered ? Math.min(.05, 100 / Math.max(1, cfg.boost * cfg.throttle)) : .05;
}

function formatBoostG(a) {
  return (a / STANDARD_G).toLocaleString("en-CA", {
    maximumFractionDigits: 3
  }) + " G";
}

function gravityTimeStep(alt) {
  let r = Math.max(1, radius() + alt), mu = gravitationalParameter();
  return mu > 0 ? Math.min(.05, .025 * Math.sqrt(r * r * r / mu)) : .05;
}

function gravityDrift(v, pos, alt, dt) {
  if (cfg.terminalMode !== "vacuum") return mul(v, dt);
  return add(mul(v, dt), mul(norm(pos), .5 * gravityAt(alt) * dt * dt));
}

function gravityEndVelocity(v, pos, endPos, dt) {
  if (cfg.terminalMode !== "vacuum") return v;
  let a = mul(norm(pos), -gravityAt(Math.hypot(...pos) - radius())), b = mul(norm(endPos), -gravityAt(Math.hypot(...endPos) - radius()));
  return add(v, mul(sub(b, a), .5 * dt));
}
// x,z are longitude/latitude in sea-level arc metres; y is radial altitude.

function radial(x, z) {
  let a = x / radius(), b = z / radius(), c = Math.cos(b);
  return [ Math.sin(a) * c, Math.sin(b), Math.cos(a) * c ];
}

function basis(x, z) {
  let a = x / radius(), b = z / radius();
  return [ [ Math.cos(a), 0, -Math.sin(a) ], radial(x, z), [ -Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b) ] ];
}

function world(q) {
  return mul(radial(q[0], q[2]), radius() + q[1]);
}

function chart(v) {
  let n = Math.hypot(...v), R = radius();
  return n < 1e-9 ? [ 0, -R, 0 ] : [ Math.atan2(v[0], v[2]) * R, n - R, Math.asin(clamp(v[1] / n, -1, 1)) * R ];
}

function local(v, B) {
  return B.map(a => dot(a, v));
}

function global(v, B) {
  return add(add(mul(B[0], v[0]), mul(B[1], v[1])), mul(B[2], v[2]));
}

function chartMove(x, z, dx, dz, h = 0) {
  let B = basis(x, z), dist = Math.hypot(dx, dz);
  if (!dist) return [ x, z ];
  let a = dist / Math.max(1, radius() + h), t = norm(global([ dx, 0, dz ], B)), q = chart(mul(add(mul(B[1], Math.cos(a)), mul(t, Math.sin(a))), radius()));
  return [ q[0], q[2] ];
}

function hash3(x, y, z) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(cfg.seed, 1597334677) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return (n ^ n >>> 16) >>> 0;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function grad3(h, x, y, z) {
  let a = h & 15, u = a < 8 ? x : y, v = a < 4 ? y : a === 12 || a === 14 ? x : z;
  return (a & 1 ? -u : u) + (a & 2 ? -v : v);
}

function perlin3(x, y, z) {
  let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = fade(a), v = fade(b), w = fade(c);
  function g(i, j, k) {
    return grad3(hash3(X + i, Y + j, Z + k), a - i, b - j, c - k);
  }
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
// Gradient components for a hashed corner, matching grad3() (no allocation).
function gradX(h) {
  const a = h & 15;
  return (a < 8 ? a & 1 ? -1 : 1 : 0) + (a === 12 || a === 14 ? a & 2 ? -1 : 1 : 0);
}

function gradY(h) {
  const a = h & 15;
  return (a >= 8 ? a & 1 ? -1 : 1 : 0) + (a < 4 ? a & 2 ? -1 : 1 : 0);
}

function gradZ(h) {
  const a = h & 15;
  return a >= 4 && a !== 12 && a !== 14 ? a & 2 ? -1 : 1 : 0;
}

// 3D Perlin noise with its analytic gradient, written into out = [value, d/dx, d/dy, d/dz].
const perlinOut = [ 0, 0, 0, 0 ];
function perlin3d(x, y, z, out = perlinOut) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  const ux = fade(fx), uy = fade(fy), uz = fade(fz), dux = 30 * fx * fx * (fx * (fx - 2) + 1), duy = 30 * fy * fy * (fy * (fy - 2) + 1), duz = 30 * fz * fz * (fz * (fz - 2) + 1);
  const ha = hash3(X, Y, Z), hb = hash3(X + 1, Y, Z), hc = hash3(X, Y + 1, Z), hd = hash3(X + 1, Y + 1, Z), he = hash3(X, Y, Z + 1), hf = hash3(X + 1, Y, Z + 1), hg = hash3(X, Y + 1, Z + 1), hh = hash3(X + 1, Y + 1, Z + 1);
  const ax = gradX(ha), ay = gradY(ha), az = gradZ(ha), bx = gradX(hb), by = gradY(hb), bz = gradZ(hb), cx = gradX(hc), cy = gradY(hc), cz = gradZ(hc), dx = gradX(hd), dy = gradY(hd), dz = gradZ(hd);
  const ex = gradX(he), ey = gradY(he), ez = gradZ(he), fx2 = gradX(hf), fy2 = gradY(hf), fz2 = gradZ(hf), gx = gradX(hg), gy = gradY(hg), gz = gradZ(hg), hx = gradX(hh), hy = gradY(hh), hz = gradZ(hh);
  const va = ax * fx + ay * fy + az * fz, vb = bx * (fx - 1) + by * fy + bz * fz, vc = cx * fx + cy * (fy - 1) + cz * fz, vd = dx * (fx - 1) + dy * (fy - 1) + dz * fz;
  const ve = ex * fx + ey * fy + ez * (fz - 1), vf = fx2 * (fx - 1) + fy2 * fy + fz2 * (fz - 1), vg = gx * fx + gy * (fy - 1) + gz * (fz - 1), vh = hx * (fx - 1) + hy * (fy - 1) + hz * (fz - 1);
  const k1 = vb - va, k2 = vc - va, k3 = ve - va, k4 = va - vb - vc + vd, k5 = va - vc - ve + vg, k6 = va - vb - ve + vf, k7 = -va + vb + vc - vd + ve - vf - vg + vh;
  const uxy = ux * uy, uyz = uy * uz, uzx = uz * ux, uxyz = uxy * uz;
  out[0] = va + ux * k1 + uy * k2 + uz * k3 + uxy * k4 + uyz * k5 + uzx * k6 + uxyz * k7;
  out[1] = ax + ux * (bx - ax) + uy * (cx - ax) + uz * (ex - ax) + uxy * (ax - bx - cx + dx) + uyz * (ax - cx - ex + gx) + uzx * (ax - bx - ex + fx2) + uxyz * (-ax + bx + cx - dx + ex - fx2 - gx + hx) + dux * (k1 + uy * k4 + uz * k6 + uyz * k7);
  out[2] = ay + ux * (by - ay) + uy * (cy - ay) + uz * (ey - ay) + uxy * (ay - by - cy + dy) + uyz * (ay - cy - ey + gy) + uzx * (ay - by - ey + fy2) + uxyz * (-ay + by + cy - dy + ey - fy2 - gy + hy) + duy * (k2 + uz * k5 + ux * k4 + uzx * k7);
  out[3] = az + ux * (bz - az) + uy * (cz - az) + uz * (ez - az) + uxy * (az - bz - cz + dz) + uyz * (az - cz - ez + gz) + uzx * (az - bz - ez + fz2) + uxyz * (-az + bz + cz - dz + ez - fz2 - gz + hz) + duz * (k3 + ux * k6 + uy * k5 + uxy * k7);
  return out;
}

// Horizontal size of mountains grows with the height ceiling (reference: an
// Earth-like 8,849 m), so taller worlds get broad massifs instead of needles.
function terrainWidthScale() {
  return cfg.terrainAutoWidth === false ? 1 : clamp(Math.max(1, cfg.maxHeight) / 8849, .25, 40);
}

function terrainScaleEff() {
  return Math.max(.1, Math.min(cfg.terrainScale * terrainWidthScale(), radius() * .35));
}

// The seeded spot of the world's highest massif: the highest point of the
// mountain belts (without the massif) found inland: 1024 seeded spots away
// from the poles, the best six refined by hill climbing. Cached per world.
var peakCacheKey = [], peakCacheDir = null;
function peakDirection() {
  const k = peakCacheKey;
  if (peakCacheDir && k[0] === cfg.seed && k[1] === radius() && k[2] === cfg.terrainScale && k[3] === cfg.landBias && k[4] === cfg.coastDetail && k[5] === cfg.coastOctaves && k[6] === cfg.coastPersistence && k[7] === cfg.coastLacunarity && k[8] === cfg.maxHeight && k[9] === cfg.terrainAutoWidth && k[10] === cfg.terrainWarp) return peakCacheDir;
  const key = [ cfg.seed, radius(), cfg.terrainScale, cfg.landBias, cfg.coastDetail, cfg.coastOctaves, cfg.coastPersistence, cfg.coastLacunarity, cfg.maxHeight, cfg.terrainAutoWidth, cfg.terrainWarp ];
  const R = radius(), out = [ 0, 0, 0 ];
  // Inland by a margin, then as high as possible.
  const score = d => {
    const c = continentalField(d, R * .02);
    return (c > .3 ? 2 : -2) + Math.min(c, .6) * .5 + mountainMacro(d, out, true)[0] * 4;
  };
  // Seeded spots, then a hill climb from the best few.
  const starts = [];
  for (let i = 0; i < 1024; i++) {
    const lon = hash3(911 + i, 17, 3) / 4294967296 * Math.PI * 2, lat = (hash3(37, 911 + i, 5) / 4294967296 * 2 - 1) * .85, d = [ Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat) ];
    starts.push({ d, s: score(d) });
  }
  starts.sort((a, b) => b.s - a.s);
  let best = starts[0].d, top = starts[0].s;
  for (let n = 0; n < 6; n++) {
    let at = starts[n].d, here = starts[n].s;
    for (let step = Math.min(R * .1, terrainScaleEff() * 40), guard = 0; step > terrainScaleEff() * .3 && guard < 60; guard++) {
      const ax = Math.abs(at[1]) < .9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ], t1 = norm(cross(at, ax)), t2 = cross(at, t1);
      let moved = null;
      for (let a = 0; a < 8; a++) {
        const c = Math.cos(a * Math.PI / 4) * step / R, s = Math.sin(a * Math.PI / 4) * step / R, d = norm([ at[0] + t1[0] * c + t2[0] * s, at[1] + t1[1] * c + t2[1] * s, at[2] + t1[2] * c + t2[2] * s ]), sc = score(d);
        if (sc > here) {
          here = sc;
          moved = d;
        }
      }
      if (moved) at = moved; else step *= .5;
    }
    if (here > top) {
      top = here;
      best = at;
    }
  }
  peakCacheKey = key;
  peakCacheDir = best;
  return best;
}

// Radius of the highest massif's base: about 8x its height.
function peakMassifRadius() {
  return Math.min(radius() * .3, Math.max(terrainScaleEff() * 5, Math.max(1, cfg.maxHeight) * 8));
}

// Large-scale mountain mass (normalized height) before gully erosion: long
// belts with a high core range, a plateau on one side (like Tibet behind the
// Himalaya) and stepped mid-hills and foothills down to plains on the other,
// rolling uplands elsewhere, and the world's highest massif. Regional
// character varies along each belt. Writes [height, plateau, style] into out.
// With reuse, the slowly varying regional terms of the previous call are
// reused (for slope samples a few hundred metres away).
const macroOut = [ 0, 0, 0 ], macroSlow = [ 0, 0, 0, 0, 0 ];
function mountainMacro(d, out = macroOut, bare = false, reuse = false) {
  const R = radius(), scale = terrainScaleEff(), warp = cfg.terrainWarp, ws = terrainWidthScale();
  const P = bare ? d : peakDirection(), Wp = peakMassifRadius(), pd = bare ? Infinity : R * Math.hypot(d[0] - P[0], d[1] - P[1], d[2] - P[2]);
  // An irregular outline, not a circle.
  const S = macroSlow;
  if (!reuse) S[4] = pd < Wp * 1.5 ? geoNoise(d, Wp * .7, 67) : 0;
  const massif = pd < Wp * 1.5 ? 1 - smooth(clamp(pd / (Wp * (1 + .45 * S[4])), 0, 1)) : 0;
  // Domain warp bends belts and ranges into irregular curves.
  const wamp = warp * scale * .55 / R, wavelength = scale * 3.4, wd = norm([ d[0] + wamp * geoNoise(d, wavelength, 4), d[1] + wamp * geoNoise(d, wavelength, 5), d[2] + wamp * geoNoise(d, wavelength, 6) ]);
  // Major belts lie along the zero lines of continental-scale noise; "across"
  // is the signed distance (metres) from the belt's axis.
  const majorW = Math.min(R * .5, 3e6 * ws), mk = R / majorW, nd = perlin3d(wd[0] * mk + 13.71 + 2 * 19.19, wd[1] * mk - 28.13 + 2 * 7.37, wd[2] * mk + 41.91 - 2 * 11.53), n1 = nd[0];
  const gr = nd[1] * wd[0] + nd[2] * wd[1] + nd[3] * wd[2], gt = Math.hypot(nd[1] - gr * wd[0], nd[2] - gr * wd[1], nd[3] - gr * wd[2]), across = n1 / Math.max(.05, gt) * majorW;
  // Regional character along the belt: width, plateau, foothill reach and height (heavy-tailed: few giants).
  if (!reuse) {
    S[0] = geoNoise(d, majorW * .22, 61);
    S[1] = smooth(clamp(.55 + .9 * geoNoise(d, majorW * .3, 62), 0, 1));
    S[2] = smooth(clamp(geoNoise(d, majorW * .35, 8) * .8 + .5, 0, 1));
    S[3] = .04 * smooth(clamp((geoNoise(d, scale * 3.3, 9) + .3) / .9, 0, 1));
  }
  const style = S[0], plat = S[1], u = S[2];
  const s0 = .3 + .7 * Math.pow(u, 1.6), sm = 1.12 * massif - s0, strength = s0 + .5 * (sm + Math.sqrt(sm * sm + .0025));
  const coreW = scale * 4 * (1 + .45 * style) * (1 + 1.5 * massif), x = Math.abs(across);
  // Parallel ranges: noise stretched along the belt, short across it, so ranges
  // run with the belt but wander, split and end irregularly.
  const ka = R / (scale * 9), ks = 1 / (scale * 2.4), rn = perlin3(wd[0] * ka + across * ks + 3.1, wd[1] * ka - 7.7, wd[2] * ka + 5.3), crest = Math.exp(-4 * rn * rn);
  let belt, plateau = 0;
  if (across >= 0) {
    // Plateau side: the core range, then a high plateau with low ranges and basins.
    const leave = smooth(clamp((x - coreW * .45) / (coreW * .9), 0, 1)), reach = coreW * (3 + 10 * plat), end = 1 - smooth(clamp((x - reach) / (coreW * 3), 0, 1));
    plateau = leave * end * plat;
    belt = mix(.62 + .38 * crest, (.5 + .1 * crest) * plat, leave) * end;
  } else {
    // Foothill side: steps down through broad mid-hills, a last low ridge and then plains.
    const hillsW = coreW * (1.2 + .8 * plat), a = smooth(clamp((x - coreW * .35) / (coreW * .9), 0, 1)), b = smooth(clamp((x - coreW * .4 - hillsW) / (coreW * .7), 0, 1)), c = smooth(clamp((x - coreW * .9 - hillsW * 1.4) / (coreW * .5), 0, 1));
    belt = mix(.62 + .38 * crest, (.24 + .14 * crest) * (1 - b) + b * .07 * (1 - c) * (.5 + crest), a);
  }
  belt *= strength;
  // Uplands and minor ranges inland, away from the belts.
  const up = geoNoise(wd, scale * 14, 63) + .5 * geoNoise(wd, scale * 5.5, 64), uplands = .24 * Math.pow(smooth(clamp(up * 1.3 + .05, 0, 1)), 1.3) * (.6 + .4 * crest);
  // Individual mountains and massifs within the ranges, tens of km across.
  const pk = geoNoise(wd, scale * 3.2, 65) + .55 * geoNoise(wd, scale * 1.5, 66);
  // Everything here is smooth (no max/abs kinks): kinks would crease the gullies.
  const m = belt - uplands, top = .5 * (belt + uplands + Math.sqrt(m * m + .0004));
  out[0] = .02 + S[3] + top * (.78 + .34 * pk) + .04 * massif * massif;
  out[1] = plateau;
  out[2] = style;
  return out;
}

// One octave of gully stripes. On a jittered grid (cells 0.7 of the stripe
// wavelength) every cell carries a wave running along the slope; the waves
// are blended as phasors and the blend re-normalized, so stripes stay crisp
// where neighbouring cells disagree. (u, v): position in stripe wavelengths;
// (ax, ay): unit vector across the slope. Writes [cos, sin, d cos/du, d cos/dv,
// d sin/du, d sin/dv] into out.
// Technique: Clay John's "Eroded Terrain Noise", with the phasor
// normalization and slope masks of Rune Skovbo Johansen's erosion filter.
const gullyOut = [ 0, 0, 0, 0, 0, 0 ];
function gullyWave(u, v, ax, ay, salt, out = gullyOut) {
  const cu = u / .7, cv = v / .7, iu = Math.floor(cu), iv = Math.floor(cv), fu = cu - iu, fv = cv - iv, k = 4.39822971502571;
  // Blended phasor Z = sum(w e^(i ph)) and its derivatives (cell units); W = sum(w).
  let zr = 0, zi = 0, wt = 0, zru = 0, zrv = 0, ziu = 0, ziv = 0, wu = 0, wv = 0;
  for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) {
    // Grid points jittered by up to half a cell, weights reaching zero at 1.5
    // cells: points outside this 4x4 block never contribute, so no seams.
    const h = hash3(iu + i, iv + j, salt), pu = fu - i - ((h & 65535) / 65535 - .5), pv = fv - j - ((h >>> 16) / 65535 - .5), q = 1 - (pu * pu + pv * pv) / 2.25;
    if (q <= 0) continue;
    const w = q * q * q, dw = -3 * q * q * 2 / 2.25, ph = (pu * ax + pv * ay) * k + 1.5707963267948966, c = Math.cos(ph), sn = Math.sin(ph);
    zr += c * w;
    zi += sn * w;
    wt += w;
    // d(w e^(i ph)) = dw e^(i ph) + i w e^(i ph) dph, with dph = k (ax, ay).
    zru += c * dw * pu - sn * w * k * ax;
    zrv += c * dw * pv - sn * w * k * ay;
    ziu += sn * dw * pu + c * w * k * ax;
    ziv += sn * dw * pv + c * w * k * ay;
    wu += dw * pu;
    wv += dw * pv;
  }
  wt = Math.max(wt, 1e-12);
  // Normalize by W, then re-normalize the magnitude (floored at one half).
  const nr = zr / wt, ni = zi / wt, nru = (zru - nr * wu) / wt, nrv = (zrv - nr * wv) / wt, niu = (ziu - ni * wu) / wt, niv = (ziv - ni * wv) / wt, m2 = nr * nr + ni * ni, m = Math.sqrt(m2);
  if (m > .5) {
    out[0] = nr / m;
    out[1] = ni / m;
    // d cos(arg) = -sin(arg) d(arg), d(arg) = (nr dni - ni dnr) / m^2.
    const au = (nr * niu - ni * nru) / m2 / .7, av = (nr * niv - ni * nrv) / m2 / .7;
    out[2] = -out[1] * au;
    out[3] = -out[1] * av;
    out[4] = out[0] * au;
    out[5] = out[0] * av;
  } else {
    out[0] = nr * 2;
    out[1] = ni * 2;
    out[2] = nru * 2 / .7;
    out[3] = nrv * 2 / .7;
    out[4] = niu * 2 / .7;
    out[5] = niv * 2 / .7;
  }
  return out;
}

function easeOutSq(t) {
  const v = 1 - clamp(t, 0, 1);
  return 1 - v * v;
}

function smoothStartRamp(t, r) {
  return t >= r ? t - .5 * r : .5 * t * t / Math.max(r, 1e-9);
}

// Branching gullies carved into the macro slope (gx, gy, gz: normalized height
// per metre, tangent to the sphere). Each octave runs down the slope including
// the walls of the gullies already laid, so smaller gullies branch off larger
// ones. Later octaves only appear on gully walls, never on crests or valley
// floors, which keeps ridges sharp and floors clean. Gully walls reach about
// 35 degrees, but no deeper than about a third of the local relief (metres),
// so low hills only get the smaller gullies. Projected from the cube axes and
// blended. The slope the gullies add (normalized height per metre, tangent) is
// left in gullyGrad, so a finer pass can follow the carved terrain.
const gullyGrad = [ 0, 0, 0 ];
function gullyErosion(d, gx, gy, gz, relief, wave, spacing, octaves) {
  const R = radius(), H = Math.max(1, cfg.maxHeight), k0 = cfg.erosion ?? 1, cap = .35 * relief, G = gullyGrad;
  G[0] = G[1] = G[2] = 0;
  if (k0 <= 0 || cap < .5 || geoBand(wave, spacing) <= 0) return 0;
  let w0 = d[0] ** 16, w1 = d[1] ** 16, w2 = d[2] ** 16, ws = w0 + w1 + w2;
  // Plane weights fall to exactly zero, so skipping a plane leaves no seam;
  // mostly a single plane is evaluated.
  w0 = Math.max(0, w0 / ws - .08);
  w1 = Math.max(0, w1 / ws - .08);
  w2 = Math.max(0, w2 / ws - .08);
  ws = w0 + w1 + w2;
  let total = 0;
  for (let k = 0; k < 3; k++) {
    const w = (k === 0 ? w0 : k === 1 ? w1 : w2) / ws;
    if (w <= 0) continue;
    // Plane coordinates (metres), and the macro slope with respect to them
    // (metres per metre): moving within the plane also moves along its axis.
    const du0 = k === 0 ? d[1] : k === 1 ? d[2] : d[0], dv0 = k === 0 ? d[2] : k === 1 ? d[0] : d[1], dn = k === 0 ? d[0] : k === 1 ? d[1] : d[2];
    const gu0 = k === 0 ? gy : k === 1 ? gz : gx, gv0 = k === 0 ? gz : k === 1 ? gx : gy, gn = k === 0 ? gx : k === 1 ? gy : gz;
    const pu = du0 * R, pv = dv0 * R, su = (gu0 - gn * du0 / dn) * H, sv = (gv0 - gn * dv0 / dn) * H, sl = Math.hypot(su, sv);
    if (sl < 1e-9) continue;
    let mask = Math.max(easeOutSq(smoothStartRamp(sl * 12, 1.2)), .9 * smooth(clamp(relief / 2500, 0, 1)) * smooth(clamp(sl / .04, 0, 1))), du = su / sl * .7, dv = sv / sl * .7, fadeTo = 0, fu = 0, fv = 0, mu = 0, mv = 0, round = 1, h = 0, hu = 0, hv = 0, lambda = wave;
    for (let i = 0; i < octaves; i++) {
      const gate = geoBand(lambda, spacing);
      if (gate <= 0) break;
      // Walls of about 35 degrees, but never deeper than the local relief allows
      // (wavelengths stay fixed: varying them would bend stripes into rings).
      const amp = k0 * Math.min(.1 * lambda, cap);
      if (mask < 1e-4) {
        // Fully masked: this and every later octave just hold the value reached.
        h += fadeTo * amp * gate;
        hu += fu * amp * gate;
        hv += fv * amp * gate;
      } else {
        const dl = Math.max(1e-9, Math.hypot(du, dv)), ax = -dv / dl, ay = du / dl, g = gullyWave(pu / lambda, pv / lambda, ax, ay, 7919 * k + 31 * i + 101), c = g[0], s = g[1];
        // Steer later octaves down the walls of this one (smoothly across the crest and floor).
        const wall = -s / Math.sqrt(s * s + .0025) * amp * 6.283185307179586 / lambda;
        du += wall * ax;
        dv += wall * ay;
        // The value and its slope blend from the held value toward this octave's wave.
        const v = mix(fadeTo, c, mask);
        fu = mix(fu, g[2] / lambda, mask) + (c - fadeTo) * mu;
        fv = mix(fv, g[3] / lambda, mask) + (c - fadeTo) * mv;
        h += v * amp * gate;
        hu += fu * amp * gate;
        hv += fv * amp * gate;
        fadeTo = v;
        const r = mix(0, .1, clamp(c + .5, 0, 1)) * round;
        // The next mask, and its slope (for the gradient left in gullyGrad).
        const mc = clamp(mask, 0, 1), pm = 1 - Math.pow(1 - mc, 1.5), dpm = 1.5 * Math.sqrt(1 - mc), t = smoothStartRamp(Math.abs(s) * 1.25, r * 1.25), e = easeOutSq(t);
        const de = t < 1 ? 2 * (1 - t) * 1.25 * (Math.abs(s) * 1.25 >= r * 1.25 ? 1 : Math.abs(s) * 1.25 / Math.max(r * 1.25, 1e-9)) * Math.sign(s) / lambda : 0;
        mu = dpm * mu * e + pm * de * g[4];
        mv = dpm * mv * e + pm * de * g[5];
        mask = pm * e;
      }
      round *= 2;
      lambda *= .5;
    }
    total += w * h;
    // Back to a tangent vector: the in-plane slope plus the matching change along the axis.
    const gnn = -(hu * du0 + hv * dv0) * dn, f = w / H;
    if (k === 0) {
      G[0] += gnn * f;
      G[1] += (hu + gnn * du0 / dn) * f;
      G[2] += (hv + gnn * dv0 / dn) * f;
    } else if (k === 1) {
      G[1] += gnn * f;
      G[2] += (hu + gnn * du0 / dn) * f;
      G[0] += (hv + gnn * dv0 / dn) * f;
    } else {
      G[2] += gnn * f;
      G[0] += (hu + gnn * du0 / dn) * f;
      G[1] += (hv + gnn * dv0 / dn) * f;
    }
  }
  return total / H;
}

// Continuous spherical heightfield. All wavelengths are physical metres (scaled on miniature planets).
// Sample on the unit sphere, rather than a longitude/latitude image, to avoid pole and face seams.

let summitKey = "", summitLocation = null, terrainReference = 1, summitCrowns = [];
// Rain shadow (0-1) of the last rawTerrain sample: high plateaus behind the ranges are dry.
var terrainDry = 0;

function geoNoise(d, w, offset = 0) {
  let k = radius() / Math.max(.02, w);
  return perlin3(d[0] * k + 13.71 + offset * 19.19, d[1] * k - 28.13 + offset * 7.37, d[2] * k + 41.91 - offset * 11.53);
}

function geoBand(w, spacing) {
  return 1 - smooth(clamp((spacing / w - .18) / .4, 0, 1));
}
// Round the cusp of ridged Perlin at a physical scale, rather than producing razor edges.

function roundedRidgeAbs(n, w) {
  let a = Math.abs(n), e = Math.min(.2, 2 * cfg.summitCrownRadius / Math.max(.02, w));
  return e > 0 && a < e ? .5 * (e + a * a / e) : a;
}
// WorldGen-style normalized fractal Perlin sampled in seamless 3D sphere space.
// Use a fixed amplitude denominator for all LODs so filtering does not amplify coarse noise.

function continentalField(d, spacing = 0) {
  let R = radius(), S = Math.min(1, R / 1e5), scale = Math.max(.1, Math.min(cfg.terrainScale, R * .35)), w = Math.min(R * .65, Math.max(scale * 28, R * .42, 8e5 * S)), amp = 1, sum = 0, total = 0;
  for (let i = 0; i < cfg.coastOctaves; i++) {
    let a = amp * (i === 0 ? 1 : cfg.coastDetail), gate = geoBand(w, spacing);
    if (a > 0 && gate > 0) sum += a * gate * geoNoise(d, w, 130 + i);
    total += a;
    w /= cfg.coastLacunarity;
    amp *= cfg.coastPersistence;
  }
  return 2 * sum / Math.max(1, total) + cfg.landBias + .1;
}

function rawTerrain(d, spacing = 0) {
  spacing = Math.max(spacing, terrainMinSpacing());
  let R = radius(), scale = terrainScaleEff(), rough = cfg.mountainRuggedness, warp = cfg.terrainWarp, detail = cfg.terrainDetail;
  terrainDry = 0;
  let coast = continentalField(d, spacing), land = smooth(clamp(coast / .23, 0, 1));
  if (land <= 0) return 0;
  // Mountain mass, and its slope from two nearby samples along the surface.
  const m0 = mountainMacro(d), H0 = m0[0], plateau = m0[1], style = m0[2];
  terrainDry = plateau;
  // Branching gullies and spurs carved into every slope; plateaus stay smoother.
  let h = land * Math.max(0, H0), relief = Math.max(0, H0 - .02) * cfg.maxHeight;
  if (relief * .35 >= 1 && (cfg.erosion ?? 1) > 0) {
    const ax = Math.abs(d[1]) < .9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ], t1 = norm(cross(d, ax)), t2 = cross(d, t1), step = scale * .05, e = step / R;
    const H1 = mountainMacro(norm([ d[0] + t1[0] * e, d[1] + t1[1] * e, d[2] + t1[2] * e ]), macroOut, false, true)[0], H2 = mountainMacro(norm([ d[0] + t2[0] * e, d[1] + t2[1] * e, d[2] + t2[2] * e ]), macroOut, false, true)[0];
    const sx = (H1 - H0) / step, sy = (H2 - H0) / step, carve = (.4 + .85 * cfg.valleyCarving) * (1 - .6 * plateau) * (.8 + .3 * style);
    const gx = t1[0] * sx + t2[0] * sy, gy = t1[1] * sx + t2[1] * sy, gz = t1[2] * sx + t2[2] * sy, big = carve * gullyErosion(d, gx, gy, gz, relief, scale * 1.1, spacing, 6);
    // A second, finer pass follows the carved slopes: ribs and couloirs on every face.
    let fine = 0;
    // Patchy rather than uniform, so the small gullies do not line up like a comb.
    if (geoBand(scale * .05, spacing) > 0) fine = carve * .8 * smooth(clamp(.45 + .9 * geoNoise(d, scale * .13, 69), 0, 1)) * gullyErosion(d, gx + carve * gullyGrad[0], gy + carve * gullyGrad[1], gz + carve * gullyGrad[2], relief, scale * .05, spacing, 5);
    h = land * Math.max(0, H0 + big + fine);
  }
  // Fine topography: independent ridges, ledges, gullies and rough rock, continuing to centimetre scales.
  // Amplitudes fall with wavelength so high frequencies do not create full-height spikes.
  let exposure = land * smooth(clamp(h / .25, 0, 1)), reliefScale = Math.min(1, cfg.maxHeight / 100), microScale = Math.min(1, R / 1e3), den = Math.max(1, cfg.maxHeight);
  if (detail > 0 && exposure > 0) {
    const bands = [ [ scale * .23, .02 * den ], [ scale * .071, .008 * den ], [ 220 * microScale, 22 * reliefScale * microScale ], [ 70 * microScale, 7.8 * reliefScale * microScale ], [ 19 * microScale, 2.6 * reliefScale * microScale ], [ 5.2 * microScale, .72 * reliefScale * microScale ], [ cfg.summitWidth * microScale, .26 * reliefScale * microScale ], [ .62 * microScale, .065 * reliefScale * microScale ], [ .16 * microScale, .013 * reliefScale * microScale ] ];
    for (let i = 0; i < bands.length; i++) {
      let [ w, a ] = bands[i], gate = geoBand(w, spacing);
      if (gate <= 0) continue;
      let n = geoNoise(d, w, 45 + i), jag = .5 - roundedRidgeAbs(n * 1.4, w), v = mix(n, jag, rough * (i < 4 ? .6 : .35));
      h += exposure * detail * a / den * v * gate;
    }
  }
  // Embedded outcrops and slabs are part of the collision heightfield.
  if (cfg.rockRelief > 0 && land > 0) {
    let rockMask = land * smooth(clamp(h / .045, 0, 1)), w = 9 * microScale, gate = geoBand(w, spacing);
    if (gate > 0 && rockMask > 0) {
      let n = geoNoise(d, w, 151), cluster = smooth(clamp((n + .12) / .62, 0, 1)), fineW = 2.5 * microScale, fineGate = geoBand(fineW, spacing), fine = fineGate > 0 ? smooth(clamp((geoNoise(d, fineW, 152) - .04) / .56, 0, 1)) : 0;
      let slab = smooth(clamp((n - .08) / .54, 0, 1)), relief = (slab * 1.9 + cluster * fine * .8 * fineGate) * microScale * reliefScale;
      h += rockMask * cfg.rockRelief * relief / den * gate;
    }
  }
  return Math.max(0, h);
}

function baseTerrainDir(d) {
  return rawTerrain(d, 0) * cfg.maxHeight;
}

function normalizedHeight(h) {
  let ratio = h / Math.max(.001, terrainReference);
  return cfg.maxHeight * (ratio <= 1 ? ratio * .997 : 1 - .003 * Math.exp(-(ratio - 1) * 30));
}
// Carve an asymmetric headwall into selected natural peaks, never add a tall mound.
// The shelf stays near the original crest; the face cuts down and opens into
// a widening, irregular valley. It is a continuous spherical heightfield.

function summitCliffHeight(d, h, spacing, w) {
  let R = radius();
  for (let c of summitCrowns) {
    let scale = Math.min(1, R / 1e5), depth = Math.min(c.h * .55, Math.max(45 * scale, Math.min(450 * scale, c.h * .13))), reach = Math.min(R * .08, Math.max(w * 3, depth * 3.2)), bound = reach * 1.6;
    if (depth < .5 || R * R * dot(sub(d, c.d), sub(d, c.d)) > bound * bound) continue;
    let along = R * dot(d, c.forward), across = R * dot(d, c.side);
    if (along < -w || along > reach) continue;
    let lip = w * .6 + .065 * across + .065 * w * Math.sin(across / Math.max(.1, w * .24) + c.noise * 5), run = along - lip;
    let rough = (geoNoise(d, Math.max(.5, w * .37), 91) - c.noise) * .24 * geoBand(Math.max(.5, w * .37), spacing);
    let ledge = c.h - .045 * along - .035 * Math.abs(across) + rough;
    if (run <= 0) {
      let side = 1 - smooth(clamp((Math.abs(across) - w * .28) / (w * .45), 0, 1)), rear = 1 - smooth(clamp((-along - w * .28) / (w * .72), 0, 1));
      h = mix(h, ledge, side * rear);
      continue;
    }
    let core = w * .28 + run * .65, outer = w * .73 + run * 1.05;
    let side = 1 - smooth(clamp((Math.abs(across) - core) / Math.max(.1, outer - core), 0, 1));
    if (side <= 0) continue;
    let fade = 1 - smooth(clamp((along - reach * .62) / (reach * .38), 0, 1)), faceWidth = Math.max(.16, w * .55);
    let rock = (geoNoise(d, Math.max(.5, 18 * scale), 93) * 2.1 + geoNoise(d, Math.max(.3, 63 * scale), 94) * 5) * scale;
    let retreat = depth * (1 - Math.exp(-run / faceWidth)) + run * .62, profile = ledge - retreat + rock * smooth(clamp(run / (w * 2), 0, 1));
    h = mix(h, Math.min(h, profile), side * fade);
  }
  return clamp(h, 0, cfg.maxHeight);
}

function terrainDir(d, spacing = 0) {
  spacing = Math.max(spacing, terrainMinSpacing());
  if (cfg.maxHeight <= 0) return 0;
  let h = normalizedHeight(rawTerrain(d, spacing)), R = radius(), w = Math.min(cfg.summitCrownRadius, R * .08);
  if (w <= 0) return h;
  if (cfg.summitCliffs) return summitCliffHeight(d, h, spacing, w);
  // Preserve the natural peak and its surrounding geology. Within the selected natural crowns,
  // blend in a shallow convex cap with bounded centimetre-scale roughness. Outside the radius the original heightfield is untouched.
  let limit = (w / R) ** 2;
  for (let c of summitCrowns) {
    let dx = d[0] - c.d[0], dy = d[1] - c.d[1], dz = d[2] - c.d[2], dist2 = dx * dx + dy * dy + dz * dz;
    if (dist2 >= limit) continue;
    let along = R * dot(d, c.forward), across = R * dot(d, c.side), t = Math.hypot(along / w, across / (w * .6));
    if (t >= 1) continue;
    let rough = (geoNoise(d, Math.max(.5, w * .37), 91) - c.noise) * .65 * geoBand(Math.max(.5, w * .37), spacing) + (geoNoise(d, Math.max(.35, w * .14), 92) - c.noise2) * .16 * geoBand(Math.max(.35, w * .14), spacing), ledge = c.h - .055 * along - .1 * Math.abs(across) - .018 * along * along + rough, edge = .53 + .13 * Math.sin(Math.atan2(across, along) * 3 + .8), blend = 1 - smooth(clamp((t - edge) / (1 - edge), 0, 1));
    h = mix(h, ledge, blend);
    break;
  }
  return clamp(h, 0, cfg.maxHeight);
}

function terrain(x, z) {
  return terrainDir(radial(x, z));
}

function groundHeight(x, z) {
  return terrain(x, z);
}

// Ground height without detail finer than "spacing" metres. Skipped detail
// is a few metres at most, so callers re-check near misses at full detail.
function groundHeightCoarse(x, z, spacing) {
  return terrainDir(radial(x, z), spacing);
}

function faceDir(f, u, v) {
  switch (f) {
   case 0:
    return norm([ 1, v, u ]);

   case 1:
    return norm([ -1, v, -u ]);

   case 2:
    return norm([ u, 1, v ]);

   case 3:
    return norm([ u, -1, -v ]);

   case 4:
    return norm([ u, v, 1 ]);

   default:
    return norm([ -u, v, -1 ]);
  }
}

function facePoint(f, u, v, spacing = 0) {
  let d = faceDir(f, u, v), h = terrainDir(d, spacing);
  return {
    d: d,
    h: h,
    dry: terrainDry,
    p: mul(d, radius() + h)
  };
}

const logDepth = !!gl.getExtension("EXT_frag_depth");

let depthFactor = 1;

const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ? "highp" : "mediump";

// Ground grid painted by the terrain shader. Each fragment's chart coordinates
// are measured relative to a nearby sea-level anchor (computed in double
// precision on the CPU), so lines stay sharp at planetary distances and follow
// the rendered surface exactly, with terrain occlusion for free.
const gridPaintAvailable = precision === "highp" && !!gl.getExtension("OES_standard_derivatives") && gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) >= 96;

// Nested cube grid, ground part. For every rank the terrain fragment finds the
// grid cell it sits in (including which altitude layer), and paints the cell
// borders that belong to the visible block with that cell's ring opacity, so
// whatever part of the cube block lies underground shows on the surface.
const gridPaintGLSL = gridPaintAvailable ? `uniform float gridPaintOn;uniform mat3 gridFrame;uniform vec3 gridEyeA;uniform vec3 gridGeo;uniform vec4 gridN0[8];uniform vec4 gridN1[8];uniform vec4 gridN2[8];uniform vec4 gridN3[8];uniform vec4 gridN4[8];
float gridBand(float d,float fw,float px){return 1.-smoothstep(px*.5-.5,px*.5+.5,d/max(fw,1e-7));}
float nestRing(float x,float y,float z,vec4 c,vec4 b,vec4 yb){
 if(x<b.x||x>b.y||z<b.z||z>b.w||y<yb.x||y>yb.y)return 99.;
 return max(max(abs(x-c.x),abs(z-c.y)),abs(y-c.z));
}
float nestAlpha(float ring,float base,float keep){return ring>50.?0.:ring<.5?base:base*pow(max(keep,1e-4),ring);}
vec3 paintGrid(vec3 lit){
 vec3 w=gridFrame*world+gridEyeA;
 float R=gridGeo.x,sa=gridGeo.y,ca=gridGeo.z,up=R+w.y;
 float Z=up*ca-w.z*sa,Y=up*sa+w.z*ca,h=sqrt(w.x*w.x+Z*Z);
 vec2 chart=vec2(atan(w.x,Z),atan(w.z-sa*w.x*w.x/max(1e-3,h+Z),h*ca+Y*sa))*R;
 float hgt=max(0.,(w.x*w.x+w.z*w.z+w.y*(2.*R+w.y))/(sqrt(w.x*w.x+w.z*w.z+up*up)+R));
 for(int i=0;i<8;i++){
  vec4 n0=gridN0[i],n1=gridN1[i],n2=gridN2[i],n3=gridN3[i],n4=gridN4[i];
  if(n0.w<=.002)continue;
  vec2 uv=n0.xy+chart/n0.z,fw=fwidth(uv),cell=floor(uv),near=floor(uv+.5),d=abs(uv-near);
  float cy=floor(hgt/n0.z);
  float rx=min(nestRing(near.x-1.,cy,cell.y,n2,n3,n4),nestRing(near.x,cy,cell.y,n2,n3,n4));
  float rz=min(nestRing(cell.x,cy,near.y-1.,n2,n3,n4),nestRing(cell.x,cy,near.y,n2,n3,n4));
  float dense=1.-smoothstep(.033,.083,max(fw.x,fw.y));
  vec2 along=1.-(1.-n4.z)*(1.-abs(2.*fract(uv)-1.));
  float line=max(gridBand(d.x,fw.x,n2.w)*nestAlpha(rx,n0.w,n1.w)*along.y,gridBand(d.y,fw.y,n2.w)*nestAlpha(rz,n0.w,n1.w)*along.x)*dense;
  lit=mix(lit,n1.rgb,clamp(line,0.,1.));
 }
 return lit;
}
` : "";

const vs = `precision ${precision} float;attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute float forestMask;varying float forestCoverage;uniform mat4 vp;uniform vec3 eye;uniform mat3 modelBasis;uniform vec3 modelOffset;uniform vec3 texturePhase;varying vec3 surfacePos;varying vec3 surfaceNormal;varying vec3 col;varying vec3 world;varying vec3 normal;varying float d;void main(){col=c;forestCoverage=forestMask;surfacePos=p+texturePhase;surfaceNormal=n;normal=modelBasis*n;world=modelBasis*p+modelOffset;d=length(world-eye);gl_Position=vp*vec4(world,1.);}`;

const fs = `${gridPaintAvailable ? "#extension GL_OES_standard_derivatives : enable\n" : ""}precision ${precision} float;varying vec3 col;varying vec3 world;varying vec3 normal;varying vec3 surfacePos;varying vec3 surfaceNormal;varying float d;varying float forestCoverage;uniform vec3 eye;uniform float fogOn;uniform float fogDistance;uniform float material;uniform float textureStrength;uniform sampler2D surfaceTex;uniform vec3 sunDir;
${atmosphereGLSL}
${gridPaintGLSL}
// Impact bullseye, painted by distance on the rendered surface so it lies on
// whatever face you would hit. impactInfo: outer radius (m), on, pulse phase, urgency.
uniform vec3 impactPos;uniform vec4 impactInfo;
float impactRing(float d,float r,float w){return 1.-smoothstep(w*.5,w,abs(d-r));}
vec3 paintImpact(vec3 lit){
 float d=length(world-impactPos)/max(impactInfo.x,.01);
 if(d>1.6)return lit;
 float pulse=fract(impactInfo.z),a=max(max(impactRing(d,1.,.07),impactRing(d,.62,.06)),impactRing(d,.3,.06));
 a=max(a,1.-smoothstep(.08,.12,d));
 a=max(a,impactRing(d,pulse*1.5,.09)*(1.-pulse));
 a*=.55+.45*impactInfo.w;
 return mix(lit,mix(vec3(1.,.2,.12),vec3(1.,.75,.55),1.-smoothstep(0.,.12,d)),clamp(a,0.,1.));
}
vec4 terrainTex(vec3 q,vec3 w,float scale){q/=scale;return texture2D(surfaceTex,q.zy)*w.x+texture2D(surfaceTex,q.xz)*w.y+texture2D(surfaceTex,q.xy)*w.z;}
void main(){vec3 N=normalize(normal),sun=sunDir;vec3 albedo=col;float detail=1.;
if(material>.5&&textureStrength>.001){vec3 w=pow(abs(normalize(surfaceNormal)),vec3(5.));w/=max(.001,w.x+w.y+w.z);
vec4 regional=terrainTex(surfacePos,w,8192.),slopeTex=terrainTex(surfacePos,w,1024.);
float green=clamp((col.g-col.r)*10.,0.,1.),snow=smoothstep(.60,.87,col.r),water=smoothstep(.08,.20,col.b-col.r)*(1.-green),forest=clamp(forestCoverage,0.,1.);
float rockDetail=(regional.r-.5)*.62+(slopeTex.r-.5)*.87+(slopeTex.a-.5)*.72;
float snowDetail=(regional.b-.5)*.42+(slopeTex.b-.5)*.75+(slopeTex.a-.5)*.52;
float meadowDetail=(regional.r-.5)*.40+(slopeTex.r-.5)*.48;
detail=mix(mix(rockDetail,meadowDetail,green),snowDetail,snow);
if(forest>.003){vec4 canopy=terrainTex(surfacePos,w,256.);float canopyShade=(canopy.g-.5)*1.22;float groveShade=(regional.g-.5)*.52;detail=mix(detail,meadowDetail*.5+groveShade+canopyShade,forest);}
if(d<4000.){vec4 nearTex=terrainTex(surfacePos,w,16.);float nearFade=1.-smoothstep(450.,4000.,d);detail+=(nearTex.r-.5)*.42*nearFade*(1.-forest*.7)*(1.-snow*.5);}
detail=clamp(1.+detail*textureStrength*(1.-water*.95),.32,1.65);albedo*=detail;}
float light=.24+.86*max(0.,dot(N,sun));vec3 lit=albedo*light+albedo*vec3(.035,.055,.075)*max(0.,N.y);
${gridPaintAvailable ? "if(gridPaintOn>.5)lit=paintGrid(lit);" : ""}
if(impactInfo.y>.5)lit=paintImpact(lit);
if(fogOn>.5&&d>.01){vec3 ray=normalize(world-eye);float column=atmosphereColumn(ray,d/max(1.,fogDistance));vec3 extinction=exp(-column*vec3(.095,.20,.42));lit=lit*extinction+scatterDepth(column,ray,sun)*.78;}gl_FragColor=vec4(clamp(lit,0.,1.),1.);}`;

function shader(type, src) {
  if (logDepth && type === gl.VERTEX_SHADER && src.includes("gl_Position") && !src.includes("uv=a;")) {
    src = src.replace("void main()", "varying highp float logZ;uniform highp float logFar;void main()");
    let k = src.lastIndexOf("}");
    src = src.slice(0, k) + "logZ=max(1e-6,1.0+gl_Position.w);gl_Position.z=(2.0*log2(logZ)/logFar-1.0)*gl_Position.w;" + src.slice(k);
    src = src.replace("gl_Position=vec4(2.,2.,2.,1.);alpha=0.;", "gl_Position=vec4(2.,2.,2.,1.);logZ=2.;alpha=0.;");
  }
  if (logDepth && type === gl.FRAGMENT_SHADER && !src.includes("uniform vec3 fwd;")) {
    src = "#extension GL_EXT_frag_depth : enable\n" + src.replace("void main()", "varying highp float logZ;uniform highp float logFar;void main()");
    let k = src.lastIndexOf("}");
    src = src.slice(0, k) + "gl_FragDepthEXT=log2(max(logZ,1e-6))/logFar;" + src.slice(k);
  }
  let s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw Error((type === gl.VERTEX_SHADER ? "Vertex" : "Fragment") + " shader compilation failed: " + message);
  }
  return s;
}

let prog = gl.createProgram();

gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));

gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));

gl.linkProgram(prog);

if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));

gl.useProgram(prog);

const loc = {
  logFar: gl.getUniformLocation(prog, "logFar"),
  p: gl.getAttribLocation(prog, "p"),
  n: gl.getAttribLocation(prog, "n"),
  c: gl.getAttribLocation(prog, "c"),
  forest: gl.getAttribLocation(prog, "forestMask"),
  textureStrength: gl.getUniformLocation(prog, "textureStrength"),
  vp: gl.getUniformLocation(prog, "vp"),
  basis: gl.getUniformLocation(prog, "modelBasis"),
  offset: gl.getUniformLocation(prog, "modelOffset"),
  eye: gl.getUniformLocation(prog, "eye"),
  fog: gl.getUniformLocation(prog, "fogOn"),
  fogDistance: gl.getUniformLocation(prog, "fogDistance"),
  material: gl.getUniformLocation(prog, "material"),
  tex: gl.getUniformLocation(prog, "surfaceTex"),
  phase: gl.getUniformLocation(prog, "texturePhase"),
  sun: gl.getUniformLocation(prog, "sunDir")
};
// The sun sits about 38 degrees above the player's south-east horizon and
// travels with them, so it is always day where you fly but slopes get real
// directional light and shade.
const SUN_LOCAL = norm([ .5, .62, -.6 ]);

const gridPaintLoc = Object.fromEntries([ "gridPaintOn", "gridFrame", "gridEyeA", "gridGeo", "gridN0", "gridN1", "gridN2", "gridN3", "gridN4" ].map(k => [ k, gl.getUniformLocation(prog, k) ]));
let gridPaintActive = false, impactState = null;
const impactLoc = { pos: gl.getUniformLocation(prog, "impactPos"), info: gl.getUniformLocation(prog, "impactInfo") };

// The bullseye radius grows with distance so it stays readable from afar.
function impactRadius(dist) {
  return clamp(dist * .03, 4, 5e3);
}
function bindImpactPaint(we, B) {
  const on = !!(impactState && cfg.prediction && active);
  if (!on) {
    gl.uniform4f(impactLoc.info, 0, 0, 0, 0);
    return;
  }
  const t = performance.now() / 1e3, rate = .8 + 4 / (impactState.tti + .6);
  gl.uniform3fv(impactLoc.pos, local(sub(impactState.pos, we), B));
  gl.uniform4f(impactLoc.info, impactRadius(impactState.dist), 1, t * rate % 1, clamp(1.4 - impactState.tti / 8, .3, 1));
}

function setGridPaint(on) {
  if (gridPaintAvailable) gl.uniform1f(gridPaintLoc.gridPaintOn, on && gridPaintActive ? 1 : 0);
}
// Per-frame inputs for the painted ground grid: a sea-level anchor snapped to
// 10 km near the player, the rotation from the camera frame into the anchor's
// east/up/north frame, and for each rank its phase, colour, opacity rule and
// the visible cube block in anchor-relative cell indices.
function bindGridPaint(p, we, B, nest) {
  const R = radius();
  gridPaintActive = gridPaintAvailable && active && !!p && cfg.grid && cfg.gridSurfaceLines && !!nest && nest.some(n => n);
  if (!gridPaintAvailable) return;
  setGridPaint(true);
  if (!gridPaintActive) return;
  const latMax = Math.PI / 2 * R, snap = Math.min(1e4, R / 4), xA = Math.round(p.x / snap) * snap, zA = clamp(Math.round(p.z / snap) * snap, -latMax, latMax), BA = basis(xA, zA), A = world([ xA, 0, zA ]);
  const frame = [];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) frame.push(dot(BA[r], B[c]));
  gl.uniformMatrix3fv(gridPaintLoc.gridFrame, false, frame);
  gl.uniform3fv(gridPaintLoc.gridEyeA, local(sub(we, A), BA));
  gl.uniform3f(gridPaintLoc.gridGeo, R, Math.sin(zA / R), Math.cos(zA / R));
  const dpr = canvas.width / Math.max(1, canvas.clientWidth), u = [ [], [], [], [], [] ];
  for (let i = 0; i < gridSizes.length; i++) {
    const n = nest[i], step = gridSizes[i];
    if (!n) {
      for (const a of u) a.push(0, 0, 0, 0);
      continue;
    }
    const bx = Math.floor(xA / step), bz = Math.floor(zA / step), { c, lo, hi } = n.block;
    u[0].push(xA / step - bx, zA / step - bz, step, n.base);
    u[1].push(...gridColor(i), n.keep);
    u[2].push(c[0] - bx, c[2] - bz, c[1], cfg.gridRankWidth[i] * dpr);
    u[3].push(lo[0] - bx, hi[0] - bx, lo[2] - bz, hi[2] - bz);
    u[4].push(lo[1], hi[1], cfg.gridRankMid[i], 0);
  }
  u.forEach((a, k) => gl.uniform4fv(gridPaintLoc["gridN" + k], a));
}

function view(eye, target, up = [ 0, 1, 0 ]) {
  let z = norm(sub(eye, target)), x = norm(cross(up, z)), y = cross(z, x);
  return [ x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1 ];
}

function horizontalToVerticalFov(deg, aspect) {
  return 2 * Math.atan(Math.tan(deg * Math.PI / 360) / Math.max(.01, aspect));
}

function perspective(fov, aspect, near, far) {
  let f = 1 / Math.tan(fov / 2);
  return [ f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0 ];
}

function matmul(a, b) {
  let r = new Float32Array(16);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k];
  return r;
}
// Seamless, repeatable procedural material map: rock, grass, and fine scree channels.
// A reusable, tileable material texture: rock, shaded crowns, snow, relief.
// Built away from the rendering thread; the neutral placeholder is valid immediately.

function makeSurface() {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([ 128, 128, 128, 128 ]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const uploadPixels = (data, size) => {
    const old = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, bound);
    gl.activeTexture(old);
  };
  try {
    const url = URL.createObjectURL(new Blob([ landscapePixels.toString() + ";self.onmessage=()=>{const data=landscapePixels(512);self.postMessage(data,[data.buffer])}" ], {
      type: "text/javascript"
    })), worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = e => {
      uploadPixels(e.data, 512);
      worker.terminate();
    };
    worker.onerror = () => {
      worker.terminate();
      console.warn("Landscape texture worker unavailable; generating fallback");
      uploadPixels(landscapePixels(256), 256);
    };
    worker.postMessage(0);
  } catch (e) {
    uploadPixels(landscapePixels(256), 256);
  }
  return tex;
}

let surfaceTex=null; function ensureSurface(){if(!surfaceTex)surfaceTex=makeSurface();}

gl.uniform1i(loc.tex, 0);

const mobile = matchMedia("(pointer:coarse)").matches, chunks = new Map(), IDENTITY = [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ];

let leaves = [], roots = [], queue = [], lastLod = null;

function upload(v, ix) {
  let b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, v instanceof Float32Array ? v : new Float32Array(v), gl.STATIC_DRAW);
  let ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix instanceof Uint16Array ? ix : new Uint16Array(ix), gl.STATIC_DRAW);
  return {
    b: b,
    ib: ib,
    count: ix.length
  };
}

function freeMesh(m) {
  if (m) {
    gl.deleteBuffer(m.b);
    gl.deleteBuffer(m.ib);
    if (m.forestBuffer) gl.deleteBuffer(m.forestBuffer);
  }
}

function node(face, level, i, j) {
  let span = 2 / 2 ** level, u = -1 + i * span, v = -1 + j * span, d = faceDir(face, u + span / 2, v + span / 2);
  return {
    face: face,
    level: level,
    i: i,
    j: j,
    span: span,
    u: u,
    v: v,
    d: d,
    key: [ face, level, i, j ].join(",")
  };
}

function terrainMinSpacing() {
  return clamp(cfg.terrainSampleMin ?? 1, .25, 16);
}

function terrainMaxLevel(R) {
  return clamp(Math.floor(Math.log2(2 * R / (8 * terrainMinSpacing()))), 0, 32);
}

function terrainMeshSteps(n) {
  let size = n ? radius() * n.span : Infinity, near = size < 1800, mid = size < 28e3, q = cfg.terrainMesh;
  let base = q === "low" ? near ? mobile ? 12 : 16 : 8 : q === "balanced" ? near ? mobile ? 24 : 32 : mid ? mobile ? 20 : 24 : 16 : q === "ultra" ? near ? mobile ? 64 : 80 : mid ? mobile ? 48 : 64 : mobile ? 32 : 48 : near ? mobile ? 40 : 56 : mid ? mobile ? 32 : 40 : mobile ? 24 : 32;
  // Higher vertex density on landscape-scale patches without increasing close-ground density.
  // Keep all patch indices within Uint16 limits, including skirts and vegetation.
  const density = cfg.terrainMeshDensity ?? 1, distant = near ? 1 : cfg.distantDetail;
  return Math.min(mobile ? 128 : 160, Math.max(1, Math.floor(size / terrainMinSpacing())), Math.max(8, Math.round(base * density * distant / 4) * 4));
}

function terrainBudget() {
  let q = cfg.terrainMesh, base = q === "low" ? {
    cap: mobile ? 150 : 220,
    ratio: mobile ? .24 : .17,
    cache: mobile ? 40 : 90
  } : q === "balanced" ? {
    cap: mobile ? 200 : 300,
    ratio: mobile ? .18 : .12,
    cache: mobile ? 60 : 120
  } : q === "ultra" ? {
    cap: mobile ? 360 : 600,
    ratio: mobile ? .095 : .058,
    cache: mobile ? 64 : 144
  } : {
    cap: mobile ? 285 : 460,
    ratio: mobile ? .115 : .072,
    cache: mobile ? 56 : 128
  };
  return {
    ...base,
    cap: Math.max(24, Math.round(base.cap * (cfg.terrainPatchMultiplier ?? 1))),
    baseCap: base.cap,
    byteCap: (mobile ? 256 : 512) * 1024 * 1024
  };
}

function treePatchLimit() {
  const q = cfg.terrainMesh;
  return (q === "low" ? 380 : q === "balanced" ? 800 : q === "ultra" ? 2100 : 1500) * (cfg.treeDistanceScale ?? 3);
}

function treePatchCount() {
  return cfg.terrainMesh === "ultra" ? mobile ? 450 : 700 : mobile ? 320 : 500;
}

function estimatePatchBytes(n) {
  const k = terrainMeshSteps(n), v = (k + 1) * (k + 1) + 4 * (k + 1), indices = 6 * k * k + 24 * k;
  const size = radius() * n.span, treeLimit = treePatchLimit();
  // Allow for potential trees using the existing vegetation density and vertex ceiling.
  const perTree = size > 1500 ? 12 : size > 700 ? 24 : size > 240 ? 120 : 210, treeVerts = cfg.terrainTrees && size <= treeLimit ? Math.min(62500 + perTree - v, treePatchCount() * perTree, (Math.ceil(size / (cfg.treeSpacing ?? 10)) + 2) ** 2 * perTree) : 0;
  return v * 37 + indices * 2 + Math.max(0, treeVerts) * 39;
}

function terrainBiome(q, N, spacing = 0) {
  let h = q.h, R = radius(), slope = clamp(dot(N, q.d), 0, 1), height = Math.max(1, cfg.maxHeight), lat = Math.abs(q.d[1]), wet = clamp(.57 + .5 * geoNoise(q.d, Math.min(R * .16, 11e3), 112) + .25 * geoNoise(q.d, Math.min(R * .055, 1350), 114), 0, 1) * (1 - .8 * (q.dry || 0)), climate = 1 - .55 * smooth(clamp((lat - .35) / .55, 0, 1)), treeLine = Math.min(3900, height * .44) * climate * (.88 + .22 * wet), snowLine = Math.min(5100, height * .58) * climate * (1 + .16 * (.5 - wet));
  let rock = 1 - smooth(clamp((slope - .48) / .39, 0, 1)), snow = smooth(clamp((h - snowLine) / Math.max(45, Math.min(850, height * .16)), 0, 1)) * smooth(clamp((slope - .56) / .3, 0, 1)), green = (1 - smooth(clamp((h - treeLine * .76) / Math.max(18, treeLine * .48), 0, 1))) * smooth(clamp((h - .5) / Math.max(2, Math.min(34, height * .01)), 0, 1)) * (1 - rock * .85), forest = green * smooth(clamp((wet - .23) / .52, 0, 1)) * smooth(clamp((slope - .62) / .25, 0, 1)), alpine = (1 - snow) * smooth(clamp((h - treeLine * .7) / Math.max(20, treeLine * .45), 0, 1)) * (1 - rock) * .65;
  if (cfg.forestDetail > 0 && forest > 0) {
    const a = Math.min(R * .08, 1900), b = Math.min(R * .025, 330), grove = .5 + .48 * geoNoise(q.d, a, 164) * geoBand(a, spacing) + .3 * geoNoise(q.d, b, 165) * geoBand(b, spacing);
    forest = clamp(forest * (1 + (mix(.28, 1.55, smooth(clamp((grove - .23) / .55, 0, 1))) - 1) * cfg.forestDetail), 0, green);
  }
  return {
    rock: rock,
    snow: snow,
    green: green,
    forest: forest,
    wet: wet,
    alpine: alpine
  };
}
// Elevation bands use the existing climate/slope masks; colors transition continuously.

function terrainColor(q, N, spacing = 0) {
  let R = radius();
  if (q.h < .001) {
    if (!cfg.oceanShading || cfg.maxHeight <= 0) return [ .085, .245, .365 ];
    // Cosmetic bathymetry only: collision and water surface remain at sea level.
    let depth = clamp(-continentalField(q.d, spacing) / .48, 0, 1), t = smooth(clamp(depth / .22, 0, 1)), deep = smooth(clamp((depth - .22) / .78, 0, 1));
    let shelf = [ .075, .42, .44 ], blue = [ .045, .2, .34 ], abyss = [ .025, .075, .16 ];
    return shelf.map((x, i) => mix(mix(x, blue[i], t), abyss[i], deep));
  }
  let b = terrainBiome(q, N, spacing);
  q.forestMask = cfg.terrainTrees ? clamp(b.forest * 1.65, 0, 1) : 0;
  let h = q.h, H = Math.max(1, cfg.maxHeight), alt = h / H, t = clamp(.5 + geoNoise(q.d, Math.min(R * .025, 1800), 113) * .65 + geoNoise(q.d, Math.min(R * .012, 230), 115) * .3, 0, 1), strata = .5 + .5 * geoNoise(q.d, Math.min(R * .012, 90), 153) * geoBand(Math.min(R * .012, 90), spacing), basalt = [ mix(.23, .39, t), mix(.2, .33, t), mix(.18, .29, t) ], granite = [ mix(.39, .64, t), mix(.37, .59, t), mix(.35, .55, t) ], rock = basalt.map((x, i) => mix(x, granite[i], smooth(clamp((alt - .24) / .48 + (strata - .5) * .65, 0, 1)))), grass = [ mix(.24, .4, t), mix(.37, .55, t), mix(.11, .23, t) ], forest = [ mix(.055, .13, t), mix(.16, .28, t), mix(.065, .13, t) ], alpine = [ mix(.32, .48, t), mix(.35, .48, t), mix(.19, .29, t) ], meadow = grass.map((x, i) => mix(x, forest[i], cfg.terrainTrees ? clamp(b.forest / Math.max(.01, b.green) * .95, 0, 1) : 0)), base = rock.map((x, i) => mix(x, meadow[i], b.green));
  base = base.map((x, i) => mix(x, alpine[i], b.alpine * .78));
  // Scree near the snowline and exposed darker rock on steep faces.
  let scree = (1 - b.snow) * smooth(clamp((alt - .35) / .25, 0, 1)) * (1 - b.green) * (.25 + .4 * (1 - b.rock));
  base = base.map((x, i) => mix(x, [ .57, .52, .44 ][i], scree));
  // Dry steppe on plateaus in the rain shadow of the ranges.
  base = base.map((x, i) => mix(x, [ mix(.5, .64, t), mix(.43, .54, t), mix(.3, .38, t) ][i], (q.dry || 0) * (1 - b.forest) * .7));
  base = base.map((x, i) => mix(x, [ .9, .94, .98 ][i], b.snow));
  let shore = (1 - smooth(clamp((h - .25) / Math.max(1, Math.min(13, H * .008)), 0, 1))) * smooth(clamp((dot(N, q.d) - .75) / .23, 0, 1));
  return base.map((x, i) => mix(x, [ .72, .61, .39 ][i], shore * .92));
}

function addPatchTrees(n, origin, v, ix, points, steps) {
  let R = radius(), size = R * n.span, quality = cfg.terrainMesh;
  if (!cfg.terrainTrees || R < 30 || cfg.maxHeight < 5 || size > treePatchLimit()) return 0;
  let spacing = cfg.treeSpacing ?? 10, step = spacing / R, stride = 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(1, size / spacing / 48)))), loX = Math.floor(n.u / step / stride) * stride, hiX = Math.ceil((n.u + n.span) / step), loY = Math.floor(n.v / step / stride) * stride, hiY = Math.ceil((n.v + n.span) / step), w = steps + 1, distant = size > 1500, far = size > 700, mid = size > 240, limit = treePatchCount(), count = 0, candidates = Math.max(1, Math.ceil((hiX - loX) / stride) * Math.ceil((hiY - loY) / stride)), keep = Math.min(1, limit * 3 / candidates);
  let rand = (x, y, k) => {
    let h = Math.imul(x ^ Math.imul(n.face + 1, 374761393), 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(cfg.seed + k, 1274126177);
    h = Math.imul(h ^ h >>> 16, 2246822519);
    return ((h ^ h >>> 13) >>> 0) / 4294967296;
  };
  function tri(a, b, c, col) {
    let N = norm(cross(sub(b, a), sub(c, a))), k = v.length / 9;
    for (let p of [ a, b, c ]) v.push(...sub(p, origin), ...N, ...col);
    ix.push(k, k + 1, k + 2);
  }
  // Anchor trees to the actual rendered terrain triangles.
  function sample(u, z) {
    let fx = clamp((u - n.u) / n.span * steps, 0, steps - 1e-7), fy = clamp((z - n.v) / n.span * steps, 0, steps - 1e-7), i = Math.floor(fx), j = Math.floor(fy), x = fx - i, y = fy - j, k = j * w + i, ids = x + y <= 1 ? [ k, k + 1, k + w ] : [ k + w + 1, k + w, k + 1 ], weights = x + y <= 1 ? [ 1 - x - y, x, y ] : [ x + y - 1, 1 - x, 1 - y ], p = [ 0, 0, 0 ], N = [ 0, 0, 0 ];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      p[b] += points[ids[a]].p[b] * weights[a];
      N[b] += v[ids[a] * 9 + 3 + b] * weights[a];
    }
    return {
      p: p,
      N: norm(N),
      d: norm(p),
      h: Math.hypot(...p) - R
    };
  }
  for (let j = loY; j < hiY && count < limit; j += stride) for (let i = loX; i < hiX && count < limit; i += stride) {
    if (rand(i, j, 3) > keep || v.length / 9 > 62500) continue;
    let u = (i + .12 + .76 * rand(i, j, 1)) * step, z = (j + .12 + .76 * rand(i, j, 2)) * step;
    if (u < n.u || u >= n.u + n.span || z < n.v || z >= n.v + n.span || u < -1 || u >= 1 || z < -1 || z >= 1) continue;
    let q = sample(u, z), d = q.d;
    if (q.h < 2 || q.h > Math.min(3300, cfg.maxHeight * .58) || dot(q.N, d) < .7) continue;
    if (rand(i, j, 4) > terrainBiome(q, q.N).forest * .96) continue;
    let east = norm(cross(Math.abs(d[1]) > .95 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], d)), north = norm(cross(d, east)), H = 5 + rand(i, j, 5) * 15, base = sub(q.p, mul(d, .24)), sides = far ? 4 : mid ? 5 : 7, spread = .14 + rand(i, j, 9) * .1, angle = rand(i, j, 8) * 6.28, color = [ .052 + rand(i, j, 6) * .055, .15 + rand(i, j, 7) * .105, .055 + rand(i, j, 10) * .04 ];
    function ring(t, r, k) {
      let a = k / sides * Math.PI * 2 + angle;
      return add(add(base, mul(d, H * t)), add(mul(east, Math.cos(a) * r), mul(north, Math.sin(a) * r)));
    }
    let tiers = distant ? [ [ .15, 1, 1 ] ] : far ? [ [ .18, .72, 1 ], [ .46, 1, .64 ] ] : mid ? [ [ .17, .65, 1 ], [ .38, .83, .75 ], [ .6, 1, .45 ] ] : [ [ .19, .57, 1 ], [ .32, .72, .86 ], [ .47, .85, .67 ], [ .64, 1, .43 ] ];
    for (let k = 0; k < sides; k++) {
      let next = (k + 1) % sides;
      if (!far) {
        let A = ring(0, H * .015, k), B = ring(0, H * .015, next), C = ring(.38, H * .01, k), D = ring(.38, H * .01, next);
        tri(A, C, B, [ .22, .145, .085 ]);
        tri(B, C, D, [ .22, .145, .085 ]);
      }
      for (let [ lo, hi, r ] of tiers) {
        let rad = H * spread * r, a = ring(lo, rad, k), b = ring(lo, rad, next), tip = ring(hi, 0, 0), shade = .8 + .2 * (k % 2), col = color.map(x => x * shade);
        tri(a, b, tip, col);
        if (!far) tri(b, a, ring(lo + .012, 0, 0), col.map(x => x * .63));
      }
    }
    count++;
  }
  return count;
}

function makePatchData(n) {
  let steps = terrainMeshSteps(n), w = steps + 1, v = [], ix = [], points = [], origin = mul(n.d, radius()), step = n.span / steps;
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) points.push(facePoint(n.face, n.u + i * step, n.v + j * step, radius() * step <= .15 ? 0 : radius() * step));
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) {
    let k = j * w + i, q = points[k], spacing = radius() * step <= .15 ? 0 : radius() * step, edge = (ii, jj) => facePoint(n.face, n.u + ii * step, n.v + jj * step, spacing).p, a = i ? points[k - 1].p : edge(i - 1, j), b = i < steps ? points[k + 1].p : edge(i + 1, j), c = j ? points[k - w].p : edge(i, j - 1), d = j < steps ? points[k + w].p : edge(i, j + 1), N = norm(cross(sub(b, a), sub(d, c)));
    if (dot(N, q.d) < 0) N = mul(N, -1);
    v.push(...sub(q.p, origin), ...N, ...terrainColor(q, N, spacing));
  }
  for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
    let a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    ix.push(a, c, b, b, c, d);
  }
  let skirt = Math.min(radius() * .2, Math.max(.03, radius() * n.span / steps * .7, cfg.maxHeight * .025 * n.span));
  for (let edge = 0; edge < 4; edge++) {
    let prev = -1, lowPrev = -1;
    for (let i = 0; i <= steps; i++) {
      let a = edge === 0 ? i : edge === 1 ? steps * w + i : edge === 2 ? i * w : i * w + steps, q = points[a], low = v.length / 9;
      v.push(...sub(mul(q.d, Math.max(.01, radius() + q.h - skirt)), origin), ...v.slice(a * 9 + 3, a * 9 + 9));
      if (i) ix.push(prev, lowPrev, a, a, lowPrev, low);
      prev = a;
      lowPrev = low;
    }
  }
  let groundTriangles = ix.length / 3, trees = addPatchTrees(n, origin, v, ix, points, steps);
  const forestMask = new Uint8Array(v.length / 9);
  for (let i = 0; i < points.length; i++) forestMask[i] = Math.round(clamp(points[i].forestMask || 0, 0, 1) * 255);
  let mesh = {
    v: new Float32Array(v),
    ix: new Uint16Array(ix),
    forestMask: forestMask,
    origin: origin,
    steps: steps,
    trees: trees,
    groundTriangles: groundTriangles
  };
  // Bounds enclose every rendered vertex, including skirts; cull only complete meshes.
  let lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
  for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], v[i + k]);
    hi[k] = Math.max(hi[k], v[i + k]);
  }
  mesh.boundCenter = add(origin, mul(add(lo, hi), .5));
  mesh.boundRadius = Math.hypot(...sub(hi, lo)) * .5 + Math.max(.01, radius() * 1e-9);
  return mesh;
}

let terrainGridRevision=0;
function uploadPatch(data) {
  let {
    v,
    ix,
    forestMask,
    ...meta
  } = data;
  const m = Object.assign(upload(v, ix), meta, {
    geometryBytes: v.byteLength + ix.byteLength + forestMask.byteLength
  });
  // Keep only rendered ground vertex positions, never tree or skirt geometry.
  const vertices=(m.steps+1)**2;
  m.gridGroundPositions=new Float32Array(vertices*3);
  for(let i=0;i<vertices;i++) for(let j=0;j<3;j++) m.gridGroundPositions[i*3+j]=v[i*9+j];
  terrainGridRevision++;
  m.forestBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, m.forestBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, forestMask, gl.STATIC_DRAW);
  return m;
}

function makePatch(n) {
  return uploadPatch(makePatchData(n));
}

function getPatch(n) {
  let m = chunks.get(n.key);
  if (!m) {
    m = makePatch(n);
    chunks.set(n.key, m);
  }
  return m;
}

function children(n) {
  return [ node(n.face, n.level + 1, n.i * 2, n.j * 2), node(n.face, n.level + 1, n.i * 2 + 1, n.j * 2), node(n.face, n.level + 1, n.i * 2, n.j * 2 + 1), node(n.face, n.level + 1, n.i * 2 + 1, n.j * 2 + 1) ];
}

function initPlanet() {
  roots = Array.from({
    length: 6
  }, (_, f) => node(f, 0, 0, 0));
  leaves = roots.slice();
  lastLod = null;
}

let terrainView = null, lastTerrainView = null, lastTerrainViewAt = 0;

let terrainEstimatedBytes = 0, terrainBudgetLimited = false;

let terrainCompleted = [];

let splitKeys = new Set(), terrainWorkers = [], workerUnavailable = false, terrainGeneration = 0, terrainWanted = new Set(), terrainInFlight = new Set(), terrainDrawTriangles = 0, terrainDrawTrees = 0, terrainDrawPatches = 0;

function startTerrainWorker() {
  if (terrainWorkers.length) return true;
  if (workerUnavailable || typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") return false;
  let url;
  try {
    let helpers = [ clamp, mix, smooth, add, sub, mul, dot, cross, norm ], names = [ "clamp", "mix", "smooth", "add", "sub", "mul", "dot", "cross", "norm" ], fns = [ radius, hash3, fade, grad3, perlin3, gradX, gradY, gradZ, perlin3d, terrainWidthScale, terrainScaleEff, peakDirection, peakMassifRadius, mountainMacro, gullyWave, easeOutSq, smoothStartRamp, gullyErosion, geoNoise, geoBand, roundedRidgeAbs, continentalField, rawTerrain, normalizedHeight, summitCliffHeight, terrainDir, faceDir, facePoint, terrainMinSpacing, terrainMeshSteps, treePatchLimit, treePatchCount, terrainBiome, terrainColor, addPatchTrees, makePatchData ], source = "let cfg,terrainReference,summitCrowns;var terrainDry=0;var peakCacheKey=[],peakCacheDir=null;const perlinOut=[0,0,0,0];const macroOut=[0,0,0],macroSlow=[0,0,0,0,0];const gullyOut=[0,0,0,0,0,0];const gullyGrad=[0,0,0];const mobile=" + JSON.stringify(mobile) + ";" + helpers.map((f, i) => "const " + names[i] + "=" + f.toString() + ";").join("") + fns.map(f => f.toString()).join("\n") + "\nself.onmessage=e=>{let j=e.data;cfg=j.cfg;terrainReference=j.terrainReference;summitCrowns=j.summitCrowns;let data=makePatchData(j.n);self.postMessage({key:j.n.key,generation:j.generation,data},[data.v.buffer,data.ix.buffer,data.forestMask.buffer])};";
    url = URL.createObjectURL(new Blob([ source ], {
      type: "text/javascript"
    }));
    let cores = navigator.hardwareConcurrency || 4, count = Math.max(1, Math.min(6, Math.floor(cores > 1 ? cores - 1 : 1), cfg.terrainWorkerCount || Math.min(mobile ? 4 : 6, Math.max(2, Math.floor(cores / 2)))));
    for (let i = 0; i < count; i++) {
      let worker = new Worker(url), slot = {
        worker: worker,
        key: null
      };
      terrainWorkers.push(slot);
      worker.onmessage = e => {
        let j = e.data, key = slot.key;
        slot.key = null;
        if (j.generation === terrainGeneration && terrainWanted.has(j.key) && !chunks.has(j.key)) {
          terrainCompleted.push({
            key: key,
            j: j
          });
        } else if (key) terrainInFlight.delete(key);
      };
      worker.onerror = () => {
        if (slot.key) terrainInFlight.delete(slot.key);
        slot.key = null;
        worker.terminate();
        terrainWorkers = terrainWorkers.filter(x => x !== slot);
        if (!terrainWorkers.length) workerUnavailable = true;
        lastLod = null;
        let n = slot.node;
        if (n && terrainWanted.has(n.key) && !chunks.has(n.key)) queue.push(n);
      };
    }
  } catch (e) {
    if (!terrainWorkers.length) workerUnavailable = true;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
  return terrainWorkers.length > 0;
}

function cubeUV(d) {
  let [ x, y, z ] = d, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) return x >= 0 ? {
    face: 0,
    u: z / x,
    v: y / x
  } : {
    face: 1,
    u: z / x,
    v: -y / x
  };
  if (ay >= az) return y >= 0 ? {
    face: 2,
    u: x / y,
    v: z / y
  } : {
    face: 3,
    u: -x / y,
    v: z / y
  };
  return z >= 0 ? {
    face: 4,
    u: x / z,
    v: y / z
  } : {
    face: 5,
    u: x / z,
    v: -y / z
  };
}

function containsUV(n, q) {
  return n.face === q.face && q.u >= n.u - 1e-13 && q.u <= n.u + n.span + 1e-13 && q.v >= n.v - 1e-13 && q.v <= n.v + n.span + 1e-13;
}
// Perspective-projected mesh sample spacing, in actual framebuffer pixels.
// This is a conservative sampling proxy, not a measured heightfield residual.

function terrainProjectedEdge(size, steps, depth, focal) {
  return size / Math.max(1, steps) * focal / Math.max(.12, depth);
}

function terrainViewScore(n, v, R, maxHeight) {
  let size = R * n.span, steps = terrainMeshSteps(n), mesh = chunks.get(n.key), center = mesh?.boundCenter || mul(n.d, R + maxHeight * .5), ray = sub(center, v.eye);
  // Bounds include the full possible elevation range until a patch is available.
  let bound = mesh?.boundRadius ?? size * .85 + maxHeight * .5, depth = dot(ray, v.forward), x = dot(ray, v.right), y = dot(ray, v.up);
  let tx = v.tanX, ty = v.tanY, margin = 1.12;
  if (depth + bound <= 0 || Math.abs(x) - depth * tx * margin > bound * Math.hypot(1, tx * margin) || Math.abs(y) - depth * ty * margin > bound * Math.hypot(1, ty * margin)) return 0;
  // The spherical sea-level surface occludes the far hemisphere. Include elevated peaks and patch extent.
  let eyeR = Math.hypot(...v.eye), horizon = Math.acos(clamp(R / Math.max(R, eyeR), 0, 1)) + Math.acos(clamp(R / Math.max(R, R + maxHeight), 0, 1)) + Math.min(Math.PI, n.span * 1.5);
  if (dot(n.d, norm(v.eye)) < Math.cos(Math.min(Math.PI, horizon))) return 0;
  // Use the patch center's view depth with a bounded near-side allowance.
  // Prevent a tall global elevation bound from making tiny patches infinitely important.
  let nearDepth = mesh ? Math.max(.5, size * .18, depth - Math.min(bound, Math.max(size * .85, Math.abs(depth) * .55))) : Math.max(.5, size * .25, depth - Math.min(bound, Math.max(size * .6, Math.abs(depth) * .2)));
  return terrainProjectedEdge(size, steps, nearDepth, v.focal);
}

function updateChunks(x, z, force = false, viewOnly = false) {
  if (!roots.length) initPlanet();
  let pos = world([ x, player?.y || 0, z ]);
  if (!force && !viewOnly && lastLod && Math.hypot(...sub(pos, lastLod)) < 2.5) return;
  let alt = Math.max(0, player?.y || 0), R = radius(), clearance = player?.grounded ? 1 : Math.max(0, alt - groundHeight(x, z)), threshold = Math.max(2.5, Math.min(400, Math.max(clearance * .025, 3)));
  if (!force && !viewOnly && lastLod && Math.hypot(...sub(pos, lastLod)) < threshold) return;
  lastLod = pos;
  let budget = terrainBudget(), cap = budget.cap, ratio = budget.ratio, maxLevel = terrainMaxLevel(R), desired = roots.slice(), splits = new Set(), wanted = new Map(roots.map(n => [ n.key, n ])), essential = new Map(), direction = radial(x, z), uv = cubeUV(direction), nearSize = Math.max(8 * terrainMinSpacing(), clearance * (clearance < 500 ? .08 : .12));
  let requestedBytes = roots.reduce((sum, n) => sum + estimatePatchBytes(n), 0), budgetLimited = false;
  function split(n, required = false) {
    let i = desired.indexOf(n);
    if (i < 0 || n.level >= maxLevel || desired.length + 3 > cap) return false;
    let cs = children(n), bytes = cs.reduce((sum, c) => sum + estimatePatchBytes(c), 0);
    if (!required && requestedBytes + bytes > budget.byteCap) {
      budgetLimited = true;
      return false;
    }
    requestedBytes += bytes;
    splits.add(n.key);
    for (let c of cs) wanted.set(c.key, c);
    desired.splice(i, 1, ...cs);
    return true;
  }
  // Reserve a complete root-to-player chain first. Sibling meshes are required by drawPlanet's atomic split.
  function ensure(q, size, required = false) {
    let n = desired.find(n => containsUV(n, q));
    while (n && R * n.span > size && n.level < maxLevel && split(n, required)) {
      let cs = children(n);
      if (required) for (let c of cs) essential.set(c.key, c);
      n = desired.find(c => containsUV(c, q));
    }
  }
  ensure(uv, nearSize, true);
  // Give immediate ground and chase-camera surroundings their own reserved refinement.
  // The remaining budget is used for distance-based scene LOD.
  if (clearance < 60) {
    let localBudget = Math.min(cap - 12, Math.floor(cap * .52));
    for (let [ distance, size ] of [ [ 3, 3 ], [ 7, 5 ], [ 15, 10 ], [ 30, 24 ] ]) {
      for (let k = 0; k < 8 && desired.length + 3 <= localBudget; k++) {
        let t = k * TAU / 8, q = chartMove(x, z, Math.sin(t) * distance, Math.cos(t) * distance, alt);
        ensure(cubeUV(radial(...q)), Math.max(size, clearance * .12), distance <= 7);
      }
    }
  }
  // With a valid camera, the primary refinement criterion is projected pixels,
  // not world distance or an arbitrary zoom multiplier. Ground safety rings above are independent.
  let errors = new Map(), target = terrainView ? cfg.terrainPixelTarget : ratio;
  function error(n) {
    if (errors.has(n.key)) return errors.get(n.key);
    let e;
    if (terrainView) {
      e = terrainViewScore(n, terrainView, R, cfg.maxHeight);
      const m = chunks.get(n.key);
      if (m) {
        const dist = Math.max(1, Math.hypot(...sub(m.boundCenter, pos)) - m.boundRadius);
        if (dist < 120) e = Math.max(e, terrainProjectedEdge(R * n.span, terrainMeshSteps(n), Math.max(1, dist), terrainView.focal) * .65);
      }
    } else {
      let size = R * n.span, dist = Math.max(.5, Math.hypot(clearance * .45, Math.max(0, R * Math.hypot(...sub(n.d, direction)) - size * .6)));
      e = size / Math.max(1, dist);
    }
    errors.set(n.key, e);
    return e;
  }
  while (desired.length + 3 <= cap) {
    let best = null, e = target;
    for (let n of desired) {
      if (n.level >= maxLevel || R * n.span <= 8 * terrainMinSpacing()) continue;
      let er = error(n);
      if (er > e) {
        e = er;
        best = n;
      }
    }
    if (!best || !split(best)) break;
  }
  terrainEstimatedBytes = requestedBytes;
  terrainBudgetLimited = budgetLimited;
  if(splitKeys.size!==splits.size || [...splits].some(k=>!splitKeys.has(k))) terrainGridRevision++;
  splitKeys = splits;
  leaves = desired;
  terrainWanted = new Set(wanted.keys());
  // Build the critical chain before drawing a standing player or close terrain; no invisible ground beneath them.
  if (!viewOnly && !startTerrainWorker() && (clearance<3000&&(force||clearance<10&&player?.grounded&&!player.sliding))) {
    let chain = roots.find(n => containsUV(n, uv));
    while (chain && splits.has(chain.key)) {
      let cs = children(chain);
      for (let c of cs) getPatch(c);
      chain = cs.find(c => containsUV(c, uv));
    }
  }
  queue = Array.from(wanted.values()).filter(n => !chunks.has(n.key)).sort((a, b) => Number(b.level === 0) - Number(a.level === 0) || (essential.has(b.key) ? 1 : 0) - (essential.has(a.key) ? 1 : 0) || a.level - b.level || error(b) - error(a));
  let stale = [];
  for (let [ key, m ] of chunks) {
    if (wanted.has(key)) m.lastUsed = performance.now(); else stale.push([ key, m ]);
  }
  stale.sort((a, b) => (a[1].lastUsed || 0) - (b[1].lastUsed || 0));
  let extraLimit = budget.cache, residentBytes = 0;
  for (const m of chunks.values()) residentBytes += m.geometryBytes || 0;
  while (stale.length && (stale.length > extraLimit || residentBytes > budget.byteCap)) {
    let [ key, m ] = stale.shift();
    residentBytes -= m.geometryBytes || 0;
    freeMesh(m);
    chunks.delete(key);
  }
  if (force) processLod();
}

function updateTerrainView(p, eye, forward, right, up, projection, w, h, zoom) {
  let now = performance.now(), tanX = 1 / projection[0], tanY = 1 / projection[5], focal = Math.max(w * projection[0], h * projection[5]) * .5;
  terrainView = {
    eye: eye,
    forward: forward,
    right: right,
    up: up,
    tanX: tanX,
    tanY: tanY,
    focal: focal,
    zoom: zoom
  };
  if (now - lastTerrainViewAt < (mobile ? 180 : 120)) return;
  let old = lastTerrainView, angleLimit = clamp(Math.atan(Math.min(tanX, tanY)) * .12, .002, .07), lookChanged = !old || dot(old.forward, forward) < Math.cos(angleLimit) || dot(old.up, up) < Math.cos(angleLimit);
  if (old && !lookChanged && Math.abs(Math.log(focal / old.focal)) < .045 && Math.abs(Math.log(tanX / old.tanX)) < .045 && Math.abs(Math.log(tanY / old.tanY)) < .045 && old.target === cfg.terrainPixelTarget) return;
  terrainView.target = cfg.terrainPixelTarget;
  lastTerrainView = terrainView;
  lastTerrainViewAt = now;
  updateChunks(p.x, p.z, false, true);
}

function processLod() {
  let uploaded = 0;
  while (terrainCompleted.length && uploaded < (mobile ? 1 : 2)) {
    let {
      key,
      j
    } = terrainCompleted.shift();
    if (key) terrainInFlight.delete(key);
    if (j.generation !== terrainGeneration || !terrainWanted.has(j.key) || chunks.has(j.key)) continue;
    chunks.set(j.key, uploadPatch(j.data));
    uploaded++;
  }
  if (!queue.length) return;
  function next() {
    while (queue.length) {
      let n = queue.shift(), key = terrainGeneration + ":" + n.key;
      if (!chunks.has(n.key) && terrainWanted.has(n.key) && !terrainInFlight.has(key)) return n;
    }
    return null;
  }
  if (startTerrainWorker()) {
    if (terrainCompleted.length >= terrainWorkers.length * 2) return;
    for (let slot of terrainWorkers) {
      if (slot.key) continue;
      let n = next();
      if (!n) break;
      slot.key = terrainGeneration + ":" + n.key;
      slot.node = n;
      terrainInFlight.add(slot.key);
      slot.worker.postMessage({
        n: n,
        cfg: cfg,
        terrainReference: terrainReference,
        summitCrowns: summitCrowns,
        generation: terrainGeneration
      });
    }
    return;
  }
  let n = next();
  if (n) getPatch(n);
}

function meshInView(m, eye, B, rot, projection, far) {
  if (!m.boundCenter) return true;
  let v = local(sub(m.boundCenter, eye), B), x = rot[0] * v[0] + rot[4] * v[1] + rot[8] * v[2], y = rot[1] * v[0] + rot[5] * v[1] + rot[9] * v[2], z = -(rot[2] * v[0] + rot[6] * v[1] + rot[10] * v[2]), r = m.boundRadius, tx = 1 / projection[0], ty = 1 / projection[5];
  return z + r >= .12 && z - r <= far && Math.abs(x) - z * tx <= r * Math.hypot(1, tx) && Math.abs(y) - z * ty <= r * Math.hypot(1, ty);
}

function treeGeometryVisible(m, eye, focal, threshold) {
  if (!m.trees) return false;
  if (threshold <= 0) return true;
  const dist = Math.max(1, Math.hypot(...sub(m.boundCenter, eye)) - m.boundRadius);
  return 12 * focal / dist >= threshold;
}

function drawPlanet(eye, M, B, rot, projection, far) {
  terrainDrawTriangles = terrainDrawTrees = terrainDrawPatches = 0;
  gl.uniformMatrix3fv(loc.basis, false, M);
  const material = cfg.terrainMaterials ? 1 : 0, focal = projection[5] * canvas.height * .5 / Math.max(1, canvas.height / Math.max(1, canvas.clientHeight));
  function visit(n) {
    if (splitKeys.has(n.key)) {
      let cs = children(n);
      if (cs.every(c => chunks.has(c.key))) {
        for (let c of cs) visit(c);
        return;
      }
    }
    let m = chunks.get(n.key);
    if (!m || !meshInView(m, eye, B, rot, projection, far)) return;
    gl.uniform3fv(loc.offset, local(sub(m.origin, eye), B));
    gl.uniform3fv(loc.phase, m.origin.map(x => (x % 8192 + 8192) % 8192));
    if (m.forestBuffer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.forestBuffer);
      gl.enableVertexAttribArray(loc.forest);
      gl.vertexAttribPointer(loc.forest, 1, gl.UNSIGNED_BYTE, true, 0, 0);
    } else {
      gl.disableVertexAttribArray(loc.forest);
      gl.vertexAttrib1f(loc.forest, 0);
    }
    const groundCount = m.groundTriangles * 3, treeVisible = treeGeometryVisible(m, eye, focal, cfg.treeGeometryPixels);
    gl.uniform1f(loc.material, material);
    draw(m, groundCount, 0);
    terrainDrawTriangles += m.groundTriangles;
    if (treeVisible && m.count > groundCount) {
      gl.uniform1f(loc.material, 0);
      setGridPaint(false);
      gl.drawElements(gl.TRIANGLES, m.count - groundCount, gl.UNSIGNED_SHORT, groundCount * 2);
      terrainDrawTriangles += (m.count - groundCount) / 3;
      terrainDrawTrees += m.trees;
      setGridPaint(true);
    }
    terrainDrawPatches++;
  }
  for (let n of roots) visit(n);
  gl.disableVertexAttribArray(loc.forest);
  gl.vertexAttrib1f(loc.forest, 0);
  gl.uniform1f(loc.material, material);
}

function draw(mesh, count = mesh.count, offset = 0) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
  for (let [ k, offset ] of [ [ "p", 0 ], [ "n", 12 ], [ "c", 24 ] ]) {
    gl.enableVertexAttribArray(loc[k]);
    gl.vertexAttribPointer(loc[k], 3, gl.FLOAT, false, 36, offset);
  }
  gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, offset);
}

let player, initialY, spawnOrigin = {
  x: 0,
  y: 0,
  z: 0
}, active = false, crashed = false, launched = false, keys = {}, steer = [ 0, 0 ], camInput = [ 0, 0 ], last = 0, boostHeld = false, settingsOpen = false, wasActive = false, worldBefore = "", camYaw = 0, camPitch = .22, dragCam = null, jumpQueued = false, lastSafe = null, groundHeading = 0, orbitLock = null, showKeys = true, orbitNotice = "", orbitNoticeUntil = 0, boostLatched = false, camManual = false, brakeHeld = false, yokeDrag = null, yoke = [ 0, 0 ], meshBefore = "", lodBefore = "";

let sprintEnabled = false;

function toggleSprint() {
  if (active && player.grounded && !crashed && !settingsOpen) {
    sprintEnabled = !sprintEnabled;
    syncSprint(player);
  }
}

const stickResets = [], stickUpdates = [];

function updateTouchInputs(dt) {
  for (let update of stickUpdates) update(dt);
  $("sticks").style.opacity = String(cfg.touchOpacity);
  $("throttleHud").style.opacity = String(cfg.touchOpacity);
}

function clearTouch(){rudderTouch=0;
  airAccumulator = 0;
  clearCameraPinch();
  for (let reset of stickResets) reset();
  spaceBoost = false;
  touchJumpPointer = null;
  brakeHeld = false;
  clearYoke();
  steer = [ 0, 0 ];
  camInput = [ 0, 0 ];
  boostHeld = false;
  jumpQueued = false;
  keys = {};
  dragCam = null;
  for (const id of [ "camStick", "flightStick" ]) $(id).querySelector("i").style.transform = "";
  $("boost").classList.remove("engaged");
}

function clearChunks() {
  terrainView = null;
  lastTerrainView = null;
  lastTerrainViewAt = 0;
  terrainGeneration++;
  terrainWanted.clear();
  for (const slot of terrainWorkers) slot.worker.terminate();
  terrainWorkers = [];
  terrainInFlight.clear();
  terrainCompleted = [];
  workerUnavailable = false;
  for (let c of chunks.values()) freeMesh(c);
  chunks.clear();
  roots = [];
  leaves = [];
  queue = [];
  lastLod = null;
  splitKeys.clear();
  for (let g of allGridBuffers) g.key = "";
}

function reset(generateTerrain=true){clearOrbitModes();terrainView=null;clearTrail();stationZero=null;
  lastTerrainView = null;
  lastTerrainViewAt = 0;
  airAccumulator = 0;
  tapeRunStart = null;
  chaseFrame = null;
  chaseDistance = null;
  camRoll = 0;
  sprintEnabled = false;
  resetPilotPose(true);
  boostLatched = false;
  camManual = false;
  orbitLock = null;
  orbitNotice = "";
  orbitNoticeUntil = 0;
  lastSafe = null;
  groundHeading = 0;
  $("walkLaunch").hidden = false;
  $("skyStart").hidden = false;
  pathStamp = -Infinity;
  prediction = {
    points: [],
    hit: null,
    seconds: 0,
    distance: 0
  };
  clearTouch();
  let [ x, z ] = findSummit();
  player = {
    x: x,
    y: groundHeight(x, z) + 1,
    z: z,
    yaw: summitCrowns[0]?.yaw || 0,
    pitch: 0,
    bank: 0,
    speed: 0,
    vel: [ 0, 0, 0 ],
    distance: 0,
    highest: 0,
    stalled: false,
    gLoad: 0,
    grounded: true,
    walkingPhase: 0,
    jumping: false
  };
  player.highest = player.y;
  initialY = player.y;
  spawnOrigin = {
    x: player.x,
    y: player.y,
    z: player.z
  };
  camYaw = 0;
  camPitch = .22;
  active = false;
  crashed = false;
  launched = false;
if(generateTerrain)updateChunks(x,z,true); $("msg").hidden=false;
  $("msg").querySelector("h1").textContent = "Infinite Descent";
  $("msg").querySelector("p").textContent = "Planet laboratory · " + formatDistance(cfg.maxHeight) + " terrain ceiling. Walk summit to take off using your own momentum, or use assisted rim launch for a quick-flight test.";
  $("launch").textContent = "Assisted rim launch";
  $("pause").textContent = "Pause";
  $("skyAltitude").value = cfg.startAltitudeKm;
  $("skyValidation").textContent = "";
}
// Pick a downhill launch point with clearance instead of jumping over a flat plateau.
// Choose a natural summit using coarse spherical coverage, then refine multiple candidates.
// No local peak is stamped onto the terrain. Calibration is fixed per seed/settings.

function* findSummitSteps() {
  let key = updateWorldKey();
  if (summitLocation && summitKey === key) return summitLocation.slice();
  let R = radius(), samples = [], best = [ 0, 0 ], height = -1, peaks = [];
  summitCrowns = [];
  function evaluate(q, spacing = 0) {
    return rawTerrain(radial(...q), spacing);
  }
  for (let i = 0; i < 1800; i++) {
    let z = Math.asin(2 * (i + .5) / 1800 - 1) * R, x = (i * 2.399963229728653 % TAU - Math.PI) * R, h = evaluate([ x, z ], 0);
    samples.push({
      q: [ x, z ],
      h: h
    });
    if ((i + 1) % 60 === 0) yield {
      fraction: .32 * (i + 1) / 1800,
      detail: "Surveying planet · " + (i + 1) + " / 1800 samples"
    };
  }
  // The seeded highest massif is too broad-based to miss, but too small for
  // a 1,800-point survey to hit; always start a candidate on it.
  {
    const P = peakDirection(), q = chart(mul(P, R));
    samples.push({
      q: [ q[0], q[2] ],
      h: Infinity
    });
  }
  samples.sort((a, b) => b.h - a.h);
  let selected = [];
  for (let item of samples) {
    let d = radial(...item.q);
    if (selected.every(c => R * Math.hypot(...sub(d, c.d)) > Math.min(R * .08, terrainScaleEff() * 4))) {
      selected.push({
        ...item,
        h: Number.isFinite(item.h) ? item.h : evaluate(item.q),
        d: d
      });
      if (selected.length === 12) break;
    }
  }
  let refined = 0;
  for (let seed of selected) {
    let q = seed.q, h = seed.h, stride = Math.min(R * .12, terrainScaleEff() * 3);
    for (let j = 0; j < 29; j++) {
      let next = q;
      for (let i = 0; i < 12; i++) {
        let angle = i * TAU / 12 + j * .29, t = chartMove(q[0], q[1], Math.sin(angle) * stride, Math.cos(angle) * stride), v = evaluate(t);
        if (v > h) {
          h = v;
          next = t;
        }
      }
      q = next;
      stride *= .61;
      if ((j + 1) % 5 === 0) yield {
        fraction: .32 + .62 * (refined + (j + 1) / 29) / selected.length,
        detail: "Refining summit " + (refined + 1) + " / " + selected.length
      };
    }
    refined++;
    peaks.push({
      q: q.slice(),
      h: h
    });
    if (h > height) {
      height = h;
      best = q;
    }
  }
  yield {
    fraction: .94,
    detail: "Calibrating elevations and summit directions"
  };
  terrainReference = Math.max(.001, height);
  peaks.sort((a, b) => b.h - a.h);
  for (let peak of peaks) {
    let d = radial(...peak.q);
    if (summitCrowns.every(c => R * Math.hypot(...sub(d, c.d)) > 2 * cfg.summitCrownRadius)) {
      let B = basis(...peak.q), w = Math.min(cfg.summitCrownRadius, R * .08), yaw = 0, drop = -Infinity;
      for (let k = 0; k < 16; k++) {
        let a = k * TAU / 16, q = chartMove(peak.q[0], peak.q[1], Math.sin(a) * Math.max(12, w * 1.5), Math.cos(a) * Math.max(12, w * 1.5)), q2 = chartMove(peak.q[0], peak.q[1], Math.sin(a) * Math.min(R * .07, 160), Math.cos(a) * Math.min(R * .07, 160)), q3 = chartMove(peak.q[0], peak.q[1], Math.sin(a) * Math.min(R * .12, 600), Math.cos(a) * Math.min(R * .12, 600)), v = peak.h - rawTerrain(radial(...q)) + .6 * (peak.h - rawTerrain(radial(...q2))) + .25 * (peak.h - rawTerrain(radial(...q3)));
        if (v > drop) {
          drop = v;
          yaw = a;
        }
      }
      summitCrowns.push({
        d: d,
        h: normalizedHeight(peak.h),
        yaw: yaw,
        forward: global([ Math.sin(yaw), 0, Math.cos(yaw) ], B),
        side: global([ Math.cos(yaw), 0, -Math.sin(yaw) ], B),
        noise: geoNoise(d, Math.max(.5, w * .37), 91),
        noise2: geoNoise(d, Math.max(.35, w * .14), 92)
      });
    }
  }
  summitLocation = best.slice();
  summitKey = key;
  return best;
}

function findSummit() {
  const work = findSummitSteps();
  let result;
  do {
    result = work.next();
  } while (!result.done);
  return result.value;
}

function findLaunch() {
  let best = {
    score: -Infinity,
    x: player.x,
    z: player.z,
    yaw: 0
  }, R = radius(), range = Math.min(Math.max(50, terrainScaleEff() * .45), R * .9);
  for (let k = 0; k < 12; k++) {
    let yaw = k * TAU / 12, dx = Math.sin(yaw), dz = Math.cos(yaw);
    for (let d = 0; d <= range; d += Math.max(1, range / 42)) {
      let [ x, z ] = chartMove(player.x, player.z, dx * d, dz * d), h = groundHeight(x, z), q = chartMove(x, z, dx * Math.min(50, R * .07), dz * Math.min(50, R * .07)), q2 = chartMove(x, z, dx * Math.min(120, R * .15), dz * Math.min(120, R * .15)), score = Math.min(h - groundHeight(...q), (h - groundHeight(...q2)) * .5) + h * .025;
      if (score > best.score) best = {
        score: score,
        x: x,
        z: z,
        yaw: yaw
      };
    }
  }
  return best;
}

function launchPrepared() {
  if (settingsOpen) return;
  enterFullscreen();
  if (crashed) {
    sprintEnabled = false;
    if (cfg.crashMode === "nearby" && lastSafe) {
      Object.assign(player, lastSafe, {
        vel: [ 0, 0, 0 ],
        speed: 0,
        grounded: true,
        pitch: 0,
        bank: 0,
        attitude: null,
        takeoff: false,
        gLoad: 0,
        jumping: false,
        stalled: false
      });
      resetPilotPose(true);
      crashed = false;
      launched = true;
      groundHeading = player.yaw;
      updateChunks(player.x, player.z);
    } else reset();
  }
  $("walkLaunch").hidden = true;
  if (!launched) {
    let a = findLaunch();
    Object.assign(player, {
      x: a.x,
      z: a.z,
      y: groundHeight(a.x, a.z) + 5,
      yaw: a.yaw,
      pitch: .2,
      bank: 0,
      attitude: levelFrame(a.yaw, .2, 0),
      takeoff: false,
      grounded: false
    });
    resetPilotPose(false);
    player.vel = [ Math.sin(a.yaw) * 30, 3, Math.cos(a.yaw) * 30 ];
    player.speed = Math.hypot(...player.vel);
    player.highest = player.y;
    lastSafe = {
      x: a.x,
      z: a.z,
      y: groundHeight(a.x, a.z) + 1,
      yaw: a.yaw
    };
    if (!camManual) {
      camYaw = cfg.worldCamera ? player.yaw : 0;
      camPitch = .22;
    }
    updateChunks(player.x, player.z, true);
  }
  clearTouch();
  active = true;
  launched = true;
  $("msg").hidden = true;
  $("pause").textContent = "Pause";
}

function walkLaunchPrepared() {
  if (settingsOpen) return;
  enterFullscreen();
  reset();
  resetPilotPose(true);
  player.grounded = true;
  player.y = groundHeight(player.x, player.z) + 1;
  player.pitch = 0;
  player.highest = player.y;
  active = launched = true;
  $("msg").hidden = true;
  $("walkLaunch").hidden = true;
  $("pause").textContent = "Pause";
  lastSafe = {
    x: player.x,
    y: player.y,
    z: player.z,
    yaw: player.yaw
  };
}

function pause() {
  if (settingsOpen || loadingGame || crashed) return;
  if (!active) {
    if (launched) launch();
    return;
  }
  releaseJumpBoost();
  boostLatched = false;
  clearTouch();
  active = false;
  try {
    screen.orientation?.unlock?.();
  } catch (e) {}
  $("skyStart").hidden = true;
  $("msg").hidden = false;
  $("msg").querySelector("h1").textContent = "Flight paused";
  $("msg").querySelector("p").textContent = "Resume when ready.";
  $("launch").textContent = "Resume flight";
  $("pause").textContent = "Resume";
}
// Orthonormal attitude in local east/up/north coordinates. Never reconstruct flight attitude from Euler angles.

function levelFrame(yaw = 0, pitch = 0, bank = 0) {
  let f = [ Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch) ], r = [ Math.cos(yaw), 0, -Math.sin(yaw) ], u = norm(cross(f, r)), c = Math.cos(bank), s = Math.sin(bank);
  return {
    f: f,
    r: add(mul(r, c), mul(u, -s)),
    u: add(mul(u, c), mul(r, s))
  };
}

function orthogonalFrame(f, r) {
  f = norm(f);
  r = norm(sub(r, mul(f, dot(r, f))));
  return {
    f: f,
    r: r,
    u: norm(cross(f, r))
  };
}

function bodyFrame(p) {
  return !p.grounded && p.attitude ? p.attitude : levelFrame(p.yaw, p.grounded ? 0 : p.pitch, p.grounded ? 0 : p.bank);
}

function direction(p) {
  return bodyFrame(p).f;
} // Local +Y of the imported GLB maps to this headward axis in flight.

function rotateBody(frame, pitch, roll, yaw = 0) {
  let {
    f,
    r,
    u
  } = frame, c = Math.cos(roll), s = Math.sin(roll), rr = add(mul(r, c), mul(u, -s)), uu = add(mul(u, c), mul(r, s));
  r = rr;
  u = uu;
  c = Math.cos(pitch);
  s = Math.sin(pitch);
  let ff = add(mul(f, c), mul(u, -s));
  u = add(mul(u, c), mul(f, s));
  f = ff;
  c = Math.cos(yaw);
  s = Math.sin(yaw);
  ff = add(mul(f, c), mul(r, s));
  r = add(mul(r, c), mul(f, -s));
  return orthogonalFrame(ff, r);
}

function syncAttitudeReadouts(p) {
  let a = bodyFrame(p), h = Math.hypot(a.f[0], a.f[2]);
  p.pitch = Math.atan2(-a.f[1], h);
  if (h > 1e-4) {
    p.yaw = Math.atan2(a.f[0], a.f[2]);
    let level = levelFrame(p.yaw, p.pitch, 0);
    p.bank = Math.atan2(dot(a.u, level.r), dot(a.u, level.u));
  }
}

function frameToWorld(a, B) {
  return {
    f: global(a.f, B),
    r: global(a.r, B),
    u: global(a.u, B)
  };
}

function frameToLocal(a, B) {
  return orthogonalFrame(local(a.f, B), local(a.r, B));
}

function rotateAround(v, axis, angle) {
  let c = Math.cos(angle), s = Math.sin(angle);
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
}

function rotateFrameToward(a, target, maxAngle) {
  let d = clamp(dot(a.f, target), -1, 1), angle = Math.acos(d);
  if (angle < 1e-9) return a;
  let axis = cross(a.f, target);
  if (Math.hypot(...axis) < 1e-9) axis = a.r; else axis = norm(axis);
  let q = Math.min(angle, maxAngle);
  return orthogonalFrame(rotateAround(a.f, axis, q), rotateAround(a.r, axis, q));
}
// Flight model v1: one force model, persistent orientation and damped angular rates.

const FLIGHT_BASE = Object.freeze({
  cl0: .15,
  slope: 2.8,
  cd0: .1,
  induced: .3,
  stallStart: 18 * Math.PI / 180,
  stallEnd: 28 * Math.PI / 180,
  trim: 10 * Math.PI / 180
});

function wingAreaMass() {
  return cfg.wingArea / Math.max(1, cfg.pilotMass);
}

function flightAuthority(p, powered = false) {
  const speed = Math.hypot(...p.vel), q = .5 * airDensity(p.y) * speed * speed, authority = q / (q + 180);
  return {
    speed: speed,
    q: q,
    available: q * wingAreaMass() * (FLIGHT_BASE.cl0 + FLIGHT_BASE.slope * FLIGHT_BASE.stallStart) / Math.max(.1, gravityAt(p.y)),
    authority: authority
  };
}

function controlAttitude(p,dt,turn,dive,powered=false,braking=false){
  const a=bodyFrame(p),env=flightAuthority(p,powered);
  const c=p.flightControl||(p.flightControl={pitch:0,roll:0,pitchRate:0,rollRate:0,yawRate:0});
  const response=1-Math.exp(-dt/Math.max(.03,cfg.flightInputTime));
  // The body-axis roll below banks opposite to its sign, so mirror the stick:
  // right input (D, right arrow, stick or yoke right) must bank and turn right.
  c.pitch=mix(c.pitch,dive,response);c.roll=mix(c.roll,-turn,response);
  if(p.takeoff&&!powered){
    if(p.jumping){c.pitch=c.roll=c.pitchRate=c.rollRate=c.yawRate=0;p.attitude=rotateBody(levelFrame(p.departureYaw),-Math.PI/2,0);}
    else{p.departureYaw=wrapAngle(p.departureYaw-turn*dt*1.8);const t=smooth(clamp(((p.jumpAge||0)+dt)/.32,0,1));p.attitude=levelFrame(p.departureYaw,mix(-Math.PI/2+.08,12*Math.PI/180,t));c.pitchRate=c.rollRate=c.yawRate=0;}
    syncAttitudeReadouts(p);return;
  }
  // Body-axis moment approximation; never directly rotate the velocity.
  const rho=airDensity(p.y),air=rho>1e-8&&env.speed>.1,q=air?env.q:0;
  const pressure=q/(q+450),act=powered||rho<=1e-8?1:0;
  const assist=clamp(cfg.flightRecovery??1,0,1);
  const moment=(cfg.wingArea/1.4)*(85/Math.max(1,cfg.pilotMass))/Math.max(.2,cfg.pilotScale/1.8);
  const effort=clamp(moment,.15,2)*pressure;
  const v=air?mul(p.vel,1/env.speed):a.f;
  const forward=dot(v,a.f),normal=dot(v,a.u),side=dot(v,a.r);
  const alpha=Math.atan2(-normal,forward),beta=Math.atan2(side,Math.hypot(forward,normal));
  const neutralPitch=1-smooth(clamp(Math.abs(dive)/.12,0,1)),neutralRoll=1-smooth(clamp(Math.abs(turn)/.12,0,1));
  // Neutral maintains deliberate pitch/bank; only extreme attitudes get recovery.
  const pitchRecovery=Math.sign(alpha)*Math.max(0,Math.abs(alpha)-65*Math.PI/180)*neutralPitch*assist*2;
  const bank=Math.hypot(a.f[0],a.f[2])>.08?Math.atan2(-a.r[1],a.u[1]):0;
  // Hysteresis: recover an accidental inversion to a useful attitude, not just to 100 degrees.
  if(Math.abs(turn)>.12||assist<=.5||!air)c.recoverRoll=false;
  else if(Math.abs(bank)>100*Math.PI/180)c.recoverRoll=true;
  else if(Math.abs(bank)<25*Math.PI/180)c.recoverRoll=false;
  const bankRecovery=c.recoverRoll?-Math.sign(bank)*Math.max(0,Math.abs(bank)-15*Math.PI/180)*neutralRoll*Math.max(0,2*assist-1)*1.5:0;
  // Negative c.roll (right input) banks right.
  const pitchTorque=effort*(2.4*c.pitch+pitchRecovery)+act*2.3*c.pitch;
  const rollTorque=effort*(3*c.roll+bankRecovery)+act*2.7*c.roll;
  // Rudder buttons yaw the live pilot (orbit cruise reads them separately).
  const rudder=p===player&&!orbitCruise?rudderTouch:0;
  const yawTorque=effort*(1.8*beta+.18*c.roll-2.4*rudder)-act*1.2*rudder;
  const integrate=(rate,torque,damping,cap)=>{const decay=Math.exp(-damping*dt);return clamp(rate*decay+torque*(1-decay)/damping,-cap,cap);};
  const damping=.12+pressure*2.1+act*1.8;
  c.pitchRate=integrate(c.pitchRate,pitchTorque,damping,1.6);
  c.rollRate=integrate(c.rollRate,rollTorque,damping*.85,1.9);
  c.yawRate=integrate(c.yawRate,yawTorque,damping*1.2,.9);
  // Simultaneous axis-angle increment, equivalent to quaternion integration.
  const omega=add(add(mul(a.r,c.pitchRate),mul(a.u,c.yawRate)),mul(a.f,-c.rollRate)),speed=Math.hypot(...omega);
  if(speed>1e-9){const axis=mul(omega,1/speed),angle=speed*dt;p.attitude=orthogonalFrame(rotateAround(a.f,axis,angle),rotateAround(a.r,axis,angle));}else p.attitude=a;
  syncAttitudeReadouts(p);
}

function orbitSpeed(alt) {
  return Math.sqrt(gravitationalParameter() / Math.max(1, radius() + alt));
}

// Orbit Cruise is an explicit arcade speed constraint, not a physical orbit while climbing.
let orbitCruise=null,orbitAvoid=false,rudderTouch=0,orbitAvoidScan=null;
function clearOrbitModes(){orbitCruise=null;orbitAvoidScan=null;rudderTouch=0;}
function toggleOrbitAvoid(){
  if(!active||!player||player.grounded)return;
  orbitAvoid=!orbitAvoid;orbitAvoidScan=null;
  orbitNotice="AUTO TERRAIN AVOIDANCE "+(orbitAvoid?"ON":"OFF");orbitNoticeUntil=performance.now()+2500;
}
const ORBIT_MULTIPLIERS=Object.freeze([1,2,3,4,5,6,8,10,15,20,25]);
function cruiseSpeed(alt,multiplier=orbitCruise?.multiplier||1){return orbitSpeed(alt)*multiplier;}
function setOrbitMenu(open){
  const menu=$("orbitSpeedMenu"),allowed=!!(active&&launched&&!crashed&&player&&!player.grounded&&!settingsOpen);
  open=!!open&&allowed;menu.hidden=!open;
  $("orbitCruiseToggle").setAttribute("aria-expanded",String(open));
  $("orbitSpeedExpand").setAttribute("aria-expanded",String(open));
  if(open)for(const b of menu.querySelectorAll("[data-orbit-speed]")){
    const selected=Number(b.dataset.orbitSpeed)===(orbitCruise?.multiplier||0);
    b.setAttribute("aria-pressed",String(selected));
  }
}
function toggleOrbitMenu(){setOrbitMenu($("orbitSpeedMenu").hidden);}
function selectOrbitSpeed(multiplier){
  if(!active||!launched||crashed||!player||player.grounded||settingsOpen)return;
  if(multiplier!==0&&!ORBIT_MULTIPLIERS.includes(multiplier))return;
  setOrbitMenu(false);
  const p=player;
  if(multiplier===0){
    if(!orbitCruise)return;
    clearOrbitModes();p.flightControl=null;pathStamp=-Infinity;
    orbitNotice="ORBIT RELEASED · momentum retained";orbitNoticeUntil=performance.now()+3500;return;
  }
  if(orbitCruise){
    orbitCruise.multiplier=multiplier;orbitCruise.free=false;orbitAvoidScan=null;
    const old=Math.hypot(...p.vel),speed=cruiseSpeed(p.y,multiplier);
    p.vel=old>1e-8?mul(p.vel,speed/old):mul(direction(p),speed);
    p.speed=speed;pathStamp=-Infinity;updateTopSpeed(p);return;
  }
  if(orbitLock)releaseOrbit();
  clearTouch();boostLatched=false;spaceBoost=false;boostHeld=false;brakeHeld=false;
  orbitCruise={pitch:0,bank:0,multiplier,free:false,freeSpeed:0};orbitAvoidScan=null;
  p.pitch=0;p.bank=0;p.attitude=levelFrame(p.yaw);p.flightControl=null;p.aero=null;p.takeoff=false;p.jumping=false;p.stalled=false;
  p.speed=cruiseSpeed(p.y,multiplier);p.vel=[Math.sin(p.yaw)*p.speed,0,Math.cos(p.yaw)*p.speed];p.gLoad=0;
  pathStamp=-Infinity;updateTopSpeed(p);
}
// Sample along the great-circle direction. The near sweep uses much finer
// samples than the longer look-ahead and is independent of visual mesh LOD.
function orbitPathPoint(u,t,a){return add(mul(u,Math.cos(a)),mul(t,Math.sin(a)));}
function orbitTerrainAt(u,t,a){const q=chart(mul(orbitPathPoint(u,t,a),radius()));return groundHeight(q[0],q[2]);}
const ORBIT_CLEARANCE=8;
// Auto-avoid looks ahead far enough to out-climb the tallest possible terrain
// at the steepest allowed climb, and reports the gentlest climb slope that
// clears everything ahead. You start climbing early at just that angle and
// level off once clear, holding the new altitude until higher ground appears.
const ORBIT_MAX_SLOPE=.5;
function orbitAvoidReach(speed){return Math.max(30,speed*6,(cfg.maxHeight+ORBIT_CLEARANCE)/ORBIT_MAX_SLOPE*1.3);}
function orbitAvoidPlan(p,u,t,speed,vertical=0){
  if(!orbitAvoid||p.y>cfg.maxHeight+ORBIT_CLEARANCE+Math.max(0,-vertical)*6){orbitAvoidScan=null;return null;}
  const now=performance.now(),R=radius()+p.y;
  if(!orbitAvoidScan||now-orbitAvoidScan.time>220||dot(t,orbitAvoidScan.t)<.997||Math.abs(p.y-orbitAvoidScan.alt)>Math.max(50,speed*.2)){
    const arc=Math.min(Math.PI*.35,orbitAvoidReach(speed)/Math.max(1,R));
    const count=Math.max(12,Math.min(200,Math.ceil(arc*radius()/Math.max(12,speed*.035))));
    let highest=-Infinity;const samples=[];
    for(let i=1;i<=count;i++){const a=arc*i/count,h=orbitTerrainAt(u,t,a)+ORBIT_CLEARANCE;highest=Math.max(highest,h);samples.push([a*R,h]);}
    orbitAvoidScan={time:now,t:t.slice(),alt:p.y,target:highest,samples};
  }
  let slope=0;
  for(const [x,h] of orbitAvoidScan.samples)slope=Math.max(slope,(h-p.y)/Math.max(1,x));
  return {target:orbitAvoidScan.target,slope};
}
function orbitAvoidTarget(p,u,t,speed,vertical=0){const plan=orbitAvoidPlan(p,u,t,speed,vertical);return plan?plan.target:-Infinity;}
function orbitSweep(u,t,angle,startAlt,endAlt,avoid){
  if(Math.min(startAlt,endAlt)>cfg.maxHeight+(avoid?ORBIT_CLEARANCE:1.1))return {floor:-Infinity,hit:null};
  const length=Math.abs(angle)*(radius()+Math.max(startAlt,endAlt)),n=Math.max(1,Math.min(1024,Math.ceil(length/Math.max(.25,Math.min(3,radius()*.005)))));
  let floor=-Infinity;
  for(let i=0;i<=n;i++){
    const f=i/n,a=angle*f,ground=orbitTerrainAt(u,t,a);
    floor=Math.max(floor,ground+ORBIT_CLEARANCE);
    if(!avoid&&mix(startAlt,endAlt,f)<=ground+1.1){
      let lo=Math.max(0,(i-1)/n),hi=f;
      for(let j=0;j<12;j++){const mid=(lo+hi)/2,h=orbitTerrainAt(u,t,angle*mid);if(mix(startAlt,endAlt,mid)>h+1.1)lo=mid;else hi=mid;}
      const dir=orbitPathPoint(u,t,angle*hi),q=chart(mul(dir,radius())),h=groundHeight(q[0],q[2]);
      return {floor,hit:{q:[q[0],h+1.1,q[2]],ground:h,fraction:hi}};
    }
  }
  return {floor,hit:null};
}
// One orbit-cruise step. Locked: level flight at true orbital speed for the
// current altitude; the stick pitches up to 35° and eases back to level.
// Free: the speed captured when you went free is kept exactly; the stick
// pitches the flight path through any angle and it stays where you leave it.
// plan(state,u,t,speed,climb) returns the avoid plan; on impact the step
// returns {hit}. The live wrapper handles crashes; the forecast just stops.
function cruiseAdvance(st,o,ctl,rudder,dt,plan,terrain=orbitSweep){
  const B=basis(st.x,st.z),u=B[1],free=!!o.free;
  const speed=free?o.freeSpeed:cruiseSpeed(st.y,o.multiplier);
  if(free)st.pitch=clamp(st.pitch+ctl.dive*1.3*dt,-1.5,1.5);
  else st.pitch=mix(st.pitch,ctl.dive*(35*Math.PI/180),1-Math.exp(-dt*4));
  st.bank=mix(st.bank,-ctl.turn*(35*Math.PI/180),1-Math.exp(-dt*4));
  // Positive right input decreases yaw (the game's ground/flight handedness).
  st.yaw=st.yaw-(ctl.turn*.48+rudder*.65)*dt;
  const t=norm(global([Math.sin(st.yaw),0,Math.cos(st.yaw)],B));
  const climb=-Math.sin(st.pitch)*speed;
  let endAlt=st.y+climb*dt;
  const avoid=plan?plan(st,u,t,speed,climb):null;
  if(avoid){
    if(avoid.slope>0)endAlt=Math.max(endAlt,st.y+speed*Math.min(ORBIT_MAX_SLOPE,avoid.slope*1.15+.002)*dt);
    if(avoid.target>endAlt&&climb<0)endAlt=Math.max(endAlt,Math.min(st.y,avoid.target));
  }
  const angle=speed*Math.cos(st.pitch)*dt/Math.max(1,radius()+(st.y+endAlt)*.5);
  const sweep=terrain(u,t,angle,st.y,endAlt,!!avoid);
  if(sweep.hit)return {hit:sweep.hit,speed,B};
  if(avoid)endAlt=Math.max(endAlt,sweep.floor);
  const oldAlt=st.y,dir=orbitPathPoint(u,t,angle),q=chart(mul(dir,radius())),tNext=orbitPathPoint(t,mul(u,-1),angle);
  st.x=q[0];st.z=q[2];st.y=Math.max(-radius()+1,endAlt);
  const h=local(tNext,basis(st.x,st.z)),newSpeed=free?o.freeSpeed:cruiseSpeed(st.y,o.multiplier);
  st.yaw=Math.atan2(h[0],h[2]);
  const vy=clamp((st.y-oldAlt)/Math.max(dt,1e-8),-newSpeed,newSpeed),hs=Math.sqrt(Math.max(0,newSpeed*newSpeed-vy*vy));
  return {speed:newSpeed,vy,hs,distance:newSpeed*dt};
}
function orbitCruiseStep(p,dt){
  const o=orbitCruise,ctl=flightControls(),rudder=clamp((keys.e?1:0)-(keys.q?1:0)+rudderTouch,-1,1);
  const st={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:o.pitch,bank:o.bank};
  const r=cruiseAdvance(st,o,ctl,rudder,dt,(s,u,t,speed,climb)=>orbitAvoidPlan(p,u,t,speed,climb));
  o.pitch=st.pitch;o.bank=st.bank;
  if(r.hit){
    [p.x,p.y,p.z]=r.hit.q;p.distance+=r.speed*dt*r.hit.fraction;
    clearOrbitModes();recoverImpact(p,r.hit.ground,global(p.vel,r.B),"Orbit cruise terrain");return;
  }
  p.x=st.x;p.y=st.y;p.z=st.z;p.yaw=st.yaw;
  p.vel=[Math.sin(p.yaw)*r.hs,r.vy,Math.cos(p.yaw)*r.hs];p.speed=r.speed;
  p.pitch=-Math.atan2(r.vy,r.hs);p.bank=o.bank;p.attitude=levelFrame(p.yaw,p.pitch,p.bank);
  p.gLoad=0;p.stalled=false;p.brakeAccel=0;p.aero=null;p.flightControl=null;p.takeoff=false;
  p.distance+=r.distance;p.highest=Math.max(p.highest,p.y);updateTopSpeed(p);
}
// Free keeps your current speed and lets you fly any direction; locking
// again recomputes true orbital speed for your altitude and levels you out.
function toggleOrbitFree(){
  if(!orbitCruise||!player)return;
  const o=orbitCruise,p=player;
  if(o.free){o.free=false;o.freeSpeed=0;orbitNotice="ORBIT LOCKED · speed set for "+formatDistance(p.y);}
  else{o.free=true;o.freeSpeed=p.speed;orbitNotice="ORBIT FREE · holding "+fmt(p.speed*3.6)+" km/h";}
  orbitNoticeUntil=performance.now()+2500;pathStamp=-Infinity;
}
function bindOrbitRudder(id,sign){
  const b=$(id);let pointer=null;
  const release=()=>{pointer=null;if(rudderTouch===sign)rudderTouch=0;b.setAttribute("aria-pressed","false");};
  b.onpointerdown=e=>{if(!active||!launched||crashed||!player||player.grounded)return;e.preventDefault();pointer=e.pointerId;b.setPointerCapture(pointer);rudderTouch=sign;b.setAttribute("aria-pressed","true");};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{if(e.pointerId===pointer)release();};
  stickResets.push(release);
}

function orbitState(o, angle) {
  let c = Math.cos(angle), s = Math.sin(angle);
  return {
    u: add(mul(o.u, c), mul(o.t, s)),
    t: add(mul(o.t, c), mul(o.u, -s))
  };
}

function brakeOn(){if(orbitCruise)return false;return !!(brakeHeld || keys.alt);
}

let spaceDown = false, spaceBoost = false, touchJumpPointer = null;

function boostOn(){if(orbitCruise)return false;return !player.grounded && !brakeOn() && !!(boostHeld || spaceBoost || boostLatched);
}

function pressJumpBoost(){if(orbitCruise||!active||crashed||settingsOpen)return;
  if (player.grounded) {
    jumpQueued = true;
    spaceBoost = false;
    boostLatched = false;
  } else {
    if (orbitLock) releaseOrbit();
    spaceBoost = true;
    pathStamp = -Infinity;
  }
}

function releaseJumpBoost() {
  spaceDown = false;
  spaceBoost = false;
  keys[" "] = false;
  pathStamp = -Infinity;
}

function applyBrake(v, dt, enabled) {
  if (!enabled) return v;
  let speed = Math.hypot(...v);
  return speed > 0 ? mul(v, Math.max(0, 1 - cfg.brakeStrength * cfg.brakeThrottle * dt / speed)) : v;
}

function setBrakeThrottle(value) {
  let next = clamp(Math.round(Number(value) * 100) / 100, 0, 1);
  if (!Number.isFinite(next)) return;
  if (next !== cfg.brakeThrottle) {
    if (orbitLock) releaseOrbit();
    cfg.brakeThrottle = next;
    pathStamp = -Infinity;
  }
  syncBrake();
}

function syncBrake() {
  let value = Math.round(cfg.brakeThrottle * 100), slider = $("brakeLive");
  if (Number(slider.value) !== value) slider.value = value;
  $("brakeValue").textContent = value + "%";
  let b = $("brakeButton");
  b.setAttribute("aria-pressed", String(active && brakeOn()));
  b.disabled=!!orbitCruise||!active||!launched||crashed||player.grounded;
  $("brakeStatus").textContent = active && !player.grounded && brakeOn() ? (cfg.brakeMode === "air" ? "Air brake " : "Reverse ") + (player.brakeAccel ?? 0).toFixed(1) + " m/s²" : "Standby";
}

function clearYoke() {
  yokeDrag = null;
  yoke = [ 0, 0 ];
  canvas.classList.remove("yoke-active");
}

function setThrottle(value, manual = true) {
  let next = clamp(Math.round(Number(value) * 100) / 100, 0, 1);
  if (!Number.isFinite(next)) return;
  if (next !== cfg.throttle) {
    if (manual && orbitLock) releaseOrbit();
    cfg.throttle = next;
    pathStamp = -Infinity;
  }
  syncThrottle();
}

function toggleBoostLatch(){if(orbitCruise||settingsOpen||!active||!launched||crashed||player.grounded)return;
  if (orbitLock) releaseOrbit();
  boostLatched = !boostLatched;
  pathStamp = -Infinity;
  syncThrottle();
}

function syncThrottle() {
  let value = Math.round(cfg.throttle * 100), slider = $("throttleLive");
  if (Number(slider.value) !== value) slider.value = value;
  $("throttleValue").textContent = value + "%";
  let b = $("boostLatch");
  b.textContent = mobile ? "AUTO" : boostLatched ? "ON" : "BOOST";
  b.title = mobile ? "Toggle continuous boost; use the round BOOST button for momentary thrust" : "Toggle continuous boost";
  b.setAttribute("aria-pressed", String(boostLatched));
  b.disabled=!!orbitCruise||!active||!launched||crashed||player.grounded;
  $("thrustStatus").textContent=orbitCruise?"Orbit cruise":orbitLock? "Orbit assist" : active && !player.grounded && boostOn() ? "Thrust " + formatBoostG(cfg.boost * cfg.throttle) : "Standby";
}

function manualFlightInput() {
  return !!(keys.w || keys.a || keys.s || keys.d || keys.arrowup || keys.arrowdown || keys.arrowleft || keys.arrowright || boostOn() || brakeOn() || Math.hypot(...steer) > .08 || Math.hypot(...yoke) > .08);
}

function releaseOrbit() {
  if (!orbitLock) return;
  let p = player, o = orbitLock, state = orbitState(o, o.angle), B = basis(p.x, p.z), speed = Math.hypot(...p.vel), t = norm(local(state.t, B));
  // Preserve the exact last integrated orbital speed and tangent. Never substitute a launch or terminal speed.
  p.flightControl = null;
  p.vel = mul(t, speed);
  p.speed = Math.hypot(...p.vel);
  p.grounded = false;
  p.takeoff = false;
  p.jumping = false;
  p.stalled = false;
  p.aero = null;
  p.gLoad = 0;
  p.brakeAccel = 0;
  orbitLock = null;
  pathStamp = -Infinity;
  prediction = {
    points: [],
    hit: null,
    seconds: 0,
    distance: 0
  };
  let drag = airDensity(p.y) > 0 ? aeroInfo(p.vel, p.y, direction(p), p.bank, false, bodyFrame(p)).drag : 0;
  orbitNotice = "ORBIT RELEASED · " + fmt(speed * 3.6) + " km/h (" + speed.toFixed(1) + " m/s)" + (drag > gravityAt(p.y) * 10 ? " · STRONG AIR DRAG" : " · momentum retained");
  orbitNoticeUntil = performance.now() + 5e3;
  updateTopSpeed(p);
}

function toggleOrbit(){if(settingsOpen)return;if(orbitCruise)clearOrbitModes();orbitAvoidScan=null;
  if (orbitLock) {
    releaseOrbit();
    return;
  }
  if (!active || !launched || crashed || player.grounded) {
    orbitNotice = "ORBIT LOCK — airborne only";
    orbitNoticeUntil = performance.now() + 2400;
    return;
  }
  let p = player, B = basis(p.x, p.z), u = B[1], t = norm(global([ Math.sin(p.yaw), 0, Math.cos(p.yaw) ], B));
  p.flightControl = null;
  orbitLock = {
    alt: p.y,
    u: u.slice(),
    t: t,
    angle: 0
  };
  boostLatched = false;
  clearTouch();
  p.pitch = 0;
  p.bank = 0;
  p.attitude = levelFrame(p.yaw);
  p.takeoff = false;
  p.stalled = false;
  p.jumping = false;
  p.speed = orbitSpeed(p.y);
  p.vel = [ Math.sin(p.yaw) * p.speed, 0, Math.cos(p.yaw) * p.speed ];
  p.gLoad = 0;
  pathStamp = -Infinity;
}

function orbitCollision(o, start, delta) {
  let R = radius() + o.alt;
  if (o.alt > cfg.maxHeight + 1.1) return null;
  let length = Math.abs(delta) * R, n = Math.max(1, Math.min(1024, Math.ceil(length / Math.max(.25, Math.min(3, radius() * .005)))));
  for (let j = 0; j <= n; j++) {
    let a = start + delta * j / n, q = chart(mul(orbitState(o, a).u, R)), h = groundHeight(q[0], q[2]);
    if (o.alt <= h + 1.1) {
      let lo = start + delta * Math.max(0, j - 1) / n, hi = a;
      for (let k = 0; k < 12; k++) {
        let mid = (lo + hi) / 2, c = chart(mul(orbitState(o, mid).u, R));
        if (o.alt > groundHeight(c[0], c[2]) + 1.1) lo = mid; else hi = mid;
      }
      q = chart(mul(orbitState(o, hi).u, R));
      q[1] = groundHeight(q[0], q[2]) + 1.1;
      return {
        q: q,
        angle: hi,
        alt: q[1] - 1.1
      };
    }
  }
  return null;
}

function orbitStep(p,dt){
  const o=orbitLock;
  if(orbitAvoid){
    const state=orbitState(o,o.angle),v=orbitSpeed(o.alt),plan=orbitAvoidPlan({...p,y:o.alt},state.u,state.t,v);
    let next=plan&&plan.slope>0?o.alt+v*Math.min(ORBIT_MAX_SLOPE,plan.slope*1.15+.002)*dt:o.alt;
    const angle=v*dt/Math.max(1,radius()+next),sweep=orbitSweep(state.u,state.t,angle,o.alt,next,true);
    o.alt=Math.max(next,sweep.floor);
  }
  let R=radius()+o.alt,speed=orbitSpeed(o.alt),delta=speed*dt/R,hit=orbitCollision(o,o.angle,delta);

  if (hit) {
    p.distance += Math.abs(hit.angle - o.angle) * R;
    [ p.x, p.y, p.z ] = hit.q;
    recoverImpact(p, hit.alt, mul(orbitState(o, hit.angle).t, speed), "Orbit terrain");
    updateChunks(p.x, p.z);
    return;
  }
  o.angle = (o.angle + delta) % TAU;
  let state = orbitState(o, o.angle), q = chart(mul(state.u, R));
  p.x = q[0];
  p.y = o.alt;
  p.z = q[2];
  let v = local(mul(state.t, speed), basis(p.x, p.z));
  p.vel = [ v[0], 0, v[2] ];
  let h = local(state.t, basis(p.x, p.z));
  p.yaw = Math.atan2(h[0], h[2]);
  p.pitch = 0;
  p.bank = 0;
  p.attitude = levelFrame(p.yaw);
  p.speed = speed;
  p.gLoad = 0;
  p.stalled = false;
  p.brakeAccel = 0;
  p.aero = null;
  p.distance += speed * dt;
  p.highest = Math.max(p.highest, p.y);
  updateChunks(p.x, p.z);
}

function predictOrbit(o) {
  let R = radius() + o.alt, speed = orbitSpeed(o.alt), omega = speed / R, horizon = cfg.predictionSeconds, points = [ mul(orbitState(o, o.angle).u, R) ], speeds = [ speed ], times = [ 0 ], t = 0;
  let dt = Math.min(horizon / 180, omega > 0 ? .04 / omega : Infinity);
  if (!(dt > 0)) dt = horizon / 180;
  let budget = 14e3;
  for (let i = 0; i < 720 && t < horizon && budget > 0; i++) {
    let d = Math.min(dt, horizon - t), a = o.angle + omega * t, hit = orbitCollision(o, a, omega * d);
    if (hit) {
      let elapsed = omega > 0 ? (hit.angle - a) / omega : 0;
      t += elapsed;
      let p = world(hit.q);
      points.push(p);
      speeds.push(speed);
      times.push(t);
      return {
        points: points,
        speeds: speeds,
        times: times,
        hit: p,
        hitAltitude: hit.alt,
        seconds: t,
        distance: speed * t,
        complete: true
      };
    }
    t += d;
    points.push(mul(orbitState(o, o.angle + omega * t).u, R));
    speeds.push(speed);
    times.push(t);
    if (o.alt <= cfg.maxHeight + 1.1) budget -= Math.ceil(speed * d / Math.max(.25, Math.min(3, radius() * .005)));
  }
  return {
    points: points,
    speeds: speeds,
    times: times,
    hit: null,
    seconds: t,
    distance: speed * t,
    complete: t >= horizon - 1e-6
  };
}
// One aerodynamic model for deployed and folded wings; no direct velocity steering.

function airDensity(y) {
  return cfg.terminalMode === "vacuum" ? 0 : cfg.airDensity0 * (cfg.terminalMode === "atmospheric" ? Math.exp(-Math.max(0, y) / cfg.airScaleHeight) : 1);
}

function applyDrag(v, k, dt) {
  return mul(v, 1 / (1 + Math.max(0, k) * dt * Math.hypot(...v)));
}

function aeroFrame(f, bank) {
  const yaw = Math.atan2(f[0], f[2]), r = [ Math.cos(yaw), 0, -Math.sin(yaw) ], u = norm(cross(f, r));
  return {
    right: add(mul(r, Math.cos(bank)), mul(u, -Math.sin(bank))),
    up: add(mul(u, Math.cos(bank)), mul(r, Math.sin(bank)))
  };
}

function flightCoefficients(alpha) {
  const b = FLIGHT_BASE, cl = b.cl0 + b.slope * alpha, w = smooth(clamp((Math.abs(alpha) - b.stallStart) / (b.stallEnd - b.stallStart), 0, 1));
  return {
    cl: mix(cl, Math.sin(2 * alpha), w),
    cd: mix(b.cd0 + b.induced * cl * cl, b.cd0 + 2 * Math.sin(alpha) ** 2, w),
    stalled: w > 0
  };
}

function aeroInfo(v, y, f, bank, braking, attitude = null, posture = 0, fold = 0) {
  const speed = Math.hypot(...v), rho = airDensity(y), u = speed > 1e-8 ? mul(v, 1 / speed) : f, frame = attitude ? {
    right: attitude.r,
    up: attitude.u
  } : aeroFrame(f, bank), forward = dot(u, f), normal = dot(u, frame.up), side = dot(u, frame.right), alpha = Math.atan2(-normal, forward), beta = Math.atan2(side, Math.hypot(forward, normal));
  const polar = flightCoefficients(alpha), areaMass = wingAreaMass() * mix(1 - .1 * Math.max(0, posture) - .04 * Math.max(0, -posture), .35, fold), q = .5 * rho * speed * speed, force = q * areaMass;
  const brake = braking && cfg.brakeMode === "air" ? cfg.brakeThrottle : 0, brakeK = .5 * rho * areaMass * cfg.brakeDrag * brake;
  const liftDir = sub(frame.up, mul(u, normal)), sideDir = sub(frame.right, mul(u, side)), ldir = Math.hypot(...liftDir) > 1e-7 ? norm(liftDir) : [ 0, 0, 0 ];
  const cl = polar.cl * (1 - fold), cd = mix(polar.cd, .32 + .7 * (1 - forward * forward), fold) + .6 * side * side;
  const lift = mul(ldir, force * cl), sideForce = mul(sideDir, -force * .6 * beta * (1 - fold)), perp = add(lift, sideForce), k = .5 * rho * areaMass * cd + brakeK;
  return {
    alpha: alpha,
    beta: beta,
    cl: cl,
    cd: cd,
    stalled: rho > 1e-8 && speed > 1 && polar.stalled && fold < .5,
    rho: rho,
    q: q,
    k: k,
    brakeK: brakeK,
    force: force,
    perp: perp,
    lift: Math.hypot(...lift),
    drag: k * speed * speed,
    brakeAccel: brakeK * speed * speed,
    ld: k > 0 && speed > 0 ? Math.hypot(...lift) / (k * speed * speed) : 0,
    speed: speed
  };
}

function boosterAcceleration(f, powered) {
  return powered ? mul(norm(f), cfg.boost * cfg.throttle) : [ 0, 0, 0 ];
}

function flightDynamics(velocity, y, f, bank, dt, powered, braking, jumping = false, attitude = null, posture = 0, fold = 0) {
  const thrust = boosterAcceleration(f, powered), g = gravityAt(y), vac = cfg.terminalMode === "vacuum", external = add(thrust, [ 0, -g, 0 ]);
  let v = vac ? velocity.slice() : add(velocity, mul(external, dt * .5)), info = aeroInfo(v, y, f, bank, braking, attitude, posture, fold);
  const before = v.slice();
  // Quadratic drag dissipates speed; lift rotates velocity without adding energy.
  v = applyDrag(v, info.k, dt);
  const a = aeroInfo(v, y, f, bank, braking, attitude, posture, fold), speed = Math.hypot(...v), acc = Math.hypot(...a.perp);
  if (speed > 1e-8 && acc > 1e-9) {
    const angle = Math.min(Math.PI / 2, acc * dt / speed);
    v = mul(add(mul(norm(v), Math.cos(angle)), mul(norm(a.perp), Math.sin(angle))), speed);
  }
  let brakeAccel = a.brakeAccel;
  if (braking && cfg.brakeMode === "powered") {
    const m = Math.hypot(...v);
    brakeAccel = Math.min(cfg.brakeStrength * cfg.brakeThrottle, m / dt);
    if (m > 0) v = mul(v, Math.max(0, 1 - brakeAccel * dt / m));
  }
  const specific = add(mul(sub(v, before), 1 / dt), thrust);
  v = add(v, mul(external, vac ? dt : dt * .5));
  return {
    v: v,
    info: info,
    stalled: info.stalled && !jumping,
    gLoad: Math.hypot(...specific) / STANDARD_G,
    brakeAccel: brakeAccel
  };
}

function rotateToward(v, f, maxAngle) {
  let m = Math.hypot(...v);
  if (m < 1e-9) return v;
  let u = mul(v, 1 / m), d = clamp(dot(u, f), -1, 1), angle = Math.acos(d);
  if (angle < 1e-7) return v;
  let a = Math.min(angle, Math.max(0, maxAngle));
  if (a === angle) return mul(f, m);
  let tangent = sub(f, mul(u, d));
  if (Math.hypot(...tangent) < 1e-7) tangent = cross(Math.abs(u[1]) > .9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], u);
  return mul(add(mul(u, Math.cos(a)), mul(norm(tangent), Math.sin(a))), m);
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// Touch look state. touchLook is the live gesture: {mode:"one", id, x, y, sx, sy, live},
// {mode:"two", mid} or {mode:"spent"} (a finger left over from a two-finger look; ignored).
// lookHome is the view saved when a two-finger look starts; the camera eases back to it.
let touchLook = null, lookHome = null, lookReturning = false;

function touchLookBusy() {
  return lookReturning || touchLook?.mode === "two" || touchLook?.mode === "one" && touchLook.live;
}

function dropTouchLook() {
  // Cancel any temporary look and put the camera straight back where it was.
  if (lookHome) {
    camYaw = lookHome.yaw;
    camPitch = lookHome.pitch;
    camManual = lookHome.manual;
  }
  touchLook = lookHome = null;
  lookReturning = false;
}

function touchLookStep(dt) {
  if (!lookReturning || !lookHome) return;
  let t = 1 - Math.exp(-dt * cfg.touchLookReturn), dy = wrapAngle(lookHome.yaw - camYaw), dp = wrapAngle(lookHome.pitch - camPitch);
  if (Math.abs(dy) + Math.abs(dp) < .002) {
    dropTouchLook();
    return;
  }
  camYaw += dy * t;
  camPitch += dp * t;
}

function cameraStep(dt) {
  if (Math.hypot(...camInput) > .04) {
    camManual = true;
    camYaw -= camInput[0] * dt * 2;
    camPitch += camInput[1] * dt * 1.6;
  }
  touchLookStep(dt);
  camYaw = wrapAngle(camYaw);
  camPitch = wrapAngle(camPitch);
}

let chaseFrame = null, chaseDistance = null, chaseRangeVelocity = 0, camRoll = 0;
// Transport the camera orientation through the entire sphere, including poles.

function velocityFrame(p) {
  let speed = Math.hypot(...p.vel), heading = levelFrame(p.takeoff ? p.departureYaw ?? p.yaw : p.yaw);
  if (p.grounded || p.takeoff || p.jumping || speed < 1) return heading;
  let previous = chaseFrame || heading, goal = mul(p.vel, 1 / speed), weight = smooth(clamp((speed - 7) / 18, 0, 1));
  if (weight < 1) {
    let angle = Math.acos(clamp(dot(heading.f, goal), -1, 1));
    goal = rotateFrameToward(heading, goal, angle * weight).f;
  }
  return rotateFrameToward(previous, goal, Math.PI);
}

function chaseGoal(p) {
  if (p.grounded || p.takeoff || p.jumping) return levelFrame(p.takeoff ? p.departureYaw ?? p.yaw : p.yaw);
  return cfg.velocityCamera ? velocityFrame(p) : bodyFrame(p);
}

function cameraBase(p) {
  if (cfg.worldCamera) return levelFrame();
  if (cfg.firstPerson) return bodyFrame(p);
  return chaseFrame || chaseGoal(p);
}

function cameraLocalFrame(p) {
  let a = cameraBase(p), yaw = camYaw, el = camPitch - (cfg.firstPerson ? .22 : 0), x = Math.sin(yaw) * Math.cos(el), y = -Math.sin(el), z = Math.cos(yaw) * Math.cos(el), ux = Math.sin(yaw) * Math.sin(el), uy = Math.cos(el), uz = Math.cos(yaw) * Math.sin(el), map = q => add(add(mul(a.r, q[0]), mul(a.u, q[1])), mul(a.f, q[2]));
  return rotateBody({
    f: map([ x, y, z ]),
    u: map([ ux, uy, uz ]),
    r: map([ Math.cos(yaw), 0, -Math.sin(yaw) ])
  }, 0, camRoll);
}

function cameraAngles(p) {
  let a = cameraLocalFrame(p);
  return [ Math.atan2(a.f[0], a.f[2]), Math.atan2(-a.f[1], Math.hypot(a.f[0], a.f[2])) ];
}

function cameraFollow(dt) {
  let p = player, goal = chaseGoal(p);
  if (!chaseFrame) chaseFrame = goal; else {
    let t = 1 - Math.exp(-dt * cfg.cameraRecovery), angle = Math.acos(clamp(dot(chaseFrame.f, goal.f), -1, 1));
    chaseFrame = rotateFrameToward(chaseFrame, goal.f, Math.min(angle * t, Math.PI * dt));
    if (p.grounded || p.takeoff || p.jumping || !cfg.velocityCamera) {
      let want = norm(sub(goal.r, mul(chaseFrame.f, dot(goal.r, chaseFrame.f))));
      if (Math.hypot(...want) > 1e-6) {
        let roll = Math.atan2(-dot(want, chaseFrame.u), dot(want, chaseFrame.r));
        chaseFrame = rotateBody(chaseFrame, 0, clamp(roll * t, -Math.PI * dt, Math.PI * dt));
      }
    }
  }
  if (dragCam || touchLookBusy() || Math.hypot(...camInput) > .04) return;
  let chase = cfg.velocityCamera && !cfg.worldCamera && !cfg.firstPerson && !p.grounded && !p.takeoff && !p.jumping;
  if (!cfg.autoCamera && (!chase || camManual)) return;
  let t = 1 - Math.exp(-dt * (chase ? cfg.cameraRecovery : 2.5)), targetYaw = cfg.worldCamera ? p.yaw : 0, targetPitch = cfg.worldCamera ? p.pitch + .22 : chase ? 0 : .22;
  camYaw = wrapAngle(camYaw + wrapAngle(targetYaw - camYaw) * t);
  camPitch = wrapAngle(camPitch + wrapAngle(targetPitch - camPitch) * t);
  camRoll = wrapAngle(camRoll * (1 - t));
}

function flightTick(dt) {
  if (dt <= 0) return;
  if (!chaseFrame) chaseFrame = chaseGoal(player);
  step(dt);
  cameraFollow(dt);
}

function setWorldCamera(value) {
  if (cfg.worldCamera === value) return;
  let a = cameraLocalFrame(player);
  cfg.worldCamera = value;
  let b = cameraBase(player), x = dot(a.f, b.r), y = dot(a.f, b.u), z = dot(a.f, b.f), h = Math.hypot(x, z), yaw = h > 1e-8 ? Math.atan2(x, z) : Math.atan2(-dot(a.r, b.f), dot(a.r, b.r)), el = Math.atan2(-y, h), right = add(mul(b.r, Math.cos(yaw)), mul(b.f, -Math.sin(yaw)));
  if (dot(right, a.r) < 0) {
    yaw += Math.PI;
    el = Math.PI - el;
  }
  camYaw = wrapAngle(yaw);
  camPitch = wrapAngle(el + (cfg.firstPerson ? .22 : 0));
  camRoll = 0;
  let q = cameraLocalFrame(player);
  camRoll = Math.atan2(-dot(a.r, q.u), dot(a.r, q.r));
}

function cameraClearDistance(pos, B, dir, distance) {
  // Dense near the pilot, sparser far out, never more than 96 terrain samples.
  let n = clamp(Math.ceil(distance / 1.2), 4, 96), last = 0;
  for (let i = 1; i <= n; i++) {
    let t = distance * (i / n) ** (distance > 115 ? 2 : 1), q = chart(add(pos, global(mul(dir, t), B)));
    if (q[1] < groundHeight(q[0], q[2]) + .45) {
      let lo = last, hi = t;
      for (let j = 0; j < 6; j++) {
        let m = (lo + hi) / 2, c = chart(add(pos, global(mul(dir, m), B)));
        if (c[1] >= groundHeight(c[0], c[2]) + .45) lo = m; else hi = m;
      }
      return lo;
    }
    last = t;
  }
  return distance;
}
// The chase camera has its own relative speed along the current sight ray.
// Analytic critically damped acceleration: brake away, or catch up, then
// return to zero relative speed. Independent of refresh rate and player speed.

function chaseRangeStep(distance, velocity, target, dt) {
  let w = 14, t = Math.max(0, dt), error = distance - target, c = velocity + w * error, k = Math.exp(-w * t);
  let d = target + (error + c * t) * k, v = (velocity - w * c * t) * k;
  if (Math.abs(d - target) < 5e-4 && Math.abs(v) < .006) {
    d = target;
    v = 0;
  }
  return {
    distance: d,
    velocity: v
  };
}

function safeChaseEye(pos, B, camera, distance, dt = 0) {
  let back = mul(camera.f, -1);
  if (chaseDistance === null) {
    chaseDistance = distance;
    chaseRangeVelocity = 0;
  }
  // Ease in log space so a step out from 10 km feels the same as one from 10 m.
  // The velocity is in log-distance per second.
  let next = chaseRangeStep(Math.log(Math.max(.025, chaseDistance)), chaseRangeVelocity, Math.log(Math.max(.025, distance)), dt);
  // Probe the actual camera path, not just the desired distance: inward user
  // adjustments must not teleport the camera. Only collision may shorten instantly.
  let requested = clamp(Math.exp(next.distance), .025, zoomDistance(ZOOM_MAX_STEP)), room = cameraClearDistance(pos, B, back, requested + .06), allowed = Math.max(.025, room - .06);
  chaseDistance = Math.min(requested, allowed);
  chaseRangeVelocity = chaseDistance < requested - 1e-7 ? Math.min(0, next.velocity) : next.velocity;
  if (chaseDistance <= .025 && chaseRangeVelocity < 0) chaseRangeVelocity = 0;
  return mul(back, chaseDistance);
}

function approachGroundSpeed(current, target, dt, sprint = false) {
  let acceleration = cfg.groundAcceleration * (sprint ? cfg.sprintMultiplier : 1);
  let accelerating = Math.sign(current) === Math.sign(target) && Math.abs(target) > Math.abs(current) || Math.abs(current) < 1e-9;
  // Reversing first brakes to zero before accelerating in the opposite direction.
  if (current * target < 0) {
    let stop = Math.abs(current) / Math.max(.01, cfg.groundDeceleration);
    if (dt <= stop) return current - Math.sign(current) * cfg.groundDeceleration * dt;
    return Math.sign(target) * Math.min(Math.abs(target), acceleration * (dt - stop));
  }
  let rate = accelerating ? acceleration : cfg.groundDeceleration;
  return current + clamp(target - current, -rate * dt, rate * dt);
}

function beginGroundDeparture(p, jump) {
  p.flightControl = null;
  p.departureYaw = p.yaw;
  if (!chaseFrame) chaseFrame = levelFrame(p.yaw);
  p.grounded = false;
  p.attitude = levelFrame(p.yaw, -Math.PI / 2 + (jump ? 0 : .08));
  p.takeoff = true;
  p.sliding = false;
  p.takeoffAltitude = p.y;
  p.jumpAge = 0;
  p.jumping = jump;
  sprintEnabled = false;
  boostLatched = false;
  spaceBoost = false;
  boostHeld = false;
  pilotPose.lastYaw = null;
  syncAttitudeReadouts(p);
  pathStamp = -Infinity;
}

function takeoffAttitude(p, dt, powered) {
  if (!p.takeoff) return false;
  p.jumpAge = (p.jumpAge || 0) + dt;
  if (powered || (!p.jumping && p.jumpAge >= .32)) {
    p.takeoff = false;
    p.jumping = false;
    return false;
  }
  return true;
}

function terrainSlope(x, z, y) {
  let d = Math.min(.85, radius() * .035), q1 = chartMove(x, z, d, 0, y), q2 = chartMove(x, z, -d, 0, y), q3 = chartMove(x, z, 0, d, y), q4 = chartMove(x, z, 0, -d, y), dx = (groundHeight(...q1) - groundHeight(...q2)) / (2 * d), dz = (groundHeight(...q3) - groundHeight(...q4)) / (2 * d);
  return {
    dx: dx,
    dz: dz,
    angle: Math.atan(Math.hypot(dx, dz))
  };
}

function cachedGroundSlope(p) {
  let c = p.groundSlopeCache;
  if (c && Math.hypot(...sub(radial(p.x, p.z), c.dir)) * radius() < Math.min(.45, radius() * .018)) return c.slope;
  let slope = terrainSlope(p.x, p.z, p.y);
  p.groundSlopeCache = {
    dir: radial(p.x, p.z),
    slope: slope
  };
  return slope;
}

function summitCrash(p, angle, impactSpeed) {
  reset();
  $("msg").querySelector("h1").textContent = "Unrecoverable crash";
  $("msg").querySelector("p").textContent = "Slope " + (angle * 180 / Math.PI).toFixed(0) + "° · " + fmt(impactSpeed * 3.6) + " km/h · Returned to summit. Choose a new launch.";
}
// A cliff is a loss of support, not an impact. Use the actual directional drop,
// independent of the configurable angle that makes a later landing unrecoverable.

function groundCliffDrop(delta, len) {
  return len > 1e-7 && delta < -Math.max(.012, len * Math.tan(65 * Math.PI / 180));
}

function groundEdgeDeparture(p, x, z, vx, vz, len) {
  lastSafe = {
    x: p.x,
    z: p.z,
    y: p.y,
    yaw: p.yaw
  };
  let wv = global([ vx, 0, vz ], basis(p.x, p.z));
  p.x = x;
  p.z = z;
  p.vel = local(wv, basis(x, z));
  p.speed = Math.hypot(...p.vel);
  p.distance += len;
  beginGroundDeparture(p, false);
}

// Sample only on jump input: a reachable safe far bank takes precedence over a drop.
function shouldDiveJump(p, vx, vz) {
  const speed = Math.hypot(vx, vz), g = gravityAt(p.y), jump = cfg.jumpSpeed;
  if (speed < .15 || !Number.isFinite(g) || g <= .05) return false;
  const duration = Math.min(3, 2 * jump / g + Math.sqrt(4 / g) + .25, 40 / speed);
  const count = Math.max(16, Math.min(200, Math.ceil(duration * speed / .2)));
  const start = p.y - 1, stride = speed * duration / count;
  let previous = start, edge = false;
  for (let i = 1; i <= count; i++) {
    const t = duration * i / count, q = chartMove(p.x, p.z, vx * t, vz * t, p.y);
    const h = groundHeight(...q), feet = start + jump * t - .5 * g * t * t;
    if (previous - h > Math.max(.015, stride * Math.tan(cfg.slideSlope * Math.PI / 180))) edge = true;
    previous = h;
    const drop = start - h;
    if (feet <= h || (i === count && feet <= start - .75)) {
      return drop >= .75 && (edge || drop >= 2);
    }
  }
  return false;
}

function groundStep(p, dt) {
  if (dt <= 0) return;
  let a = clamp((keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + steer[0] + yoke[0], -1, 1), b = clamp((keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - steer[1] - yoke[1], -1, 1);
  let oldYaw = p.yaw, current = dot(p.vel, [ Math.sin(oldYaw), 0, Math.cos(oldYaw) ]), peak = Math.max(cfg.walkSpeed, cfg.runSpeed), mag = Math.abs(b), target = Math.sign(b) * (mag <= .5 ? cfg.walkSpeed * mag * 2 : mix(cfg.walkSpeed, peak, (mag - .5) * 2)), speed = approachGroundSpeed(current, target, dt, sprintEnabled);
  p.yaw = wrapAngle(p.yaw - a * dt * 1.8);

  if (jumpQueued) {
    jumpQueued = false;
    const moving = Math.abs(b) > .05;
    const launchSpeed = moving ? speed : 0;
    const jx = Math.sin(p.yaw) * launchSpeed, jz = Math.cos(p.yaw) * launchSpeed;
    const diveLaunch = b > .05 && launchSpeed > 0 && shouldDiveJump(p, jx, jz);
    p.vel = [jx, cfg.jumpSpeed, jz];
    p.speed = Math.hypot(...p.vel);
    beginGroundDeparture(p, !diveLaunch);
    return;
  }
  let slope = cachedGroundSlope(p), steep = slope.angle > cfg.slideSlope * Math.PI / 180, sliding = steep;
  let vx = Math.sin(p.yaw) * speed, vz = Math.cos(p.yaw) * speed;
  // Check intended walking direction before downhill sliding can replace it.
  // A steep sampled slope beside the player is not evidence of an actual crash.
  if (sliding && Math.hypot(vx, vz) > 1e-7) {
    let len = Math.hypot(vx, vz) * dt, q = chartMove(p.x, p.z, vx * dt, vz * dt, p.y), delta = groundHeight(...q) - (p.y - 1);
    if (groundCliffDrop(delta, len)) {
      groundEdgeDeparture(p, q[0], q[1], vx, vz, len);
      return;
    }
  }
  if (sliding) {
    let down = norm([ -slope.dx, 0, -slope.dz ]), along = Math.max(0, dot(p.vel, down)), acc = Math.max(0, gravityAt(p.y) * (Math.sin(slope.angle) - cfg.slideFriction * Math.cos(slope.angle))), slide = Math.min(80, along + acc * dt), control = mul([ vx, 0, vz ], .15);
    if (dot(control, down) < 0) control = [ 0, 0, 0 ];
    let v = add(mul(down, slide), control);
    vx = v[0];
    vz = v[2];
  }
  p.sliding = sliding;
  p.vel = [ vx, 0, vz ];
  p.speed = Math.hypot(vx, vz);
  p.gLoad = 0;
  p.pitch = 0;
  p.bank = 0;
  p.attitude = null;
  p.takeoff = false;
  p.stalled = false;
  p.aero = null;
  p.brakeAccel = 0;
  if (p.speed > 1e-7) {
    let dx = vx * dt, dz = vz * dt, len = Math.hypot(dx, dz), q = chartMove(p.x, p.z, dx, dz, p.y), x = q[0], z = q[1], old = p.y - 1, next = groundHeight(x, z), delta = next - old, angle = Math.atan2(delta, len);
    if (groundCliffDrop(delta, len)) {
      groundEdgeDeparture(p, x, z, vx, vz, len);
      return;
    }
    if (angle <= cfg.climbSlope * Math.PI / 180) {
      p.x = x;
      p.z = z;
      p.y = next + 1;
      p.distance += Math.hypot(dx, delta, dz);
      p.walkingPhase += p.speed * dt * 2.5;
      p.highest = Math.max(p.highest, p.y);
      if (angle < -cfg.slideSlope * Math.PI / 180) p.sliding = true;
    } else {
      p.vel = [ 0, 0, 0 ];
      p.speed = 0;
      p.sliding = false;
    }
  }
  if (!p.sliding) lastSafe = {
    x: p.x,
    z: p.z,
    y: p.y,
    yaw: p.yaw
  };
}

function recoverImpact(p,ground,velocity,kind="Terrain"){clearOrbitModes();
  let impactSpeed = Math.hypot(...velocity), slope = terrainSlope(p.x, p.z, ground + 1);
  if (cfg.crashSlope < 90 && slope.angle >= cfg.crashSlope * Math.PI / 180) {
    summitCrash(p, slope.angle, impactSpeed);
    return;
  }
  let B = basis(p.x, p.z), v = local(velocity, B), h = Math.hypot(v[0], v[2]);
  if (h > .1) p.yaw = Math.atan2(v[0], v[2]);
  p.y = ground + 1;
  p.vel = [ 0, 0, 0 ];
  p.speed = 0;
  p.gLoad = 0;
  p.grounded = true;
  p.flightControl = null;
  p.jumping = false;
  p.takeoff = false;
  p.sliding = slope.angle > cfg.slideSlope * Math.PI / 180;
  p.groundSlopeCache = {
    dir: radial(p.x, p.z),
    slope: slope
  };
  if (p.sliding) {
    let down = norm([ -slope.dx, 0, -slope.dz ]);
    p.vel = mul(down, clamp(dot(v, down) + Math.max(0, -v[1]) * Math.sin(slope.angle), 0, 80));
    p.speed = Math.hypot(...p.vel);
  }
  p.attitude = null;
  p.pitch = 0;
  p.bank = 0;
  p.stalled = false;
  p.aero = null;
  p.brakeAccel = 0;
  groundHeading = p.yaw;
  lastSafe = {
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw
  };
  orbitLock = null;
  sprintEnabled = false;
  boostLatched = false;
  clearTouch();
  resetPilotPose(true, true);
  active = launched = true;
  crashed = false;
  pathStamp = -Infinity;
  prediction = {
    points: [],
    hit: null,
    seconds: 0,
    distance: 0
  };
  $("msg").hidden = true;
  orbitNotice = kind + " impact · " + fmt(impactSpeed * 3.6) + " km/h · recovered on ground";
  orbitNoticeUntil = performance.now() + 3500;
}

let airAccumulator = 0;

function step(dt) {
  if (dt <= 0) return;
  cameraStep(dt);
  if(orbitCruise||orbitLock||player.grounded){
    airAccumulator = 0;
    let n=orbitLock&&!orbitAvoid?1:Math.max(1,Math.ceil(dt/.025));if(orbitCruise)n=Math.min(256,Math.max(n,Math.ceil(cruiseSpeed(player.y)*dt/Math.max(.08,.08*(radius()+player.y)))));
    for (let i = 0; i < n && active; i++) physicsStep(dt / n);
  } else {
    airAccumulator = Math.min(.15, airAccumulator + dt);
    for (let i = 0; i < 128 && active && !player.grounded; i++) {
      let h = airStepSize(player.y, boostOn());
      if (airAccumulator + 1e-10 < h) break;
      airAccumulator = Math.max(0, airAccumulator - h);
      physicsStep(h);
    }
    if (player.grounded) airAccumulator = 0;
  }
  if (active) updateChunks(player.x, player.z);
}

function flightControls() {
  let turn = clamp((keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + steer[0] + yoke[0], -1, 1), dive = clamp((keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - steer[1] - yoke[1], -1, 1);
  return {
    turn: turn,
    dive: dive
  };
}
// Shared input-to-force step: forecast and live flight must never diverge.

function advanceAirForces(p, dt, turn, dive, powered, braking, holdPosture = false) {
  powered = powered && cfg.boost * cfg.throttle > 0;
  if (!holdPosture) controlAttitude(p, dt, turn, dive, powered, braking);
  const upright = takeoffAttitude(p, dt, powered);
  if (powered) p.jumping = false;
  return flightDynamics(p.vel, p.y, direction(p), p.bank, dt, powered, braking, p.jumping, bodyFrame(p), p.flightControl?.pitch || 0, upright ? (p.jumping ? 1 : clamp((bodyFrame(p).f[1] - .15) / .85, 0, 1)) : 0);
}
// Shared airborne integration. Both live flight and the forecast use the same
// time step, exact body frame, gravity transport and swept terrain intersection.

const AIR_STEP = 1 / 120;

function airStepSize(alt, powered) {
  return Math.min(AIR_STEP, gravityTimeStep(alt), boosterTimeStep(powered));
}

function airMotion(p, dt, turn, dive, powered, braking, holdPosture = false) {
  let oldSpeed = Math.hypot(...p.vel), alt = p.y, B = basis(p.x, p.z), pos = world([ p.x, alt, p.z ]), d = advanceAirForces(p, dt, turn, dive, powered, braking, holdPosture), wv = global(d.v, B), body = frameToWorld(bodyFrame(p), B), move = gravityDrift(wv, pos, alt, dt), len = Math.hypot(...move), u = 1, hit = null, checks = 0;
  if (!Number.isFinite(len)) return null;
  if (alt - len <= cfg.maxHeight + 1.1) {
    // Far above the ground, sample coarser terrain at wider spacing; anything
    // within 30 m of the coarse surface is re-checked at full detail.
    let ground = groundHeight(p.x, p.z), clearance = alt - ground, stride = Math.max(1, Math.min(120, clearance * .08)), n = Math.max(1, Math.min(256, Math.ceil(len / stride))), threshold = p.takeoff ? 1 : 1.1, coarse = clearance > 300 ? Math.min(60, clearance * .03) : 0;
    function collision(fraction) {
      let q = chart(add(pos, mul(move, fraction))), g = coarse ? groundHeightCoarse(q[0], q[2], coarse) : groundHeight(q[0], q[2]);
      if (coarse && q[1] <= g + threshold + 30) g = groundHeight(q[0], q[2]);
      checks++;
      return q[1] <= g + threshold && !(p.takeoff && dot(wv, radial(q[0], q[2])) > 0 && q[1] >= g + .98) ? {
        q: q,
        g: g
      } : null;
    }
    for (let i = 1; i <= n; i++) {
      let h = collision(i / n);
      if (!h) continue;
      let lo = (i - 1) / n, hi = i / n;
      for (let j = 0; j < 14; j++) {
        let mid = (lo + hi) * .5;
        if (collision(mid)) hi = mid; else lo = mid;
      }
      u = hi;
      hit = collision(hi) || h;
      break;
    }
  }
  let next = add(pos, mul(move, u)), q = chart(next), endB = basis(q[0], q[2]), elapsed = dt * u;
  p.x = q[0];
  p.y = q[1];
  p.z = q[2];
  p.distance = (p.distance || 0) + len * u;
  p.flightTime = (p.flightTime || 0) + elapsed;
  p.highest = Math.max(p.highest ?? alt, p.y);
  p.vel = local(gravityEndVelocity(wv, pos, next, elapsed), endB);
  p.speed = Math.hypot(...p.vel);
  p.attitude = frameToLocal(body, endB);
  syncAttitudeReadouts(p);
  p.gLoad = d.gLoad;
  p.stalled = d.stalled;
  p.aero = d.info;
  p.brakeAccel = d.brakeAccel;
  return {
    next: next,
    hit: hit,
    wv: wv,
    elapsed: elapsed,
    distance: len * u,
    checks: checks,
    oldSpeed: oldSpeed
  };
}

function physicsStep(dt){let p=player;if(orbitCruise){orbitCruiseStep(p,dt);return;}
  if (orbitLock) {
    if (manualFlightInput()) releaseOrbit(); else {
      orbitStep(p, dt);
      return;
    }
  }
  if (p.grounded) {
    groundStep(p, dt);
    return;
  }
  let {
    turn,
    dive
  } = flightControls(), powered = boostOn(), braking = brakeOn(), m = airMotion(p, dt, turn, dive, powered, braking);
  if (!m) return;
  if (m.hit) {
    let ground = m.hit.g, rv = dot(m.wv, radial(p.x, p.z)), localV = local(m.wv, basis(p.x, p.z));
    if (p.takeoff && p.jumping && rv < 0 && rv >= -Math.max(6, cfg.jumpSpeed + 1) && ground + 1 >= p.takeoffAltitude - 1.5 && bodyFrame(p).f[1] > .65) {
      p.y = ground + 1;
      p.grounded = true;
      p.jumping = false;
      p.takeoff = false;
      p.attitude = null;
      p.pitch = 0;
      p.bank = 0;
      p.vel = [ localV[0], 0, localV[2] ];
      p.speed = Math.hypot(...p.vel);
      groundHeading = p.yaw;
      spaceBoost = false;
      boostHeld = false;
      boostLatched = false;
      resetPilotPose(true, true);
      return;
    }
    recoverImpact(p, ground, m.wv, ground < .01 ? "Sea-level" : "Terrain");
  }
}
// Original articulated proxy; local geometry is transformed into flight orientation.

function proxyPilotMesh(p){let v=[],ix=[];const frame=bodyFrame(p),forward=frame.f,right=frame.r,r=frame.r,u=frame.u;
  let base = [ 0, 0, 0 ];
  let transform = a => {
    if (p.grounded) {
      let gait = Math.sin(p.walkingPhase) * Math.min(1, p.speed / 3) * Math.max(0, -a[2] - .3) * Math.sign(a[0]);
      return add(base, add(add(mul(right, a[0] * .42), mul([ 0, 1, 0 ], a[2] * .88)), mul(forward, a[1] + gait)));
    }
    return add(base, add(add(mul(r, a[0]), mul(u, a[1])), mul(forward,a[2]+.12)));
  };
  function tri(a, b, c, color) {
    a = transform(a);
    b = transform(b);
    c = transform(c);
    let n = norm(cross(sub(b, a), sub(c, a)));
    let k = v.length / 9;
    for (let q of [ a, b, c ]) v.push(...q, ...n, ...color);
    ix.push(k, k + 1, k + 2);
  }
  function rod(a, b, radius, col) {
    let d = norm(sub(b, a)), s = norm(cross(d, Math.abs(d[1]) > .9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ])), t = cross(d, s);
    for (let i = 0; i < 8; i++) {
      let q = i * TAU / 8, q2 = (i + 1) * TAU / 8;
      let o = add(mul(s, Math.cos(q) * radius), mul(t, Math.sin(q) * radius)), o2 = add(mul(s, Math.cos(q2) * radius), mul(t, Math.sin(q2) * radius));
      let A = add(a, o), B = add(a, o2), C = add(b, o), D = add(b, o2);
      tri(A, B, C, col);
      tri(B, D, C, col);
    }
  }
  let dark = [ .12, .16, .19 ], cream = [ .88, .88, .81 ], orange = [ .94, .38, .08 ];
  let shoulder = [ 0, 0, .48 ], hip = [ 0, 0, -.35 ];
  rod(shoulder, hip, .12, dark);
  rod([ 0, 0, .55 ], [ 0, 0, .82 ], .15, cream);
  for (let sign of [ -1, 1 ]) {
    let a = [ sign * .19, 0, .42 ], b = [ sign * .62, -.015, .15 ], c = [ sign * .91, 0, -.12 ], h = [ sign * .14, 0, -.32 ], k = [ sign * .26, 0, -.78 ], f = [ sign * .31, 0, -1.06 ];
    rod(a, b, .065, cream);
    rod(b, c, .055, cream);
    rod(h, k, .075, dark);
    rod(k, f, .06, cream);
    tri(a, c, h, orange);
    tri(c, k, h, orange);
    tri(h, k, [ 0, 0, -.45 ], orange);
  }
  tri([ -.26, 0, -.78 ], [ .26, 0, -.78 ], [ 0, 0, -.35 ], orange);
  return upload(v, ix);
}
// Original model: Wingsuit Lowpoly by simon.nzc, CC BY 4.0.
// Source https://sketchfab.com/3d-models/wingsuit-lowpoly-6ceb43dd3c674e9684fc11dc802c1021
// Adapted from the supplied GLB: welded, sub-2mm quantized positions, original triangles/materials,
// procedural joint/cloth deformation. The supplied mesh has no skeleton or animation clips.
// Render-only articulated skin. Source coordinates: X lateral, Y chest/forward, Z head/up.
// Preserve the original mesh and topology; never feed animation back into flight or ground physics.

let pilotAsset = null, pilotGpu = null, pilotLoadState = "loading", pilotPose = makePilotPose();

function makePilotPose(ground = false) {
  return {
    fold: ground ? 1 : 0,
    gait: 0,
    phase: 0,
    time: 0,
    walkSpeed: 0,
    walkHz: 0,
    walkStride: 0,
    run: 0,
    sprint: 0,
    reverse: 1,
    slide: 0,
    turn: 0,
    lastYaw: null,
    landing: 0,
    jump: 0,
    airRoll: 0,
    airPitch: 0,
    airBrake: 0,
    airBoost: 0
  };
}

const pilotCounts = [ 408, 814, 60, 14, 32 ], pilotColors = [ [ .5757194, .5331961, .02923635 ], [ 0, 0, 0 ], [ .143818, .3204156, .7752096 ], [ .3445645, .3445645, .3445645 ], [ .4342507, .4342507, .4342507 ] ].map(c => c.map(v => Math.max(.027, Math.pow(v, 1 / 2.2))));

function decodePilot(bytes) {
  let cursor = 0;
  function read() {
    let n = 0, shift = 0, b;
    do {
      if (cursor >= bytes.length || shift > 28) throw Error("Truncated model data");
      b = bytes[cursor++];
      n |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    return n >>> 1 ^ -(n & 1);
  }
  let verts = Array.from({
    length: 710
  }, () => [ 0, 0, 0 ]);
  for (let axis = 0; axis < 3; axis++) {
    let prev = 0;
    for (let i = 0; i < verts.length; i++) {
      prev += read();
      verts[i][axis] = prev / 128;
    }
  }
  let faces = [];
  for (let m = 0; m < pilotCounts.length; m++) {
    let prev = 0;
    for (let i = 0; i < pilotCounts[m]; i++) {
      let a = prev + read(), b = a + read(), c = a + read();
      prev = a;
      if (Math.min(a, b, c) < 0 || Math.max(a, b, c) >= verts.length) throw Error("Invalid model face");
      faces.push([ a, b, c, m ]);
    }
  }
  if (cursor !== bytes.length) throw Error("Unexpected model data");
  return {
    verts: verts,
    faces: faces
  };
}

async function loadLegacyPilot() {
  try {
    let response = await fetch("./assets/wingsuit.mesh.gz?v=1");
    if (!response.ok) throw Error("HTTP " + response.status);
    let bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes[0] === 31 && bytes[1] === 139) {
      if (typeof DecompressionStream !== "function") throw Error("Gzip decompression is not supported");
      let stream = new Blob([ bytes ]).stream().pipeThrough(new DecompressionStream("gzip"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (bytes.length !== 7346) throw Error("Model data size mismatch");
    if (pilotGpu) freeMesh(pilotGpu);
    pilotGpu = null;
    pilotAsset = decodePilot(bytes);
    pilotLoadState = "ready";
    $("modelStatus").textContent = cfg.pilotClassicMesh ? "Original wingsuit · articulated pilot" : "Reference wingsuit · articulated pilot";
  } catch (e) {
    pilotLoadState = "failed";
    $("modelStatus").textContent = cfg.pilotClassicMesh ? "Original wingsuit asset unavailable" : "Reference wingsuit · articulated pilot";
    console.warn("Wingsuit asset:", e);
  }
}

function resetPilotPose(ground = false, landing = false) {
  pilotPose = makePilotPose(ground);
  if (landing) pilotPose.landing = 1;
}

function pilotSmooth(a, b, x) {
  let t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function updatePilotPose(p, dt) {
  let a = pilotPose, t = 1 - Math.exp(-dt * 10), vel = p.vel || [ 0, 0, 0 ], signed = dot(vel, [ Math.sin(p.yaw), 0, Math.cos(p.yaw) ]), speed = Math.min(18, Math.abs(signed)), ground = p.grounded, enabled = cfg.pilotAnimation;
  let upright = ground ? 1 : p.takeoff ? pilotSmooth(.25, .94, bodyFrame(p).f[1]) : 0;
  a.fold = mix(a.fold, enabled ? upright : 0, 1 - Math.exp(-dt * (ground ? 15 : p.takeoff && !p.jumping ? 20 : 7)));
  a.time = (a.time + dt) % 120;
  let running = pilotSmooth(1.9, 5.4, speed), moving = ground && !p.sliding ? pilotSmooth(.025, .42, speed) : 0;
  let yawRate = a.lastYaw === null || dt <= 0 ? 0 : clamp(wrapAngle(p.yaw - a.lastYaw) / dt, -2, 2);
  a.lastYaw = p.yaw;
  a.turn = mix(a.turn, ground ? yawRate : 0, t);
  let pivot = ground && !p.sliding ? pilotSmooth(.12, 1.3, Math.abs(a.turn)) * .36 : 0;
  a.gait = mix(a.gait, enabled ? Math.max(moving, pivot) : 0, t);
  a.run = mix(a.run, ground ? running : 0, t);
  a.sprint = mix(a.sprint, ground ? pilotSmooth(5.5, 12, speed) : 0, t);
  if (speed > .06) a.reverse = mix(a.reverse, signed < 0 ? -1 : 1, t);
  // Slow walking uses short steps, not a full-length stride played in slow motion.
  a.walkSpeed = mix(a.walkSpeed, ground && !p.sliding ? speed : 0, 1 - Math.exp(-dt * 12));
  let mint = cfg.pilotUseGLB && importedPilot?.rig, bodyScale = cfg.pilotScale / 1.8;
  let stride = mint ? mix(clamp(.16 + .72 * a.walkSpeed / bodyScale, .2, 1.48), 2.35, running) * bodyScale : Math.max(.48, mix(.72, 1.45, running) * bodyScale);
  let hz = mint ? clamp(speed / Math.max(.1, stride), 0, 2.75 + .5 * a.sprint) : clamp(speed / stride, .45, 2.35 + .5 * a.sprint);
  a.walkHz = mix(a.walkHz, hz, t);
  a.walkStride = mix(a.walkStride, stride, t);
  if (ground && a.gait > .02) a.phase = (a.phase + dt * Math.max(mint ? a.walkHz : hz, pivot * 3)) % 1;
  a.slide = mix(a.slide, enabled && ground && p.sliding ? 1 : 0, t);
  a.jump = mix(a.jump, enabled && !ground && p.takeoff && p.jumping ? 1 : 0, 1 - Math.exp(-dt * 12));
  a.landing = Math.max(0, a.landing - dt * 3.3);
  let turn = clamp((keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + steer[0] + yoke[0], -1, 1), dive = clamp((keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - steer[1] - yoke[1], -1, 1);
  let air = enabled && !ground ? 1 : 0, response = 1 - Math.exp(-dt * 8);
  a.airRoll=mix(a.airRoll,air*clamp(turn*.82-Math.sin(p.bank||0)*.3,-1,1),response);
  a.airPitch = mix(a.airPitch, air * clamp((p.flightControl?.pitch ?? dive) * .86 + Math.sin(p.pitch || 0) * .23, -1, 1), response);
  a.airBrake = mix(a.airBrake, air && brakeOn() ? 1 : 0, response);
  a.airBoost = mix(a.airBoost, air && boostOn() ? 1 : 0, response);
}

function pilotRotateY(q, o, a) {
  let x = q[0] - o[0], z = q[2] - o[2], c = Math.cos(a), s = Math.sin(a);
  return [ o[0] + c * x + s * z, q[1], o[2] - s * x + c * z ];
}

function pilotRotateX(q, o, a) {
  let y = q[1] - o[1], z = q[2] - o[2], c = Math.cos(a), s = Math.sin(a);
  return [ q[0], o[1] + c * y - s * z, o[2] + s * y + c * z ];
}

function pilotSkin(asset, pose) {
  let fold = clamp(pose.fold, 0, 1);
  if (fold < 1e-5) return asset.verts;
  let gait = pose.gait, run = pose.run, sprint = pose.sprint, slide = pose.slide, jump = pose.jump, landing = Math.sin(Math.PI * clamp(pose.landing, 0, 1)), breath = Math.sin(pose.time * 2.5);
  // Shared vertices and feathered bone weights keep the arm/leg membranes connected.
  if (!asset.skin) asset.skin = asset.verts.map(([ x, y, z ]) => {
    let ax = Math.abs(x), leg = 1 - pilotSmooth(-2.35, -1.04, z), arm = pilotSmooth(.68, 1.35, ax) * pilotSmooth(-1.9, -.55, z) * (1 - leg);
    return {
      leg: leg,
      arm: arm,
      side: pilotSmooth(-.38, .38, x),
      knee: 1 - pilotSmooth(-3.38, -2.77, z),
      foot: 1 - pilotSmooth(-4.65, -4.15, z),
      elbow: pilotSmooth(1.9, 2.55, ax)
    };
  });
  let sides = [ -1, 1 ].map((sign, i) => {
    let phase = (pose.phase + i * .5) % 1, duty = mix(.65, .49, run) - .035 * sprint, stance = phase < duty, progress = stance ? phase / duty : (phase - duty) / (1 - duty);
    let reach = (mix(1.38, 1.58, run) + .1 * sprint) * gait, step = stance ? 1 - 2 * progress : -Math.cos(Math.PI * progress), lift = stance ? 0 : Math.sin(Math.PI * progress);
    // The stance target moves backward while the free foot follows a lifted arc.
    let hip = [ sign * .62, 4.32, -1.42 ], knee = [ sign * 1.34, 3.94, -3.08 ], ankle = [ sign * 1.84, 3.32, -4.48 ];
    let close = sign * .29 * fold, foldLeg = q => pilotRotateY(q, hip, close);
    let K = foldLeg(knee), A = foldLeg(ankle), L1 = Math.hypot(K[1] - hip[1], K[2] - hip[2]), L2 = Math.hypot(A[1] - K[1], A[2] - K[2]);
    let rest1 = Math.atan2(K[1] - hip[1], hip[2] - K[2]), rest2 = Math.atan2(A[1] - K[1], K[2] - A[2]);
    let fy = -.22 + step * reach * pose.reverse + slide * .46 + jump * (i === 0 ? .8 : -.35), fz = -(L1 + L2 - .12) + lift * gait * (mix(.55, .83, run) + .08 * sprint) + slide * .48 + jump * .72 + landing * .48;
    let d = clamp(Math.hypot(fy, fz), Math.abs(L1 - L2) + .01, L1 + L2 - .035), dir = Math.atan2(fy, -fz);
    let hipAngle = dir + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    let shinAngle = hipAngle - Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
    let h = (hipAngle - rest1) * fold, k = (shinAngle - rest2) * fold, newK = pilotRotateX(K, hip, h), newA = add(newK, sub(pilotRotateX(A, K, k), K));
    let toe = (stance ? -.1 * Math.pow(progress, 5) : .16 * Math.sin(Math.PI * progress)) * gait * fold;
    let shoulder = [ sign * .79, 4.33, 1.66 ], elbow = [ sign * 2.21, 4.23, 1.17 ];
    let armFold = sign * fold * (.91 - .13 * slide - .11 * jump), armSwing = fold * (-step * pose.reverse * gait * (mix(.15, .24, run) + .04 * sprint) + .1 * jump + .065 * slide);
    let upper = q => pilotRotateX(pilotRotateY(q, shoulder, armFold), shoulder, armSwing), E = upper(elbow);
    return {
      leg(q, w) {
        let f = foldLeg(q), thigh = pilotRotateX(f, hip, h), shin = add(newK, sub(pilotRotateX(f, K, k), K)), shoe = add(newA, sub(pilotRotateX(f, A, toe), A));
        return thigh.map((x, j) => mix(mix(x, shin[j], w.knee), shoe[j], w.foot));
      },
      arm(q, w) {
        let u = upper(q), lower = pilotRotateX(u, E, fold * (.14 + gait * mix(.12, .3, run) + jump * .2));
        return u.map((x, j) => mix(x, lower[j], w.elbow));
      }
    };
  });
  let lean = fold * ((run * .1 + sprint * .035) * gait + slide * .17 + jump * .08 + landing * .13), sway = fold * gait * Math.sin(pose.phase * TAU) * .035;
  return asset.verts.map((q, i) => {
    let w = asset.skin[i], l = sides[0].leg(q, w), r = sides[1].leg(q, w), a = sides[q[0] < 0 ? 0 : 1].arm(q, w);
    let v = q.map((x, j) => x + (mix(l[j], r[j], w.side) - x) * w.leg + (a[j] - x) * w.arm);
    // Restrained torso weight transfer and breathing; do not bend the helmet itself.
    let torso = pilotSmooth(-1.5, .3, q[2]), chest = pilotSmooth(-.7, 1, q[2]) * (1 - pilotSmooth(1.8, 2.5, q[2]));
    let v2 = pilotRotateX(v, [ 0, 4.28, -1.35 ], -lean * torso);
    v2[0] += sway * torso;
    v2[1] += breath * .018 * fold * chest;
    return v2;
  });
}

function pilotTransform(asset, p, pose) {
  let g = p.grounded ? 1 : 0, scale = cfg.pilotScale / (asset.length || 8.873061), cy = asset.centerY ?? 4.15, cz=(asset.centerZ??-.656386)-(g?0:(asset.length||8.873061)*.075),angle=g*Math.PI/2, c = Math.cos(angle), s = Math.sin(angle), frame = bodyFrame(p), forward = frame.f, r = frame.r, u = frame.u;
  // Upright takeoff already rotates the physical body frame; do not rotate it twice.
  function orient(q) {
    let x = -q[0], y = -q[1] * c + q[2] * s, z = q[1] * s + q[2] * c;
    return add(add(mul(r, x), mul(u, y)), mul(forward, z));
  }
  let verts = cfg.pilotAnimation ? pilotSkin(asset, pose) : asset.verts;
  let P = verts.map(q => orient([ q[0] * scale, (q[1] - cy) * scale, (q[2] - cz) * scale ]));
  if (g) {
    let minY = Infinity;
    for (let q of P) minY = Math.min(minY, q[1]);
    let lift = -1 - minY;
    for (let q of P) q[1] += lift;
  }
  return {
    P: P,
    orient: orient
  };
}

function pilotVertices(asset, p, pose) {
  return pilotTransform(asset, p, pose).P;
}

function pilotVertexData(asset, p, pose) {
  let {
    P,
    orient
  } = pilotTransform(asset, p, pose), out = new Float32Array(asset.faces.length * 27), k = 0, colors = asset.colors || pilotColors;
  if (!asset.adj) {
    asset.adj = Array.from({
      length: asset.verts.length
    }, () => []);
    for (let i = 0; i < asset.faces.length; i++) for (let v of asset.faces[i].slice(0, 3)) asset.adj[v].push(i);
  }
  let normals = asset.faces.map(([ a, b, c ]) => cross(sub(P[b], P[a]), sub(P[c], P[a]))), unit = normals.map(n => norm(n));
  for (let i = 0; i < asset.faces.length; i++) {
    let [ a, b, c, m ] = asset.faces[i], N = unit[i], color = colors[m];
    for (let v of [ a, b, c ]) {
      let n;
      if (asset.normals?.[v]) n = norm(orient(asset.normals[v])); else {
        let sm = [ 0, 0, 0 ];
        for (let j of asset.adj[v]) if (asset.faces[j][3] === m && dot(N, unit[j]) > .55) sm = add(sm, normals[j]);
        n = Math.hypot(...sm) > 1e-10 ? norm(sm) : N;
      }
      out.set(P[v], k);
      out.set(n, k + 3);
      out.set(color, k + 6);
      k += 9;
    }
  }
  return out;
}
// Independently built, conventional sports wingsuit based on the functional reference silhouette.
// Model axes: X lateral, Y anterior, Z headward. All rig dimensions are in metres.

const suitC = {
  cloth: [ .16, .24, .36 ],
  dark: [ .065, .078, .092 ],
  trim: [ .31, .34, .37 ],
  gold: [ .83, .27, .09 ],
  goldDark: [ .5, .12, .055 ],
  blue: [ .2, .31, .49 ],
  blueDark: [ .13, .21, .35 ],
  visor: [ .1, .28, .36 ],
  shine: [ .32, .61, .72 ],
  sole: [ .048, .052, .06 ]
};

const suitStd = {
  x: [ 1, 0, 0 ],
  y: [ 0, 1, 0 ],
  z: [ 0, 0, 1 ]
};

const suitMix = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

function suitFrame(a, b) {
  let z = norm(sub(b, a)), y = norm(sub([ 0, 1, 0 ], mul(z, z[1])));
  if (Math.hypot(...y) < .01) y = norm(sub([ 1, 0, 0 ], mul(z, z[0])));
  return {
    x: norm(cross(y, z)),
    y: y,
    z: z
  };
}

function suitKnee(hip, ankle, a, b) {
  let axis = norm(sub(ankle, hip)), d = clamp(Math.hypot(...sub(ankle, hip)), Math.abs(a - b) + .001, a + b - .001), along = (a * a + d * d - b * b) / (2 * d), bend = Math.sqrt(Math.max(0, a * a - along * along)), front = norm(sub([ 0, 1, 0 ], mul(axis, axis[1])));
  return add(add(hip, mul(axis, along)), mul(front, bend));
}

function suitPose(p, a) {
  let anim = cfg.pilotAnimation, ground = p.grounded ? 1 : 0, up = p.takeoff ? pilotSmooth(.18, .96, bodyFrame(p).f[1]) : 0;
  let fold = ground ? 1 : anim ? clamp(Math.max(up, a.fold), 0, 1) : up, air = 1 - fold, gait = anim ? a.gait * fold : 0, run = a.run * gait, sprint = a.sprint * gait, slide = anim ? a.slide * fold : 0, jump = anim ? a.jump * fold : 0, land = anim ? Math.sin(Math.PI * a.landing) * fold : 0;
  let roll = anim ? a.airRoll * air : 0, pitch = anim ? a.airPitch * air : 0, brake = anim ? a.airBrake * air : 0, boost = anim ? a.airBoost * air : 0, pull = clamp(-pitch + brake * .34, 0, 1), dive = clamp(pitch + boost * .24, 0, 1);
  let lean = .025 * gait + .11 * run + .035 * sprint + .09 * slide + .075 * land, breath = anim ? Math.sin(a.time * 2.5) * .0018 * fold : 0;
  let pelvis = [ 0, 0, .955 - .018 * gait - .035 * run - .06 * slide - .07 * land - .035 * jump ], torso = q => pilotRotateX(q, pelvis, -lean), shoulderZ = pelvis[2] + .45, neck = torso([ 0, 0, pelvis[2] + .56 ]);
  let limbs = [ -1, 1 ].map((sign, i) => {
    let phase = (a.phase + i * .5) % 1, duty = mix(.64, .48, a.run) - .025 * a.sprint, stance = phase < duty, k = stance ? phase / duty : (phase - duty) / (1 - duty), step = stance ? 1 - 2 * k : -Math.cos(Math.PI * k), lift = stance ? 0 : Math.sin(Math.PI * k);
    let hip = [ sign * .102, 0, pelvis[2] ], reach = (.19 + .1 * a.run + .035 * a.sprint) * gait, ankleG = [ sign * (.103 + .035 * slide), step * reach * a.reverse + .025 * slide + .07 * jump * (i === 0 ? 1 : -1), .105 + lift * gait * (.075 + .075 * a.run) + .13 * jump ];
    let d = Math.hypot(...sub(ankleG, hip));
    if (d > .848) ankleG = add(hip, mul(sub(ankleG, hip), .848 / d));
    let kneeG = suitKnee(hip, ankleG, .435, .415);
    // A near-straight neutral glide, with a modest natural spread and actual knee articulation.
    let thigh = norm([ sign * (.115 - .055 * dive), -.015 - .065 * pull + .035 * sign * roll, -1 ]), kneeA = add(hip, mul(thigh, .435));
    let shin = norm([ sign * (.065 - .035 * dive), -.025 - .72 * pull + .02 * dive - .115 * sign * roll, -1 ]), ankleA = add(kneeA, mul(shin, .415));
    // Interpolate directions, not joint positions, preserving bone lengths.
    let knee = add(hip, mul(norm(suitMix(sub(kneeG, hip), sub(kneeA, hip), air)), .435)), ankle = add(knee, mul(norm(suitMix(sub(ankleG, kneeG), sub(ankleA, kneeA), air)), .415));
    let shoulder = torso([ sign * .188, 0, shoulderZ ]), swing = -step * a.reverse * gait * (.14 + .15 * a.run);
    let upperG = norm([ sign * (.09 + .12 * slide), swing * .58 + .018, -1 ]), lowerG = norm([ sign * .035, swing + .075 + .28 * run + .12 * jump, -1 ]);
    // Shoulders swept aft 15–25 degrees, not a rigid T-pose. Hands remain in line with forearms.
    let upperA = norm([ sign * (1 - .13 * boost), -.025 - .08 * pitch - .09 * sign * roll, -.28 - .22 * boost - .07 * brake + .12 * sign * roll ]);
    let lowerA = norm([ sign * (1 - .15 * boost), -.045 - .1 * pitch - .12 * sign * roll + .1 * brake, -.36 - .24 * boost - .06 * brake + .13 * sign * roll ]);
    let elbow = add(shoulder, mul(norm(suitMix(upperG, upperA, air)), .292)), hand = add(elbow, mul(norm(suitMix(lowerG, lowerA, air)), .277));
    let footAngle = -air * (1.18 + .19 * dive - .18 * pull) + fold * gait * (stance ? -.12 * Math.pow(k, 5) : .14 * Math.sin(Math.PI * k));
    return {
      sign: sign,
      hip: hip,
      knee: knee,
      ankle: ankle,
      shoulder: shoulder,
      elbow: elbow,
      hand: hand,
      footAngle: footAngle
    };
  });
  // The visor faces the horizon when standing, and turns toward the travel direction in flight.
  let headAngle = air * (1.22 - .1 * pitch + .035 * brake), head = add(neck, pilotRotateX([ 0, .004, .105 ], [ 0, 0, 0 ], headAngle * .42));
  return {
    fold: fold,
    air: air,
    pull: pull,
    dive: dive,
    roll: roll,
    pitch: pitch,
    pelvis: pelvis,
    torso: torso,
    shoulderZ: shoulderZ,
    neck: neck,
    head: head,
    headAngle: headAngle,
    breath: breath,
    limbs: limbs
  };
}

function detailedPilotData(p, a) {
  let Q = suitPose(p, a), C = suitC, {
    fold,
    air,
    pelvis,
    torso,
    neck,
    head,
    headAngle,
    limbs
  } = Q, raw = [], minZ = Infinity;
  function emit(a, b, c, col) {
    for (let v of [ a, b, c ]) {
      raw.push(...v, ...col);
      minZ = Math.min(minZ, v[2]);
    }
  }
  function vtx(p, n) {
    return [ ...p, ...n ];
  }
  function point(o, F, x, y, z) {
    return add(o, add(mul(F.x, x), add(mul(F.y, y), mul(F.z, z))));
  }
  function shape(o, F, rings, N, color, accent) {
    let rows = rings.map(([ z, rx, ry ], j) => Array.from({
      length: N
    }, (_, i) => {
      let t = TAU * i / N, c = Math.cos(t), s = Math.sin(t), lo = rings[Math.max(0, j - 1)], hi = rings[Math.min(rings.length - 1, j + 1)], dz = Math.max(1e-5, hi[0] - lo[0]), dx = (hi[1] - lo[1]) / dz, dy = (hi[2] - lo[2]) / dz;
      let n = norm(add(add(mul(F.x, c / Math.max(1e-4, rx)), mul(F.y, s / Math.max(1e-4, ry))), mul(F.z, -(c * c * dx / Math.max(1e-4, rx) + s * s * dy / Math.max(1e-4, ry)))));
      return vtx(point(o, F, rx * c, ry * s, z), n);
    }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) {
      let k = (i + 1) % N, col = accent ? accent(j, i, N) : color;
      emit(rows[j][i], rows[j][k], rows[j + 1][i], col);
      emit(rows[j][k], rows[j + 1][k], rows[j + 1][i], col);
    }
  }
  function oval(o, r, F, color, N = 10, M = 5, accent) {
    let rings = [];
    for (let j = 0; j <= M; j++) {
      let t = -Math.PI / 2 + Math.PI * j / M, c = Math.max(.001, Math.cos(t));
      rings.push([ r[2] * Math.sin(t), r[0] * c, r[1] * c ]);
    }
    shape(o, F, rings, N, color, accent);
  }
  function limb(a, b, r0, r1, color, accent = false) {
    let F = suitFrame(a, b), L = Math.hypot(...sub(b, a));
    shape(a, F, [ [ -.018, r0 * .52, r0 * .52 ], [ 0, r0, r0 * .91 ], [ L * .18, r0 * 1.025, r0 * .93 ], [ L * .42, mix(r0, r1, .32), mix(r0, r1, .32) * .92 ], [ L * .73, mix(r0, r1, .71), mix(r0, r1, .71) * .91 ], [ L, r1, r1 * .91 ], [ L + .013, r1 * .55, r1 * .55 ] ], 12, color, accent ? (j, i, N) => i === 0 || i === N - 1 ? C.gold : color : null);
  }
  // A continuous double-sided fabric loft. Rows follow the body-side and
  // the free wing edge; the fabric never uses a detached rigid slab.
  function clothPanel(inner, outer, camber, color = C.blue) {
    const N = 9, M = 12, rows = [];
    function curve(points, t) {
      let k = clamp(t, 0, 1) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(k)), v = k - i;
      return suitMix(points[i], points[i + 1], v);
    }
    for (let j = 0; j <= M; j++) {
      let t = j / M, A = curve(inner, t), B = curve(outer, t), row = [];
      for (let i = 0; i <= N; i++) {
        let u = i / N, p = suitMix(A, B, u), rib = Math.cos(u * TAU * 3) * .13, bulge = Math.sin(Math.PI * u) * Math.sin(Math.PI * t) * camber * (1 + rib);
        p[1] -= bulge;
        row.push(p);
      }
      rows.push(row);
    }
    function tri(a, b, c, col) {
      let n = norm(cross(sub(b, a), sub(c, a)));
      if (Math.hypot(...n) < .01) return;
      emit(vtx(a, n), vtx(b, n), vtx(c, n), col);
      let m = mul(n, -1);
      emit(vtx(c, m), vtx(b, m), vtx(a, m), col);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      let col = i === N - 1 ? C.gold : i === 0 ? C.blueDark : i === 3 || i === 6 ? suitMix(color, C.blueDark, .36) : color;
      tri(rows[j][i], rows[j][i + 1], rows[j + 1][i], col);
      tri(rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i], col);
    }
  }
  let TF = suitFrame(pelvis, torso([ 0, 0, pelvis[2] + .6 ]));
  // Smooth athletic torso, shoulder/chest/waist contours, compact parachute pack.
  shape(pelvis, TF, [ [ -.13, .062, .061 ], [ -.095, .126, .084 ], [ -.055, .155, .094 ], [ .03, .157, .098 ], [ .105, .142, .09 ], [ .2, .149, .097 ], [ .3, .171, .105 + Q.breath ], [ .39, .189, .102 ], [ .45, .177, .088 ], [ .5, .116, .068 ], [ .545, .058, .048 ], [ .57, .044, .043 ] ], 24, C.cloth, (j, i, N) => i === 0 || i === N / 2 || i === N - 1 || i === N / 2 - 1 ? C.blueDark : C.cloth);
  shape(torso([ 0, -.126, pelvis[2] + .28 ]), TF, [ [ -.23, .045, .02 ], [ -.19, .092, .044 ], [ -.1, .128, .061 ], [ .03, .135, .064 ], [ .13, .126, .058 ], [ .2, .091, .044 ], [ .225, .04, .022 ] ], 20, C.dark, (j, i, N) => i === 0 || i === N / 2 ? C.goldDark : C.dark);
  oval(torso([ 0, -.182, pelvis[2] + .29 ]), [ .077, .017, .145 ], TF, C.blueDark, 16, 7);
  for (let sign of [ -1, 1 ]) {
    limb(torso([ sign * .115, .096, pelvis[2] + .43 ]), torso([ sign * .08, .108, pelvis[2] + .08 ]), .018, .018, C.dark);
    limb(torso([ sign * .08, .103, pelvis[2] + .08 ]), torso([ sign * .115, .073, pelvis[2] - .075 ]), .014, .014, C.dark);
    oval(torso([ sign * .092, .125, pelvis[2] + .17 ]), [ .025, .01, .031 ], TF, C.trim, 10, 5);
  }
  limb(torso([ -.139, .098, pelvis[2] + .095 ]), torso([ .139, .098, pelvis[2] + .095 ]), .018, .018, C.dark);
  limb(torso([ -.125, .105, pelvis[2] + .255 ]), torso([ .125, .105, pelvis[2] + .255 ]), .013, .013, C.dark);
  oval(torso([ 0, .125, pelvis[2] + .095 ]), [ .032, .013, .022 ], TF, C.trim, 12, 5);
  limb(neck, head, .048, .053, C.dark);
  let HF = {
    x: [ 1, 0, 0 ],
    y: pilotRotateX([ 0, 1, 0 ], [ 0, 0, 0 ], headAngle),
    z: pilotRotateX([ 0, 0, 1 ], [ 0, 0, 0 ], headAngle)
  };
  // Full-face helmet with a broad integrated visor, not a separate spherical face.
  shape(head, HF, [ [ -.117, .044, .057 ], [ -.098, .073, .083 ], [ -.065, .092, .105 ], [ -.022, .101, .113 ], [ .026, .103, .113 ], [ .068, .092, .101 ], [ .098, .068, .073 ], [ .121, .026, .034 ], [ .125, .002, .002 ] ], 28, C.dark, (j, i, N) => {
    let theta = (i + .5) * TAU / N, front = Math.sin(theta);
    if (j >= 2 && j <= 4 && front > .34) return j === 4 ? C.shine : C.visor;
    if (j >= 5 && j <= 6 && Math.abs(Math.cos(theta)) < .23) return C.gold;
    return j === 1 ? C.trim : C.dark;
  });
  for (let L of limbs) {
    let {
      sign,
      hip,
      knee,
      ankle,
      shoulder,
      elbow,
      hand,
      footAngle
    } = L;
    limb(hip, knee, .08, .055, C.cloth);
    oval(knee, [ .052, .055, .057 ], suitStd, C.dark, 14, 6);
    limb(knee, ankle, .055, .04, C.cloth);
    let KF = suitFrame(knee, ankle);
    oval(add(knee, [ 0, .037, 0 ]), [ .043, .025, .065 ], KF, C.dark, 14, 6);
    let BF = {
      x: [ 1, 0, 0 ],
      y: pilotRotateX([ 0, 1, 0 ], [ 0, 0, 0 ], footAngle),
      z: pilotRotateX([ 0, 0, 1 ], [ 0, 0, 0 ], footAngle)
    };
    let boot = point(ankle, BF, 0, .049, -.041);
    shape(boot, BF, [ [ -.063, .045, .093 ], [ -.05, .054, .108 ], [ -.03, .056, .108 ], [ .005, .051, .099 ], [ .041, .041, .065 ], [ .065, .036, .04 ], [ .079, .031, .032 ] ], 16, C.dark, j => j === 0 ? C.goldDark : j === 1 ? C.sole : C.dark);
    oval(shoulder, [ .067, .064, .07 ], TF, C.gold, 14, 6);
    limb(shoulder, elbow, .058, .042, C.cloth, true);
    oval(elbow, [ .042, .04, .045 ], suitStd, C.dark, 12, 5);
    limb(elbow, hand, .041, .03, C.cloth, true);
    let HF2 = suitFrame(elbow, hand), glove = add(hand, mul(HF2.z, .031));
    oval(glove, [ .035, .022, .062 ], HF2, C.dark, 14, 7);
    oval(add(glove, mul(HF2.x, -sign * .025)), [ .014, .017, .032 ], HF2, C.dark, 10, 5);
    // In flight, the arm wing runs from the wrist through a curved trailing edge
    // to the outer shin, as on the reference. On land it folds down the side.
    let back = (q, dy = .035) => add(q, [ 0, -dy, 0 ]), root = back(torso([ sign * .157, 0, pelvis[2] + .4 ])), waist = back(torso([ sign * .145, 0, pelvis[2] + .04 ])), outerHip = back(add(hip, [ sign * .06, 0, -.055 ])), outerKnee = back(add(knee, [ sign * .052, 0, 0 ])), outerShin = back(add(suitMix(knee, ankle, .64), [ sign * .032, 0, 0 ]));
    let handEdge = back(add(hand, mul(HF2.z, .01)), .025), elbowEdge = back(elbow, .035), shoulderEdge = back(shoulder, .04);
    let foldedWrist = back(add(hand, [ -sign * .022, 0, 0 ]), .036), foldedHip = back(add(hip, [ sign * .065, 0, -.025 ]), .06), foldedKnee = back(add(knee, [ sign * .048, 0, .03 ]), .05);
    let trail1 = suitMix(foldedWrist, add(suitMix(handEdge, outerHip, .42), [ -sign * .06, -.018, 0 ]), air);
    let trail2 = suitMix(foldedHip, add(suitMix(handEdge, outerKnee, .77), [ -sign * .055, -.012, 0 ]), air);
    let end = suitMix(foldedKnee, outerShin, air);
    clothPanel([ root, root, waist, outerHip, outerKnee, end ], [ shoulderEdge, elbowEdge, handEdge, trail1, trail2, end ], .003 + air * .032);
  }
  // Leg wing: narrow, tucked fabric on land, broad curved tail panel in flight.
  let L = limbs[0], R = limbs[1], rootL = add(L.hip, [ .026, -.045, -.025 ]), rootR = add(R.hip, [ -.026, -.045, -.025 ]);
  let kneeL = add(L.knee, [ .034, -.035, 0 ]), kneeR = add(R.knee, [ -.034, -.035, 0 ]), ankleL = add(L.ankle, [ .022, -.027, .05 ]), ankleR = add(R.ankle, [ -.022, -.027, .05 ]);
  let middle = mul(add(L.hip, R.hip), .5), tuckL = add(middle, [ -.017, -.079, -.14 ]), tuckR = add(middle, [ .017, -.079, -.14 ]);
  clothPanel([ suitMix(tuckL, rootL, air), suitMix(tuckL, kneeL, air), suitMix(add(tuckL, [ 0, 0, -.025 ]), ankleL, air) ], [ suitMix(tuckR, rootR, air), suitMix(tuckR, kneeR, air), suitMix(add(tuckR, [ 0, 0, -.025 ]), ankleR, air) ], .002 + air * .014, C.blue);
  let frame = bodyFrame(p), g = p.grounded ? 1 : 0, sc = cfg.pilotScale / 1.741999, cy = 0, cz = .9;
  let X = mul(frame.r, -1), Y = g ? frame.f : mul(frame.u, -1), Z = g ? frame.u : frame.f, offset = fold * (-1 - (minZ - cz) * sc), out = new Float32Array(raw.length), O = g ? [ 0, offset, 0 ] : mul(frame.f, offset);
  for (let k = 0; k < raw.length; k += 9) {
    let x = raw[k] * sc, y = (raw[k + 1] - cy) * sc, z = (raw[k + 2] - cz) * sc, nx = raw[k + 3], ny = raw[k + 4], nz = raw[k + 5];
    for (let j = 0; j < 3; j++) {
      out[k + j] = X[j] * x + Y[j] * y + Z[j] * z + O[j];
      out[k + 3 + j] = X[j] * nx + Y[j] * ny + Z[j] * nz;
      out[k + 6 + j] = raw[k + 6 + j];
    }
  }
  return out;
}
// Native indexed GLB path for the uploaded Mint Wingsuit Flyer. No procedural replacement.

let importedPilot = null, importedPilotProgram = null, importedPilotStatus = "Loading GLB…", pilotImportSerial = 0;

function parsePilotGLB(buffer) {
  let view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== 1179937895 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) throw Error("Invalid GLB 2.0 header");
  let json = null, bin = null;
  for (let p = 12; p + 8 <= buffer.byteLength; ) {
    let n = view.getUint32(p, true), type = view.getUint32(p + 4, true);
    p += 8;
    if (p + n > buffer.byteLength) throw Error("Truncated GLB chunk");
    if (type === 1313821514) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, p, n)));
    if (type === 5130562) bin = new Uint8Array(buffer, p, n);
    p += n;
  }
  if (!json || !bin) throw Error("Missing GLB data");
  let node = json.nodes?.find(n => n.mesh !== undefined), mesh = json.meshes?.[node?.mesh], primitive = mesh?.primitives?.[0];
  if (!primitive || mesh.primitives.length !== 1 || (primitive.mode ?? 4) !== 4 || node.matrix || node.translation || node.rotation || node.scale) throw Error("Expected the original single-mesh Wingsuit Flyer GLB");
  function accessor(index, components) {
    let a = json.accessors[index], b = json.bufferViews[a.bufferView], size = {
      5121: 1,
      5123: 2,
      5125: 4,
      5126: 4
    }[a.componentType];
    if (!size || a.sparse || a.normalized || b.buffer !== 0) throw Error("Unsupported GLB accessor");
    let stride = b.byteStride || size * components, offset = (b.byteOffset || 0) + (a.byteOffset || 0), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), out = new Float64Array(a.count * components);
    if (offset + (a.count - 1) * stride + components * size > bin.length) throw Error("Accessor exceeds buffer");
    for (let i = 0; i < a.count; i++) for (let j = 0; j < components; j++) {
      let p = offset + i * stride + j * size;
      out[i * components + j] = a.componentType === 5126 ? dv.getFloat32(p, true) : a.componentType === 5125 ? dv.getUint32(p, true) : a.componentType === 5123 ? dv.getUint16(p, true) : dv.getUint8(p);
    }
    return out;
  }
  let pos = accessor(primitive.attributes.POSITION, 3), normals = accessor(primitive.attributes.NORMAL, 3), uv = accessor(primitive.attributes.TEXCOORD_0, 2), indices = accessor(primitive.indices, 1), count = pos.length / 3;
  if (!count || count > 65535 || normals.length !== pos.length || uv.length !== count * 2 || indices.length % 3 || indices.some(i => !Number.isInteger(i) || i < 0 || i >= count)) throw Error("Invalid pilot geometry");
  let data = new Float32Array(count * 8), lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 3; j++) {
      let v = pos[i * 3 + j], n = normals[i * 3 + j];
      if (!Number.isFinite(v) || !Number.isFinite(n)) throw Error("Invalid pilot vertex");
      data[i * 8 + j] = v;
      data[i * 8 + 3 + j] = n;
      lo[j] = Math.min(lo[j], v);
      hi[j] = Math.max(hi[j], v);
    }
    data[i * 8 + 6] = uv[i * 2];
    data[i * 8 + 7] = uv[i * 2 + 1];
  }
  let material = json.materials?.[primitive.material]?.pbrMetallicRoughness, source = json.textures?.[material?.baseColorTexture?.index]?.source, image = json.images?.[source], bv = json.bufferViews?.[image?.bufferView];
  if (!bv || bv.buffer !== 0) throw Error("GLB has no embedded base-color texture");
  let bytes = bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  return {
    data: data,
    indices: new Uint16Array(indices),
    lo: lo,
    hi: hi,
    center: lo.map((v, i) => (v + hi[i]) * .5),
    height: hi[1] - lo[1],
    texture: new Blob([ bytes ], {
      type: image.mimeType || "image/png"
    }),
    triangles: indices.length / 3,
    vertices: count,
    skins: json.skins?.length || 0,
    animations: json.animations?.length || 0
  };
}

async function pilotTexture(blob) {
  let url = URL.createObjectURL(blob), im = new Image();
  try {
    await new Promise((resolve, reject) => {
      im.onload = resolve;
      im.onerror = () => reject(Error("Cannot decode pilot texture"));
      im.src = url;
    });
    let tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    let flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    let pot = n => (n & n - 1) === 0;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pot(im.width) && pot(im.height) ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (pot(im.width) && pot(im.height)) gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Runtime rig for the original textured Mint GLB. No topology, UV, asset or physics changes.
// Coordinates are measured in the source's upright Y-up, +Z-forward reference pose.

function mintRotZ(q, p, a) {
  let x = q[0] - p[0], y = q[1] - p[1], c = Math.cos(a), sn = Math.sin(a);
  return [ p[0] + c * x - sn * y, p[1] + sn * x + c * y, q[2] ];
}

function mintXMatrix(p, a) {
  let c = Math.cos(a), sn = Math.sin(a), y = p[1], z = p[2];
  return [ 1, 0, 0, 0, 0, c, sn, 0, 0, -sn, c, 0, 0, y - c * y + sn * z, z - sn * y - c * z, 1 ];
}

function mintMatMul(a, b) {
  let o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

function buildMintRig(m) {
  // Do not blindly deform a different user-imported GLB with this asset-specific rig.
  if (m.vertices !== 14182 || m.triangles !== 19716 || Math.abs((m.hi[0] - m.lo[0]) / m.height - .9156) > .025 || Math.abs((m.hi[2] - m.lo[2]) / m.height - .2421) > .025) return null;
  let scale = m.height / 1.90893555, cx = m.center[0], cy = m.center[1], cz = m.center[2], toLocal = q => [ cx + q[0] * scale, cy + q[1] * scale, cz + q[2] * scale ], S = pilotSmooth;
  let sides = [ -1, 1 ].map((sign, i) => {
    let shoulder = [ sign * .192, .557, -.035 ], elbow = [ sign * .475, .562, -.025 ], hip = [ sign * .148, -.145, .012 ], knee = [ sign * .267, -.507, .018 ], ankle = [ sign * .295, -.823, -.022 ];
    let armAngle = -sign * 1.46, legAngle = -sign * .2;
    return {
      sign: sign,
      i: i,
      shoulder: shoulder,
      elbow: elbow,
      hip: hip,
      knee: knee,
      ankle: ankle,
      armAngle: armAngle,
      legAngle: legAngle,
      foldElbow: mintRotZ(elbow, shoulder, armAngle),
      foldKnee: mintRotZ(knee, hip, legAngle),
      foldAnkle: mintRotZ(ankle, hip, legAngle)
    };
  });
  let d = new Float32Array(m.vertices * 14), norms = new Float64Array(m.vertices * 3), groups = new Map(), groupOf = new Array(m.vertices), sole = [];
  for (let i = 0; i < m.vertices; i++) {
    let o = i * 8, q = [ (m.data[o] - cx) / scale, (m.data[o + 1] - cy) / scale, (m.data[o + 2] - cz) / scale ], x = q[0], y = q[1], ax = Math.abs(x), side = sides[x < 0 ? 0 : 1], sign = side.sign;
    let leg = 1 - S(-.24, -.075, y), right = S(-.105, .105, x), arm = S(.145, .3, ax) * S(-.23, .25, y) * (1 - leg) * (1 - S(.665, .73, y));
    let elbow = S(.405, .535, ax), knee = 1 - S(-.575, -.435, y), ankle = 1 - S(-.847, -.755, y);
    let leftLeg = mintRotZ(q, sides[0].hip, sides[0].legAngle), rightLeg = mintRotZ(q, sides[1].hip, sides[1].legAngle);
    let armPos = mintRotZ(q, side.shoulder, side.armAngle);
    let folded = q.map((v, j) => v + leg * (mix(leftLeg[j], rightLeg[j], right) - v) + arm * (armPos[j] - v));
    // The fabric below the arm is not a rigid limb. Guide it into a shallow longitudinal
    // pleat along the side, without clamping or reshaping the actual glove/arm vertices.
    let cloth = (1 - S(.395, .525, y)) * (1 - S(.685, .765, ax)) * S(.17, .3, ax) * S(-.21, -.015, y);
    let edge = mix(.165, .205, S(-.17, .42, folded[1])), pleat = .012 * Math.sin(48 * y + 13 * ax);
    folded[0] = mix(folded[0], sign * Math.max(sign * folded[0], edge + .015 + pleat), cloth);
    folded[2] += cloth * .022 * Math.sin(39 * y + 9 * ax);
    // Keep both original leg surfaces; the middle membrane receives shared skin weights.
    let p = toLocal(folded), b = i * 14;
    d.set(p, b);
    let influences = [ [ 0, Math.max(0, 1 - arm - leg) ], [ 1 + side.i * 2, arm * (1 - elbow) ], [ 2 + side.i * 2, arm * elbow ] ];
    for (let j = 0; j < 2; j++) {
      let w = leg * (j ? right : 1 - right), base = 5 + j * 3;
      influences.push([ base, w * (1 - knee) ], [ base + 1, w * knee * (1 - ankle) ], [ base + 2, w * knee * ankle ]);
    }
    influences.sort((a, b) => b[1] - a[1]);
    let top = influences.slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      d[b + 6 + k] = top[k][0];
      d[b + 10 + k] = top[k][1] / sum;
    }
    if (y < -.81) sole.push(i);
    // Weld normals only across identical source positions and compatible source normals,
    // preserving UV seams and hard features. The original flight normals are unchanged.
    let key = [ ...q, ...m.data.subarray(o + 3, o + 6) ].map(v => Math.round(v * 1e4)).join(","), g = groups.get(key);
    if (!g) {
      g = [ 0, 0, 0 ];
      groups.set(key, g);
    }
    groupOf[i] = g;
  }
  for (let j = 0; j < m.indices.length; j += 3) {
    let a = m.indices[j], b = m.indices[j + 1], c = m.indices[j + 2], A = a * 14, B = b * 14, C = c * 14, ux = d[B] - d[A], uy = d[B + 1] - d[A + 1], uz = d[B + 2] - d[A + 2], vx = d[C] - d[A], vy = d[C + 1] - d[A + 1], vz = d[C + 2] - d[A + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let i of [ a, b, c ]) {
      let g = groupOf[i];
      g[0] += nx;
      g[1] += ny;
      g[2] += nz;
    }
  }
  for (let i = 0; i < m.vertices; i++) {
    let g = groupOf[i], l = Math.hypot(...g), o = i * 8, b = i * 14;
    for (let j = 0; j < 3; j++) d[b + 3 + j] = l > 1e-12 ? g[j] / l : m.data[o + 3 + j];
  }
  return {
    data: d,
    sole: sole,
    sides: sides.map(v => ({
      shoulder: toLocal(v.shoulder),
      elbow: toLocal(v.foldElbow),
      hip: toLocal(v.hip),
      knee: toLocal(v.foldKnee),
      ankle: toLocal(v.foldAnkle)
    })),
    scale: scale,
    rest: m.data,
    matrices: new Float32Array(176)
  };
}
// Reference-inspired relaxed gait. One phase is a full same-foot stride.
// Contact -> loading -> midstance -> heel lift -> toe-off -> recovery swing.

function mintGaitSample(phase, run, reach, reverse, rigScale) {
  let duty = mix(.64, .49, run), stance = phase < duty, t = stance ? phase / duty : (phase - duty) / (1 - duty);
  // Stance moves at constant ground-relative velocity; swing eases in and out.
  let u = t, travel = stance ? 1 - 2 * t : -1 + 2 * (u * u * (3 - 2 * u));
  let lift = stance ? 0 : Math.pow(Math.sin(Math.PI * u), 1.55);
  let strength = pilotSmooth(.012, .3, reach / rigScale), ankleLift = lift * Math.min(reach * .45, rigScale * mix(.105, .17, run));
  let heel = stance ? -.14 * (1 - pilotSmooth(0, .2, t)) + .28 * pilotSmooth(.6, 1, t) : mix(.28, -.14, pilotSmooth(0, .7, u));
  return {
    stance: stance,
    t: t,
    travel: travel,
    z: travel * reach * reverse,
    lift: ankleLift,
    heel: heel * strength * reverse,
    strength: strength
  };
}

function mintPoseMatrices(rig, pose) {
  let M = rig.matrices;
  M.set(mintXMatrix([ 0, 0, 0 ], 0), 0);
  let gait = pose.gait, run = pose.run, actual = pose.walkSpeed || 0, scale = rig.scale, duty = mix(.64, .49, run);
  // Distance covered by a planted foot is speed times stance duration.
  // The folded mesh uses source meters; pilotScale is the rendered height.
  let hz = Math.max(.15, pose.walkHz || 0), unit = cfg.pilotScale / 1.90893555 / scale;
  let reach = Math.min(scale * mix(.285, .38, run), actual * duty / (2 * hz * Math.max(.01, unit))) * gait;
  let intensity = pilotSmooth(.04, 1.45, actual) * gait;
  for (let i = 0; i < 2; i++) {
    let s = rig.sides[i], phase = (pose.phase + i * .5) % 1, g = mintGaitSample(phase, run, reach, pose.reverse, scale);
    // Passive shoulder pendulum, nearly straight elbows and tiny delayed
    // forearm follow-through. No artificial independent random limb motion.
    let swing = Math.cos(TAU * (phase - .025)), lag = Math.cos(TAU * (phase - .09));
    let asym = 1 + (i ? 1 : -1) * .045 * Math.sin(pose.time * .75);
    let armSwing = swing * pose.reverse * intensity * mix(.17, .4, run) * asym;
    let elbow = -.035 - intensity * (.018 + .024 * (1 + lag) * .5 + run * .2);
    let upper = mintXMatrix(s.shoulder, armSwing), lower = mintMatMul(upper, mintXMatrix(s.elbow, elbow));
    M.set(upper, (1 + i * 2) * 16);
    M.set(lower, (2 + i * 2) * 16);
    // A shared shallow hip drop provides room for the stride without overbending
    // the knees. Only the swing ankle lifts; the stance ankle stays near ground.
    let h = s.hip, k = s.knee, a = s.ankle, L1 = Math.hypot(k[1] - h[1], k[2] - h[2]), L2 = Math.hypot(a[1] - k[1], a[2] - k[2]), L = L1 + L2;
    let rest1 = Math.atan2(h[2] - k[2], h[1] - k[1]), rest2 = Math.atan2(k[2] - a[2], k[1] - a[1]);
    let hipDrop = Math.max(0, h[1] - a[1] - Math.sqrt(Math.max(.001, (L - .004 * scale) ** 2 - (reach + Math.abs(a[2] - h[2])) ** 2)));
    let loading = g.stance ? Math.sin(Math.PI * pilotSmooth(0, .36, g.t)) * .01 * intensity * scale : 0;
    let fy = a[1] - h[1] + hipDrop + g.lift + loading, fz = a[2] - h[2] + g.z;
    let dist = clamp(Math.hypot(fy, fz), Math.abs(L1 - L2) + .001, L - .001), dir = Math.atan2(-fz, -fy);
    let kneeBend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1));
    let th = dir - Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
    // Fade only when stopping. The target already has the speed-scaled amplitude.
    let blend = pilotSmooth(.01, .2, gait), hipAngle = (th - rest1) * blend, kneeAngle = (th + kneeBend - rest2) * blend - hipAngle;
    let H = mintXMatrix(h, hipAngle), K = mintMatMul(H, mintXMatrix(k, kneeAngle)), A = mintMatMul(K, mintXMatrix(a, -hipAngle - kneeAngle + g.heel)), base = 5 + i * 3;
    M.set(H, base * 16);
    M.set(K, (base + 1) * 16);
    M.set(A, (base + 2) * 16);
  }
  return M;
}

function mintGroundMin(rig, fold) {
  let d = rig.data, M = rig.matrices, min = Infinity;
  for (let i of rig.sole) {
    let b = i * 14, x = d[b], y = d[b + 1], z = d[b + 2], v = 0;
    for (let j = 0; j < 4; j++) {
      let o = d[b + 6 + j] * 16, w = d[b + 10 + j];
      v += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]);
    }
    min = Math.min(min, mix(rig.rest[i * 8 + 1], v, fold));
  }
  return min;
}

function pilotGLBProgram() {
  if (importedPilotProgram) return importedPilotProgram;
  let v = `precision ${precision} float;attribute vec3 p;attribute vec3 n;attribute vec2 texcoord;attribute vec3 foldedP;attribute vec3 foldedN;attribute vec4 joints;attribute vec4 weights;uniform mat4 bones[11];uniform float fold;uniform mat4 vp;uniform mat3 modelBasis;uniform vec3 modelOffset;uniform vec3 pivot;uniform float modelScale;varying vec3 normal;varying vec2 uv;void main(){uv=texcoord;mat4 skin=weights.x*bones[int(joints.x)]+weights.y*bones[int(joints.y)]+weights.z*bones[int(joints.z)]+weights.w*bones[int(joints.w)];vec3 pos=mix(p,(skin*vec4(foldedP,1.)).xyz,fold);vec3 nn=mix(n,(skin*vec4(foldedN,0.)).xyz,fold);normal=modelBasis*nn;gl_Position=vp*vec4(modelBasis*((pos-pivot)*modelScale)+modelOffset,1.);}`, f = `precision ${precision} float;varying vec3 normal;varying vec2 uv;uniform sampler2D albedo;void main(){vec3 c=texture2D(albedo,uv).rgb,N=normalize(normal);float light=.48+.52*max(0.,dot(N,vec3(0.,1.,0.)));gl_FragColor=vec4(c*light,1.);}`;
  return importedPilotProgram = locations(makeProgram(v, f), [ "p", "n", "texcoord", "foldedP", "foldedN", "joints", "weights" ], [ "vp", "modelBasis", "modelOffset", "pivot", "modelScale", "albedo", "bones[0]", "fold" ]);
}

async function installPilotGLB(buffer) {
  let serial = ++pilotImportSerial, m = parsePilotGLB(buffer);
  pilotGLBProgram();
  let rig = buildMintRig(m), tex = await pilotTexture(m.texture);
  if (serial !== pilotImportSerial) {
    gl.deleteTexture(tex);
    return false;
  }
  let b = gl.createBuffer(), ib = gl.createBuffer(), rb = null;
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
  if (rig) {
    rb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rb);
    gl.bufferData(gl.ARRAY_BUFFER, rig.data, gl.STATIC_DRAW);
  }
  if (importedPilot) {
    freeMesh(importedPilot);
    gl.deleteTexture(importedPilot.tex);
    if (importedPilot.rb) gl.deleteBuffer(importedPilot.rb);
  }
  importedPilot = {
    b: b,
    ib: ib,
    rb: rb,
    rig: rig,
    tex: tex,
    count: m.indices.length,
    center: m.center,
    height: m.height,
    minY: m.lo[1],
    triangles: m.triangles
  };
  importedPilotStatus = "Mint Wingsuit Flyer · " + m.triangles.toLocaleString() + " triangles · " + (rig ? "walking rig ready" : "static (unrecognized mesh)");
  updatePilotStatus();
  return true;
}

function updatePilotStatus() {
  let label = cfg.pilotUseGLB && importedPilot ? importedPilotStatus : cfg.pilotUseGLB ? "GLB not loaded · " + (pilotAsset ? "original fallback" : "reference fallback") : cfg.pilotClassicMesh ? "Original wingsuit · articulated pilot" : "Reference wingsuit · articulated pilot";
  $("modelStatus").textContent = label;
  let status = $("pilotGLBStatus");
  if (status) status.textContent = importedPilotStatus;
}

function pilotAssetDB(mode, buffer) {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(Error("IndexedDB unavailable"));
      return;
    }
    let req = indexedDB.open("infiniteDescentAssets", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("models");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      let db = req.result, tx = db.transaction("models", mode), store = tx.objectStore("models"), op = mode === "readonly" ? store.get("wingsuit-flyer") : store.put(buffer, "wingsuit-flyer");
      let result;
      op.onsuccess = () => result = op.result;
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error || Error("Storage failed"));
      };
    };
  });
}

async function loadPilot(){
  if(cfg.pilotUseGLB){
    if(importedPilot){updatePilotStatus();return;}
    try{
      const local=await pilotAssetDB("readonly").catch(()=>null);
      if(local)await installPilotGLB(local);
      if(!importedPilot){
        const response=await fetch("./assets/wingsuit-flyer.glb?v=1");
        if(!response.ok)throw Error("GLB not packaged yet");
        await installPilotGLB(await response.arrayBuffer());
      }
    }catch(e){importedPilotStatus="Packaged GLB unavailable · reference fallback";console.warn("GLB:",e);}
    if(!importedPilot && cfg.pilotClassicMesh && !pilotAsset)await loadLegacyPilot();
  }else if(cfg.pilotClassicMesh && !pilotAsset)await loadLegacyPilot();
  updatePilotStatus();
}
async function importPilotFile(file) {
  if (!file) return;
  try {
    let bytes = await file.arrayBuffer();
    if (await installPilotGLB(bytes)) {
      cfg.pilotUseGLB = true;
      saveSettings();
      updatePilotStatus();
      await pilotAssetDB("readwrite", bytes).catch(() => {
        importedPilotStatus += " · storage unavailable; reimport after refresh";
        updatePilotStatus();
      });
    }
  } catch (e) {
    importedPilotStatus = "Import failed: " + e.message;
    updatePilotStatus();
  }
}

function drawImportedPilot(p, vp, eye) {
  let m = importedPilot, P = pilotGLBProgram(), a = bodyFrame(p), x = a.r, y = p.grounded ? a.u : a.f, z = p.grounded ? a.f : mul(a.u, -1), scale = cfg.pilotScale / m.height, offset = mul(eye, -1), fold = cfg.pilotAnimation && m.rig ? clamp(pilotPose.fold, 0, 1) : 0, minY = m.minY;
  if (m.rig) {
    mintPoseMatrices(m.rig, pilotPose);
    if (p.grounded && fold > 0) minY = mintGroundMin(m.rig, fold);
  }
  if (p.grounded) offset = add(offset, [ 0, -1 + (m.center[1] - minY) * scale, 0 ]);
  gl.useProgram(P.pr);
  gl.uniformMatrix4fv(P.u.vp, false, vp);
  gl.uniformMatrix3fv(P.u.modelBasis, false, [ ...x, ...y, ...z ]);
  gl.uniform3fv(P.u.modelOffset, offset);
  gl.uniform3fv(P.u.pivot,p.grounded?m.center:[m.center[0],m.center[1]-m.height*.075,m.center[2]]);
  gl.uniform1f(P.u.modelScale, scale);
  gl.uniform1f(P.u.fold, fold);
  if (m.rig) gl.uniformMatrix4fv(P.u["bones[0]"], false, m.rig.matrices);
  if (logDepth) gl.uniform1f(P.u.logFar, depthFactor);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, m.tex);
  gl.uniform1i(P.u.albedo, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
  for (let [ key, size, offset ] of [ [ "p", 3, 0 ], [ "n", 3, 12 ], [ "texcoord", 2, 24 ] ]) {
    gl.enableVertexAttribArray(P.a[key]);
    gl.vertexAttribPointer(P.a[key], size, gl.FLOAT, false, 32, offset);
  }
  if (m.rig) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.rb);
    for (let [ key, size, off ] of [ [ "foldedP", 3, 0 ], [ "foldedN", 3, 12 ], [ "joints", 4, 24 ], [ "weights", 4, 40 ] ]) {
      gl.enableVertexAttribArray(P.a[key]);
      gl.vertexAttribPointer(P.a[key], size, gl.FLOAT, false, 56, off);
    }
  } else {
    for (let key of [ "foldedP", "foldedN", "joints", "weights" ]) {
      gl.disableVertexAttribArray(P.a[key]);
      gl.vertexAttrib4f(P.a[key], 0, 0, 0, key === "weights" ? 1 : 0);
    }
  }
  gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  for (let key of [ "p", "n", "texcoord", "foldedP", "foldedN", "joints", "weights" ]) gl.disableVertexAttribArray(P.a[key]);
  gl.useProgram(prog);
}

function animatedPilotMesh(p) {
  return bufferPilotData(cfg.pilotClassicMesh ? pilotVertexData(pilotAsset, p, pilotPose) : detailedPilotData(p, pilotPose));
}

function bufferPilotData(data) {
  let count = data.length / 9;
  if (count > 65535) throw Error("Pilot index capacity exceeded");
  if (!pilotGpu || pilotGpu.count !== count) {
    if (pilotGpu) freeMesh(pilotGpu);
    let ib = gl.createBuffer(), b = gl.createBuffer(), ix = new Uint16Array(count);
    for (let i = 0; i < count; i++) ix[i] = i;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    pilotGpu = {
      b: b,
      ib: ib,
      count: count
    };
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, pilotGpu.b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  return pilotGpu;
}
// A camera-oriented procedural sky; no external cubemap needed.

const skyVS = `precision ${precision} float;attribute vec2 a;varying vec2 uv;void main(){uv=a;gl_Position=vec4(a,1.,1.);}`;

const skyFS = `precision ${precision} float;varying vec2 uv;uniform vec3 fwd;uniform vec3 right;uniform vec3 up;uniform vec2 scale;uniform mat3 starWorld;uniform float starsOn;uniform float starPixel;
${atmosphereGLSL}
float starHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float stars(vec3 ray){vec3 q=normalize(starWorld*ray);vec2 uvS=vec2(atan(q.z,q.x)/6.2831853+.5,asin(clamp(q.y,-1.,1.))/3.14159265+.5)*vec2(720.,360.);vec2 id=floor(uvS),f=fract(uvS);float seed=starHash(id);vec2 point=.22+.56*vec2(starHash(id+17.),starHash(id+43.));vec2 delta=f-point;delta.x*=max(.12,sqrt(max(0.,1.-q.y*q.y)));float r=clamp(starPixel*114.6,.025,.16);float glow=1.-smoothstep(r*.35,r*1.2,length(delta));return step(.982,seed)*glow*(.28+.72*starHash(id+91.));}
void main(){vec3 ray=normalize(fwd+right*uv.x*scale.x+up*uv.y*scale.y);vec3 sun=vec3(0.,1.,0.);float col=atmosphereColumn(ray,1.e12);vec3 c=scatterDepth(col,ray,sun);float brightness=max(max(c.r,c.g),c.b);float sunDot=dot(ray,sun);float starVisibility=(1.-smoothstep(.035,.65,brightness))*(1.-smoothstep(.94,.997,sunDot));c+=vec3(.85,.91,1.)*stars(ray)*starVisibility*starsOn;
if(sunDot>0.){float theta=length(cross(ray,sun));float aa=clamp(starPixel*.55,.00003,.004);float disc=1.-smoothstep(max(0.,.004625-aa),.004625+aa,theta);float haze=clamp(col*.20,0.,1.);float halo=.42*exp(-theta/mix(.009,.022,haze))+.13*haze*exp(-theta/.085);c+=mix(vec3(1.,.97,.92),vec3(1.,.87,.66),haze*.45)*(disc*1.35+halo);}
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;

const skyProg = gl.createProgram();

gl.attachShader(skyProg, shader(gl.VERTEX_SHADER, skyVS));

gl.attachShader(skyProg, shader(gl.FRAGMENT_SHADER, skyFS));

gl.linkProgram(skyProg);

if (!gl.getProgramParameter(skyProg, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(skyProg));

const skyLoc = {
  a: gl.getAttribLocation(skyProg, "a"),
  fwd: gl.getUniformLocation(skyProg, "fwd"),
  right: gl.getUniformLocation(skyProg, "right"),
  up: gl.getUniformLocation(skyProg, "up"),
  scale: gl.getUniformLocation(skyProg, "scale"),
  starWorld: gl.getUniformLocation(skyProg, "starWorld"),
  starsOn: gl.getUniformLocation(skyProg, "starsOn"),
  starPixel: gl.getUniformLocation(skyProg, "starPixel")
};

const skyBuffer = gl.createBuffer();

gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);

gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([ -1, -1, 3, -1, -1, 3 ]), gl.STATIC_DRAW);
// Earth-fixed cloud shells, depth-tested against terrain. Textured layers are
// an economical first step toward volumetric weather, not a fluid simulation.
// Actual 3D density integration through a curved planetary cloud volume.
// Half-resolution offscreen pass, with logarithmic depth for terrain occlusion.

const cloudFS = `#extension GL_EXT_frag_depth : enable
precision highp float;
varying vec2 uv;
uniform vec3 fwd;uniform vec3 right;uniform vec3 up;uniform vec2 scale;
uniform vec3 radialEye;uniform float eyeAlt;uniform float planetR;
uniform vec3 phase;uniform mat3 toWorld;
uniform sampler2D noiseTex;uniform float coverage;uniform float logFar;uniform float steps;uniform float cloudScale;
vec2 sphere(float h,vec3 ray){
 float b=(planetR+eyeAlt)*dot(radialEye,ray),c=(eyeAlt-h)*(2.*planetR+eyeAlt+h),d=b*b-c;
 if(d<0.)return vec2(1.,-1.);
 float q=-b-(b>=0.?1.:-1.)*sqrt(d),r=abs(q)>1.e-9?c/q:-b;
 return vec2(min(q,r),max(q,r));
}
float atlas(vec2 p,float z){
 z=mod(z,64.);vec2 tile=vec2(mod(z,8.),floor(z/8.))*128.;
 return texture2D(noiseTex,(tile+vec2(1.5)+p)/1024.).r;
}
float noise3(vec3 p){
 vec3 q=mod(p,64.);float z=floor(q.z);
 return mix(atlas(q.xy,z),atlas(q.xy,z+1.),smoothstep(0.,1.,fract(q.z)));
}
float dens(vec3 p,float h){
 float z=(h/cloudScale-1.5)/4.4;
 float envelope=smoothstep(0.,.16,z)*(1.-smoothstep(.63,1.,z));
 if(envelope<.001)return 0.;
 vec3 q=p/(512.*cloudScale);
 float n=noise3(q*.125)*.57+noise3(q*.5)*.29+noise3(q*2.)*.14;
 float threshold=mix(.77,.34,coverage);
 float body=smoothstep(threshold,threshold+.20,n);
 float erosion=noise3(q*4.+19.);
 return max(0.,body-(1.-erosion)*.18)*envelope;
}
float altitudeAt(vec3 ray,float t){
 float b=(planetR+eyeAlt)*dot(radialEye,ray);
 float delta=eyeAlt*(2.*planetR+eyeAlt)+2.*b*t+t*t;
 return delta/(sqrt(max(0.,planetR*planetR+delta))+planetR);
}
void main(){
 vec3 ray=normalize(fwd+right*uv.x*scale.x+up*uv.y*scale.y);
 vec2 outer=sphere(5.9*cloudScale,ray),inner=sphere(1.5*cloudScale,ray);
 float start=max(.00016,outer.x),end=outer.y;
 if(inner.y>inner.x){
  if(start>=inner.x&&start<inner.y)start=inner.y;
  else if(inner.x>start)end=min(end,inner.x);
 }
 end=min(end,min(start+180.*cloudScale,850.));
 if(end<=start)discard;
 float dt=(end-start)/steps,trans=1.,first=-1.;vec3 sum=vec3(0.);
 vec3 direction=toWorld*ray,sun=vec3(0.,1.,0.),sunWorld=toWorld*sun;
 float phaseLight=.65+.35*pow(max(0.,dot(ray,sun)),5.);
 for(int i=0;i<40;i++){
  if(float(i)>=steps||trans<.015)break;
  float t=start+(float(i)+.5)*dt,h=altitudeAt(ray,t);
  vec3 p=phase+direction*(t*1000.);
  float density=dens(p,h);
  if(density>.005){
   float shadow=dens(p+sunWorld*(420.*cloudScale),h+dot(sun,radialEye)*.42*cloudScale);
   float lighting=clamp(.88-shadow*.74+(1.-density)*.12,.20,1.);
   vec3 col=mix(vec3(.33,.43,.57),vec3(1.,.98,.93),lighting)*phaseLight;
   col=mix(col,vec3(.65,.77,.88),1.-exp(-t/190.));
   float alpha=1.-exp(-density*dt*2.5/cloudScale);
   if(first<0.&&alpha>.015)first=max(start,t-dt*.45);
   sum+=trans*alpha*col;trans*=1.-alpha;
  }
 }
 float alpha=1.-trans;if(alpha<.008||first<0.)discard;
 gl_FragDepthEXT=log2(1.+max(.16,first*1000.*dot(ray,fwd)))/logFar;
 gl_FragColor=vec4(sum/max(.001,alpha),alpha);
}`;

const cloudCompositeFS = `#extension GL_EXT_frag_depth : enable
precision highp float;varying vec2 uv;uniform vec3 fwd;uniform sampler2D cloudColor;uniform sampler2D cloudDepth;
void main(){vec2 q=uv*.5+.5;vec4 c=texture2D(cloudColor,q);if(c.a<.008)discard;gl_FragDepthEXT=texture2D(cloudDepth,q).r;gl_FragColor=c;}`;

let cloudProgram = null, cloudComposite = null, cloudTarget = null, cloudNoise = null;

function makeCloudNoise() {
  // Periodic 3D lattice in an atlas: a volume sample interpolates two
  // neighboring Z slices, with wrapped gutters for seamless XY filtering.
  let data = new Uint8Array(1024 * 1024), hash3d = (x, y, z) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967295;
  };
  for (let z = 0; z < 64; z++) for (let y = -1; y <= 64; y++) for (let x = -1; x <= 64; x++) {
    let xx = (x + 64) % 64, yy = (y + 64) % 64, tx = z % 8 * 128 + x + 1, ty = Math.floor(z / 8) * 128 + y + 1;
    data[ty * 1024 + tx] = Math.round(hash3d(xx, yy, z) * 255);
  }
  let tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1024, 1024, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function cloudFramebuffer(w, h) {
  if (cloudTarget && cloudTarget.w === w && cloudTarget.h === h) return cloudTarget;
  if (cloudTarget) {
    gl.deleteTexture(cloudTarget.color);
    gl.deleteTexture(cloudTarget.depth);
    gl.deleteFramebuffer(cloudTarget.fb);
    cloudTarget = null;
  }
  if (!gl.getExtension("WEBGL_depth_texture")) return null;
  let fb = gl.createFramebuffer(), color = gl.createTexture(), depth = gl.createTexture();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  for (let [ tex, format, type, filter, attachment ] of [ [ color, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.COLOR_ATTACHMENT0 ], [ depth, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST, gl.DEPTH_ATTACHMENT ] ]) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, tex, 0);
  }
  let ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    gl.deleteTexture(color);
    gl.deleteTexture(depth);
    gl.deleteFramebuffer(fb);
    return null;
  }
  return cloudTarget = {
    fb: fb,
    color: color,
    depth: depth,
    w: w,
    h: h
  };
}

function drawClouds(eye, target, aspect, fov, up, B, we) {
  if(!active&&startingFlight&&player?.y>30000)return;
  if (!cfg.clouds || cfg.cloudCoverage <= 0 || !logDepth || precision !== "highp" || cfg.terminalMode === "vacuum" || cloudProgram === false) return;
  if (!cloudProgram) {
    try {
      cloudProgram = locations(makeProgram(skyVS, cloudFS), [ "a" ], [ "fwd", "right", "up", "scale", "radialEye", "eyeAlt", "planetR", "toWorld", "phase", "noiseTex", "coverage", "logFar", "steps", "cloudScale" ]);
      cloudComposite = locations(makeProgram(skyVS, cloudCompositeFS), [ "a" ], [ "cloudColor", "cloudDepth" ]);
      cloudNoise = makeCloudNoise();
    } catch (e) {
      cloudProgram = false;
      console.warn("Volumetric clouds unavailable", e);
      return;
    }
  }
  let {
    pr,
    u
  } = cloudProgram, R = radius(), alt = Math.hypot(...we) - R, rad = local(norm(we), B), f = norm(sub(target, eye)), r = norm(cross(f, up)), v = cross(r, f), t = Math.tan(fov / 2), scale = Math.min(1, R / 1e5), quality = cfg.cloudQuality;
  let fullW = canvas.width, fullH = canvas.height, res = quality === "low" ? .33 : quality === "high" ? .62 : .46;
  if (mobile) res *= .8;
  const outerFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  let fb = cloudFramebuffer(Math.max(1, Math.round(fullW * res)), Math.max(1, Math.round(fullH * res))), steps = quality === "high" ? 36 : quality === "balanced" ? 24 : 14;
  gl.bindFramebuffer(gl.FRAMEBUFFER, outerFramebuffer);
  if (fb) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.fb);
    gl.viewport(0, 0, fb.w, fb.h);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  } else {
    steps = Math.min(steps, 12);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.enableVertexAttribArray(cloudProgram.a.a);
  gl.vertexAttribPointer(cloudProgram.a.a, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, cloudNoise);
  gl.uniform1i(u.noiseTex, 0);
  gl.uniform3fv(u.fwd, f);
  gl.uniform3fv(u.right, r);
  gl.uniform3fv(u.up, v);
  gl.uniform2f(u.scale, t * aspect, t);
  gl.uniform3fv(u.radialEye, rad);
  gl.uniform1f(u.eyeAlt, alt / 1e3);
  gl.uniform1f(u.planetR, R / 1e3);
  gl.uniformMatrix3fv(u.toWorld, false, [ ...B[0], ...B[1], ...B[2] ]);
  let period = 262144 * scale;
  gl.uniform3fv(u.phase, we.map(x => (x % period + period) % period));
  gl.uniform1f(u.coverage, cfg.cloudCoverage);
  gl.uniform1f(u.logFar, depthFactor);
  gl.uniform1f(u.steps, steps);
  gl.uniform1f(u.cloudScale, scale);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disableVertexAttribArray(cloudProgram.a.a);
  if (fb) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, outerFramebuffer);
    gl.viewport(0, 0, fullW, fullH);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(cloudComposite.pr);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fb.color);
    gl.uniform1i(cloudComposite.u.cloudColor, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fb.depth);
    gl.uniform1i(cloudComposite.u.cloudDepth, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
    gl.enableVertexAttribArray(cloudComposite.a.a);
    gl.vertexAttribPointer(cloudComposite.a.a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(cloudComposite.a.a);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.useProgram(prog);
}

const atmosphereNames = [ "atmosphereRadial", "atmosphereRadius", "atmosphereAltitude", "atmosphereHeight", "atmosphereDensity", "atmosphereMode", "atmosphereStrength" ];

const atmosphereSkyLoc = Object.fromEntries(atmosphereNames.map(k => [ k, gl.getUniformLocation(skyProg, k) ])), atmosphereTerrainLoc = Object.fromEntries(atmosphereNames.map(k => [ k, gl.getUniformLocation(prog, k) ]));

function atmosphereFrame(we, B) {
  const R = radius(), H = Math.max(1, cfg.airScaleHeight), alt = Math.max(0, Math.hypot(...we) - R), staticMode = cfg.terminalMode === "static";
  return {
    radial: local(norm(we), B),
    radius: R / H,
    altitude: alt / H,
    height: staticMode ? Math.min(16, Math.max(1, R / H)) : 16,
    density: cfg.terminalMode === "vacuum" ? 0 : cfg.airDensity0 / 1.225,
    mode: staticMode ? 1 : 0,
    strength: cfg.atmosphereScattering,
    H: H
  };
}

function bindAtmosphere(u, a) {
  gl.uniform3fv(u.atmosphereRadial, a.radial);
  gl.uniform1f(u.atmosphereRadius, a.radius);
  gl.uniform1f(u.atmosphereAltitude, a.altitude);
  gl.uniform1f(u.atmosphereHeight, a.height);
  gl.uniform1f(u.atmosphereDensity, a.density);
  gl.uniform1f(u.atmosphereMode, a.mode);
  gl.uniform1f(u.atmosphereStrength, a.strength);
}

function drawSky(eye, target, aspect, fov, up = [ 0, 1, 0 ], B, atmosphere) {
  let f = norm(sub(target, eye)), r = norm(cross(f, up)), u = cross(r, f), t = Math.tan(fov / 2);
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.useProgram(skyProg);
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.enableVertexAttribArray(skyLoc.a);
  gl.vertexAttribPointer(skyLoc.a, 2, gl.FLOAT, false, 0, 0);
  gl.uniform3fv(skyLoc.fwd, f);
  gl.uniform3fv(skyLoc.right, r);
  gl.uniform3fv(skyLoc.up, u);
  gl.uniform2f(skyLoc.scale, t * aspect, t);
  bindAtmosphere(atmosphereSkyLoc, atmosphere);
  gl.uniformMatrix3fv(skyLoc.starWorld, false, [ ...B[0], ...B[1], ...B[2] ]);
  gl.uniform1f(skyLoc.starsOn, cfg.spaceStars ? smooth((atmosphere.altitude * atmosphere.H - 8e3) / 22e3) : 0);
  gl.uniform1f(skyLoc.starPixel, 2 * t / Math.max(1, canvas.height));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disableVertexAttribArray(skyLoc.a);
  gl.depthMask(true);
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(prog);
}
// Global integer lattice. A line is a clipped, camera-facing ribbon with a physical width and a minimum pixel width.

const gridSizes = [ 1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7 ];

function gridColor(i) {
  let hex = cfg.gridHex[i];
  if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = defaults.gridHex[i];
  return [ 1, 3, 5 ].map(k => parseInt(hex.slice(k, k + 2), 16) / 255);
}
// Crossing times are actual distance divided by total 3-D speed; walking fallback at rest.

function gridCrossingTime(i, speed) {
  return gridSizes[i] / Math.max(2, Number.isFinite(speed) ? speed : 2);
}

function gridLogFraction(t,a,b){
  if(!(b>a))return t>=b?1:0;
  if(a<=0)return clamp((t-a)/(b-a),0,1);
  return clamp(Math.log(Math.max(t,a)/a)/Math.log(b/a),0,1);
}
function gridSpeedFraction(i, speed) {
  return 1 - gridLogFraction(gridCrossingTime(i, speed), cfg.gridTimeFullFast[i], cfg.gridTimeFullSlow[i]);
}

function gridSpeedOpacity(i, speed, mode = cfg.gridMode) {
  const atMin=cfg.gridOpacityMax[i],atMax=cfg.gridOpacityMin[i],below=cfg.gridOpacityAbove[i],above=cfg.gridOpacityBelow[i],t=gridCrossingTime(i,speed);
  const min=cfg.gridTimeFullFast[i],max=cfg.gridTimeFullSlow[i];
  if(mode==="manual")return Math.max(atMin,atMax);
  if(t<min)return mix(below,atMin,smooth(gridLogFraction(t,min*.5,min)));
  if(t<=max)return mix(atMin,atMax,smooth(gridLogFraction(t,min,max)));
  return mix(atMax,above,smooth(gridLogFraction(t,max,max*2)));
}
function gridRange(i, speed, mode = cfg.gridMode) {
  if (mode === "smart") return gridDetailPreset().air;
  return mode === "manual" ? cfg.ranges[i] : mix(cfg.gridRangeMin[i], cfg.ranges[i], gridSpeedFraction(i, speed));
}
// Smart grid. One continuous "scale" P (0 = 1 m, 1 = 10 m, ... 7 = 10,000 km)
// decides which powers of ten are worth drawing:
//  - motion: a scale whose cells stream past faster than gridFadeSpeed per
//    second is noise, so it fades out (half faded exactly at that rate);
//  - screen: a scale whose lines would sit closer than ~24 CSS px at the
//    viewing distance is mush, so it fades out. For the ground grid the
//    viewing distance includes height above ground.
// The finest readable scale draws at max opacity, the next ones step down
// toward min opacity, and anything past gridVisibleScales is not built at all.
const GRID_DETAIL = {
  low: { air: 4, ground: 6, budget: 6000 },
  balanced: { air: 6, ground: 8, budget: 12000 },
  high: { air: 9, ground: 12, budget: 22000 }
};
let gridSmart = null;
function smartGridOn() {
  return cfg.gridMode === "smart";
}
function gridDetailPreset() {
  return GRID_DETAIL[cfg.gridDetail] || GRID_DETAIL.balanced;
}
function gridPixelScale() {
  const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
  return h * .5 / Math.tan(horizontalToVerticalFov(cfg.fov, w / h) / 2);
}
function smartGridScale(speed, distance) {
  const motion = Math.log10(Math.max(.01, speed) / Math.max(.1, cfg.gridFadeSpeed)) + .5;
  const screen = Math.log10(Math.max(.01, distance) * 24 / Math.max(1, gridPixelScale()));
  return clamp(Math.max(motion, screen), 0, gridSizes.length - 1);
}
function smartGridWeights(P) {
  const n = clamp(Math.round(cfg.gridVisibleScales), 1, 4), hi = cfg.gridMaxOpacity, lo = Math.min(cfg.gridMinOpacity, hi);
  return gridSizes.map((_, i) => {
    const d = i - P, vis = smooth(d + 1) * (1 - smooth(d - (n - 1)));
    return {
      vis: vis,
      opacity: vis * mix(hi, lo, n > 1 ? clamp(d / (n - 1), 0, 1) : 0),
      // Labels only on the primary scale and the one above it.
      label: vis * smooth((d + .5) / .5) * (1 - smooth(d - 1))
    };
  });
}
function updateSmartGrid(p) {
  if (!smartGridOn() || !p) {
    gridSmart = null;
    return;
  }
  const speed = Number.isFinite(p.speed) ? p.speed : 0, cam = cfg.firstPerson ? 1 : Math.max(1, cfg.cameraDistance), agl = Math.max(0, p.y - groundHeight(p.x, p.z));
  gridSmart = {
    air: smartGridWeights(smartGridScale(speed, cam)),
    ground: smartGridWeights(smartGridScale(speed, Math.hypot(agl, cam)))
  };
}
function smartTier(ground, i) {
  return gridSmart ? gridSmart[ground ? "ground" : "air"][i] : null;
}
function gridGroundTierEnabled(i) {
  return smartGridOn() || cfg.gridGroundEnabled[i];
}
function gridGroundLabelTierEnabled(i) {
  return smartGridOn() || cfg.gridGroundLabelEnabled[i];
}
function gridMasterOpacity() {
  return smartGridOn() ? cfg.gridMaxOpacity : cfg.master;
}

function gridGeometryRange(i, speed, g, requested = gridRange(i, speed)) {
  const buckets = [ 1, 2, 3, 4, 6, 8, 12, 16, 24, 36, 50, 75, 100 ], next = buckets.find(x => x >= requested) || 100, old = g?.geometryRange;
  return old >= requested && old <= next * 1.5 ? old : next;
}

function parseGridHex(value) {
  let v = String(value).trim();
  if (!v.startsWith("#")) v = "#" + v;
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
}

function gridWeights(speed) {
  return gridSizes.map((_, i) => gridSpeedOpacity(i, speed));
}

function gridTierEnabled(i) {
  return cfg.grid && (smartGridOn() || cfg.gridEnabled[i]) && gridSizes[i] / radius() <= Math.PI / 2;
}

function gridOpacity(i, speed) {
  if (!gridTierEnabled(i)) return 0;
  if (gridSmart) return gridSmart.air[i].opacity;
  return clamp(gridSpeedOpacity(i, speed) * cfg.master, 0, 1);
}

function groundGridOpacity(i, speed) {
  if (!gridTierEnabled(i) || !gridGroundTierEnabled(i)) return 0;
  if (gridSmart) return gridSmart.ground[i].opacity;
  const mode = cfg.gridGroundMode[i], motion = mode === "distance" ? 1 : clamp(gridSpeedOpacity(i, speed), 0, 1);
  return clamp(cfg.gridGroundOpacity[i] * motion * cfg.master, 0, 1);
}

function groundGridRange(i, speed) {
  if (smartGridOn()) return gridDetailPreset().ground;
  return cfg.gridGroundMode[i] === "time" ? gridRange(i, speed) : cfg.gridGroundFar[i];
}

function groundGridNear(i) {
  if (smartGridOn()) return gridDetailPreset().ground * .5;
  return cfg.gridGroundMode[i] === "time" ? 0 : cfg.gridGroundNear[i];
}

function opticalGridFactor(i, px) {
  return smooth((px - cfg.gridOpticalMinPx[i]) / Math.max(.001, cfg.gridOpticalFullPx[i] - cfg.gridOpticalMinPx[i])) * (1 - smooth((px - cfg.gridOpticalMaxPx[i] * .75) / Math.max(1, cfg.gridOpticalMaxPx[i] * .25)));
}

function makeProgram(v, f) {
  let pr = gl.createProgram();
  gl.attachShader(pr, shader(gl.VERTEX_SHADER, v));
  gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, f));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  return pr;
}

const gridVS = "precision " + precision + " float;attribute vec3 a;attribute vec3 b;attribute vec2 corner;attribute float priority;uniform mat4 rot;uniform mat4 proj;uniform vec2 viewport;uniform float thickness;uniform float minPixel;uniform float maxPixel;uniform float opacity;uniform float fadeRange;uniform vec3 playerRel;uniform vec3 tileRel;uniform vec4 higher;uniform vec4 higherExtra;varying vec3 rel;varying float alpha;void main(){vec3 A=a+tileRel,B=b+tileRel;vec4 va=rot*vec4(A,1.),vb=rot*vec4(B,1.);float nearZ=-.16;alpha=opacity*(1.-(priority>6.5?higherExtra.w:priority>5.5?higherExtra.z:priority>4.5?higherExtra.y:priority>3.5?higherExtra.x:priority>2.5?higher.w:priority>1.5?higher.z:priority>.5?higher.y:0.));vec3 ar=A-playerRel,br=B-A;float tNear=clamp(-dot(ar,br)/max(dot(br,br),.0000001),0.,1.);if(alpha<.002||length(ar+br*tNear)>=fadeRange||(va.z>nearZ&&vb.z>nearZ)){gl_Position=vec4(2.,2.,2.,1.);alpha=0.;rel=vec3(0.);return;}if(va.z>nearZ){float t=(nearZ-va.z)/(vb.z-va.z);va=mix(va,vb,t);A=mix(A,B,t);}if(vb.z>nearZ){float t=(nearZ-vb.z)/(va.z-vb.z);vb=mix(vb,va,t);B=mix(B,A,t);}vec4 ca=proj*va,cb=proj*vb;vec2 delta=(cb.xy/cb.w-ca.xy/ca.w)*viewport;float len=length(delta);vec2 n=len>.0001?vec2(-delta.y,delta.x)/len:vec2(0.,1.);vec4 c=mix(ca,cb,corner.x);float px=max(minPixel,thickness*proj[1][1]*viewport.y/(2.*c.w));if(maxPixel>0.)px=min(px,maxPixel);c.xy+=n*corner.y*px/viewport*c.w;gl_Position=c;rel=mix(A,B,corner.x)-playerRel;}";

const gridFS = "precision " + precision + " float;uniform vec3 color;uniform float fadeRange;uniform float nearRange;varying vec3 rel;varying float alpha;void main(){float a=alpha*(1.-smoothstep(0.,1.,clamp((length(rel)-nearRange)/max(.001,fadeRange-nearRange),0.,1.)));if(a<.002)discard;gl_FragColor=vec4(color,a);}";
// Reuse the existing scene depth, not CPU terrain rays or a second terrain draw.

const groundDepthSupported = logDepth && precision === "highp" && !!gl.getExtension("WEBGL_depth_texture") && gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0;

let groundDepthTarget = null, groundDepthCopy = null, groundDepthReady = false, groundDepthFailed = false;

function beginGroundDepth(w, h, p) {
  groundDepthReady = false;
  // This extra full-screen pass is only worth paying for while ground labels can actually show.
  const zooming = zoomPhase > 0 || !smartGridOn();
  if (!groundDepthSupported || groundDepthFailed || !cfg.grid || !cfg.labels || !cfg.gridGroundLabels || gridMasterOpacity() <= 0 || !gridSizes.some((_, i) => gridLabelsVisible(i) && gridGroundLabelTierEnabled(i) && gridGroundTierEnabled(i) && (groundGridOpacity(i, p.speed) > .005 || cfg.gridOpticalGround[i] && zooming))) return;
  if (!groundDepthCopy) {
    try {
      groundDepthCopy = locations(makeProgram(skyVS, cloudCompositeFS), [ "a" ], [ "cloudColor", "cloudDepth" ]);
    } catch (e) {
      groundDepthFailed = true;
      console.warn("Ground-label depth copy unavailable", e);
      return;
    }
  }
  if (!groundDepthTarget || groundDepthTarget.w !== w || groundDepthTarget.h !== h) {
    if (groundDepthTarget) {
      gl.deleteTexture(groundDepthTarget.color);
      gl.deleteTexture(groundDepthTarget.depth);
      gl.deleteFramebuffer(groundDepthTarget.fb);
      groundDepthTarget = null;
    }
    const fb = gl.createFramebuffer(), color = gl.createTexture(), depth = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.activeTexture(gl.TEXTURE0);
    for (const [ tex, format, type, attachment ] of [ [ color, gl.RGBA, gl.UNSIGNED_BYTE, gl.COLOR_ATTACHMENT0 ], [ depth, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_ATTACHMENT ] ]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, tex, 0);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteTexture(color);
      gl.deleteTexture(depth);
      gl.deleteFramebuffer(fb);
      groundDepthFailed = true;
      return;
    }
    groundDepthTarget = {
      fb: fb,
      color: color,
      depth: depth,
      w: w,
      h: h
    };
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, groundDepthTarget.fb);
  groundDepthReady = true;
}

function finishGroundDepth(w, h) {
  if (!groundDepthReady) return;
  const t = groundDepthTarget, c = groundDepthCopy;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  const old = gl.getParameter(gl.DEPTH_FUNC);
  gl.depthFunc(gl.ALWAYS);
  gl.useProgram(c.pr);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t.color);
  gl.uniform1i(c.u.cloudColor, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, t.depth);
  gl.uniform1i(c.u.cloudDepth, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  bindAttrs(c, [ [ "a", 2, 0 ] ], 8);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  unbindAttrs(c);
  gl.depthFunc(old);
  gl.activeTexture(gl.TEXTURE0);
  gl.useProgram(prog);
}

const groundDepthGLSL = groundDepthSupported ? "uniform sampler2D groundSceneDepth;uniform float groundDepthEnabled;uniform float groundLogFar;bool groundSample(vec4 v,vec2 offset,float depth){vec4 q=proj*(v+vec4(offset,0.,0.));vec2 uv=q.xy/q.w*.5+.5;if(q.w<=0.||uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return false;return texture2D(groundSceneDepth,uv).r>=depth;}bool groundVisible(vec4 v,float actualSize,float halfWidth){float bias=clamp(-v.z*.00015,.15,3.);float depth=log2(max(1.,1.-v.z-bias))/groundLogFar;float x=halfWidth*actualSize*.85;float y=actualSize;return groundSample(v,vec2(0.),depth)||groundSample(v,vec2(0.,.32*y),depth)||groundSample(v,vec2(0.,.99*y),depth)||groundSample(v,vec2(-x,.99*y),depth)||groundSample(v,vec2(x,.99*y),depth)||groundSample(v,vec2(-x,.32*y),depth)||groundSample(v,vec2(x,.32*y),depth);}" : "";

const labelVS = "precision " + precision + " float;attribute vec3 center;attribute vec4 bounds;attribute vec2 uvRange;attribute float secondary;attribute vec2 corner;attribute float owners;attribute vec3 tangent;uniform float tierOpacity[8];uniform float tierRange[8];uniform mat4 rot;uniform mat4 proj;uniform vec3 playerRel;uniform vec3 tileRel;uniform float size;uniform float pixelScale;uniform float maxPixels;uniform float fadeRange;uniform float groundPass;varying vec2 texUV;varying float dist;varying float readable;varying float shade;" + groundDepthGLSL + "void main(){float isGround=step(1.5,mod(secondary,4.));shade=mod(secondary,2.)>.5?.72:1.;vec3 p=center+tileRel;vec4 v=rot*vec4(p,1.);dist=length(p-playerRel);readable=smoothstep(4.,9.,size*pixelScale/max(.16,-v.z));float y=(corner.y+1.)*.5;texUV=vec2(mix(uvRange.x,uvRange.y,corner.x),1.-y);float coverage=0.;if(owners>.5){for(int j=0;j<8;j++){float bit=mod(floor(owners/exp2(float(j))),2.);if(bit>.5){float fade=1.-smoothstep(.35,1.,dist/max(.001,tierRange[j]));coverage=max(coverage,smoothstep(.003,.04,tierOpacity[j]*fade));}}}readable*=1.-coverage;if(abs(isGround-groundPass)>.5||dist>=fadeRange||v.z>-.12||readable<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}float actualSize=min(size,maxPixels*max(.12,-v.z)/pixelScale);" + (groundDepthSupported ? "if(isGround>.5&&groundDepthEnabled>.5&&!groundVisible(v,actualSize,floor(secondary/4.)/16.)){gl_Position=vec4(2.,2.,2.,1.);return;}" : "") + "vec2 along=vec2(1.,0.);if(dot(tangent,tangent)>.5){vec3 d=(rot*vec4(tangent,0.)).xyz;vec2 projected=d.xy-v.xy*d.z/min(-.12,v.z);float len=length(projected);if(len<.025){gl_Position=vec4(2.,2.,2.,1.);return;}along=projected/len;if(along.x<0.)along=-along;}vec2 above=vec2(-along.y,along.x);v.xy+=(along*mix(bounds.x,bounds.y,corner.x)+above*mix(bounds.z,bounds.w,y))*actualSize;gl_Position=proj*v;}";

const labelFS = "precision " + precision + " float;uniform sampler2D atlas;uniform vec3 color;uniform float fadeRange;uniform float nearRange;uniform float opacity;varying vec2 texUV;varying float dist;varying float readable;varying float shade;void main(){vec4 tex=texture2D(atlas,texUV);float a=tex.a*opacity*readable*(1.-smoothstep(0.,1.,clamp((dist-nearRange)/max(.001,fadeRange-nearRange),0.,1.)));if(a<.003)discard;gl_FragColor=vec4(color*tex.r*shade,a);}";

function locations(pr, attributes, uniforms) {
  let a = {}, u = {
    logFar: gl.getUniformLocation(pr, "logFar")
  };
  for (let n of attributes) a[n] = gl.getAttribLocation(pr, n);
  for (let n of uniforms) u[n] = gl.getUniformLocation(pr, n);
  return {
    pr: pr,
    a: a,
    u: u
  };
}

const gp = locations(makeProgram(gridVS, gridFS), [ "a", "b", "corner", "priority" ], [ "rot", "proj", "viewport", "thickness", "minPixel", "maxPixel", "fadeRange", "nearRange", "opacity", "playerRel", "tileRel", "higher", "higherExtra", "color" ]);

const lp = locations(makeProgram(labelVS, labelFS), [ "center", "bounds", "uvRange", "secondary", "corner", "owners", "tangent" ], [ "tierOpacity[0]", "tierRange[0]", "rot", "proj", "playerRel", "tileRel", "size", "pixelScale", "maxPixels", "fadeRange", "nearRange", "opacity", "atlas", "color", "groundPass", "groundSceneDepth", "groundDepthEnabled", "groundLogFar" ]);

const glyphs = "0123456789, m-k.+()";

const atlasCanvas = document.createElement("canvas");

atlasCanvas.width = 2048;

atlasCanvas.height = 64;

const ctx = atlasCanvas.getContext("2d");

ctx.clearRect(0, 0, 2048, 64);

ctx.font = "bold 43px sans-serif";

ctx.textAlign = "center";

ctx.textBaseline = "middle";

ctx.lineWidth = 5;

ctx.strokeStyle = "black";

ctx.fillStyle = "white";

for (let i = 0; i < glyphs.length; i++) {
  ctx.strokeText(glyphs[i], i * 64 + 32, 34);
  ctx.fillText(glyphs[i], i * 64 + 32, 34);
}
// Use the actual font advance for each glyph, including punctuation and spaces.
// The texture cells are only storage; they do not determine character spacing.

const glyphAdvances = Array.from(glyphs, ch => ctx.measureText(ch).width);

function gridTextLayout(str) {
  let width = ctx.measureText(str).width, out = [];
  for (let j = 0; j < str.length; j++) {
    let ch = glyphs.indexOf(str[j]);
    if (ch < 0 || str[j] === " ") continue;
    let advance = glyphAdvances[ch], end = ctx.measureText(str.slice(0, j + 1)).width, center = (end - advance * .5 - width * .5) / 64;
    out.push({
      left: center - 31.5 / 64,
      right: center + 31.5 / 64,
      uv0: (ch * 64 + .5) / 2048,
      uv1: (ch * 64 + 63.5) / 2048
    });
  }
  return out;
}

const labelAtlas = gl.createTexture();

gl.bindTexture(gl.TEXTURE_2D, labelAtlas);

gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);

gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

const createGridBuffers = () => gridSizes.map(() => ({
  line: gl.createBuffer(),
  label: gl.createBuffer(),
  ownerBuffer: gl.createBuffer(),
  key: "",
  count: 0,
  labelCount: 0,
  labelGroups: [],
  labelKeys: new Set(),
  labelRevision: 0,
  ownerStamp: "",
  origin: [ 0, 0, 0 ]
}));

const gridBuffers = createGridBuffers(), groundGridBuffers = createGridBuffers(), zoomAirBuffers = createGridBuffers(), zoomGroundBuffers = createGridBuffers(), allGridBuffers = [ ...gridBuffers, ...groundGridBuffers, ...zoomAirBuffers, ...zoomGroundBuffers ], corners = [ [ 0, -1 ], [ 1, -1 ], [ 0, 1 ], [ 0, 1 ], [ 1, -1 ], [ 1, 1 ] ];

const gridInstancing = gl.getExtension("ANGLE_instanced_arrays"), gridCornerBuffer = gl.createBuffer();

gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);

gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners.flat()), gl.STATIC_DRAW);

function gridStride(range) {
  return range > 36 ? 10 : range > 24 ? 5 : range > 12 ? 2 : 1;
}

function gridLabelRadiusCells(stride, ground) {
  return (ground ? 4 : 3) * stride;
}

function gridLabelsVisible(i) {
  if (!cfg.labels) return false;
  if (gridSmart) return gridSmart.air[i].label > .02 || gridSmart.ground[i].label > .02;
  return smartGridOn() || cfg.gridLabels[i];
}

function gridLabelHeight(alt, surface) {
  if (alt === 0) return surface <= .02 ? .15 : null;
  return alt < surface ? null : alt;
}

function gridLabelKey(x, z, alt, ground) {
  return (ground ? "g:" : "v:") + x + "," + z + (ground ? "" : "," + alt);
}

function labelOwnerMask(key, i, buffers = gridBuffers) {
  let mask = 0;
  for (let j = i + 1; j < buffers.length; j++) if (buffers[j].labelKeys.has(key)) mask += 2 ** j;
  return mask;
}

function syncLabelOwners(buffers = gridBuffers) {
  for (let i = 0; i < buffers.length; i++) {
    let g = buffers[i];
    if (!g.labelCount) continue;
    let stamp = buffers.slice(i).map(b => b.labelRevision).join(",");
    if (stamp === g.ownerStamp) continue;
    g.ownerStamp = stamp;
    let masks = new Float32Array(g.labelCount);
    for (let group of g.labelGroups) masks.fill(labelOwnerMask(group.key, i, buffers), group.start, group.end);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.ownerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, masks, gl.DYNAMIC_DRAW);
  }
}

function formatGroundLabel(surface) {
  return formatDistance(Math.max(0, Math.round(surface)));
}
function relativeGridText(delta) {
  let metres = Math.round(delta) || 0;
  return "(" + (metres > 0 ? "+" : "") + formatDistance(metres) + ")";
}

function gridAltitudeText(alt, ground = false) {
  return {
    height: ground ? formatGroundLabel(alt) : formatDistance(alt),
    relative: relativeGridText(alt - spawnOrigin.y)
  };
}

// Query the exact radial intersection with the currently rendered ground triangle.
function gridSurfaceMesh(dir, fallbackSpacing=0){
  const q=cubeUV(dir),R=radius();
  let n=roots[q.face];
  if(!n)return {height:terrainDir(dir,fallbackSpacing),spacing:Math.max(1,fallbackSpacing)};
  while(splitKeys.has(n.key)){
    const cs=children(n);
    if(!cs.every(c=>chunks.has(c.key)))break;
    const child=cs.find(c=>containsUV(c,q));if(!child)break;n=child;
  }
  const mesh=chunks.get(n.key),positions=mesh?.gridGroundPositions;
  if(!positions)return {height:terrainDir(dir,fallbackSpacing),spacing:Math.max(1,fallbackSpacing)};
  const steps=mesh.steps,w=steps+1,fx=clamp((q.u-n.u)/n.span*steps,0,steps-1e-8),fy=clamp((q.v-n.v)/n.span*steps,0,steps-1e-8),i=Math.floor(fx),j=Math.floor(fy),k=j*w+i;
  const ids=fx-i+fy-j<=1?[k,k+1,k+w]:[k+w+1,k+w,k+1];
  const get=id=>[positions[id*3],positions[id*3+1],positions[id*3+2]];
  const a=get(ids[0]),b=get(ids[1]),c=get(ids[2]),normal=cross(sub(b,a),sub(c,a)),den=dot(normal,dir);
  const height=Math.abs(den)>1e-15?dot(normal,add(a,mesh.origin))/den-R:terrainDir(dir,fallbackSpacing);
  return {height:Number.isFinite(height)?height:terrainDir(dir,fallbackSpacing),spacing:Math.max(.05,R*n.span/steps)};
}
function buildGrid(i, p, g = gridBuffers[i], groundOnly = false, requested = gridRange(i, p.speed || 0), remote = false) {
  let step = gridSizes[i], range = gridGeometryRange(i, p.speed || 0, g, requested), R = radius(), angular = step / R, stride = gridStride(range), anchor = Math.max(range <= 4 ? 2 : 4, stride), ix = angular >= .1 ? 0 : Math.round(p.x / step / anchor) * anchor, iy = groundOnly ? 0 : Math.round(p.y / step / anchor) * anchor, iz = angular >= .1 ? 0 : Math.round(p.z / step / anchor) * anchor, key = [ R, ix, iy, iz, range, groundOnly, remote, gridLabelsVisible(i), cfg.gridRelativeLabels, cfg.gridGroundLabels, cfg.gridGroundLabelEnabled[i], cfg.gridSurfaceLines, spawnOrigin.y, updateWorldKey() ].join(",");
  const refreshSurface=groundOnly && g.surfaceRevision!==terrainGridRevision && performance.now()-(g.surfaceUpdated||0)>500;
  if (g.key === key && !refreshSurface) return g;
  if(groundOnly){g.surfaceRevision=terrainGridRevision;g.surfaceUpdated=performance.now();}
  g.key = key;
  g.geometryRange = range;
  g.anchor = [ ix, iy, iz ];
  g.origin = world([ ix * step, iy * step, iz * step ]);
  let v = [], labels = [], layers = [];
  g.labelGroups = [];
  g.labelKeys = new Set();
  g.labelRevision++;
  if (angular > Math.PI / 2) {
    g.count = 0;
    g.labelCount = 0;
    return g;
  }
  function point(x, y, z) {
    return sub(world([ (ix + x) * step, (iy + y) * step, (iz + z) * step ]), g.origin);
  }
  function emit(A, B, pr) {
    if (gridInstancing) v.push(...A, ...B, pr); else for (let c of corners) v.push(...A, ...B, ...c, pr);
  }
  function priority(a, b) {
    for (let j = gridSizes.length - 1; j > i; j--) {
      let q = gridSizes[j] / step;
      if (a % q === 0 && b % q === 0) return j;
    }
    return 0;
  }
  function layer(sp, r, inner) {
    let lon = Math.min(r, Math.max(1, Math.floor(Math.PI / angular))), lat = Math.min(r, Math.max(1, Math.floor(Math.PI / 2 / angular))), xs = [], zs = [], ys = [];
    for (let x = Math.ceil(-lon / sp) * sp; x <= lon; x += sp) xs.push(x);
    for (let z = Math.ceil(-lat / sp) * sp; z <= lat; z += sp) zs.push(z);
    for (let y = Math.ceil(Math.max(-r, -iy) / sp) * sp; y <= r; y += sp) ys.push(y);
    if (!xs.length || !zs.length || !ys.length) return;
    let xl = xs[0], xh = xs.at(-1), zl = zs[0], zh = zs.at(-1), yl = ys[0], yh = ys.at(-1);
    if (gridLabelsVisible(i) || groundOnly && cfg.gridSurfaceLines) layers.push({
      sp: sp,
      inner: inner,
      xs: xs,
      zs: zs,
      ys: ys,
      yl: yl,
      yh: yh
    });
    if (groundOnly) return;
    function radialLine(x, z, a, b) {
      if (b > a) emit(point(x, a, z), point(x, b, z), priority(ix + x, iz + z));
    }
    function arc(x, y, z, a, b, axis, pr) {
      if (b <= a) return;
      // Keep chords short enough (about 0.11°) to hug the planet's curve, so
      // long lines sit on the same shell as the cell frames instead of
      // cutting hundreds of metres beneath it.
      let n = Math.max(1, Math.min(256, Math.ceil((b - a) * angular / .002)));
      for (let j = 0; j < n; j++) {
        let q = mix(a, b, j / n), w = mix(a, b, (j + 1) / n);
        emit(axis === 0 ? point(q, y, z) : point(x, y, q), axis === 0 ? point(w, y, z) : point(x, y, w), pr);
      }
    }
    for (let x of xs) for (let z of zs) {
      if (inner && Math.abs(x) <= inner && Math.abs(z) <= inner) {
        radialLine(x, z, yl, Math.min(-inner, yh));
        radialLine(x, z, Math.max(inner, yl), yh);
      } else radialLine(x, z, yl, yh);
    }
    for (let y of ys) {
      for (let z of zs) {
        let pr = priority(iy + y, iz + z);
        if (inner && Math.abs(y) <= inner && Math.abs(z) <= inner) {
          arc(0, y, z, xl, Math.min(-inner, xh), 0, pr);
          arc(0, y, z, Math.max(inner, xl), xh, 0, pr);
        } else arc(0, y, z, xl, xh, 0, pr);
      }
      for (let x of xs) {
        let pr = priority(ix + x, iy + y);
        if (inner && Math.abs(y) <= inner && Math.abs(x) <= inner) {
          arc(x, y, 0, zl, Math.min(-inner, zh), 1, pr);
          arc(x, y, 0, Math.max(inner, zl), zh, 1, pr);
        } else arc(x, y, 0, zl, zh, 1, pr);
      }
    }
  }
  let outer = Math.ceil((range + anchor + 1) / stride) * stride, inner = stride > 1 ? stride : 0;
  if (inner) layer(1, inner, 0);
  layer(stride, outer, inner);
  // Continuous terrain-projected lines use the same geometry, width and opacity.
  g.surfaceSegments = 0;
  const surfaceSamples = new Map();
  if (groundOnly && cfg.gridSurfaceLines && !gridPaintAvailable) {
    let edges = new Set(), samples = surfaceSamples;
    function surfaceSample(x, z) {
      let key = x + "," + z, s = samples.get(key);
      if (!s) {
        let up = radial(x * step, z * step);
        s = {
          up: up,
          ...gridSurfaceMesh(up, Math.max(0, step / 16))
        };
        samples.set(key, s);
      }
      return s;
    }
    function surfaceEdge(x, z, xx, zz, sp, yl, yh) {
      let k = x + "," + z + ":" + xx + "," + zz;
      if (edges.has(k)) return;
      edges.add(k);
      let minAlt = (iy + yl) * step, maxAlt = (iy + yh) * step, length = Math.hypot(xx - x, zz - z) * step;
      // No possible intersection when the whole layer is above the terrain.
      // Ground projection does not use the airborne altitude window.
      const pr=x===xx?priority(ix+x,0):priority(iz+z,0);
      const sample=t=>{
        const q=surfaceSample(ix+mix(x,xx,t),iz+mix(z,zz,t));
        const lift=Math.max(.08,Math.min(2,q.spacing*.001));
        return {pos:sub(mul(q.up,R+q.height+lift),g.origin),spacing:q.spacing};
      };
      const budget=smartGridOn()?(mobile?Math.min(9000,gridDetailPreset().budget):gridDetailPreset().budget):mobile?9000:22000;
      function refine(a,A,b,B,depth){
        const mid=(a+b)*.5,M=sample(mid),span=Math.hypot(...sub(B.pos,A.pos));
        const error=Math.hypot(...sub(M.pos,mul(add(A.pos,B.pos),.5)));
        const spacing=Math.min(A.spacing,B.spacing,M.spacing);
        if(depth<8 && g.surfaceSegments<budget && (span>Math.max(.3,spacing*.65) || error>Math.max(.045,spacing*.002))){
          refine(a,A,mid,M,depth+1);refine(mid,M,b,B,depth+1);
        }else{emit(A.pos,M.pos,pr);emit(M.pos,B.pos,pr);g.surfaceSegments+=2;}
      }
      const pieces=Math.max(1,Math.min(32,Math.ceil(length/R/.018)));
      let A=sample(0);
      for(let j=0;j<pieces;j++){const B=sample((j+1)/pieces);refine(j/pieces,A,(j+1)/pieces,B,0);A=B;}
    }
    for (let {
      sp,
      inner,
      xs,
      zs,
      yl,
      yh
    } of layers) {
      let lx = xs.filter(x => Math.abs(x) <= Math.min(outer, Math.max(12 * sp, Math.ceil((range + anchor + 1) / sp) * sp))), lz = zs.filter(z => Math.abs(z) <= Math.min(outer, Math.max(12 * sp, Math.ceil((range + anchor + 1) / sp) * sp)));
      for (let x of lx) for (let n = 1; n < lz.length; n++) {
        let z = lz[n - 1], zz = lz[n];
        if (inner && Math.abs(x) <= inner && Math.abs(z) < inner && Math.abs(zz) <= inner) continue;
        surfaceEdge(x, z, x, zz, sp, yl, yh);
      }
      for (let z of lz) for (let n = 1; n < lx.length; n++) {
        let x = lx[n - 1], xx = lx[n];
        if (inner && Math.abs(z) <= inner && Math.abs(x) < inner && Math.abs(xx) <= inner) continue;
        surfaceEdge(x, z, xx, z, sp, yl, yh);
      }
    }
  }
  if (gridLabelsVisible(i) && (!groundOnly || cfg.gridGroundLabels && gridGroundLabelTierEnabled(i))) {
    let layouts = new Map(), columns = new Map();
    for (let {
      sp,
      inner,
      xs,
      zs,
      ys,
      yl,
      yh
    } of layers) for (let x of xs) for (let z of zs) {
      const labelExtent = gridLabelRadiusCells(sp, groundOnly) + Math.ceil(anchor / 2) + sp;
      if (Math.abs(x) > labelExtent || Math.abs(z) > labelExtent) continue;
      let colKey = x + "," + z, col = columns.get(colKey);
      if (!col) {
        let xx = (ix + x) * step, zz = (iz + z) * step, B = basis(xx, zz);
        col = {
          xx: xx,
          zz: zz,
          B: B,
          surface: groundOnly ? gridSurfaceMesh(B[1],step/16).height : terrainDir(B[1]),
          levels: new Set(),
          ground: false
        };
        columns.set(colKey, col);
      }
      let sy = col.surface / step - iy, split = inner && Math.abs(x) <= inner && Math.abs(z) <= inner;
      if (groundOnly && (!split || Math.abs(x) >= inner || Math.abs(z) >= inner)) col.ground = true;
      if (groundOnly) continue;
      for (let y of ys) {
        if (Math.abs(y) > labelExtent || y <= yl || y >= yh || x === xs[0] || x === xs.at(-1) || z === zs[0] || z === zs.at(-1) || split && Math.abs(y) <= inner) continue;
        col.levels.add((iy + y) * step);
      }
    }
    function textLayout(str) {
      let l = layouts.get(str);
      if (!l) {
        l = gridTextLayout(str);
        layouts.set(str, l);
      }
      return l;
    }
    // One camera-facing pair per vertex. Instancing stores a single record
    // per glyph, with the six quad vertices supplied by the shared corner buffer.
    const labelFloats = gridInstancing ? 13 : 15;
    function emitLabel(c, str, scale, baseline, secondary, ground = false, halfWidth = 0, tangent = [0,0,0]) {
      for (let {
        left,
        right,
        uv0,
        uv1
      } of textLayout(str)) {
        let record = [ ...c, left * scale, right * scale, baseline - .5 * scale, baseline + .5 * scale, uv0, uv1, secondary + (ground ? 2 + 4 * Math.ceil(halfWidth * 16) : 0), ...tangent ];
        if (gridInstancing) labels.push(...record); else for (let q of corners) labels.push(...record, ...q);
      }
    }
    function labelAt(col, h, alt, ground = false) {
      let {
        xx,
        zz,
        B
      } = col, c = sub(mul(B[1], R + h), g.origin);
      if (!groundOnly && Math.hypot(...c) > (range + anchor + 1) * step * 2.2) return;
      let key = gridLabelKey(xx, zz, alt, ground), start = labels.length / labelFloats, coords = gridAltitudeText(alt, ground);
      // Airborne: the vertex is exactly in the gap between absolute and
      // relative text. Ground contact: keep both rows above the terrain so
      // the relative row cannot be buried, with a small visible stub beneath.
      let mainY = ground ? cfg.gridRelativeLabels ? .99 : .62 : .58, relativeY = ground ? .31 : -.33;
      const halfWidth = ground ? Math.max(ctx.measureText(coords.height).width, cfg.gridRelativeLabels ? ctx.measureText(coords.relative).width * .5 : 0) / 128 : 0;
      emitLabel(c, coords.height, 1, mainY, 0, ground, halfWidth);
      if (cfg.gridRelativeLabels) emitLabel(c, coords.relative, .5, relativeY, 1, ground, halfWidth);
      if (labels.length / labelFloats > start) {
        g.labelKeys.add(key);
        g.labelGroups.push({
          key: key,
          start: start,
          end: labels.length / labelFloats,
          ground: ground,
          alt: alt,
          xx: xx,
          zz: zz,
          coords: coords
        });
      }
    }
    for (let col of columns.values()) {
      let surface = col.surface, groundMetres = Math.round(surface), ground = groundOnly && cfg.gridGroundLabels && gridGroundLabelTierEnabled(i) && col.ground;
      if (ground) labelAt(col, surface + .06, groundMetres, true);
      for (let alt of col.levels) {
        if (alt < surface || alt === 0 && surface > .02 || ground && Math.abs(alt - surface) < .5) continue;
        if (alt === 0) continue;
        labelAt(col, alt, alt);
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.line);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
  g.count = gridInstancing ? v.length / 7 * 6 : v.length / 9;
  gl.bindBuffer(gl.ARRAY_BUFFER, g.label);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(labels), gl.DYNAMIC_DRAW);
  g.labelCount = labels.length / (gridInstancing ? 13 : 15);
  g.stride = stride;
  return g;
}

function bindAttrs(l, defs, stride) {
  for (let [ name, size, offset ] of defs) {
    let n = l.a[name];
    gl.enableVertexAttribArray(n);
    gl.vertexAttribPointer(n, size, gl.FLOAT, false, stride, offset);
  }
}

function unbindAttrs(l) {
  for (let n of Object.values(l.a)) gl.disableVertexAttribArray(n);
}

// Nested cube grid. Every rank (1 m ... 10,000 km) draws the cell you are in
// ("cell 0") plus rings of neighbouring cells out to a chosen radius, each
// ring fainter by a set factor, never spilling outside the next rank's cell 0.
// Lines are thin beams (about 1/2500 of the cell) held to a chosen screen
// width. Cell 0 follows your feet on the ground and your head in flight.
// A rank fades automatically once its cells stream past too fast to read.
const NEST_FULL_RATE = 3, NEST_GONE_RATE = 12;

function lengthText(m) {
  return m < 1e3 ? Math.round(m) + " m" : (m / 1e3).toLocaleString("en-CA", { maximumFractionDigits: 3, useGrouping: false }) + " km";
}

function rankSpeedFade(i, speed) {
  const rate = Math.max(0, speed || 0) / gridSizes[i];
  return rate <= NEST_FULL_RATE ? 1 : 1 - smooth(Math.log(rate / NEST_FULL_RATE) / Math.log(NEST_GONE_RATE / NEST_FULL_RATE));
}

function rankEnabled(i) {
  return cfg.grid && !!cfg.gridRankEnabled[i] && gridSizes[i] / radius() <= Math.PI / 2;
}

function gridAnchor(p) {
  if (p.grounded) return [ p.x, Math.max(0, p.y), p.z ];
  const B = basis(p.x, p.z), head = add(world([ p.x, p.y, p.z ]), global(mul(bodyFrame(p).u, .3), B)), c = chart(head);
  return [ c[0], Math.max(0, c[1]), c[2] ];
}

function rankBlock(i, a) {
  const step = gridSizes[i], r = clamp(Math.round(cfg.gridRankRadius[i]), 0, 9), c = a.map(v => Math.floor(v / step)), lo = c.map(v => v - r), hi = c.map(v => v + r);
  if (i + 1 < gridSizes.length) {
    const parent = a.map(v => Math.floor(v / gridSizes[i + 1]) * 10);
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.max(lo[k], parent[k]);
      hi[k] = Math.min(hi[k], parent[k] + 9);
    }
  }
  const zMax = Math.floor(Math.PI / 2 * radius() / step);
  lo[1] = Math.max(lo[1], 0);
  lo[2] = Math.max(lo[2], -zMax - 1);
  hi[2] = Math.min(hi[2], zMax);
  return { step: step, c: c, lo: lo, hi: hi };
}

// Per-frame rank state: null when a rank is off or fully faded.
function computeNest(p) {
  if (!p || !cfg.grid) return null;
  const a = gridAnchor(p);
  return gridSizes.map((_, i) => {
    if (!rankEnabled(i)) return null;
    const fade = rankSpeedFade(i, p.speed), base = cfg.gridRankAlpha[i] * fade;
    if (base < .005) return null;
    return { block: rankBlock(i, a), base: base, keep: 1 - cfg.gridRankFalloff[i], fade: fade };
  });
}

function nestReach(nest) {
  let top = 0;
  if (nest) nest.forEach((n, i) => {
    if (n) top = Math.max(top, (n.block.hi[1] + 1) * gridSizes[i]);
  });
  return top;
}

const nestVS = "precision " + precision + " float;attribute vec3 a;attribute vec3 b;attribute vec2 corner;attribute float ring;attribute vec2 span;uniform mat4 rot;uniform mat4 proj;uniform vec2 viewport;uniform float thickness;uniform float minPixel;uniform float maxPixel;uniform vec3 tileRel;uniform float base;uniform float keep;varying float alpha;varying float edgeT;void main(){float ta=span.x,tb=span.y;vec3 A=a+tileRel,B=b+tileRel;vec4 va=rot*vec4(A,1.),vb=rot*vec4(B,1.);float nearZ=-.16;alpha=ring<.5?base:base*pow(max(keep,.0001),ring);if(alpha<.002||(va.z>nearZ&&vb.z>nearZ)){gl_Position=vec4(2.,2.,2.,1.);alpha=0.;return;}if(va.z>nearZ){float t=(nearZ-va.z)/(vb.z-va.z);va=mix(va,vb,t);ta=mix(span.x,span.y,t);}if(vb.z>nearZ){float t=(nearZ-vb.z)/(va.z-vb.z);vb=mix(vb,va,t);tb=mix(span.y,span.x,t);}edgeT=mix(ta,tb,corner.x);vec4 ca=proj*va,cb=proj*vb;vec2 delta=(cb.xy/cb.w-ca.xy/ca.w)*viewport;float len=length(delta);vec2 n=len>.0001?vec2(-delta.y,delta.x)/len:vec2(0.,1.);vec4 c=mix(ca,cb,corner.x);float px=max(minPixel,thickness*proj[1][1]*viewport.y/(2.*c.w));if(maxPixel>0.)px=min(px,maxPixel);c.xy+=n*corner.y*px/viewport*c.w;gl_Position=c;}";

// Opacity runs from the corner value at both ends of an edge to "mid" times
// that value at its midpoint, as an even gradient.
const nestFS = "precision " + precision + " float;uniform vec3 color;uniform float mid;varying float alpha;varying float edgeT;void main(){float a=alpha*(1.-(1.-mid)*(1.-abs(2.*edgeT-1.)));if(a<.002)discard;gl_FragColor=vec4(color,a);}";

const np = locations(makeProgram(nestVS, nestFS), [ "a", "b", "corner", "ring", "span" ], [ "rot", "proj", "viewport", "thickness", "minPixel", "maxPixel", "tileRel", "base", "keep", "color", "mid" ]);

const nestBuffers = gridSizes.map(() => ({
  line: gl.createBuffer(),
  label: gl.createBuffer(),
  owners: gl.createBuffer(),
  key: "",
  labelKey: "",
  count: 0,
  labelCount: 0,
  origin: [ 0, 0, 0 ]
}));

function buildNest(i, n) {
  const g = nestBuffers[i], R = radius(), { step, c, lo, hi } = n.block, key = [ R, ...c, ...lo, ...hi, updateWorldKey() ].join(",");
  if (g.key === key) return g;
  g.key = key;
  g.labelKey = "";
  const latMax = Math.PI / 2 * R, zc = z => clamp(z * step, -latMax, latMax);
  g.origin = world([ (c[0] + .5) * step, c[1] * step, zc(c[2] + .5) ]);
  const v = [], P = (x, y, z) => sub(world([ x * step, y * step, zc(z) ]), g.origin);
  const ring = (x, y, z) => x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || z < lo[2] || z > hi[2] ? Infinity : Math.max(Math.abs(x - c[0]), Math.abs(y - c[1]), Math.abs(z - c[2]));
  const emit = (A, B, rg, t0 = 0, t1 = 1) => {
    if (gridInstancing) v.push(...A, ...B, rg, t0, t1); else for (const k of corners) v.push(...A, ...B, ...k, rg, t0, t1);
  };
  // Each edge is shared by four cells; it takes the strongest (lowest) ring among them.
  const seg = Math.max(1, Math.min(256, Math.ceil(step / R / .002)));
  for (let Y = lo[1]; Y <= hi[1] + 1; Y++) {
    for (let Z = lo[2]; Z <= hi[2] + 1; Z++) for (let x = lo[0]; x <= hi[0]; x++) {
      const rg = Math.min(ring(x, Y - 1, Z - 1), ring(x, Y, Z - 1), ring(x, Y - 1, Z), ring(x, Y, Z));
      if (rg < Infinity) for (let k = 0; k < seg; k++) emit(P(x + k / seg, Y, Z), P(x + (k + 1) / seg, Y, Z), rg, k / seg, (k + 1) / seg);
    }
    for (let X = lo[0]; X <= hi[0] + 1; X++) for (let z = lo[2]; z <= hi[2]; z++) {
      const rg = Math.min(ring(X - 1, Y - 1, z), ring(X, Y - 1, z), ring(X - 1, Y, z), ring(X, Y, z));
      if (rg < Infinity) for (let k = 0; k < seg; k++) emit(P(X, Y, z + k / seg), P(X, Y, z + (k + 1) / seg), rg, k / seg, (k + 1) / seg);
    }
  }
  for (let X = lo[0]; X <= hi[0] + 1; X++) for (let Z = lo[2]; Z <= hi[2] + 1; Z++) for (let y = lo[1]; y <= hi[1]; y++) {
    const rg = Math.min(ring(X - 1, y, Z - 1), ring(X, y, Z - 1), ring(X - 1, y, Z), ring(X, y, Z));
    if (rg < Infinity) emit(P(X, y, Z), P(X, y + 1, Z), rg);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.line);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
  g.count = gridInstancing ? v.length / 9 * 6 : v.length / 11;
  return g;
}

// Height labels: halfway up each of cell 0's four vertical edges, text starting
// just right of the line.
function buildNestLabels(i, n, g) {
  if (g.labelKey === g.key) return;
  g.labelKey = g.key;
  const R = radius(), { step, c } = n.block, latMax = Math.PI / 2 * R, str = lengthText(step), layout = gridTextLayout(str), shift = ctx.measureText(str).width / 128 + .3, out = [];
  for (const dx of [ 0, 1 ]) for (const dz of [ 0, 1 ]) {
    const centre = sub(world([ (c[0] + dx) * step, (c[1] + .5) * step, clamp((c[2] + dz) * step, -latMax, latMax) ]), g.origin);
    for (const { left, right, uv0, uv1 } of layout) {
      const record = [ ...centre, left + shift, right + shift, -.5, .5, uv0, uv1, 0, 0, 0, 0 ];
      if (gridInstancing) out.push(...record); else for (const q of corners) out.push(...record, ...q);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.label);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
  g.labelCount = out.length / (gridInstancing ? 13 : 15);
  gl.bindBuffer(gl.ARRAY_BUFFER, g.owners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.labelCount), gl.DYNAMIC_DRAW);
}

function drawNest(nest, p, eye, rot, proj, w, h) {
  if (!nest || !nest.some(n => n)) return;
  const dpr = w / Math.max(1, canvas.clientWidth);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.useProgram(np.pr);
  if (logDepth) gl.uniform1f(np.u.logFar, depthFactor);
  gl.uniformMatrix4fv(np.u.rot, false, rot);
  gl.uniformMatrix4fv(np.u.proj, false, proj);
  gl.uniform2f(np.u.viewport, w, h);
  // Fine ranks first, so a coarser rank's colour wins where borders coincide.
  for (let i = 0; i < gridSizes.length; i++) {
    const n = nest[i];
    if (!n) continue;
    const g = buildNest(i, n);
    if (!g.count) continue;
    gl.uniform1f(np.u.thickness, gridSizes[i] / 2500);
    gl.uniform1f(np.u.minPixel, cfg.gridRankWidth[i] * dpr);
    gl.uniform1f(np.u.maxPixel, cfg.gridRankWidth[i] * 2 * dpr);
    gl.uniform3fv(np.u.tileRel, sub(g.origin, eye));
    gl.uniform1f(np.u.base, n.base);
    gl.uniform1f(np.u.keep, n.keep);
    gl.uniform3fv(np.u.color, gridColor(i));
    gl.uniform1f(np.u.mid, cfg.gridRankMid[i]);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.line);
    if (gridInstancing) {
      const attrs = [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "ring", 1, 24 ], [ "span", 2, 28 ] ];
      bindAttrs(np, attrs, 36);
      for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(np.a[name], 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);
      bindAttrs(np, [ [ "corner", 2, 0 ] ], 8);
      gridInstancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, g.count / 6);
      for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(np.a[name], 0);
    } else {
      bindAttrs(np, [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "corner", 2, 24 ], [ "ring", 1, 32 ], [ "span", 2, 36 ] ], 44);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }
    unbindAttrs(np);
  }
  if (cfg.labels) {
    gl.useProgram(lp.pr);
    if (logDepth) gl.uniform1f(lp.u.logFar, depthFactor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, labelAtlas);
    gl.uniform1i(lp.u.atlas, 0);
    if (groundDepthSupported) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, labelAtlas);
      gl.uniform1i(lp.u.groundSceneDepth, 2);
      gl.uniform1f(lp.u.groundDepthEnabled, 0);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniformMatrix4fv(lp.u.rot, false, rot);
    gl.uniformMatrix4fv(lp.u.proj, false, proj);
    gl.uniform1f(lp.u.pixelScale, proj[5] * h * .5);
    gl.uniform1f(lp.u.maxPixels, cfg.labelMaxPixels * h / Math.max(1, canvas.clientHeight));
    gl.uniform1fv(lp.u["tierOpacity[0]"], new Float32Array(8));
    gl.uniform1fv(lp.u["tierRange[0]"], new Float32Array(8).fill(1));
    gl.uniform1f(lp.u.groundPass, 0);
    gl.uniform1f(lp.u.fadeRange, 1e15);
    gl.uniform1f(lp.u.nearRange, 1e14);
    gl.uniform3fv(lp.u.playerRel, sub(world([ p.x, p.y, p.z ]), eye));
    gl.depthFunc(gl.LEQUAL);
    for (let i = 0; i < gridSizes.length; i++) {
      const n = nest[i];
      if (!n || !cfg.gridRankLabels[i]) continue;
      const g = nestBuffers[i];
      buildNestLabels(i, n, g);
      if (!g.labelCount) continue;
      gl.uniform3fv(lp.u.tileRel, sub(g.origin, eye));
      gl.uniform1f(lp.u.size, gridSizes[i] * .12);
      gl.uniform1f(lp.u.opacity, clamp(n.base * cfg.labelOpacityMultiplier / Math.max(.001, cfg.gridRankAlpha[i]) * Math.max(.35, cfg.gridRankAlpha[i]), 0, 1));
      gl.uniform3fv(lp.u.color, gridColor(i));
      gl.bindBuffer(gl.ARRAY_BUFFER, g.label);
      const attrs = [ [ "center", 3, 0 ], [ "bounds", 4, 12 ], [ "uvRange", 2, 28 ], [ "secondary", 1, 36 ], [ "tangent", 3, 40 ] ];
      if (gridInstancing) {
        bindAttrs(lp, attrs, 52);
        for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(lp.a[name], 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.owners);
        bindAttrs(lp, [ [ "owners", 1, 0 ] ], 4);
        gridInstancing.vertexAttribDivisorANGLE(lp.a.owners, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);
        bindAttrs(lp, [ [ "corner", 2, 0 ] ], 8);
        gridInstancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, g.labelCount);
        for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(lp.a[name], 0);
        gridInstancing.vertexAttribDivisorANGLE(lp.a.owners, 0);
      } else {
        bindAttrs(lp, [ ...attrs, [ "corner", 2, 52 ] ], 60);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.owners);
        bindAttrs(lp, [ [ "owners", 1, 0 ] ], 4);
        gl.drawArrays(gl.TRIANGLES, 0, g.labelCount);
      }
      unbindAttrs(lp);
    }
  }
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.useProgram(prog);
}

let gridViewFocus = null, gridFocusStamp = -Infinity, gridFocusEye = null, gridFocusDir = null, gridFocusKey = "";

function gridRayGround(eye, dir) {
  const R = radius(), outer = R + Math.max(0, cfg.maxHeight) + 2, b = dot(eye, dir), r2 = dot(eye, eye), disc = b * b - r2 + outer * outer;
  if (disc < 0) return null;
  let lo = Math.max(.2, -b - Math.sqrt(disc)), hi = -b + Math.sqrt(disc);
  if (hi < lo) return null;
  const innerDisc = b * b - r2 + R * R;
  if (innerDisc >= 0) {
    let sea = -b - Math.sqrt(innerDisc);
    if (sea > lo) hi = Math.min(hi, sea + 2);
  }
  const clearance = t => {
    const q = add(eye, mul(dir, t)), len = Math.hypot(...q);
    return len - R - terrainDir(mul(q, 1 / Math.max(1, len)));
  };
  let previous = lo, prev = clearance(lo);
  if (prev <= 0) return add(eye, mul(dir, lo));
  for (let k = 1; k <= 32; k++) {
    const t = mix(lo, hi, k / 32), c = clearance(t);
    if (c <= 0 && prev > 0) {
      let a = previous, b = t;
      for (let j = 0; j < 9; j++) {
        const m = (a + b) * .5;
        if (clearance(m) > 0) a = m; else b = m;
      }
      return add(eye, mul(dir, (a + b) * .5));
    }
    previous = t;
    prev = c;
  }
  return null;
}

function gridFocus(eye, rot, p, zoom) {
  if (zoom < 1.03) {
    gridFocusEye = null;
    return null;
  }
  const now = performance.now(), dir = norm([ -rot[2], -rot[6], -rot[10] ]), key = updateWorldKey();
  if (!gridFocusEye || key !== gridFocusKey || now - gridFocusStamp > 200 && (Math.hypot(...sub(eye, gridFocusEye)) > 2 || dot(dir, gridFocusDir) < .99995) || now - gridFocusStamp > 800) {
    gridFocusStamp = now;
    gridFocusEye = eye.slice();
    gridFocusDir = dir;
    gridFocusKey = key;
    gridViewFocus = gridRayGround(eye, dir);
  }
  const hit = gridViewFocus, dist = hit ? Math.hypot(...sub(hit, eye)) : Math.max(50, Math.min(1e6, Math.max(2, p.speed) * 5 * zoom));
  return {
    hit: hit,
    dist: dist,
    dir: dir,
    sky: add(eye, mul(dir, hit ? Math.max(1, dist * .85) : dist))
  };
}

function drawGrid(p, eye, rot, proj, w, h, zoom = 1) {
  if (!cfg.grid || gridMasterOpacity() <= 0) return;
  const pr = sub(world([ p.x, p.y, p.z ]), eye), pixelScale = proj[5] * h * .5, cssScale = pixelScale / Math.max(1, h / Math.max(1, canvas.clientHeight)), focus = gridFocus(eye, rot, p, zoom), worldKey = updateWorldKey(), groundH = groundHeight(p.x, p.z), entries = [];
  let nearbyGroundMax = groundH, nearbyGroundMin = groundH;
  const terrainProbe = Math.min(100, Math.max(3, Math.abs(p.y - groundH) * .4));
  if (Math.abs(p.y - groundH) > 3) {
    for (const [ dx, dz ] of [ [ terrainProbe, 0 ], [ -terrainProbe, 0 ], [ 0, terrainProbe ], [ 0, -terrainProbe ] ]) {
      const q = chartMove(p.x, p.z, dx, dz), h = groundHeight(q[0], q[1]);
      nearbyGroundMax = Math.max(nearbyGroundMax, h);
      nearbyGroundMin = Math.min(nearbyGroundMin, h);
    }
  }
  const groundClearance = Math.max(0, p.y - nearbyGroundMax, nearbyGroundMin - p.y);
  let remoteBuilds = 0, groundBuilds = 0;
  function addEntry(i, buffers, center, ground, opacity, near, far, requested, remote = false) {
    if (opacity < .005 || !(far > 0) || !gridTierEnabled(i)) return;
    const g = buffers[i], step = gridSizes[i], q = {
      x: center.x,
      y: center.y,
      z: center.z,
      speed: p.speed
    };
    let rebuild = true;
    if (remote || ground) {
      const a = g.anchor, range = gridGeometryRange(i, p.speed, g, requested), stride = gridStride(range), anchor = Math.max(range <= 4 ? 2 : 4, stride), ix = step / radius() >= .1 ? 0 : Math.round(q.x / step / anchor) * anchor, iy = ground ? 0 : Math.round(q.y / step / anchor) * anchor, iz = step / radius() >= .1 ? 0 : Math.round(q.z / step / anchor) * anchor;
      if (!a || a[0] !== ix || a[1] !== iy || a[2] !== iz || g.geometryRange !== range || !g.key || !g.key.endsWith(worldKey) || (ground && g.surfaceRevision!==terrainGridRevision && performance.now()-(g.surfaceUpdated||0)>500)) {
        if (remote) {
          if (remoteBuilds >= 2) rebuild = false;
          else remoteBuilds++;
        } else {
          if (groundBuilds >= 1) rebuild = false;
          else groundBuilds++;
        }
      }
    }
    if (rebuild) buildGrid(i, q, g, ground, requested, remote);
    else if (!g.key || !g.key.endsWith(worldKey) || !g.anchor) return;
    entries.push({
      i: i,
      g: g,
      buffers: buffers,
      ground: ground,
      opacity: opacity,
      near: near * step,
      far: far * step,
      rel: remote ? sub(world([ center.x, center.y, center.z ]), eye) : pr,
      remote: remote
    });
  }
  for (let i = 0; i < gridSizes.length; i++) {
    if (!gridTierEnabled(i)) continue;
    const step = gridSizes[i], air = gridOpacity(i, p.speed), ground = groundGridOpacity(i, p.speed), ar = gridRange(i, p.speed), gr = groundGridRange(i, p.speed);
    addEntry(i, gridBuffers, p, false, air, 0, ar, ar);
    if ((cfg.gridSurfaceLines && !gridPaintAvailable || cfg.labels && cfg.gridGroundLabels && gridGroundLabelTierEnabled(i)) && Math.max(0, p.y - cfg.maxHeight) <= gr * step && groundClearance <= gr * step * 2.5) addEntry(i, groundGridBuffers, {
      x: p.x,
      y: groundH,
      z: p.z
    }, true, ground, groundGridNear(i), gr, Math.min(100, gr));
    if (!focus) continue;
    const strength = smooth((zoom - 1) / 2), px = cssScale * step / Math.max(.2, focus.dist), opt = opticalGridFactor(i, px) * strength;
    if (opt < .015) continue;
    const smart = smartGridOn(), airMotion = cfg.gridOpticalOverride[i] ? smart ? cfg.gridMaxOpacity : Math.max(cfg.gridOpacityMin[i], cfg.gridOpacityMax[i]) * cfg.master : air, groundMotion = cfg.gridOpticalOverride[i] ? smart ? cfg.gridMaxOpacity : cfg.gridGroundOpacity[i] * cfg.master : ground;
    if (cfg.gridOpticalAir[i] && (focus.dist > ar * step * .9 || air < .005)) {
      const c = chart(focus.sky);
      if (c[1] > 0) addEntry(i, zoomAirBuffers, {
        x: c[0],
        y: c[1],
        z: c[2]
      }, false, airMotion * opt, 1, 4, 4, true);
    }
    if (focus.hit && cfg.gridOpticalGround[i] && gridGroundTierEnabled(i) && (cfg.gridSurfaceLines && !gridPaintAvailable || cfg.labels && cfg.gridGroundLabels && gridGroundLabelTierEnabled(i)) && (focus.dist > gr * step * .9 || ground < .005)) {
      const c = chart(focus.hit);
      addEntry(i, zoomGroundBuffers, {
        x: c[0],
        y: c[1],
        z: c[2]
      }, true, groundMotion * opt, 1, 4, 4, true);
    }
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  function labelFar(entry) {
    const step = gridSizes[entry.i], stride = entry.g.stride || 1;
    return Math.min(entry.far, gridLabelRadiusCells(stride, entry.ground) * step);
  }
  function tierWeights(entry) {
    return gridSizes.map((_, j) => entries.find(e => e.buffers === entry.buffers && e.i === j)?.opacity || 0);
  }
  for (const e of entries) {
    const {
      i,
      g
    } = e;
    if (!g.count) continue;
    const tile = sub(g.origin, eye);
    gl.useProgram(gp.pr);
    if (logDepth) gl.uniform1f(gp.u.logFar, depthFactor);
    gl.uniformMatrix4fv(gp.u.rot, false, rot);
    gl.uniformMatrix4fv(gp.u.proj, false, proj);
    gl.uniform2f(gp.u.viewport, w, h);
    gl.uniform1f(gp.u.thickness, cfg.widths[i]);
    gl.uniform1f(gp.u.minPixel, cfg.pixels[i] * (w / Math.max(1, canvas.clientWidth)));
    gl.uniform1f(gp.u.maxPixel, cfg.maxPixels[i] * (w / Math.max(1, canvas.clientWidth)));
    gl.uniform1f(gp.u.fadeRange, e.far);
    gl.uniform1f(gp.u.nearRange, e.near);
    gl.uniform1f(gp.u.opacity, e.opacity);
    gl.uniform3fv(gp.u.playerRel, e.rel);
    gl.uniform3fv(gp.u.tileRel, tile);
    let higher = tierWeights(e).map((v, j) => j > i ? gridSmart && !e.remote ? v > .005 ? smartTier(e.ground, j).vis : 0 : clamp(v / Math.max(.001, cfg.master), 0, 1) : 0);
    gl.uniform4fv(gp.u.higher, higher.slice(0, 4));
    gl.uniform4fv(gp.u.higherExtra, higher.slice(4, 8));
    gl.uniform3fv(gp.u.color, gridColor(i));
    gl.bindBuffer(gl.ARRAY_BUFFER, g.line);
    if (gridInstancing) {
      let attrs = [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "priority", 1, 24 ] ];
      bindAttrs(gp, attrs, 28);
      for (let [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(gp.a[name], 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);
      bindAttrs(gp, [ [ "corner", 2, 0 ] ], 8);
      gridInstancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, g.count / 6);
      for (let [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(gp.a[name], 0);
    } else {
      bindAttrs(gp, [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "corner", 2, 24 ], [ "priority", 1, 32 ] ], 36);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }
    unbindAttrs(gp);
  }
  if (cfg.labels) {
    for (const buffers of [ gridBuffers, groundGridBuffers, zoomAirBuffers, zoomGroundBuffers ]) if (entries.some(e => e.buffers === buffers)) syncLabelOwners(buffers);
    gl.useProgram(lp.pr);
    if (logDepth) gl.uniform1f(lp.u.logFar, depthFactor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, labelAtlas);
    gl.uniform1i(lp.u.atlas, 0);
    if (groundDepthSupported) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, groundDepthReady ? groundDepthTarget.depth : labelAtlas);
      gl.uniform1i(lp.u.groundSceneDepth, 2);
      gl.uniform1f(lp.u.groundDepthEnabled, groundDepthReady ? 1 : 0);
      gl.uniform1f(lp.u.groundLogFar, depthFactor);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniformMatrix4fv(lp.u.rot, false, rot);
    gl.uniformMatrix4fv(lp.u.proj, false, proj);
    gl.uniform1f(lp.u.pixelScale, pixelScale);
    gl.uniform1f(lp.u.maxPixels, cfg.labelMaxPixels * h / Math.max(1, canvas.clientHeight));
    const depthWasEnabled = gl.isEnabled(gl.DEPTH_TEST), previousDepthFunc = gl.getParameter(gl.DEPTH_FUNC);
    for (let pass = 1; pass >= 0; pass--) {
      if (pass === 1) {
        if (groundDepthReady) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
      } else {
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
      }
      gl.uniform1f(lp.u.groundPass, pass);
      for (const e of entries) {
        const {
          i,
          g
        } = e;
        if (Number(e.ground) !== pass || !g.labelCount || !gridLabelsVisible(i)) continue;
        const smartLabel = gridSmart && !e.remote ? smartTier(e.ground, i).label / Math.max(.001, smartTier(e.ground, i).vis) : 1, opacity = clamp(e.opacity * smartLabel * cfg.labelOpacityMultiplier, 0, 1);
        if (opacity < .003) continue;
        gl.uniform1fv(lp.u["tierOpacity[0]"], tierWeights(e).map((v, j) => gridLabelsVisible(j) ? clamp(v * cfg.labelOpacityMultiplier, 0, 1) : 0));
        gl.uniform1fv(lp.u["tierRange[0]"], gridSizes.map((step, j) => (()=>{const q=entries.find(q => q.buffers === e.buffers && q.i === j);return q ? labelFar(q) : step})()));
        gl.uniform3fv(lp.u.playerRel, e.rel);
        gl.uniform3fv(lp.u.tileRel, sub(g.origin, eye));
        gl.uniform1f(lp.u.size, gridSizes[i] * .075);
        const labelRange = labelFar(e);
        gl.uniform1f(lp.u.fadeRange, labelRange);
        gl.uniform1f(lp.u.nearRange, Math.min(e.near, labelRange * .35));
        gl.uniform1f(lp.u.opacity, opacity);
        gl.uniform3fv(lp.u.color, gridColor(i));
        gl.bindBuffer(gl.ARRAY_BUFFER, g.label);
        let attrs = [ [ "center", 3, 0 ], [ "bounds", 4, 12 ], [ "uvRange", 2, 28 ], [ "secondary", 1, 36 ], [ "tangent", 3, 40 ] ];
        if (gridInstancing) {
          bindAttrs(lp, attrs, 52);
          for (let [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(lp.a[name], 1);
          gl.bindBuffer(gl.ARRAY_BUFFER, g.ownerBuffer);
          bindAttrs(lp, [ [ "owners", 1, 0 ] ], 4);
          gridInstancing.vertexAttribDivisorANGLE(lp.a.owners, 1);
          gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);
          bindAttrs(lp, [ [ "corner", 2, 0 ] ], 8);
          gridInstancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, g.labelCount);
          for (let [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(lp.a[name], 0);
          gridInstancing.vertexAttribDivisorANGLE(lp.a.owners, 0);
        } else {
          bindAttrs(lp, [ ...attrs, [ "corner", 2, 52 ] ], 60);
          gl.bindBuffer(gl.ARRAY_BUFFER, g.ownerBuffer);
          bindAttrs(lp, [ [ "owners", 1, 0 ] ], 4);
          gl.drawArrays(gl.TRIANGLES, 0, g.labelCount);
        }
        unbindAttrs(lp);
      }
    }
    gl.depthFunc(previousDepthFunc);
    if (depthWasEnabled) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
  }
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.useProgram(prog);
}
// Prediction assumes the current body heading, pitch and booster state are held.
// It reuses drag, gravity, steering authority and turn-load limits from the live integrator.

const pathBuffer = gl.createBuffer();

let tapeRunStart = null;

let prediction = {
  points: [],
  hit: null,
  seconds: 0,
  distance: 0
}, pathStamp = -Infinity, pathKey = "", pathComputeMs = 0, pathRefreshCount = 0;

function predictVelocity(v, y, f, dt, powered, stalled, braking = false, bank = 0) {
  return flightDynamics(v, y, f, bank, dt, powered, braking, false).v;
}
// Predict sustained current controls, using the same substep forces, world-frame
// transport and terrain intersection as the live simulation. No hidden neutral trim.
// Posture mode evaluates the current actual suit frame, not another 90 seconds of rotating it.
// Forecast integration shares the live forces and swept collision solver, but can take
// longer substeps than the live 60 Hz clock when the motion is well resolved.

function forecastStepSize(p, powered, turn, dive, holdPosture, t) {
  let safe = Math.min(.05, gravityTimeStep(p.y), boosterTimeStep(powered));
  if (t < .15 || p.takeoff || p.jumping) return Math.min(safe, AIR_STEP);
  let angular=Math.hypot(p.flightControl?.pitchRate||0,p.flightControl?.rollRate||0,p.flightControl?.yawRate||0)+Math.abs(turn)*1.9+Math.abs(dive)*1.6;
  let speed = Math.max(1, Math.hypot(...p.vel)), curvature = Math.max(0, p.gLoad || 0) * 9.81 / speed;
  let acceleration = Math.max(gravityAt(p.y), powered ? cfg.boost * cfg.throttle : 0, p.aero?.drag || 0);
  return Math.min(safe, .045 / Math.max(.001, angular, curvature), Math.max(AIR_STEP, .08 * speed / Math.max(.1, acceleration)));
}
// When controls are neutral, forecast the same natural trim as live flight.

function forecastFixedBody(p,powered,controls,mode){return false;}
function predictFlight(p, powered, braking = false, controls = flightControls(), mode = cfg.predictionMode) {
  let pose = {
    ...p,
    vel: p.vel.slice(), flightControl: p.flightControl ? {...p.flightControl} : null, attitude: bodyFrame(p), grounded: false
  }, points = [ world([ p.x, p.y, p.z ]) ], speeds = [ Math.hypot(...p.vel) ], times = [ 0 ], t = 0, distance = 0, horizon = cfg.predictionSeconds, collisionChecks = 0, turn=mode==="held"?controls.turn:0,dive=mode==="held"?controls.dive:0,holdPosture=forecastFixedBody(p, powered, controls, mode);
  for (let k = 0; k < 18e3 && t < horizon - 1e-7; k++) {
    let dt = Math.min(horizon - t, forecastStepSize(pose, powered, turn, dive, holdPosture, t));
    if (!(dt > 0)) break;
    let m = airMotion(pose, dt, turn, dive, powered, braking, holdPosture);
    if (!m) break;
    t += m.elapsed;
    distance += m.distance;
    collisionChecks += m.checks;
    points.push(m.next);
    speeds.push(pose.speed);
    times.push(t);
    if (m.hit) return {
      points: points,
      speeds: speeds,
      times: times,
      hit: m.next,
      hitAltitude: m.hit.g,
      seconds: t,
      distance: distance,
      collisionChecks: collisionChecks,
      complete: true
    };
    if (collisionChecks > 3e4 || distance > 15e5) break;
  }
  return {
    points: points,
    speeds: speeds,
    times: times,
    hit: null,
    seconds: t,
    distance: distance,
    collisionChecks: collisionChecks,
    complete: t >= horizon - 1e-6
  };
}

// Orbit-cruise forecast: replay the same cruise step on a copy of your state
// for up to a minute with your current stick and rudder held, using a terrain
// profile sampled along that track for auto-avoid, then continue the lap at
// the final altitude so the glass rings the planet.
function predictCruise(p) {
  const o = { ...orbitCruise }, ctl = flightControls(), rudder = clamp((keys.e ? 1 : 0) - (keys.q ? 1 : 0) + rudderTouch, -1, 1);
  const st = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: orbitCruise.pitch, bank: orbitCruise.bank };
  const speed0 = Math.max(1, o.free ? o.freeSpeed : cruiseSpeed(p.y, o.multiplier)), lap = Math.PI * 2 * (radius() + p.y) * .985;
  // About 400 steps at most: the forecast must stay cheap at orbital speed.
  const dt = clamp(Math.max(400 / speed0, 45 / 400), .02, .25), simTime = Math.min(45, lap / speed0), steps = Math.ceil(simTime / dt);
  const points = [ world([ p.x, p.y, p.z ]) ], times = [ 0 ], speeds = [ speed0 ];
  // Terrain profile along the held-steering track, for the avoid plan.
  const track = [], probe = { x: p.x, z: p.z, yaw: p.yaw };
  const needTerrain = orbitAvoid || p.y < cfg.maxHeight + 50 || ctl.dive > 0 || o.free;
  let along = 0;
  for (let i = 0; i < steps && needTerrain; i++) {
    const B = basis(probe.x, probe.z), u = B[1];
    probe.yaw -= (ctl.turn * .48 + rudder * .65) * dt;
    const t = norm(global([ Math.sin(probe.yaw), 0, Math.cos(probe.yaw) ], B)), angle = speed0 * dt / radius(), q = chart(mul(orbitPathPoint(u, t, angle), radius())), h = local(orbitPathPoint(t, mul(u, -1), angle), basis(q[0], q[2]));
    probe.x = q[0];
    probe.z = q[2];
    probe.yaw = Math.atan2(h[0], h[2]);
    along += speed0 * dt;
    track.push([ along, groundHeight(q[0], q[2]) + ORBIT_CLEARANCE ]);
  }
  let travelled = 0, time = 0, hit = null, k = 0;
  const reach = orbitAvoidReach(speed0);
  const plan = orbitAvoid ? (s, u, t, speed, climb) => {
    if (s.y > cfg.maxHeight + ORBIT_CLEARANCE + Math.max(0, -climb) * 6) return null;
    while (k < track.length && track[k][0] <= travelled) k++;
    let slope = 0, target = -Infinity;
    for (let j = k; j < track.length && track[j][0] - travelled <= reach; j++) {
      target = Math.max(target, track[j][1]);
      slope = Math.max(slope, (track[j][1] - s.y) / Math.max(1, track[j][0] - travelled));
    }
    return { target: target, slope: slope };
  } : null;
  // Ground checks use the same sampled profile instead of a dense sweep per step.
  const groundAt = d => {
    if (!track.length) return -Infinity;
    let j = Math.min(track.length - 1, Math.max(0, Math.round(d / Math.max(1, track[0][0])) - 1));
    return track[j][1] - ORBIT_CLEARANCE;
  };
  const terrain = (u, t, angle, startAlt, endAlt, avoid) => {
    const g = groundAt(travelled + angle * radius());
    if (!avoid && endAlt <= g + 1.1) {
      const dir = orbitPathPoint(u, t, angle), q = chart(mul(dir, radius()));
      return { floor: g + ORBIT_CLEARANCE, hit: { q: [ q[0], g + 1.1, q[2] ], ground: g, fraction: 1 } };
    }
    return { floor: g + ORBIT_CLEARANCE, hit: null };
  };
  for (let i = 0; i < steps; i++) {
    const r = cruiseAdvance(st, o, ctl, rudder, dt, plan, terrain);
    if (r.hit) {
      hit = world([ r.hit.q[0], r.hit.q[1], r.hit.q[2] ]);
      points.push(hit);
      time += dt * r.hit.fraction;
      times.push(time);
      speeds.push(r.speed);
      return { points: points, speeds: speeds, times: times, hit: hit, hitAltitude: r.hit.ground, seconds: time, distance: travelled, collisionChecks: 0, complete: true };
    }
    travelled += r.distance;
    time += dt;
    points.push(world([ st.x, st.y, st.z ]));
    times.push(time);
    speeds.push(r.speed);
  }
  // Rest of the lap: hold altitude and heading along the great circle.
  const B = basis(st.x, st.z), u = B[1], t = norm(global([ Math.sin(st.yaw), 0, Math.cos(st.yaw) ], B)), Rr = radius() + st.y, rest = Math.max(0, lap - travelled), n = 720, speed = speeds.at(-1);
  for (let i = 1; i <= n && rest > 0; i++) {
    const a = rest / Rr * i / n;
    points.push(mul(orbitPathPoint(u, t, a), Rr));
    times.push(time + a * Rr / speed);
    speeds.push(speed);
  }
  return { points: points, speeds: speeds, times: times, hit: null, seconds: times.at(-1), distance: travelled + rest, collisionChecks: 0, complete: true };
}

function refreshPrediction(p) {
  if (!cfg.prediction || !launched || crashed || p.grounded) {
    prediction = {
      points: [],
      hit: null,
      seconds: 0,
      distance: 0
    };
    if (p.grounded || crashed || !launched) tapeRunStart = null;
    return;
  }
  if (tapeRunStart === null || p.distance < tapeRunStart) tapeRunStart = p.distance;
  let now = performance.now(), powered = boostOn(), braking = brakeOn(), controls = flightControls(), posture = forecastFixedBody(p, powered, controls, cfg.predictionMode), frame = bodyFrame(p), key = [ cfg.predictionMode, ...[ ...frame.f, ...frame.r ].map(v => Math.round(v * 100)), ...p.vel.map(v => Math.round(v * 2)), cfg.flightRecovery,Math.round((p.flightControl?.pitchRate||0)*100),Math.round((p.flightControl?.rollRate||0)*100),Math.round((p.flightControl?.yawRate||0)*100),Math.round((p.rangeTrim||0)*10),Math.round(controls.turn*50), Math.round(controls.dive * 50), !!orbitLock, orbitLock?.alt, powered, braking, cfg.brakeStrength, cfg.brakeThrottle, cfg.predictionSeconds, cfg.terminalMode, gravityConfigKey(), cfg.turnRealism, cfg.terminal, cfg.multiplier, cfg.boost, cfg.throttle, cfg.aeroCalibration, cfg.pilotMass, cfg.wingArea, cfg.wingIncidence, cfg.stallAngle, cfg.liftSlope, cfg.parasiteDrag, cfg.inducedDrag, cfg.dragRealism, cfg.brakeMode, cfg.brakeFlare, cfg.maxG, cfg.stallAuto, cfg.pitchRate, cfg.rollRate, cfg.coordination, cfg.passiveTumble, cfg.glideTrim, cfg.normalBankLimit, cfg.acroLiftReserve, cfg.airflowAlignment, cfg.autoBankRecovery, cfg.neutralPathHold, !!p.takeoff ].join(",");
  let inputEdge = !prediction.controls || prediction.posture !== posture || powered !== prediction.powered || braking !== prediction.braking || controls.dive !== prediction.controls.dive && (controls.dive === 0 || Math.abs(controls.dive) === 1 || prediction.controls.dive === 0) || controls.turn !== prediction.controls.turn && (controls.turn === 0 || Math.abs(controls.turn) === 1 || prediction.controls.turn === 0);
  let changed = key !== pathKey, interval = Math.max(changed ? mobile ? 25 : 16 : mobile ? 60 : 33, pathComputeMs * (mobile ? 2.5 : 1.6));
  if (!inputEdge && now - pathStamp < interval) return;
  pathStamp = now;
  pathKey = key;
  let started = performance.now();
  prediction = orbitLock ? predictOrbit(orbitLock) : orbitCruise ? predictCruise(p) : predictFlight(p, powered, braking, controls);
  pathComputeMs = mix(pathComputeMs, performance.now() - started, .25);
  pathRefreshCount++;
  prediction.posture = posture;
  prediction.controls = {
    ...controls
  };
  prediction.powered = powered;
  prediction.braking = braking;
  prediction.flightTime = p.flightTime || 0;
  prediction.orbit = !!(orbitLock || orbitCruise);
  prediction.tapeStation = Math.max(0, p.distance - tapeRunStart);
  prediction.tapeDistance = p.distance;
  prediction.tapeSegments = tapeSegments(prediction.points, prediction.times);
}
// Distance along the forecast polyline, not radial separation or speed.
// Exact metric milestones use the current grid palette. Split long prediction
// segments at each milestone so even an entire skipped decade is represented.

function predictionDistanceColor(distance, palette = gridSizes.map((_, i) => gridColor(i))) {
  if (distance <= gridSizes[0]) return palette[0].slice();
  for (let i = 1; i < gridSizes.length; i++) {
    let end = gridSizes[i];
    if (distance <= end) {
      let t = (distance - gridSizes[i - 1]) / (end - gridSizes[i - 1]);
      return palette[i - 1].map((v, j) => mix(v, palette[i][j], t));
    }
  }
  return palette.at(-1).slice();
}

function predictionRope(points, origin, emit, palette = gridSizes.map((_, i) => gridColor(i))) {
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    let a = i === 1 ? origin : points[i - 1], b = points[i], delta = sub(b, a), length = Math.hypot(...delta);
    if (!(length > 0) || !Number.isFinite(length)) continue;
    let end = distance + length, start = distance, from = a;
    for (let stop of gridSizes) {
      if (stop <= start || stop >= end) continue;
      let to = add(a, mul(delta, (stop - distance) / length));
      emit(from, to, predictionDistanceColor(start, palette), predictionDistanceColor(stop, palette));
      from = to;
      start = stop;
    }
    emit(from, b, predictionDistanceColor(start, palette), predictionDistanceColor(end, palette));
    distance = end;
  }
  return distance;
}
// Exact cumulative arc-length marks on the predicted polyline.

function tapeTier(m) {
  if (m === 0) return 0;
  let tier = 0;
  while (tier < gridSizes.length - 1 && m % gridSizes[tier + 1] === 0) tier++;
  return tier;
}

function tapePath(points, origin) {
  if (points.length < 2) return [];
  let nearest = Infinity, index = 0; // remove already passed forecast samples
  for (let i = 0; i < Math.min(points.length - 1, 12); i++) {
    let a = points[i], b = points[i + 1], d = sub(b, a), t = clamp(dot(sub(origin, a), d) / Math.max(1e-12, dot(d, d)), 0, 1), err = Math.hypot(...sub(origin, add(a, mul(d, t))));
    if (err < nearest - 1e-6) {
      nearest = err;
      index = i + (t >= .999999 ? 1 : 0);
    }
  }
  return [ origin, ...points.slice(index + 1) ];
}

function tapeSegments(points, times = null) {
  let out = [], distance = 0;
  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1], b = points[i], delta = sub(b, a), len = Math.hypot(...delta);
    if (!Number.isFinite(len) || len < 1e-7) continue;
    out.push({
      a: a,
      b: b,
      delta: delta,
      len: len,
      start: distance,
      end: distance + len,
      t0: times?.[i - 1] ?? 0,
      t1: times?.[i] ?? 0
    });
    distance += len;
  }
  return out;
}
// Station positions are fixed on the Earth-space forecast between refreshes.
// Travel advances the ruler origin; refreshes never restart the integer phase.

function tapeProgress(segments, origin, travel) {
  let nearest = Infinity, station = 0, time = 0;
  // Search within a distance window around actual travel, avoiding false
  // nearest matches when the trajectory crosses itself. Do not double-count travel.
  let maxStation = travel + Math.max(10, travel * .35);
  for (let seg of segments) {
    if (seg.start > maxStation) break;
    if (seg.end < Math.max(0, travel - Math.max(10, travel * .35))) continue;
    let t = clamp(dot(sub(origin, seg.a), seg.delta) / (seg.len * seg.len), 0, 1), err = Math.hypot(...sub(origin, add(seg.a, mul(seg.delta, t))));
    if (err < nearest - 1e-7) {
      nearest = err;
      station = seg.start + t * seg.len;
      time = mix(seg.t0, seg.t1, t);
    }
  }
  return {
    station: station,
    time: time,
    error: nearest
  };
}
// The path may cross itself during a loop. Simulation time is unambiguous.

function predictionProgress(segments, p, origin) {
  if (prediction.posture) return {
    station: 0,
    time: 0,
    error: Math.hypot(...sub(origin, prediction.points[0]))
  };
  if (prediction.orbit || prediction.flightTime === undefined) return tapeProgress(segments, origin, Math.max(0, p.distance - (prediction.tapeDistance ?? p.distance)));
  let t = clamp((p.flightTime || 0) - prediction.flightTime, 0, prediction.seconds), lo = 0, hi = segments.length - 1;
  if (hi < 0) return {
    station: 0,
    time: t,
    error: 0
  };
  while (lo < hi) {
    let mid = lo + hi >> 1;
    if (segments[mid].t1 < t) lo = mid + 1; else hi = mid;
  }
  let seg = segments[lo], u = seg.t1 > seg.t0 ? clamp((t - seg.t0) / (seg.t1 - seg.t0), 0, 1) : 0;
  return {
    station: mix(seg.start, seg.end, u),
    time: t,
    error: Math.hypot(...sub(origin, add(seg.a, mul(seg.delta, u))))
  };
}

function clippedTape(segments, passed) {
  let points = [];
  for (let seg of segments) {
    if (seg.end <= passed) continue;
    if (!points.length) points.push(add(seg.a, mul(seg.delta, clamp((passed - seg.start) / seg.len, 0, 1))));
    points.push(seg.b);
  }
  return points;
}

function tapeMarks(segments, shoulderRight, focal, eye, emit, width = 2.4, base = 0, passed = 0, opacity = null, perTierLimit = 320) {
  if (!segments.length) return 0;
  let total = segments.at(-1).end, count = 0, index = 0;
  let minPixels = 2, eyeOffset = Math.hypot(...sub(segments[0].a, eye));
  function mark(m, tier) {
    let along = m - base;
    while (index < segments.length - 1 && along > segments[index].end + 1e-8) index++;
    let seg = segments[index], t = clamp((along - seg.start) / seg.len, 0, 1), center = add(seg.a, mul(seg.delta, t)), tangent = norm(seg.delta), right = sub(shoulderRight, mul(tangent, dot(shoulderRight, tangent)));
    if (Math.hypot(...right) < .001) {
      let up = norm(center);
      right = cross(up, tangent);
      if (Math.hypot(...right) < .001) right = cross([ 1, 0, 0 ], tangent);
      if (Math.hypot(...right) < .001) right = cross([ 0, 1, 0 ], tangent);
    }
    right = norm(right);
    let half = width * .5, offset = mul(right, half);
    emit(m, tier, sub(center, offset), add(center, offset));
    count++;
  }
  if (base === 0 && passed <= 1e-8 && (!opacity || opacity[0] > .003)) mark(0, 0);
  // Keep the near markers exact. Cull distant minor marks instead of
  // redistributing them, with independent budgets for each visible decade.
  for (let tier = gridSizes.length - 1; tier >= 0; tier--) {
    if (opacity && opacity[tier] <= .003) continue;
    let step = gridSizes[tier], first = Math.max(1, Math.ceil((base + passed - 1e-8) / step)), visible = Math.min(total, passed + Math.max(step * 12, step * focal / minPixels + Math.max(0, eyeOffset - passed))), last = Math.min(Math.floor((base + visible + 1e-8) / step), first + perTierLimit - 1);
    index = 0;
    for (let n = first; n <= last; n++) {
      let m = n * step;
      if (tapeTier(m) !== tier) continue;
      mark(m, tier);
    }
  }
  return count;
}

const trajectoryVS = gridVS.replace("attribute float priority;", "attribute vec3 colorA;attribute vec3 colorB;").replace("uniform vec4 higher;uniform vec4 higherExtra;", "varying vec3 pathColor;").replace("alpha=opacity*(1.-(priority>6.5?higherExtra.w:priority>5.5?higherExtra.z:priority>4.5?higherExtra.y:priority>3.5?higherExtra.x:priority>2.5?higher.w:priority>1.5?higher.z:priority>.5?higher.y:0.));", "alpha=opacity;vec3 colA=colorA,colB=colorB;pathColor=colorA;").replace("A=mix(A,B,t);", "A=mix(A,B,t);colA=mix(colA,colB,t);").replace("B=mix(B,A,t);", "B=mix(B,A,t);colB=mix(colB,colA,t);").replace("gl_Position=c;rel=", "gl_Position=c;pathColor=mix(colA,colB,corner.x);rel=");

const trajectoryFS = gridFS.replace("uniform vec3 color;", "varying vec3 pathColor;").replace("vec4(color,a)", "vec4(pathColor,a)");

const tp = locations(makeProgram(trajectoryVS, trajectoryFS), [ "a", "b", "corner", "colorA", "colorB" ], [ "rot", "proj", "viewport", "thickness", "minPixel", "maxPixel", "fadeRange", "opacity", "playerRel", "tileRel" ]);

// Flight ribbons: a glass slab under you along the path, cut into tiles that
// are fixed in the world (measured along the path from a fixed start), so
// they slide past as you fly. Tile sizes and colours follow the grid ranks
// (1 m, 10 m, 100 m ...), and a size fades out by the same speed rule as the
// grid, so only the useful sizes show. Ahead it is clear Tron-style glass with
// bright edges; behind it is the same glass cracking into shards that drop
// away and fade over the trail time.
const ribbonDerivatives = !!gl.getExtension("OES_standard_derivatives");

// Behind you each glass shard is its own triangle: in the last third of its
// life it drifts away from the path and falls under gravity.
const ribbonVS = "precision " + precision + " float;attribute vec3 center;attribute vec3 side;attribute float across;attribute float dist;attribute float station;attribute float age;attribute float face;attribute vec3 bary;attribute vec2 shard;attribute vec3 shardPos;uniform mat4 rot;uniform mat4 proj;uniform vec2 viewport;uniform vec3 tileRel;uniform float minPx;uniform float kind;uniform float maxAge;uniform vec3 down;varying float vAcross;varying float vDist;varying float vStation;varying float vAge;varying float vFace;varying float vEye;varying vec3 vBary;void main(){vec3 c=center+tileRel;vec4 vc=rot*vec4(c,1.),ve=rot*vec4(c+side,1.);float k=1.;if(vc.z<-.1&&ve.z<-.1){vec4 pc=proj*vc,pe=proj*ve;float px=length((pe.xy/pe.w-pc.xy/pc.w)*viewport*.5);if(px>1e-4&&px<minPx)k=minPx/px;}vec3 pos=c+side*across*k;if(kind>.5){float u=age/max(maxAge,.001),gap=smoothstep(.04,.25,u)*.38;vec3 sc=shardPos+tileRel;pos=mix(pos,sc,gap);float sep=max(0.,age-maxAge*.2);vec3 outward=normalize(side)*(shard.x<0.?-1.:1.);pos+=outward*(1.+2.5*shard.y)*sep-down*(shard.y-.5)*sep*1.5+down*4.9*sep*sep;}vec4 v=rot*vec4(pos,1.);vAcross=across;vDist=dist;vStation=station;vAge=age;vFace=face;vBary=bary;vEye=-v.z;gl_Position=proj*v;}";

// Slabs: each slab of the finest readable size is centred on its mark (1 m,
// 2 m, 3 m ...), darker toward its seams and brightest at the mark, with a
// thin carved line exactly on it. A slab takes the colour of the largest size
// its mark is a multiple of (every 10th 1 m slab is green, every 100th blue
// ...). When a size streams past too fast it hands over to the next size up.
const ribbonFS = (ribbonDerivatives ? "#extension GL_OES_standard_derivatives : enable\n#define RIBBON_DERIV 1\n" : "") + `precision ${precision} float;uniform vec3 palette[8];uniform float rankVis[8];uniform float rankStep[8];uniform float rankOff[8];uniform float rankIdx[8];uniform float kind;uniform float time;uniform float opacity;uniform float hitDist;uniform float endDist;uniform float maxAge;uniform float halfWidth;uniform float warnDist;uniform float pulseRate;varying float vAcross;varying float vDist;varying float vStation;varying float vAge;varying float vFace;varying float vEye;varying vec3 vBary;
vec2 rHash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec3 tierColor(float idx){vec3 c=palette[0];for(int k=1;k<8;k++)if(float(k)<=idx+.5)c=palette[k];return c;}
void main(){
 float a=abs(vAcross),rem=1.,shade=0.,mark=0.;vec3 col=vec3(0.);
 for(int j=0;j<8;j++){
  float wgt=rankVis[j]*rem;rem*=1.-rankVis[j];
  if(wgt<.002)continue;
  float x=vStation/rankStep[j]+rankOff[j],n=floor(x+.5),c=x-n,N=n+rankIdx[j],tier=float(j),p=10.;
  for(int k=1;k<8;k++){if(j+k<=7&&abs(mod(N,p))<.5)tier=float(j+k);p*=10.;}
  float tri=1.-2.*abs(c),s=mix(.32,1.,tri*tri);
  #ifdef RIBBON_DERIV
  float fw=max(fwidth(x),1e-6),line=(1.-smoothstep(fw*.7,fw*1.8,abs(c)))*(1.-smoothstep(.15,.4,fw));
  #else
  float line=1.-smoothstep(.01,.025,abs(c));
  #endif
  col+=wgt*tierColor(tier)*(s+.6*line);shade+=wgt*s;mark+=wgt*line;
 }
 float rim=vFace>.5?.8:smoothstep(.8,.97,a);
 col=mix(col,col*1.25+.18,rim);
 float glass=.2+.32*shade+.45*rim+.55*mark;
 float alpha;
 if(kind<.5){
  alpha=opacity*glass*smoothstep(.8,3.5,vDist)*(1.-smoothstep(endDist*.9,endDist,vDist))*smoothstep(.4,2.5,vEye);
  if(hitDist>0.){
   float w=smoothstep(hitDist-warnDist,hitDist,vDist);
   vec3 warm=mix(vec3(1.,.62,.18),vec3(1.,.14,.1),smoothstep(.45,1.,w));
   col=mix(col,warm,smoothstep(0.,.35,w)*.9);
   alpha=max(alpha,opacity*w*(.45+.3*sin(time*pulseRate)));
  }
 }else{
  // Solid for the first third of its life, cracking along shard edges in
  // the middle third, then (in the vertex shader) drifting apart and falling
  // while it fades out over the last third.
  float u=clamp(vAge/max(maxAge,.001),0.,1.),edgeB=min(min(vBary.x,vBary.y),vBary.z);
  #ifdef RIBBON_DERIV
  float ew=max(fwidth(edgeB),1e-5),crackLine=1.-smoothstep(ew*.8,ew*2.2,edgeB);
  #else
  float crackLine=1.-smoothstep(.02,.05,edgeB);
  #endif
  float crack=crackLine*smoothstep(.01,.08,u);
  col=mix(col,vec3(dot(col,vec3(.333))),.35*u);
  col=mix(col,vec3(1.),crack*.75);
  alpha=opacity*(glass+crack*.7)*(1.-smoothstep(.5,1.,u))*smoothstep(.6,3.,vDist)*smoothstep(4.,16.,vEye);
 }
 if(alpha<.003)discard;
 gl_FragColor=vec4(col,clamp(alpha,0.,1.));
}`;

const rp = locations(makeProgram(ribbonVS, ribbonFS), [ "center", "side", "across", "dist", "station", "age", "face", "bary", "shard", "shardPos" ], [ "rot", "proj", "viewport", "tileRel", "minPx", "down", "palette[0]", "rankVis[0]", "rankStep[0]", "rankOff[0]", "rankIdx[0]", "kind", "time", "opacity", "hitDist", "endDist", "maxAge", "halfWidth", "warnDist", "pulseRate" ]);

const ribbonBuffer = gl.createBuffer();

var trail = [], stationZero = null;

function clearTrail() {
  trail = [];
}

function wingRight(p) {
  return norm(global(bodyFrame(p).r, basis(p.x, p.z)));
}

// Sample where you have been, with the path station (cumulative distance) at
// that moment, so the tiles stay fixed to the world behind you.
function recordTrail(p) {
  if (!p || p.grounded) stationZero = null;
  if (!launched || crashed || !p || p.grounded) return;
  // Distance 0 is where you left the ground.
  if (stationZero === null) {
    stationZero = p.distance || 0;
    clearTrail();
  }
  const now = p.flightTime || 0, pos = world([ p.x, p.y, p.z ]), last = trail.at(-1);
  if (last && now < last.t) clearTrail();
  const latest = trail.at(-1);
  if (!latest || Math.hypot(...sub(pos, latest.p)) >= Math.max(.5, (p.speed || 0) / 30)) trail.push({ p: pos, r: wingRight(p), t: now, s: (p.distance || 0) - stationZero });
  const oldest = now - cfg.trailSeconds;
  let drop = 0;
  while (drop < trail.length - 2 && trail[drop].t < oldest) drop++;
  if (drop) trail.splice(0, drop);
  if (trail.length > 8e3) trail.splice(0, trail.length - 8e3);
}

function thinSamples(samples, limit) {
  if (samples.length <= limit) return samples;
  const stride = Math.ceil(samples.length / limit), out = [];
  for (let i = 0; i < samples.length; i++) if (i % stride === 0 || i === samples.length - 1) out.push(samples[i]);
  return out;
}

// A slab hanging just below you: top face plus two side faces. Its sideways
// direction follows your wings, kept perpendicular to the path.
function ribbonSlab(samples, origin, stationBase, half, drop, thick) {
  const out = [], n = samples.length;
  if (n < 2) return out;
  const frames = samples.map((q, i) => {
    const t = norm(sub(samples[Math.min(n - 1, i + 1)].p, samples[Math.max(0, i - 1)].p));
    let r = sub(q.r, mul(t, dot(q.r, t)));
    if (Math.hypot(...r) < 1e-3) r = cross(norm(q.p), t);
    r = norm(r);
    let up = norm(cross(r, t));
    if (dot(up, norm(q.p)) < 0) up = mul(up, -1);
    const c = sub(q.p, origin);
    return { side: mul(r, half), top: sub(c, mul(up, drop)), bottom: sub(c, mul(up, drop + thick)) };
  });
  const v = (C, S, across, q, face) => out.push(...C, ...S, across, q.d, q.s - stationBase, q.age || 0, face, 1, 1, 1, 0, 0, 0, 0, 0);
  for (let i = 0; i < n - 1; i++) {
    const A = frames[i], B = frames[i + 1], qa = samples[i], qb = samples[i + 1];
    v(A.top, A.side, -1, qa, 0); v(A.top, A.side, 1, qa, 0); v(B.top, B.side, -1, qb, 0);
    v(A.top, A.side, 1, qa, 0); v(B.top, B.side, 1, qb, 0); v(B.top, B.side, -1, qb, 0);
    for (const sgn of [ -1, 1 ]) {
      v(A.top, A.side, sgn, qa, 1); v(A.bottom, A.side, sgn, qa, 1); v(B.top, B.side, sgn, qb, 1);
      v(A.bottom, A.side, sgn, qa, 1); v(B.bottom, B.side, sgn, qb, 1); v(B.top, B.side, sgn, qb, 1);
    }
  }
  return out;
}

function shardHash(a, b) {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// The glass behind you as separate shards: four irregular pieces across its
// width per row. Splits and diagonals come from each row's distance mark, so
// they stay put in the world instead of shimmering as you move.
function trailShards(samples, origin, stationBase, half, drop) {
  const out = [], n = samples.length, C = 4;
  if (n < 2) return out;
  const rows = samples.map((q, i) => {
    const t = norm(sub(samples[Math.min(n - 1, i + 1)].p, samples[Math.max(0, i - 1)].p));
    let r = sub(q.r, mul(t, dot(q.r, t)));
    if (Math.hypot(...r) < 1e-3) r = cross(norm(q.p), t);
    r = norm(r);
    let up = norm(cross(r, t));
    if (dot(up, norm(q.p)) < 0) up = mul(up, -1);
    const key = Math.round(q.s * 100) / 100, cols = [];
    for (let k = 0; k <= C; k++) cols.push(k === 0 ? -1 : k === C ? 1 : -1 + 2 * k / C + (shardHash(key, k) - .5) * 1.1 / C);
    return { q: q, key: key, side: mul(r, half), top: sub(sub(q.p, origin), mul(up, drop)), cols: cols };
  });
  const bary = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
  for (let i = 0; i < n - 1; i++) {
    const A = rows[i], B = rows[i + 1];
    for (let k = 0; k < C; k++) {
      const a = [ A, A.cols[k] ], b = [ A, A.cols[k + 1] ], c = [ B, B.cols[k] ], d = [ B, B.cols[k + 1] ];
      const tris = shardHash(A.key + 3.1, k) > .5 ? [ [ a, b, d ], [ a, d, c ] ] : [ [ a, b, c ], [ b, d, c ] ];
      tris.forEach((tri, m) => {
        const seed = shardHash(A.key + m * .37, k + 11), mid = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const centroid = mul(tri.reduce((acc, [ row, across ]) => add(acc, add(row.top, mul(row.side, across))), [ 0, 0, 0 ]), 1 / 3);
        tri.forEach(([ row, across ], j) => out.push(...row.top, ...row.side, across, row.q.d, row.q.s - stationBase, row.q.age || 0, 0, ...bary[j], mid, seed, ...centroid));
      });
    }
  }
  return out;
}

function drawRibbon(data, kind, opacity, minPx, extra) {
  if (!data.length || opacity <= 0) return;
  gl.uniform1f(rp.u.kind, kind);
  gl.uniform1f(rp.u.opacity, opacity);
  gl.uniform1f(rp.u.minPx, minPx);
  gl.uniform1f(rp.u.hitDist, extra.hitDist || 0);
  gl.uniform1f(rp.u.endDist, extra.endDist || 1e9);
  gl.uniform1f(rp.u.maxAge, extra.maxAge || 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
  bindAttrs(rp, [ [ "center", 3, 0 ], [ "side", 3, 12 ], [ "across", 1, 24 ], [ "dist", 1, 28 ], [ "station", 1, 32 ], [ "age", 1, 36 ], [ "face", 1, 40 ], [ "bary", 3, 44 ], [ "shard", 2, 56 ], [ "shardPos", 3, 64 ] ], 76);
  gl.drawArrays(gl.TRIANGLES, 0, data.length / 19);
  unbindAttrs(rp);
}

function drawPrediction(p, eye, rot, proj, w, h) {
  recordTrail(p);
  // A 10-inch (25.4 cm) glass slab hanging just below you.
  const origin = world([ p.x, p.y, p.z ]), dpr = w / Math.max(1, canvas.clientWidth), half = cfg.ribbonWidth * .5, scale = cfg.pilotScale / 1.8, drop = .45 * scale, thick = .254;
  const here = Math.max(0, (p.distance || 0) - (stationZero ?? (p.distance || 0))), stationBase = Math.floor(here / 1e4) * 1e4;
  let behind = [], ahead = [], hitDist = 0, endDist = 0;
  if (!cfg.prediction || !prediction.hit) impactState = null;
  if (impactTag) impactTag.hidden = true;
  if (cfg.trail && trail.length > 1) {
    const now = p.flightTime || 0, samples = [ { p: origin, r: wingRight(p), d: 0, s: here, age: 0 } ];
    let d = Math.hypot(...sub(origin, trail.at(-1).p));
    for (let i = trail.length - 1; i >= 0; i--) {
      if (i < trail.length - 1) d += Math.hypot(...sub(trail[i + 1].p, trail[i].p));
      samples.push({ p: trail[i].p, r: trail[i].r, d: d, s: trail[i].s ?? here - d, age: Math.max(0, now - trail[i].t) });
    }
    behind = trailShards(thinSamples(samples, 600), origin, stationBase, half, drop);
  }
  if (cfg.prediction && prediction.points.length > 1) {
    const segments = prediction.tapeSegments || tapeSegments(prediction.points, prediction.times), progress = predictionProgress(segments, p, origin), passed = progress.station;
    let points = clippedTape(segments, passed);
    if (points.length > 1) {
      points[0] = origin;
      const right = wingRight(p), samples = [];
      let d = 0;
      for (let i = 0; i < points.length; i++) {
        if (i) d += Math.hypot(...sub(points[i], points[i - 1]));
        samples.push({ p: points[i], r: right, d: d, s: here + d, age: 0 });
      }
      endDist = d;
      if (prediction.hit) hitDist = d;
      // Time to impact from the forecast itself (as the HUD shows), not distance / current speed.
      impactState = prediction.hit ? { pos: points.at(-1), dist: d, tti: Math.max(0, prediction.seconds - progress.time) } : null;
      ahead = ribbonSlab(thinSamples(samples, 1200), origin, stationBase, half, drop, thick);
    }
  }
  if (!behind.length && !ahead.length) return;
  gl.enable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.useProgram(rp.pr);
  if (logDepth) gl.uniform1f(rp.u.logFar, depthFactor);
  gl.uniformMatrix4fv(rp.u.rot, false, rot);
  gl.uniformMatrix4fv(rp.u.proj, false, proj);
  gl.uniform2f(rp.u.viewport, w, h);
  gl.uniform3fv(rp.u.tileRel, sub(origin, eye));
  gl.uniform3fv(rp.u["palette[0]"], gridSizes.flatMap((_, i) => gridColor(i)));
  // Same speed rule as the grid, for every size, so fast flight still shows the big colours.
  gl.uniform1fv(rp.u["rankVis[0]"], gridSizes.map((_, i) => gridSizes[i] / radius() <= Math.PI / 2 ? rankSpeedFade(i, p.speed) : 0));
  gl.uniform1fv(rp.u["rankStep[0]"], gridSizes);
  gl.uniform1fv(rp.u["rankOff[0]"], gridSizes.map(step => stationBase / step - Math.floor(stationBase / step)));
  // Whole-slab index of the base, kept below 1e7 so it stays exact on the GPU.
  gl.uniform1fv(rp.u["rankIdx[0]"], gridSizes.map(step => Math.floor(stationBase / step) % 1e7));
  gl.uniform1f(rp.u.halfWidth, half);
  // Glass warms over the last 3 seconds before impact; pulsing quickens as it nears.
  gl.uniform1f(rp.u.warnDist, impactState ? Math.min(impactState.dist, Math.max(15, (p.speed || 0) * 3)) : 0);
  gl.uniform1f(rp.u.pulseRate, impactState ? 5 + 25 / (impactState.tti + .6) : 8);
  gl.uniform3fv(rp.u.down, mul(norm(origin), -1));
  gl.uniform1f(rp.u.time, (performance.now() / 1e3) % 1e4);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  // Real width at every distance (your wingspan), so the narrowing glass reads
  // as perspective; only a 1.5 px floor keeps far glass from flickering out.
  drawRibbon(behind, 1, cfg.trailOpacity, 1.5 * dpr, { maxAge: cfg.trailSeconds });
  drawRibbon(ahead, 0, cfg.predictionOpacity, 1.5 * dpr, { hitDist: hitDist, endDist: endDist });
  drawImpactBeam(eye, rot, proj, w, h);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.useProgram(prog);
}

// A thin red beam straight up from the impact point (visible over ridges) and
// an on-screen tag at its top counting down the seconds and distance.
const impactBeamBuffer = gl.createBuffer();
let impactTag = null;

function drawImpactBeam(eye, rot, proj, w, h) {
  if (!impactTag) {
    impactTag = document.createElement("div");
    impactTag.className = "impactTag";
    impactTag.setAttribute("aria-hidden", "true");
    $("hud").appendChild(impactTag);
  }
  impactTag.hidden = !impactState;
  if (!impactState) return;
  const up = norm(impactState.pos), height = clamp(impactState.dist * .35, 60, 3e4), top = add(impactState.pos, mul(up, height));
  const t = performance.now() / 1e3, pulse = .65 + .35 * Math.sin(t * (5 + 25 / (impactState.tti + .6)));
  const dpr = w / Math.max(1, canvas.clientWidth), rel = [ 0, 0, 0 ], tip = sub(top, impactState.pos);
  const data = gridInstancing ? [ ...rel, ...tip, 0, 0, 1 ] : corners.flatMap(k => [ ...rel, ...tip, ...k, 0, 0, 1 ]);
  gl.useProgram(np.pr);
  if (logDepth) gl.uniform1f(np.u.logFar, depthFactor);
  gl.uniformMatrix4fv(np.u.rot, false, rot);
  gl.uniformMatrix4fv(np.u.proj, false, proj);
  gl.uniform2f(np.u.viewport, w, h);
  gl.uniform1f(np.u.thickness, height * .006);
  gl.uniform1f(np.u.minPixel, 3 * dpr);
  gl.uniform1f(np.u.maxPixel, 7 * dpr);
  gl.uniform3fv(np.u.tileRel, sub(impactState.pos, eye));
  gl.uniform1f(np.u.base, .8 * pulse);
  gl.uniform1f(np.u.keep, 1);
  gl.uniform1f(np.u.mid, 1);
  gl.uniform3fv(np.u.color, [ 1, .22, .14 ]);
  gl.bindBuffer(gl.ARRAY_BUFFER, impactBeamBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  if (gridInstancing) {
    const attrs = [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "ring", 1, 24 ], [ "span", 2, 28 ] ];
    bindAttrs(np, attrs, 36);
    for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(np.a[name], 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gridCornerBuffer);
    bindAttrs(np, [ [ "corner", 2, 0 ] ], 8);
    gridInstancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, 1);
    for (const [ name ] of attrs) gridInstancing.vertexAttribDivisorANGLE(np.a[name], 0);
  } else {
    bindAttrs(np, [ [ "a", 3, 0 ], [ "b", 3, 12 ], [ "corner", 2, 24 ], [ "ring", 1, 32 ], [ "span", 2, 36 ] ], 44);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  unbindAttrs(np);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  // Place the tag at the beam's top in screen space.
  const r = sub(top, eye), v = [ 0, 0, 0, 0 ], c = [ 0, 0, 0, 0 ];
  for (let i = 0; i < 4; i++) v[i] = rot[i] * r[0] + rot[4 + i] * r[1] + rot[8 + i] * r[2] + rot[12 + i];
  for (let i = 0; i < 4; i++) c[i] = proj[i] * v[0] + proj[4 + i] * v[1] + proj[8 + i] * v[2] + proj[12 + i] * v[3];
  if (c[3] <= 0) {
    impactTag.hidden = true;
    return;
  }
  const x = (c[0] / c[3] * .5 + .5) * canvas.clientWidth, y = (.5 - c[1] / c[3] * .5) * canvas.clientHeight;
  impactTag.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
  impactTag.textContent = "IMPACT " + impactState.tti.toFixed(1) + " s · " + lengthText(impactState.dist);
}

const instrumentCanvas = $("instruments"), instrumentCtx = instrumentCanvas.getContext("2d");

function soundSpeed(alt) {
  let h = Math.max(0, alt), T = h < 11e3 ? 288.15 - .0065 * h : h < 2e4 ? 216.65 : h < 32e3 ? 216.65 + .001 * (h - 2e4) : h < 47e3 ? 228.65 + .0028 * (h - 32e3) : h < 51e3 ? 270.65 : h < 71e3 ? 270.65 - .0028 * (h - 51e3) : h < 85e3 ? 214.65 - .002 * (h - 71e3) : 186.65;
  return cfg.terminalMode === "vacuum" ? 340.294 : Math.sqrt(1.4 * 287.05 * T);
}

function topSpeedValues(speed, alt) {
  let v = Math.max(0, Number.isFinite(speed) ? speed : 0), mach = v / soundSpeed(alt);
  return {
    kmh: fmt(v * 3.6),
    ms: v.toLocaleString("en-CA", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    }),
    mach: mach.toLocaleString("en-CA", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }),
    label: cfg.terminalMode === "vacuum" ? "Mach ref." : "Mach"
  };
}

function syncSprint(p) {
  let b = $("sprintTouch"), status = $("sprintStatus"), on = !!(p.grounded && sprintEnabled);
  b.hidden = !p.grounded;
  b.disabled = !active || crashed;
  b.setAttribute("aria-pressed", String(on));
  b.textContent = on ? "RUN ON" : "RUN";
  status.hidden = !p.grounded;
  status.setAttribute("data-sprint", String(on));
  let gait = p.sliding ? "SLIDING" : p.speed < .05 ? "STANDING" : p.speed <= cfg.walkSpeed + .01 ? "WALKING" : "RUNNING";
  status.textContent = gait + " · " + (on ? "SPRINT " + cfg.sprintMultiplier.toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + "×" : "NORMAL EFFORT");
}

function updateTopSpeed(p) {
  let values = topSpeedValues(p.speed, p.y);
  $("speed").textContent = values.kmh;
  $("speedMS").textContent = values.ms;
  $("speedMach").textContent = values.mach;
  $("machLabel").textContent = values.label;
}

function speedSecondary(v, alt) {
  let mach = v / soundSpeed(alt);
  return mach >= cfg.machSwitch ? "M " + mach.toFixed(mach < 10 ? 2 : 1) : v.toFixed(v < 100 ? 1 : 0) + " m/s";
}

function tapeStep(value, base) {
  let target = Math.max(base, Math.abs(value) * .025), p = 10 ** Math.floor(Math.log10(target)), q = target / p;
  return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p;
}

function drawInstruments(p) {
  instrumentCanvas.hidden = !active || settingsOpen || !cfg.instruments || p.grounded || !launched || crashed;
  if (instrumentCanvas.hidden) return;
  let c = instrumentCtx, W = canvas.clientWidth, H = canvas.clientHeight, ratio = Math.min(devicePixelRatio || 1, 2);
  if (instrumentCanvas.width !== Math.round(W * ratio) || instrumentCanvas.height !== Math.round(H * ratio)) {
    instrumentCanvas.width = Math.round(W * ratio);
    instrumentCanvas.height = Math.round(H * ratio);
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!launched || crashed || p.grounded) return;
  let scale = clamp(Math.min(W / 650, H / 450), .68, 1.6), font = 12 * scale, cx = W / 2, cy = H * .49, gap = Math.min(W * .105, 110 * scale), wing = Math.min(W * .095, 100 * scale) * .5, ppd = 3.2 * scale, pitch = -p.pitch * 180 / Math.PI, flightPitch = p.speed > .01 ? Math.atan2(p.vel[1], Math.hypot(p.vel[0], p.vel[2])) * 180 / Math.PI : 0;
  const color = "#d5fff1", muted = "#a9dace";
  c.lineWidth = 1.4 * scale;
  c.strokeStyle = color;
  c.fillStyle = color;
  c.font = "600 " + font + "px system-ui";
  c.textBaseline = "middle";
  c.shadowColor = "#000c";
  // A 1 px offset shadow reads the same as a blur and costs far less on wide screens.
  c.shadowBlur = 0;
  c.shadowOffsetX = c.shadowOffsetY = Math.max(1, scale);
  function line(x, y, X, Y, col = color) {
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function txt(t, x, y, align = "center", col = color) {
    c.fillStyle = col;
    c.textAlign = align;
    c.fillText(t, x, y);
  }
  // Separate left and right pitch bars, no lines over the pilot.
  for (let a = Math.max(-90, Math.ceil((pitch - 40) / 5) * 5); a <= Math.min(90, pitch + 40); a += 5) {
    let y = cy + (pitch - a) * ppd;
    if (y < H * .25 || y > H * .73) continue;
    let l = a % 10 === 0 ? wing : wing * .48;
    line(cx - gap - l, y, cx - gap, y, a === 0 ? "#ffffff" : muted);
    line(cx + gap, y, cx + gap + l, y, a === 0 ? "#ffffff" : muted);
    if (a % 10 === 0) {
      txt((a > 0 ? "+" : "") + a + "°", cx - gap - l - 5 * scale, y, "right");
      txt((a > 0 ? "+" : "") + a + "°", cx + gap + l + 5 * scale, y, "left");
    }
  }
  line(cx - gap - 12 * scale, cy, cx - gap + 5 * scale, cy, "#fff");
  line(cx + gap - 5 * scale, cy, cx + gap + 12 * scale, cy, "#fff");
  let fy = cy + (pitch - flightPitch) * ppd;
  if (fy > H * .25 && fy < H * .73) {
    for (let sign of [ -1, 1 ]) {
      let x = cx + sign * (gap + wing * .55);
      c.strokeStyle = "#ffdf83";
      c.beginPath();
      c.arc(x, fy, 4 * scale, 0, TAU);
      c.stroke();
      line(x - 10 * scale, fy, x - 5 * scale, fy, "#ffdf83");
      line(x + 5 * scale, fy, x + 10 * scale, fy, "#ffdf83");
    }
  }
  // Dual-unit scrolling tapes, no center boxes.
  let top = H * .29, bottom = H * .64, mid = (top + bottom) / 2, compact = W < 620;
  function tape(side, value, step, title, secondary, primary, currentSecondary, currentPrimary) {
    let per = (bottom - top) / 8, yellow = "#ffe16d", start = Math.ceil(value / step - 4), end = Math.floor(value / step + 4);
    c.font = "600 " + (compact ? font * .78 : font * .9) + "px system-ui";
    let outer = 0;
    for (let a = start; a <= end; a++) if (a % 2 === 0) outer = Math.max(outer, c.measureText(side < 0 ? secondary(a * step) : primary(a * step)).width);
    let margin = 5, x = side < 0 ? margin + outer + 11 * scale : W - margin - outer - 11 * scale;
    line(x, top, x, bottom, muted);
    for (let a = start; a <= end; a++) {
      let y = mid + (value / step - a) * per;
      if (y < top || y > bottom) continue;
      let major = a % 2 === 0;
      line(x - (major ? 8 : 4) * scale, y, x + (major ? 8 : 4) * scale, y, muted);
      if (major && Math.abs(y - mid) > font * .9) {
        txt(secondary(a * step), x - 11 * scale, y, "right", muted);
        txt(primary(a * step), x + 11 * scale, y, "left", muted);
      }
    }
    c.lineWidth = 2.2 * scale;
    line(x - 15 * scale, mid, x + 15 * scale, mid, yellow);
    c.lineWidth = 1.4 * scale;
    txt(title, x, top - 13 * scale);
    c.font = "700 " + (compact ? font * .82 : font) + "px system-ui";
    let combined = String(currentSecondary) + "  " + String(currentPrimary), fs = compact ? font * .82 : font;
    let available = W * .28;
    c.font = "700 " + fs + "px system-ui";
    let size = Math.min(fs, fs * available / Math.max(1, c.measureText(combined).width));
    c.font = "700 " + Math.max(7, size) + "px system-ui";
    txt(combined, side < 0 ? 5 : W - 5, bottom + 15 * scale, side < 0 ? "left" : "right", yellow);
    c.font = "600 " + font + "px system-ui";
  }
  let kmh = p.speed * 3.6, mach = p.speed / soundSpeed(p.y), useMach = mach >= cfg.machSwitch, spdStep = tapeStep(kmh, 20), altStep = tapeStep(p.y, 100);
  tape(-1, kmh, spdStep, "SPD", v => v < 0 ? "" : useMach ? (v / 3.6 / soundSpeed(p.y)).toFixed(2) : fmt(v / 3.6), v => v < 0 ? "" : fmt(v), speedSecondary(p.speed, p.y), fmt(kmh) + " km/h");
  tape(1, p.y, altStep, "ALT", v => fmt(v * 3.280839895), v => formatDistance(v), fmt(p.y * 3.280839895) + " ft", formatDistance(p.y));
  if (p.takeoff) txt(p.jumping ? "JUMP · FEET FIRST" : "WINGSUIT LAUNCH", cx, H * (mobile ? .65 : .735), "center", "#ffe16d");
  let aero = p.aero;
  if (aero && !orbitLock && !p.takeoff) {
    let env = flightAuthority(p, boostOn()), warning = p.stalled ? " · STALL" : aero.rho > 1e-8 && aero.lift < gravityAt(p.y) * .55 && p.speed < 45 ? " · LOW LIFT" : "";
    txt("AOA " + (aero.alpha * 180 / Math.PI).toFixed(1) +"° · β "+(aero.beta*180/Math.PI).toFixed(1)+"° · L/D "+ (Number.isFinite(aero.ld) ? aero.ld.toFixed(1) : "∞") + " · RESERVE " + env.available.toFixed(1) + "G" + warning, cx, H * (mobile ? .65 : .735), "center", warning ? "#ffe16d" : muted);
  }
  txt("PITCH " + pitch.toFixed(1) + "°", cx, H * (mobile ? .69 : .77), "center");
  txt("V/S " + (p.vel[1] >= 0 ? "+" : "") + p.vel[1].toFixed(1) + " m/s  ·  BANK " + Math.round(p.bank * 180 / Math.PI) + "°", cx, H * (mobile ? .73 : .8), "center", muted);
  if (cfg.prediction && prediction.points.length > 1) {
    let hit = prediction.hit, segments = prediction.tapeSegments || tapeSegments(prediction.points, prediction.times), progress = predictionProgress(segments, p, world([ p.x, p.y, p.z ])), remaining = Math.max(0, prediction.seconds - progress.time), remainingDistance = Math.max(0, (segments.at(-1)?.end || 0) - progress.station);
    txt((prediction.posture ? "POSE · " : "") + (hit ? "IMPACT " + remaining.toFixed(1) + " s  ·  " + formatDistance(remainingDistance) : (prediction.complete ? "NO HIT " : "LIMITED ") + remaining.toFixed(1) + " s  ·  " + formatDistance(remainingDistance)), cx, H * (mobile ? .77 : .84), "center", hit ? "#ff3333" : prediction.complete ? "#83ffe7" : "#ffdf83");
    if (hit) txt("Impact " + formatDistance(prediction.hitAltitude) + "  ·  " + fmt(prediction.speeds.at(-1) * 3.6) + " km/h", cx, H * (mobile ? .81 : .87), "center", "#eeeeee");
  }
  c.shadowBlur = 0;
  c.shadowOffsetX = c.shadowOffsetY = 0;
}

// Render resolution. The canvas keeps its on-screen size and the browser
// scales the image up, so the HUD stays sharp. With automatic resolution the
// scale drops when the GPU cannot hold the target frame rate and creeps back
// up when it can; it never goes above the chosen maximum.
let resolutionScale = 1, resolutionChanged = 0;
function renderScaleNow() {
  return cfg.autoResolution ? Math.min(cfg.renderScale, resolutionScale) : cfg.renderScale;
}
function adaptResolution(fps, cpu) {
  if (!cfg.autoResolution || !active || settingsOpen) return;
  const target = cfg.targetFps, budget = 1e3 / target, now = performance.now();
  // Only blame the GPU: when JavaScript alone eats most of the frame budget,
  // fewer pixels would not help.
  if (fps < target * .92 && cpu < budget * .75 && resolutionScale > .5) {
    resolutionScale = Math.max(.5, resolutionScale * (fps < target * .7 ? .82 : .92));
    resolutionChanged = now;
  } else if (fps >= target * .97 && resolutionScale < 1 && now - resolutionChanged > 4e3) {
    resolutionScale = Math.min(1, resolutionScale + .05);
    resolutionChanged = now;
  }
}
let fpsCounter = null;
function showFrameRate(fps, cpu) {
  if (!fpsCounter) {
    fpsCounter = document.createElement("div");
    fpsCounter.className = "fpsCounter";
    fpsCounter.setAttribute("aria-hidden", "true");
    const brand = document.querySelector("#hud .brand");
    if (brand) brand.after(fpsCounter); else $("hud").appendChild(fpsCounter);
  }
  fpsCounter.hidden = !cfg.showFps || !active;
  if (!fpsCounter.hidden) fpsCounter.textContent = Math.round(fps) + " FPS · " + cpu.toFixed(1) + " ms CPU · " + Math.round(renderScaleNow() * Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2) * 100) + "% res";
}

function render(dt = 0) {
  let p = player, ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2) * renderScaleNow(), w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  // The old lattice's ground-label depth pass is no longer needed.
  groundDepthReady = false;
  const nest = active ? computeNest(p) : null;
  gl.viewport(0, 0, w, h);
  gl.clearColor(.68, .76, .8, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  processLod();
  let zoom = updateZoom(dt, !!keys.c && active && !settingsOpen), B = basis(p.x, p.z), pos = world([ p.x, p.y, p.z ]), camera = cameraLocalFrame(p), eye = mul(camera.f, -cfg.cameraDistance), target = [ 0, 0, 0 ], up = camera.u;
  if (!cfg.firstPerson) eye = safeChaseEye(pos, B, camera, cfg.cameraDistance, dt);
  let we = add(pos, global(eye, B));
  if (Math.abs(dot(norm(sub(target, eye)), up)) > .97) up = camera.r;
  if (cfg.firstPerson) {
    eye = mul(bodyFrame(p).u, .3);
    we = add(pos, global(eye, B));
    target = add(eye, camera.f);
    up = camera.u;
  } else if (zoom > 1.00001) {
    let f = norm(sub(target, eye)), blend = smooth(clamp((zoom - 1) / .65, 0, 1));
    eye = eye.map((v, i) => mix(v, mul(bodyFrame(p).u, .3)[i], blend));
    we = add(pos, global(eye, B));
    target = add(eye, f);
  }
  let fov = 2 * Math.atan(Math.tan(horizontalToVerticalFov(cfg.fov, w / h) / 2) / zoom), R = radius(), far = Math.max(15e3, Math.hypot(...we) + R + Math.max(cfg.maxHeight, nestReach(nest)) + 1e3), projection = perspective(fov, w / h, .12, far), vm = view(eye, target, up), rot = vm.slice();
  rot[12] = rot[13] = rot[14] = 0;
  let M = [ B[0][0], B[1][0], B[2][0], B[0][1], B[1][1], B[2][1], B[0][2], B[1][2], B[2][2] ], M4 = [ M[0], M[1], M[2], 0, M[3], M[4], M[5], 0, M[6], M[7], M[8], 0, 0, 0, 0, 1 ], wr = matmul(rot, M4), vp = matmul(projection, rot);
  updateTerrainView(p, we, global([ -rot[2], -rot[6], -rot[10] ], B), global([ rot[0], rot[4], rot[8] ], B), global([ rot[1], rot[5], rot[9] ], B), projection, w, h, zoom);
  depthFactor = Math.log2(far + 1);
  const atmosphere = atmosphereFrame(we, B);
  drawSky(eye, target, w / h, fov, up, B, atmosphere);
  bindAtmosphere(atmosphereTerrainLoc, atmosphere);
  if (logDepth) gl.uniform1f(loc.logFar, depthFactor);
  gl.uniformMatrix4fv(loc.vp, false, vp);
  gl.uniform3fv(loc.eye, [ 0, 0, 0 ]);
  gl.uniform1f(loc.fogDistance, atmosphere.H);
  gl.uniform1f(loc.fog, atmosphere.density > 0 ? 1 : 0);
  gl.activeTexture(gl.TEXTURE0);
  ensureSurface();gl.bindTexture(gl.TEXTURE_2D,surfaceTex);
  gl.uniform1i(loc.tex, 0);
  gl.uniform1f(loc.material, cfg.terrainMaterials ? 1 : 0);
  gl.uniform1f(loc.textureStrength, cfg.landscapeTextureStrength);
  bindGridPaint(active ? p : null, we, B, nest);
  bindImpactPaint(we, B);
  gl.uniform3fv(loc.sun, SUN_LOCAL);
  drawPlanet(we, M, B, rot, projection, far);
  setGridPaint(false);
  gl.uniform4f(impactLoc.info, 0, 0, 0, 0);
  drawClouds(eye, target, w / h, fov, up, B, we);
  gl.uniform1f(loc.material, 0);
  gl.uniform1f(loc.fog, 0);
  gl.uniformMatrix3fv(loc.basis, false, IDENTITY);
  gl.uniform3fv(loc.offset, mul(eye, -1));
  if (!cfg.firstPerson && zoom < 1.28) {
    if (cfg.pilotUseGLB && importedPilot) drawImportedPilot(p, vp, eye); else if (cfg.pilotUseGLB && pilotAsset) {
      let data = pilotVertexData(pilotAsset, p, pilotPose);
      draw(bufferPilotData(data));
    } else if (!cfg.pilotClassicMesh || pilotAsset) draw(animatedPilotMesh(p));
  }
  finishGroundDepth(w, h);
  if (active) {
    drawNest(nest, p, we, wr, projection, w, h);
    refreshPrediction(p);
    drawPrediction(p, we, wr, projection, w, h);
  }
  drawInstruments(p);
  let zoomLabel = $("zoomReadout");
  zoomLabel.hidden = zoom <= 1.001;
  zoomLabel.textContent = zoom.toFixed(1) + "×";
  updateTopSpeed(p);
  hudStat("alt", formatHudDistance(p.y));
  hudStat("drop", formatHudDistance(Math.abs(p.y - initialY)));
  let changeLabel = $("altChangeLabel"), changeName = p.y > initialY ? "ascent" : "descent";
  if (changeLabel.textContent !== changeName) changeLabel.textContent = changeName;
  hudStat("dist", formatHudDistance(p.distance));
  hudStat("heading", String((Math.round(360 - p.yaw * 180 / Math.PI) % 360 + 360) % 360).padStart(3, "0") + "°");
  $("gridToggle").textContent = cfg.grid ? "Grid on" : "Grid off";
  $("viewToggle").textContent = cfg.firstPerson ? "1st" : "3rd";
  $("pathToggle").textContent = "Path paused";
  $("boost").textContent = p.grounded ? "JUMP" : "BOOST";
  syncSprint(p);
  $("orbitSelector").hidden=p.grounded||!active;if(p.grounded||!active)setOrbitMenu(false);
  $("mobileBrake").hidden = p.grounded;
  $("mobileBrake").setAttribute("aria-pressed", String(active && brakeOn()));
  hudStat("gload", p.gLoad.toFixed(1));
  let g = gravityAt(p.y);
  hudStat("localGravity", g >= 1e4 || g > 0 && g < .01 ? g.toExponential(2) : g.toFixed(2));
  hudStat("record", formatHudDistance(p.highest));
  let status=$("orbitStatus");
  status.hidden=!orbitCruise&&!orbitLock&&performance.now()>=orbitNoticeUntil;
  const orbitButton=$("orbitCruiseToggle");orbitButton.textContent=orbitCruise?"ORBIT "+orbitCruise.multiplier+"×":"ORBIT";
  $("orbitCruiseToggle").setAttribute("aria-pressed",String(!!orbitCruise));
  $("orbitAvoidToggle").hidden=p.grounded;
  $("orbitAvoidToggle").setAttribute("aria-pressed",String(orbitAvoid));
  $("orbitFreeToggle").hidden=!orbitCruise;
  $("orbitFreeToggle").setAttribute("aria-pressed",String(!!orbitCruise?.free));
  $("orbitFreeToggle").textContent=orbitCruise?.free?"LOCK":"FREE";
  $("rudderLeft").hidden=$("rudderRight").hidden=!launched||crashed||p.grounded;
  $("boost").disabled=!!orbitCruise;$("mobileBrake").disabled=!!orbitCruise;
  status.textContent=orbitCruise?"ORBIT "+orbitCruise.multiplier+"×"+(orbitCruise.free?" FREE":"")+" · "+fmt(p.speed*3.6)+" km/h · "+(orbitAvoid?"AUTO AVOID ON":"AUTO AVOID OFF"):orbitLock? "ORBIT LOCKED · " + formatDistance(orbitLock.alt) + " · " + fmt(p.speed * 3.6) + " km/h" + (orbitLock.alt <= cfg.maxHeight + 1.1 ? " · TERRAIN POSSIBLE" : "") : orbitNotice;
  syncThrottle();
  syncBrake();
}

let perfLast = 0, perfFrames = 0, perfCPU = 0, zoomPhase = 0;

function updateZoom(dt, held) {
  zoomPhase = clamp(zoomPhase + dt * (held ? 1 / 1.5 : -1 / .5), 0, 1);
  return Math.pow(10, smooth(zoomPhase));
}

function syncMenuUI(){document.body.classList.toggle("sticks-swapped",!!cfg.swapSticks);const open=!active||settingsOpen||loadingGame;if(open&&!$("orbitSpeedMenu").hidden)setOrbitMenu(false);
  document.body.classList.toggle("game-menu", open);
  document.documentElement.classList.toggle("game-menu", open);
  $("pause").hidden=!launched;
  if (open) {
    $("menuModelStatus").textContent = $("modelStatus").textContent;
    $("menuPerfStatus").textContent = $("perfStatus").textContent;
  }
}

function frame(t) {
  syncMenuUI();
  let start = performance.now(), dt = last ? Math.min(.15, Math.max(0, (t - last) / 1e3 || 0)) : 0;
  last = t;
  if (active && !settingsOpen && !portraitBlocked()) {
    updateTouchInputs(dt);
    flightTick(dt);
    updatePilotPose(player, dt);
  }
  if(player&&(active||startingFlight)&&!worldPreparing&&!settingsOpen&&!portraitBlocked())render(dt);
  perfFrames++;
  perfCPU += performance.now() - start;
  if(!player){perfFrames=0;perfCPU=0;perfLast=t;requestAnimationFrame(frame);return;}if(!perfLast)perfLast=t;
  if (t - perfLast >= 1e3) {
    const measuredFps = perfFrames * 1e3 / (t - perfLast), measuredCpu = perfCPU / Math.max(1, perfFrames);
    adaptResolution(measuredFps, measuredCpu);
    showFrameRate(measuredFps, measuredCpu);
    $("perfStatus").textContent = (perfFrames * 1e3 / (t - perfLast)).toFixed(0) + " FPS · CPU " + (perfCPU / perfFrames).toFixed(1) + " ms · mesh queue " + queue.length + " · " + (terrainWorkers.length ? terrainWorkers.length + " workers" : "sync") + " · " + Math.round(terrainDrawTriangles / 1e3) + "k tris · " + terrainDrawTrees + " trees" + " / " + (gridInstancing ? "GPU instanced" : "GPU ribbons") + " · LOD " + cfg.terrainPixelTarget.toFixed(1) + " px target · " + terrainDrawPatches + " patches · LOD budget " + leaves.length + "/" + terrainBudget().cap + " · " + Math.round(terrainEstimatedBytes / 1048576) + " MiB est" + (terrainBudgetLimited ? " (memory limited)" : "") + " · " + Math.round(Array.from(chunks.values()).reduce((sum, m) => sum + (m.geometryBytes || 0), 0) / 1048576) + " MiB mesh buffers · " + terrainCompleted.length + " upload pending" + (cfg.prediction && launched && !player.grounded && !crashed ? " · forecast " + (pathRefreshCount * 1e3 / (t - perfLast)).toFixed(0) + " Hz / " + pathComputeMs.toFixed(1) + " ms" : "");
    pathRefreshCount = 0;
    perfLast = t;
    perfFrames = 0;
    perfCPU = 0;
  }
  requestAnimationFrame(frame);
}

function updateWorldKey() {
  return [ cfg.maxHeight, cfg.seed, cfg.planetRadius, cfg.terrainSampleMin, cfg.noiseType, cfg.terrainScale, cfg.octaves, cfg.persistence, cfg.lacunarity, cfg.landBias, cfg.reliefPower, cfg.terrainDetail, cfg.coastDetail, cfg.coastOctaves, cfg.coastPersistence, cfg.coastLacunarity, cfg.rockRelief, cfg.summitWidth, cfg.summitCrownRadius, cfg.summitCliffs, cfg.mountainRuggedness, cfg.valleyCarving, cfg.terrainWarp, cfg.erosion, cfg.terrainAutoWidth, "terrain-v3" ].join(",");
}

function openSettings() {
  if (settingsOpen || loadingGame) return;
  wasActive = active;
  active = false;
  clearTouch();
  settingsOpen = true;
  document.documentElement.classList.add("settings-mode");
  document.body.classList.add("settings-mode");
  try {
    screen.orientation?.unlock?.();
  } catch (e) {}
  worldBefore = updateWorldKey();
  meshBefore = [ cfg.terrainMesh, cfg.terrainTrees, cfg.oceanShading, cfg.distantDetail, cfg.terrainMeshDensity, cfg.treeSpacing, cfg.treeDistanceScale, cfg.forestDetail, cfg.terrainWorkerCount ].join(":");
  lodBefore = [ cfg.terrainPatchMultiplier, cfg.terrainPixelTarget ].join(":");
  $("settings").hidden = false;
  buildSettings();
}

function closeSettings(){
  if(!settingsOpen)return;
  settingsScrollPositions.set(selectedSettingsCategory,$("settingsScroll").scrollTop);
  settingsOpen=false;document.documentElement.classList.remove("settings-mode");document.body.classList.remove("settings-mode");$("settings").hidden=true;
  saveSettings();
  const worldChanged=worldBefore!==updateWorldKey(),meshChanged=meshBefore!==[cfg.terrainMesh,cfg.terrainTrees,cfg.oceanShading,cfg.distantDetail,cfg.terrainMeshDensity,cfg.treeSpacing,cfg.treeDistanceScale,cfg.forestDetail,cfg.terrainWorkerCount].join(":"),lodChanged=lodBefore!==[cfg.terrainPatchMultiplier,cfg.terrainPixelTarget].join(":");
  if(worldChanged){clearChunks();return prepareWorldMenu(false);}
  if(!player){if(meshChanged||lodChanged)clearChunks();$("skyAltitude").value=cfg.startAltitudeKm;syncMenuUI();return;}
  if(meshChanged){clearChunks();pendingTerrainRefresh=2;}
  else if(lodChanged){lastTerrainView=null;pendingTerrainRefresh=Math.max(1,pendingTerrainRefresh);}
  last=0;pathStamp=-Infinity;clearTouch();active=false;
  if(wasActive)return resumeWithTerrain();
  syncMenuUI();
}
let selectedSettingsCategory = "Planet & world", settingsSectionsOpen = new Map(), settingsScrollPositions = new Map();

function settingsGroup(title) {
  if (/Terrain streaming|Forest detail/.test(title)) return "Graphics";
  if (/Settings files|Prototype/.test(title)) return "Files & reset";
  if (/World elevation|Procedural geology|Planet size|Newtonian gravity|Atmosphere/.test(title)) return "Planet & world";
  if (/Terrain rendering|Landscape visibility/.test(title)) return "Graphics";
  if (/Grid/.test(title)) return "Grid";
  if (/Flight physics|Maneuverability|Wingsuit aerodynamics|Flight model|Flight laboratory/.test(title)) return "Flight";
  if (/Flight instruments/.test(title)) return "HUD";
  if (/Summit movement|Mobile touch/.test(title)) return "Controls";
  if (/Terrain mesh/.test(title)) return "Graphics";
  if (/Camera|Pilot appearance/.test(title)) return "Camera & pilot";
  if (/Jetpack|Braking/.test(title)) return "Jetpack";
  return "Other";
}

function touchSafeRanges(body) {
  for (const input of body.querySelectorAll("input[type=range]")) {
    const wrap = document.createElement("div");
    wrap.className = "safe-range";
    input.before(wrap);
    wrap.append(input);
    let gesture = null;
    wrap.addEventListener("pointerdown", e => {
      if (e.pointerType !== "touch" || input.disabled) return;
      const b = input.getBoundingClientRect(), min = Number(input.min), max = Number(input.max), fraction = (Number(input.value) - min) / Math.max(1e-12, max - min), thumb = Math.min(12, b.width / 2), x = b.left + thumb + fraction * Math.max(1, b.width - 2 * thumb);
      if (Math.abs(e.clientX - x) > 23) return;
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: Number(input.value),
        active: false
      };
    });
    wrap.addEventListener("pointermove", e => {
      if (!gesture || e.pointerId !== gesture.id) return;
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      if (!gesture.active) {
        if (Math.abs(dy) > 9 && Math.abs(dy) >= Math.abs(dx)) {
          gesture = null;
          return;
        }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        gesture.active = true;
        try {
          wrap.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      if (input.disabled) return;
      const width = Math.max(1, input.getBoundingClientRect().width - 24), min = Number(input.min), max = Number(input.max);
      input.value = clamp(gesture.start + dx * (max - min) / width, min, max);
      input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
    });
    const end = e => {
      if (gesture?.id !== e.pointerId) return;
      if (gesture.active) input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      gesture = null;
    };
    wrap.addEventListener("pointerup", end);
    wrap.addEventListener("pointercancel", end);
    wrap.addEventListener("lostpointercapture", end);
  }
}

function organizeSettings() {
  const body = $("settingsBody"), nav = $("settingsCategory"), search = $("settingsSearch"), scroll = $("settingsScroll");
  const items = [];
  for (const child of [ ...body.children ]) {
    const title = child.classList.contains("grid-comparison") ? "Grid levels" : child.querySelector("legend")?.textContent || "Other";
    const group = settingsGroup(title), details = document.createElement("details"), summary = document.createElement("summary");
    details.className = "settings-section" + (child.classList.contains("grid-comparison") || child.classList.contains("grid-global") ? " grid-wide" : "");
    summary.textContent = title;
    child.before(details);
    details.append(summary, child);
    details.open = settingsSectionsOpen.get(title) ?? true;
    details.addEventListener("toggle", () => {
      settingsSectionsOpen.set(title, details.open);
    });
    items.push({
      details: details,
      title: title,
      group: group
    });
  }
  const tabs = $("settingsTabs");
  const groups = [ "Planet & world", "Flight", "Jetpack", "Graphics", "Camera & pilot", "Controls", "Grid", "HUD", "Files & reset", "Other" ].filter(g => items.some(x => x.group === g));
  nav.replaceChildren(...groups.map(g => {
    let o = document.createElement("option");
    o.value = g;
    o.textContent = g;
    return o;
  }));
  if (!groups.includes(selectedSettingsCategory)) selectedSettingsCategory = groups[0];
  nav.value = selectedSettingsCategory;
  tabs.replaceChildren(...groups.map(g => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = g;
    b.dataset.group = g;
    b.onclick = () => {
      search.value = "";
      nav.value = g;
      nav.onchange();
    };
    return b;
  }));
  const apply = () => {
    const q = search.value.trim().toLowerCase();
    for (const x of items) {
      x.details.hidden = q ? !(x.title + " " + x.details.textContent).toLowerCase().includes(q) : x.group !== selectedSettingsCategory;
      if (q && !x.details.hidden) x.details.open = true;
    }
    nav.disabled = !!q;
    for (const b of tabs.children) {
      b.setAttribute("aria-pressed", String(!q && b.dataset.group === selectedSettingsCategory));
    }
  };
  nav.onchange = () => {
    settingsScrollPositions.set(selectedSettingsCategory, scroll.scrollTop);
    selectedSettingsCategory = nav.value;
    apply();
    scroll.scrollTop = settingsScrollPositions.get(selectedSettingsCategory) || 0;
  };
  search.oninput = () => {
    apply();
    scroll.scrollTop = 0;
  };
  apply();
  touchSafeRanges(body);
  scroll.scrollTop = settingsScrollPositions.get(selectedSettingsCategory) || 0;
}

async function startFlightLab(kind){if(!settingsOpen)return;await closeSettings();if(loadingGame)return;return beginFlight("lab",kind);}
function spawnFlightLab(kind){clearOrbitModes();
  // Find a reproducible low-altitude location to give the pilot room to recover.
  const R = radius();
  let x = player.x, z = player.z, h = groundHeight(x, z);
  for (let i = 0; i < 48 && h > 5; i++) {
    const xx = (i * .61803398875 % 1 * 2 - 1) * Math.PI * R, zz = Math.asin(2 * (i + .5) / 48 - 1) * R, hh = groundHeight(xx, zz);
    if (hh < h) {
      x = xx;
      z = zz;
      h = hh;
    }
  }
  const y = h + 3e3, rho = airDensity(y), g = gravityAt(y), polar = flightCoefficients(FLIGHT_BASE.trim), trimV = rho > 1e-5 && g > 0 ? Math.sqrt(2 * cfg.pilotMass * g / (rho * cfg.wingArea * Math.hypot(polar.cl, polar.cd))) : 38;
  const scale = rho > 1e-5 ? clamp(Math.sqrt(1.225 / rho), .5, 3) : 1;
  let speed = trimV, path = -Math.atan2(polar.cd, polar.cl), alpha = FLIGHT_BASE.trim;
  if (kind === "dive") {
    speed = 65 * scale;
    path = -Math.PI / 4;
    alpha = FLIGHT_BASE.trim;
  }
  if (kind === "fall") {
    speed = 0;
    path = -Math.PI / 2;
    alpha = 0;
  }
  if (kind === "boost") {
    speed = 0;
    path = Math.PI / 2;
    alpha = 0;
  }
  if (kind === "turn") {
    speed = 45 * scale;
    path = -Math.atan2(polar.cd, polar.cl);
    alpha = FLIGHT_BASE.trim;
  }
  clearTouch();
  orbitLock = null;
  boostLatched = false;
  airAccumulator = 0;
  last = 0;
  chaseFrame = null;
  chaseDistance = null;
  camManual = false;
  camYaw = 0;
  camPitch = .22;
  tapeRunStart = null;
  const yaw = 0, a = levelFrame(yaw, -(path + alpha), 0);
  player = {
    x: x,
    y: y,
    z: z,
    yaw: yaw,
    pitch: -(path + alpha),
    bank: 0,
    attitude: a,
    speed: speed,
    vel: [ 0, speed * Math.sin(path), speed * Math.cos(path) ],
    distance: 0,
    highest: y,
    stalled: false,
    gLoad: 0,
    grounded: false,
    takeoff: false,
    jumping: false,
    flightControl: null,
    walkingPhase: 0
  };
  syncAttitudeReadouts(player);
  initialY = y;
  spawnOrigin = {
    x: x,
    y: y,
    z: z
  };
  resetPilotPose(false);
  pathStamp = -Infinity;
  crashed = false;
  active = launched = true;
  $("msg").hidden = true;
  $("walkLaunch").hidden = true;
  $("pause").textContent = "Pause";
  updateChunks(x, z, true);
  enterFullscreen();
  orbitNotice = "FLIGHT LAB · " + ({
    glide: "steady glide · release controls",
    dive: "45° dive · hold S, then release",
    fall: "free fall · observe gravity",
    boost: "vertical · press boost",
    turn: "banking · hold A or D"
  }[kind] || "test");
  orbitNoticeUntil = performance.now() + 6e3;
}

function buildSettings() {
  const body = $("settingsBody");
  body.innerHTML = "";
  function field(title) {
    let e = document.createElement("fieldset"), l = document.createElement("legend");
    l.textContent = title;
    e.appendChild(l);
    body.appendChild(e);
    return e;
  }
  function text(parent, str, cls = "") {
    let e = document.createElement("div");
    e.className = cls;
    e.textContent = str;
    parent.appendChild(e);
    return e;
  }
  function small(parent, str) {
    let e = document.createElement("small");
    e.textContent = str;
    parent.appendChild(e);
  }
  function thicknessStops() {
    return [ 625e-6, .001, .00125, .0025, .005, .0075, .01, .0125, .015, .02, .025, .03, .04, .05, .06, .07, .08, .09, .1, .125, .15, .16, .175, .2, .225, .25, .3, .35, .4, .45, .5, .55, .6, .65, .7, .75, .8, .85, .9, .95, 1 ];
  }
  function formatThickness(v) {
    let factor = v >= 1 ? 1 : v >= .01 ? 100 : 1e3, unit = v >= 1 ? "m" : v >= .01 ? "cm" : "mm";
    return (v * factor).toLocaleString("en-CA", {
      maximumFractionDigits: 6
    }) + " " + unit;
  }
  function thicknessRange(parent, get, set) {
    let stops = thicknessStops();
    function index(v) {
      let best = 0;
      for (let i = 1; i < stops.length; i++) if (Math.abs(stops[i] - v) < Math.abs(stops[best] - v)) best = i;
      return best;
    }
    let control = range(parent, "World line thickness", 0, stops.length - 1, 1, () => index(get()), v => set(stops[clamp(Math.round(v), 0, stops.length - 1)]), () => formatThickness(get()));
    control.i.setAttribute("aria-label", "World line thickness");
    return control;
  }
  function range(parent, title, min, max, step, get, set, format = v => v) {
    let l = document.createElement("label"), o = document.createElement("output"), i = document.createElement("input"), fine = step % 1 !== 0 && !/logarithmic/i.test(title), drag = null;
    l.textContent = title;
    l.appendChild(o);
    parent.appendChild(l);
    i.type = "range";
    i.min = min;
    i.max = max;
    i.step = fine ? "any" : step;
    function snap(v, increment = step) {
      return clamp(Number((min + Math.round((v - min) / increment) * increment).toPrecision(12)), min, max);
    }
    function readout() {
      let v = get(), str = String(format(v));
      if (fine && Math.abs(v - snap(v)) > 1e-10) {
        let exact = Number(v.toPrecision(10));
        if (str.endsWith("%")) str = Number((v * 100).toPrecision(10)) + "%"; else if (str === String(format(snap(v)))) str += " · " + exact;
      }
      o.textContent = str;
    }
    function refresh() {
      i.value = get();
      readout();
    }
    function apply(v) {
      set(v);
      refresh();
    }
    i.oninput = () => apply(fine ? snap(Number(i.value)) : Number(i.value));
    if (fine) {
      i.title = "Shift-drag: 10× finer; Ctrl-drag: 100× finer";
      i.onpointerdown = e => {
        if (i.disabled || e.button !== 0 || !(e.shiftKey || e.ctrlKey)) return;
        e.preventDefault();
        i.focus?.();
        drag = {
          id: e.pointerId,
          x: e.clientX,
          value: get()
        };
        i.setPointerCapture(e.pointerId);
      };
      i.onpointermove = e => {
        if (!drag || drag.id !== e.pointerId) return;
        e.preventDefault();
        let factor = e.ctrlKey ? .01 : e.shiftKey ? .1 : 1, w = Math.max(1, i.getBoundingClientRect().width);
        drag.value = clamp(drag.value + (e.clientX - drag.x) * (max - min) / w * factor, min, max);
        drag.x = e.clientX;
        apply(snap(drag.value, step * factor));
      };
      i.onpointerup = i.onpointercancel = i.onlostpointercapture = e => {
        if (drag && drag.id === e.pointerId) drag = null;
      };
      i.onkeydown = e => {
        if (![ "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Home", "End" ].includes(e.key)) return;
        e.preventDefault();
        let inc = step * (e.ctrlKey ? .01 : e.shiftKey ? .1 : 1);
        apply(e.key === "Home" ? min : e.key === "End" ? max : snap(get() + ([ "ArrowLeft", "ArrowDown" ].includes(e.key) ? -inc : inc), inc));
      };
    }
    refresh();
    parent.appendChild(i);
    return {
      i: i,
      o: o,
      refresh: refresh
    };
  }
  function check(parent, title, get, set) {
    let l = document.createElement("label"), i = document.createElement("input");
    i.type = "checkbox";
    i.checked = get();
    i.onchange = () => set(i.checked);
    l.appendChild(i);
    l.append(" " + title);
    parent.appendChild(l);
  }
  function select(parent, title, opts, get, set) {
    let l = document.createElement("label"), e = document.createElement("select");
    l.textContent = title;
    parent.appendChild(l);
    for (let [ v, t ] of opts) {
      let o = document.createElement("option");
      o.value = v;
      o.textContent = t;
      e.appendChild(o);
    }
    e.value = get();
    e.onchange = () => set(e.value);
    parent.appendChild(e);
  }
  function buttons(parent, items, fn) {
    let b = document.createElement("div");
    b.className = "presets";
    for (let [ v, n ] of items) {
      let e = document.createElement("button");
      e.textContent = n;
      e.onclick = () => fn(v);
      b.appendChild(e);
    }
    parent.appendChild(b);
  }
  function digitSliders(parent, limit, get, set, unit) {
    let format = v => unit === "m" ? formatDistance(v) : fmt(v) + " " + unit, display = text(parent, format(get()), "readout"), parts = [], units = [ 1e3, 100, 10, 1 ];
    function refresh() {
      display.textContent = format(get());
      for (let i = 0; i < parts.length; i++) {
        parts[i].refresh();
        parts[i].i.disabled = i > 0 && get() === limit;
      }
    }
    for (let i = 0; i < 4; i++) {
      let u = units[i], digit = () => i === 0 ? Math.floor(get() / u) : Math.floor(get() / u) % 10;
      parts.push(range(parent, [ "Thousands", "Hundreds", "Tens", "Ones" ][i], 0, i === 0 ? limit / 1e3 : 9, 1, digit, v => {
        set(clamp(Math.floor(get()) + (v - digit()) * u, 0, limit));
        refresh();
      }, v => format(v * u)));
    }
    refresh();
    return refresh;
  }
  let config = field("Settings files");
  small(config, "Precision adjustment: hold Shift while dragging a continuous slider for 10× finer control, or Ctrl for 100×. Integer, logarithmic and milestone sliders retain their defined steps.");
  config.style.order = "-12";
  config.style.gridColumn = "1/-1";
  small(config, "Export all current settings, including unsaved changes in this menu, to a portable JSON file. Import replaces your local settings; missing fields use this version’s defaults. Files do not contain model binaries, flight progress or personal data. Geometry changes rebuild the planet on Apply & close.");
  let status = text(config, "");
  let picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.style.display = "none";
  config.appendChild(picker);
  buttons(config, [ [ 0, "Export settings (.json)" ], [ 1, "Import settings (.json)" ], [ 2, "Restore factory defaults" ] ], v => {
    if (v === 0) {
      try {
        downloadSettings();
        status.textContent = "Settings export requested.";
      } catch (e) {
        status.textContent = "Export failed: " + e.message;
      }
    } else if (v === 1) picker.click(); else if (confirm("Replace all current settings with the published factory defaults?")) {
      cfg = copyDefaults();
      saveSettings();
      buildSettings();
    }
  });
  picker.onchange = async () => {
    let file = picker.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw Error("Settings file is too large");
      let raw = await file.text();
      parseSettingsFile(raw);
      if (!confirm("Replace current settings with " + file.name + "?")) return;
      importSettingsText(raw);
      buildSettings();
      let note = $("settingsImportStatus");
      if (note) note.textContent = "Imported " + file.name + " — Apply & close to continue.";
    } catch (e) {
      status.textContent = "Import failed: " + e.message;
    } finally {
      picker.value = "";
    }
  };
  status.id = "settingsImportStatus";
  let world = field("World elevation");
  small(world, "Sea level = 0 m. Height or seed changes regenerate terrain and restart. Flight altitude is unrestricted.");
  let heightRefresh = digitSliders(world, 1e5, () => cfg.maxHeight, v => cfg.maxHeight = v, "m");
  buttons(world, [ [ 100, "100 m" ], [ 8849, "Everest" ], [ 2e4, "20 km" ], [ 1e5, "100 km" ] ], v => {
    cfg.maxHeight = v;
    heightRefresh();
  });
  small(world, "Spherical terrain: altitude is radial distance from the center minus sea-level radius. Geometry changes regenerate the world. Gravity follows Newton’s inverse-square law toward the center.");
  let seed = document.createElement("input");
  seed.type = "number";
  seed.value = cfg.seed;
  seed.onchange = () => {
    cfg.seed = Number(seed.value) | 0;
  };
  world.appendChild(seed);
  buttons(world, [ [ 0, "Randomize seed" ] ], () => {
    cfg.seed = Math.floor(Math.random() * 2147483647);
    seed.value = cfg.seed;
  });
  let visibility = field("Landscape visibility");
  small(visibility, "Atmospheric haze now follows the spherical atmosphere settings under Planet & world, rather than an independent distance fog.");
  let planet = field("Planet size · sea-level radius");
  planet.style.order = "-9";
  let radiusRead = text(planet, formatDistance(radius()), "readout"), radiusParts = [], units = [ 1e9, 1e8, 1e7, 1e6, 1e5, 1e4, 1e3, 100, 10, 1 ];
  function radiusRefresh() {
    radiusRead.textContent = formatDistance(radius());
    for (let i = 0; i < radiusParts.length; i++) {
      radiusParts[i].refresh();
      radiusParts[i].i.disabled = i > 0 && radius() === 1e9;
    }
  }
  for (let i = 0; i < units.length; i++) {
    let u = units[i], digit = () => Math.floor(radius() / u) % 10;
    radiusParts.push(range(planet, formatDistance(u) + " place", 0, i === 0 ? 1 : 9, 1, digit, v => {
      cfg.planetRadius = clamp(Math.floor(radius()) + (v - digit()) * u, 1, 1e9);
      radiusRefresh();
    }, v => formatDistance(v * u)));
  }
  radiusRefresh();
  let radiusInput = document.createElement("input");
  radiusInput.type = "number";
  radiusInput.min = 1;
  radiusInput.max = 1e9;
  radiusInput.step = 1;
  radiusInput.value = radius();
  radiusInput.setAttribute("aria-label", "Exact sea-level radius in metres");
  let radiusLabel = document.createElement("label");
  radiusLabel.textContent = "Exact radius (m)";
  planet.append(radiusLabel, radiusInput);
  radiusInput.onchange = () => {
    const v = Number(radiusInput.value);
    if (Number.isFinite(v)) cfg.planetRadius = clamp(Math.round(v), 1, 1e9);
    radiusRefresh();
  };
  buttons(planet, [ [ 100, "100 m" ], [ 1e3, "1 km" ], [ 1e5, "100 km" ], [ 1737400, "Moon" ], [ 6371e3, "Earth" ], [ 6957e5, "Sun" ], [ 1e9, "Max" ] ], v => {
    cfg.planetRadius = v;
    radiusRefresh();
  });
  small(planet, "1 m to 1,000,000 km. By default changing radius preserves sea-level gravity (9.82 m/s²) and recalculates the equivalent mass. Mass mode is optional.");
  let grav = field("Newtonian gravity & planetary mass");
  grav.style.order = "-8";
  select(grav, "Gravity source", [ [ "surface", "Custom sea-level gravity · fixed when radius changes" ], [ "mass", "Planet mass · fixed mass" ] ], () => cfg.gravityMode, v => {
    let mass = effectiveMass(), g = gravityAt(0);
    cfg.gravityMode = v;
    if (v === "mass") cfg.planetMass = clamp(mass, 0, 1e32); else cfg.gravity = clamp(g, 0, 1e12);
    buildSettings();
  });
  let presets = [ [ "", "Choose astronomical body" ], ...celestialBodies.map(b => [ b[0], b[0] ]) ];
  select(grav, "Preset mass + radius", presets, () => "", v => {
    if (v) {
      setCelestialPreset(v, true);
      buildSettings();
    }
  });
  select(grav, "Preset mass only (keep radius)", presets, () => "", v => {
    if (v) {
      setCelestialPreset(v, false);
      buildSettings();
    }
  });
  let gSummary = text(grav, "", "readout"), orbSummary = text(grav, ""), warning = text(grav, "");
  let massInput = document.createElement("input");
  massInput.type = "number";
  massInput.min = 0;
  massInput.max = 1e32;
  massInput.step = "any";
  massInput.value = effectiveMass();
  massInput.disabled = cfg.gravityMode !== "mass";
  grav.appendChild(massInput);
  massInput.setAttribute("aria-label", "Planet mass in kilograms");
  let massSlider = range(grav, "Mass (logarithmic scale)", 0, 32, .01, () => Math.log10(Math.max(1, cfg.planetMass)), v => {
    cfg.planetMass = 10 ** v;
    massInput.value = cfg.planetMass;
    gravityRefresh();
  }, v => (10 ** v).toExponential(3) + " kg");
  massSlider.i.disabled = cfg.gravityMode !== "mass";
  massInput.onchange = () => {
    let v = Number(massInput.value);
    if (Number.isFinite(v) && v >= 0) {
      cfg.planetMass = clamp(v, 0, 1e32);
      massSlider.refresh();
      gravityRefresh();
    }
    massInput.value = cfg.planetMass;
  };
  let gInput = document.createElement("input");
  gInput.type = "number";
  gInput.min = 0;
  gInput.max = 1e12;
  gInput.step = "any";
  gInput.disabled = cfg.gravityMode !== "surface";
  gInput.value = gravityAt(0);
  grav.appendChild(gInput);
  gInput.setAttribute("aria-label", "Custom sea-level gravity in m/s²");
  gInput.onchange = () => {
    let v = Number(gInput.value);
    if (Number.isFinite(v) && v >= 0) {
      cfg.gravity = clamp(v, 0, 1e12);
      gravityRefresh();
    }
  };
  buttons(grav, [ [ 9.82, "Default 9.82 m/s²" ], [ 1.62, "Lunar 1.62 m/s²" ], [ 0, "Zero gravity" ] ], v => {
    cfg.gravityMode = "surface";
    cfg.gravity = v;
    buildSettings();
  });
  function gravityRefresh() {
    let g = gravityAt(0), m = effectiveMass(), r = radius(), rs = 2 * gravitationalParameter() / LIGHT_SPEED ** 2;
    gSummary.textContent = g.toPrecision(5) + " m/s² · " + (g / 9.80665).toPrecision(4) + " Earth g";
    orbSummary.textContent = m.toExponential(5) + " kg · circular " + (orbitSpeed(0) / 1e3).toPrecision(5) + " km/s · escape " + (escapeSpeed(0) / 1e3).toPrecision(5) + " km/s";
    warning.textContent = rs >= r ? "Outside Newtonian validity: radius is inside the Schwarzschild radius. Sandbox only." : rs / r > .01 ? "Relativistic effects significant; Newtonian approximation only." : g > 100 ? "Extreme gravity: ordinary human survival and solid ground are not modeled." : "";
    massInput.value = m;
    gInput.value = g;
    pathStamp = -Infinity;
  }
  gravityRefresh();
  small(grav, "Surface mode keeps the chosen sea-level acceleration constant as radius changes. Gravity still falls with the square of distance from the center. Mass mode instead keeps mass fixed. Mass input is in kilograms (scientific notation accepted). Mass and radius presets are approximate mean values; atmosphere, terrain and survival remain independent sandbox settings. In vacuum the integrator uses a gravity-centered drift and endpoint correction.");
  let originalRadiusRefresh = radiusRefresh;
  radiusRefresh = function() {
    originalRadiusRefresh();
    radiusInput.value = radius();
    gravityRefresh();
  };
  let geo = field("Procedural geology");
  let perfField = field("Performance & resolution");
  check(perfField, "Show FPS counter", () => cfg.showFps, v => {
    cfg.showFps = v;
    if (fpsCounter) fpsCounter.hidden = !v;
  });
  check(perfField, "Automatic resolution", () => cfg.autoResolution, v => {
    cfg.autoResolution = v;
    resolutionScale = 1;
  });
  select(perfField, "Target frame rate", [ 30, 45, 60, 75, 90, 120, 144, 165, 240 ].map(v => [ String(v), v + " FPS" ]), () => String(cfg.targetFps), v => cfg.targetFps = Number(v));
  range(perfField, "Maximum render resolution", .4, 1, .05, () => cfg.renderScale, v => cfg.renderScale = v, v => Math.round(v * 100) + "%");
  small(perfField, "Automatic resolution lowers the 3D image resolution (never the HUD) when your graphics card can't hold the target frame rate, and raises it again when it can. Don't set the target above your monitor's refresh rate. The FPS counter shows frame rate, JavaScript time per frame and current resolution.");
  let renderQuality = field("Terrain rendering & subdivision");
  range(geo, "Finest physical terrain sample spacing", .25, 16, .25, () => cfg.terrainSampleMin, v => cfg.terrainSampleMin = v, v => formatDistance(v));
  small(geo, "Default 1 m nominal vertex spacing. Seeded spherical Perlin remains continuous across patches. Fine noise bands below the sampling resolution are filtered in both the terrain mesh and collision heightfield. Smaller surface details belong in materials. Changing this regenerates the planet.");
  select(geo, "Noise type", [ [ "perlin", "Perlin · gradient noise" ], [ "ridged", "Ridged Perlin" ], [ "billow", "Billow Perlin" ] ], () => cfg.noiseType, v => cfg.noiseType = v);
  range(geo, "Terrain feature scale", 100, 1e5, 100, () => cfg.terrainScale, v => cfg.terrainScale = v, v => formatDistance(v));
  range(geo, "Octaves", 1, 8, 1, () => cfg.octaves, v => cfg.octaves = v);
  range(geo, "Persistence", .1, .85, .01, () => cfg.persistence, v => cfg.persistence = v, v => v.toFixed(2));
  range(geo, "Lacunarity", 1.2, 3.5, .1, () => cfg.lacunarity, v => cfg.lacunarity = v, v => v.toFixed(1));
  range(renderQuality, "Distant terrain polygon density", 1, 4, .1, () => cfg.distantDetail, v => cfg.distantDetail = v, v => v.toFixed(1) + "×");
  small(renderQuality, "Increases medium and distant patch subdivisions. Triangle count grows approximately with the square of this value; reduce on slower devices.");
  range(renderQuality, "Terrain projected sample spacing", .25, 16, .25, () => cfg.terrainPixelTarget, v => cfg.terrainPixelTarget = v, v => v.toFixed(1) + " px");
  small(renderQuality, "Smaller pixel targets request finer geometry using the actual render resolution, camera frustum and projection matrix. Optical zoom requests more distant detail automatically. The terrain quality patch budget can limit the achieved resolution.");
  range(geo, "Coastline complexity", 0, 2, .05, () => cfg.coastDetail, v => cfg.coastDetail = v, v => Math.round(v * 100) + "%");
  range(geo, "Coastline octaves", 1, 16, 1, () => cfg.coastOctaves, v => cfg.coastOctaves = v);
  range(geo, "Coastline persistence", .1, .85, .01, () => cfg.coastPersistence, v => cfg.coastPersistence = v, v => v.toFixed(2));
  range(geo, "Coastline lacunarity", 1.2, 3.5, .1, () => cfg.coastLacunarity, v => cfg.coastLacunarity = v, v => v.toFixed(1));
  check(visibility, "Visual ocean depth shading", () => cfg.oceanShading, v => cfg.oceanShading = v);
  small(visibility, "Ocean depth is color only. Coastlines use normalized fractal spherical Perlin, independent of mountain noise. Mountain colors blend with elevation, climate, and slope.");
  range(geo, "Embedded rock relief", 0, 2, .05, () => cfg.rockRelief, v => cfg.rockRelief = v, v => Math.round(v * 100) + "%");
  range(geo, "Land / ocean bias", -.4, .4, .01, () => cfg.landBias, v => cfg.landBias = v, v => v.toFixed(2));
  range(geo, "Relief exponent", .4, 3, .05, () => cfg.reliefPower, v => cfg.reliefPower = v, v => v.toFixed(2));
  range(geo, "Mountain ruggedness", 0, 1, .05, () => cfg.mountainRuggedness, v => cfg.mountainRuggedness = v, v => Math.round(v * 100) + "%");
  range(geo, "Valley carving", 0, 1, .05, () => cfg.valleyCarving, v => cfg.valleyCarving = v, v => Math.round(v * 100) + "%");
  range(geo, "Domain warp", 0, 1.5, .05, () => cfg.terrainWarp, v => cfg.terrainWarp = v, v => Math.round(v * 100) + "%");
  range(geo, "Erosion", 0, 3, .05, () => cfg.erosion, v => cfg.erosion = v, v => Math.round(v * 100) + "%");
  check(geo, "Scale mountain width with height ceiling", () => cfg.terrainAutoWidth, v => cfg.terrainAutoWidth = v);
  small(geo, "Mountains form long ranges along curving belts. Range heights follow a heavy-tailed curve: one seeded giant massif is always the highest point on the planet, with few ranges near it and many lower ones. Erosion smooths valley floors and concentrates detail on ridges. With width scaling on, a taller height ceiling makes proportionally broader mountains (feature scale is for an 8,849 m ceiling).");
  small(geo, "Layered spherical Perlin heightfield with warped ridges, mountain belts, carved valleys and fine rock relief. A multi-candidate search selects a natural high point near the configured elevation ceiling; selected high points have asymmetric rocky launch ledges with snow on gentler high-altitude surfaces.");
  let global = field("Grid");
  global.className = "grid-global";
  const resetGridBuffers = () => {
    for (const g of nestBuffers) g.key = "";
  };
  check(global, "Show grid", () => cfg.grid, v => cfg.grid = v);
  check(global, "Paint underground parts on the terrain", () => cfg.gridSurfaceLines, v => cfg.gridSurfaceLines = v);
  if (!gridPaintAvailable) small(global, "This graphics device can't paint lines onto the terrain; underground lines are simply hidden.");
  check(global, "Height labels", () => cfg.labels, v => cfg.labels = v);
  small(global, "Each size (rank) draws the cell you are in at full strength, plus rings of neighbouring cells out to its radius, each ring fainter by its loss. A rank never reaches past the next size's cell. Your cell follows your feet on the ground and your head in flight. Ranks fade by themselves once their cells pass faster than 3 per second and are gone by 12 per second, so small cubes clear away as you speed up while big ones stay.");
  range(global, "Label opacity", 0, 3, .05, () => cfg.labelOpacityMultiplier, v => cfg.labelOpacityMultiplier = v, v => v.toFixed(2) + "×");
  range(global, "Maximum label screen size", 24, 144, 2, () => cfg.labelMaxPixels, v => cfg.labelMaxPixels = v, v => v + " px");
  let comparison = document.createElement("div");
  comparison.className = "grid-comparison";
  body.appendChild(comparison);
  function applyGridColumns() {
    if (cfg.settingsColumnsMode === "manual") comparison.style.setProperty("--manual-grid-cols", String(cfg.settingsColumns)); else comparison.style.removeProperty("--manual-grid-cols");
    columnSlider.i.disabled = cfg.settingsColumnsMode !== "manual";
  }
  select(global, "Rank card layout", [ [ "auto", "Automatic columns" ], [ "manual", "Manual column count" ] ], () => cfg.settingsColumnsMode, v => {
    cfg.settingsColumnsMode = v;
    applyGridColumns();
  });
  let columnSlider = range(global, "Rank cards per row", 1, 8, 1, () => cfg.settingsColumns, v => {
    cfg.settingsColumns = v;
    applyGridColumns();
  }, v => v + " columns");
  columnSlider.i.id = "gridColumnsSlider";
  buttons(global, [ [ 4, "4" ], [ 8, "8 · all in a row" ] ], v => {
    cfg.settingsColumns = v;
    cfg.settingsColumnsMode = "manual";
    buildSettings();
  });
  applyGridColumns();
  buttons(global, [ [ 0, "Restore default colours" ], [ 1, "Reset all grid settings" ] ], v => {
    const keys = v ? [ "gridHex", "gridRankEnabled", "gridRankRadius", "gridRankAlpha", "gridRankFalloff", "gridRankMid", "gridRankWidth", "gridRankLabels", "labelOpacityMultiplier", "labelMaxPixels", "gridSurfaceLines", "labels", "grid" ] : [ "gridHex" ];
    for (const k of keys) cfg[k] = JSON.parse(JSON.stringify(defaults[k]));
    resetGridBuffers();
    buildSettings();
  });
  const speedLimit = MAX_CONFIG_SPEED, speedStopsUI = [ 0 ];
  for (let [ end, step ] of [ [ 20, 1 ], [ 100, 5 ], [ 500, 10 ], [ 1e3, 50 ], [ 5e3, 100 ], [ 1e4, 250 ], [ 5e4, 500 ], [ 1e5, 1e3 ], [ 25e4, 5e3 ], [ 1e6, 25e3 ], [ 5e6, 1e5 ], [ 1e7, 25e4 ], [ 5e7, 1e6 ], [ 1e8, 25e5 ], [ 25e7, 5e6 ], [ 1e9, 25e6 ], [ 5e9, 1e8 ], [ 1e10, 25e7 ], [ MAX_CONFIG_SPEED, 5e8 ] ]) for (let v = speedStopsUI.at(-1) + step; v <= end; v += step) speedStopsUI.push(v);
  for (let v of [ LIGHT_SPEED, 2 * LIGHT_SPEED, 5 * LIGHT_SPEED, 10 * LIGHT_SPEED, 25 * LIGHT_SPEED, 50 * LIGHT_SPEED, MAX_CONFIG_SPEED ]) speedStopsUI.push(v);
  speedStopsUI.sort((a, b) => a - b);
  for (let i = speedStopsUI.length - 1; i > 0; i--) if (speedStopsUI[i] === speedStopsUI[i - 1]) speedStopsUI.splice(i, 1);
  function speedText(v) {
    let str = (v * 3.6).toLocaleString("en-CA", {
      maximumFractionDigits: 2
    }) + " km/h";
    return v >= LIGHT_SPEED * .01 ? str + " · " + (v / LIGHT_SPEED).toLocaleString("en-CA", {
      maximumFractionDigits: 3
    }) + " c" : str;
  }
  function speedIndex(v) {
    let lo = 0, hi = speedStopsUI.length - 1;
    while (lo < hi) {
      let m = lo + hi >> 1;
      if (speedStopsUI[m] < v) lo = m + 1; else hi = m;
    }
    return lo > 0 && v - speedStopsUI[lo - 1] < speedStopsUI[lo] - v ? lo - 1 : lo;
  }
  const gridCardRefresh = [];
  function copyGridSetting(key, index) {
    let value = cfg[key][index];
    for (let i = 0; i < gridSizes.length; i++) {
      cfg[key][i] = value;
      if (key === "gridRangeMin") cfg.ranges[i] = Math.max(cfg.ranges[i], value); else if (key === "ranges") cfg.gridRangeMin[i] = Math.min(cfg.gridRangeMin[i], value); else if(key==="gridTimeFullFast")cfg.gridTimeFullSlow[i]=Math.max(cfg.gridTimeFullSlow[i],value);else if(key==="gridTimeFullSlow")cfg.gridTimeFullFast[i]=Math.min(cfg.gridTimeFullFast[i],value);
    }
    for (let refresh of gridCardRefresh) refresh();
  }
  function copyControl(parent, control, key, index) {
    let b = document.createElement("button");
    b.type = "button";
    b.className = "grid-copy-all";
    b.textContent = "Copy to all";
    b.title = "Copy this value to all eight grid levels";
    b.setAttribute("aria-label", "Copy " + key + " from " + formatDistance(gridSizes[index]) + " to all eight grids");
    b.onclick = () => copyGridSetting(key, index);
    parent.appendChild(b);
    return control;
  }
  function speedRange(parent, title, get, set, min = 0, units = "m/s") {
    let factor = units === "km/h" ? 3.6 : 1, stops = speedStopsUI.map(v => units === "km/h" ? Math.round(v * factor) : v).filter(v => v >= min);
    if (stops[0] !== min) stops.unshift(min);
    let limit = units === "km/h" ? MAX_CONFIG_KMH : speedLimit;
    stops = stops.filter(v => v <= limit);
    if (stops.at(-1) !== limit) stops.push(limit);
    function index(v) {
      let lo = 0, hi = stops.length - 1;
      while (lo < hi) {
        let m = lo + hi >> 1;
        if (stops[m] < v) lo = m + 1; else hi = m;
      }
      return lo > 0 && v - stops[lo - 1] < stops[lo] - v ? lo - 1 : lo;
    }
    let l = document.createElement("label"), o = document.createElement("output"), wrap = document.createElement("div"), slider = document.createElement("input"), number = document.createElement("input");
    l.textContent = title;
    l.appendChild(o);
    parent.appendChild(l);
    wrap.className = "grid-speed";
    slider.type = "range";
    slider.min = 0;
    slider.max = stops.length - 1;
    slider.step = 1;
    slider.setAttribute("aria-label", title);
    number.type = "number";
    number.min = min;
    number.max = limit;
    number.step = "any";
    number.setAttribute("aria-label", title + " in " + units);
    wrap.appendChild(slider);
    wrap.appendChild(number);
    parent.appendChild(wrap);
    function refresh() {
      let v = get();
      slider.value = index(v);
      number.value = v;
      o.textContent = speedText(v / factor);
    }
    slider.oninput = () => {
      set(stops[clamp(Math.round(Number(slider.value)), 0, stops.length - 1)]);
      refresh();
    };
    number.onchange = () => {
      let v = Number(number.value);
      if (Number.isFinite(v)) set(clamp(v, min, limit));
      refresh();
    };
    refresh();
    return refresh;
  }
  const percentText = v => Math.round(v * 100) + "%";
  for (let i = 0; i < gridSizes.length; i++) {
    const f = document.createElement("fieldset"), legend = document.createElement("legend"), rings = document.createElement("small");
    legend.textContent = lengthText(gridSizes[i]);
    f.appendChild(legend);
    f.style.borderColor = cfg.gridHex[i];
    comparison.appendChild(f);
    function refreshRings() {
      const out = [], keep = 1 - cfg.gridRankFalloff[i];
      for (let k = 0; k <= Math.min(4, cfg.gridRankRadius[i]); k++) out.push(percentText(cfg.gridRankAlpha[i] * keep ** k));
      rings.textContent = "Ring opacity: " + out.join(" · ") + (cfg.gridRankRadius[i] > 4 ? " …" : "");
    }
    check(f, "Show", () => !!cfg.gridRankEnabled[i], v => cfg.gridRankEnabled[i] = v);
    const colour = document.createElement("input"), colourLabel = document.createElement("label");
    colour.type = "color";
    colour.value = cfg.gridHex[i];
    colour.setAttribute("aria-label", lengthText(gridSizes[i]) + " colour");
    colour.oninput = () => {
      const v = parseGridHex(colour.value);
      if (!v) return;
      cfg.gridHex[i] = v;
      f.style.borderColor = v;
    };
    colourLabel.textContent = "Colour ";
    colourLabel.appendChild(colour);
    f.appendChild(colourLabel);
    range(f, "Radius", 0, 9, 1, () => cfg.gridRankRadius[i], v => {
      cfg.gridRankRadius[i] = v;
      refreshRings();
    }, v => v === 0 ? "your cell only" : v + " · " + (2 * v + 1) + "×" + (2 * v + 1) + "×" + (2 * v + 1));
    range(f, "Your cell's opacity", 0, 1, .01, () => cfg.gridRankAlpha[i], v => {
      cfg.gridRankAlpha[i] = v;
      refreshRings();
    }, percentText);
    range(f, "Opacity lost per ring", 0, 1, .05, () => cfg.gridRankFalloff[i], v => {
      cfg.gridRankFalloff[i] = v;
      refreshRings();
    }, percentText);
    f.appendChild(rings);
    refreshRings();
    range(f, "Line middle opacity", 0, 1, .01, () => cfg.gridRankMid[i], v => cfg.gridRankMid[i] = v, v => Math.round(v * 100) + "% of corner");
    range(f, "Line width", .5, 12, .5, () => cfg.gridRankWidth[i], v => cfg.gridRankWidth[i] = v, v => v + " px");
    check(f, "Height labels", () => !!cfg.gridRankLabels[i], v => cfg.gridRankLabels[i] = v);
    if (gridSizes[i] / radius() > Math.PI / 2) small(f, "Larger than this planet, so it is not drawn.");
  }
  let phy = field("Atmosphere");
  select(phy, "Atmosphere model", [ [ "vacuum", "Vacuum · no aerodynamic forces" ], [ "static", "Constant density" ], [ "atmospheric", "Altitude-dependent density" ] ], () => cfg.terminalMode, v => cfg.terminalMode = v);
  range(phy, "Sea-level air density", 0, 5, .025, () => cfg.airDensity0, v => cfg.airDensity0 = v, v => v.toFixed(3) + " kg/m³");
  range(phy, "Atmosphere scale height", 1e3, 4e4, 100, () => cfg.airScaleHeight, v => cfg.airScaleHeight = v, v => formatDistance(v));
  range(phy, "Light scattering intensity", 0, 3, .05, () => cfg.atmosphereScattering, v => cfg.atmosphereScattering = v, v => v.toFixed(2) + "×");
  check(phy, "Stars in dark sky", () => cfg.spaceStars, v => cfg.spaceStars = v);
  small(phy, "Spherical optical paths link sky and terrain haze to the configured density. Exponential air is rendered to 16 scale heights; the constant-density sandbox uses a finite visual shell. The sun and starfield remain visible in vacuum.");
  small(phy, "Terminal speed is an outcome of forces, not a configured target. The exponential atmosphere is a game approximation.");
  let aero = field("Flight model · baseline");
  small(aero, "One aerodynamic force model. Experimental baseline; coefficients are locked for the first playtests.");
  let trimRead = text(aero, "", "readout");
  function updateTrim() {
    let c = flightCoefficients(FLIGHT_BASE.trim), ratio = c.cl / c.cd, g = gravityAt(0), v = cfg.airDensity0 > 0 && cfg.terminalMode !== "vacuum" ? Math.sqrt(2 * cfg.pilotMass * g / (cfg.airDensity0 * cfg.wingArea * Math.hypot(c.cl, c.cd))) : 0;
    trimRead.textContent = (cfg.pilotMass / cfg.wingArea).toFixed(1) + " kg/m² wing loading · " + (cfg.terminalMode === "vacuum" || cfg.airDensity0 === 0 ? "vacuum" : (v * 3.6).toFixed(0) + " km/h trim estimate · " + ratio.toFixed(2) + ":1 L/D");
  }
  range(aero, "Total flight mass", 50, 140, 1, () => cfg.pilotMass, v => {
    cfg.pilotMass = v;
    updateTrim();
  }, v => v + " kg");
  range(aero, "Reference wing area", .5, 3, .05, () => cfg.wingArea, v => {
    cfg.wingArea = v;
    updateTrim();
  }, v => v.toFixed(2) + " m²");
  updateTrim();
  range(aero, "Input response time", .03, .5, .01, () => cfg.flightInputTime, v => cfg.flightInputTime = v, v => Math.round(v * 1e3) + " ms");
  range(aero,"Extreme attitude recovery",0,1,.5,()=>cfg.flightRecovery??1,v=>cfg.flightRecovery=v,v=>v===1?"Assisted":v===.5?"Natural":"Unassisted");
  small(aero,"W dives, S flares, A/D banks. Body attitude and velocity remain independent. Angular momentum decays naturally; extreme-attitude recovery is optional. Powered and vacuum controls use a sandbox attitude actuator; thrust follows the body axis.");
  buttons(aero, [ [ 0, "Reset flight baseline" ] ], () => {
    for (let k of [ "pilotMass", "wingArea", "terminalMode", "airDensity0", "airScaleHeight", "brakeDrag", "flightInputTime","flightRecovery","brakeMode", "brakeStrength", "brakeThrottle", "boost", "throttle" ]) cfg[k] = defaults[k];
    if (player) player.flightControl = null;
    buildSettings();
  });
  let lab = field("Flight laboratory");
  small(lab, "Start a reproducible airborne test approximately 3 km above low terrain. Uses the current planet, suit and atmosphere; no automatic control inputs. The dive speed is adjusted for air density so the starting aerodynamic pressure is comparable.");
  buttons(lab, [ [ "glide", "Steady glide" ], [ "dive", "45° dive recovery" ], [ "turn", "Banked turn" ], [ "fall", "Free fall" ], [ "boost", "Vertical boost" ] ], startFlightLab);
  small(lab, "For dive recovery, hold S or the pull-up stick for about four seconds, then release. Observe vertical speed and attitude. For a vacuum boost test, select Vacuum in Planet & air first, then press Boost during the vertical test.");
  let hud = field("Flight instruments");
  check(hud, "Aircraft-style instrument HUD", () => cfg.instruments, v => cfg.instruments = v);
  check(hud, "Prediction ribbon ahead (T)", () => cfg.prediction, v => {
    cfg.prediction = v;
    pathStamp = -Infinity;
  });
  range(hud, "Glass ahead (seconds)", .5, 120, .1, () => cfg.predictionSeconds, v => {
    cfg.predictionSeconds = v;
    pathStamp = -Infinity;
  }, v => v.toFixed(1) + " s");
  range(hud, "Prediction opacity", 0, 1, .01, () => cfg.predictionOpacity, v => cfg.predictionOpacity = v, v => Math.round(v * 100) + "%");
  check(hud, "Shattering glass behind you", () => cfg.trail, v => cfg.trail = v);
  range(hud, "Glass behind (seconds)", .5, 180, .1, () => cfg.trailSeconds, v => cfg.trailSeconds = v, v => v.toFixed(1) + " s");
  range(hud, "Trail opacity", 0, 1, .01, () => cfg.trailOpacity, v => cfg.trailOpacity = v, v => Math.round(v * 100) + "%");
  range(hud, "Ribbon width", .2, 8, .1, () => cfg.ribbonWidth, v => cfg.ribbonWidth = v, v => v.toFixed(1) + " m");
  small(hud, "A glass slab runs under you along your path, as wide as your wings and banked like them. It is cut into tiles fixed to the world, sized and coloured like the grid ranks (white 1 m, green 10 m, blue 100 m …), so they slide past as you fly; sizes fade out by the same speed rule as the grid. Ahead it is clear glass with bright edges and turns red where you would hit the ground; behind it cracks, sheds shards and fades over the time you set. G-load measures aerodynamic and propulsion acceleration excluding gravity.");
  let ground = field("Summit movement");
  speedRange(ground, "Walking pace (m/s)", () => cfg.walkSpeed, v => cfg.walkSpeed = v, .5);
  speedRange(ground, "Peak running speed (m/s)", () => cfg.runSpeed, v => cfg.runSpeed = v, 3);
  range(ground, "Ground acceleration", .5, 10, .25, () => cfg.groundAcceleration, v => cfg.groundAcceleration = v, v => v + " m/s²");
  range(ground, "Sprint acceleration multiplier", 1, 5, .25, () => cfg.sprintMultiplier, v => cfg.sprintMultiplier = v, v => v.toFixed(2) + "×");
  range(ground, "Ground deceleration", .5, 15, .25, () => cfg.groundDeceleration, v => cfg.groundDeceleration = v, v => v + " m/s²");
  range(ground, "Maximum uphill walking slope", 15, 65, 1, () => cfg.climbSlope, v => cfg.climbSlope = v, v => v + "°");
  range(ground, "Downhill sliding threshold", 20, 75, 1, () => cfg.slideSlope, v => cfg.slideSlope = v, v => v + "°");
  range(ground, "Unrecoverable landing slope (90° = off)", 45, 90, 1, () => cfg.crashSlope, v => cfg.crashSlope = v, v => v === 90 ? "Off" : v + "°");
  range(ground, "Sliding friction", 0, .8, .02, () => cfg.slideFriction, v => cfg.slideFriction = v, v => v.toFixed(2));
  speedRange(ground, "Jump velocity (m/s)", () => cfg.jumpSpeed, v => cfg.jumpSpeed = v, 1);
  select(ground, "Crash respawn", [ [ "summit", "Summit" ], [ "nearby", "Last safe ground" ] ], () => cfg.crashMode, v => cfg.crashMode = v);
  check(ground, "Random seed on restart", () => cfg.randomOnRestart, v => cfg.randomOnRestart = v);
  check(ground, "Floating touch joysticks", () => cfg.floatingSticks, v => cfg.floatingSticks = v);
  check(ground, "Swap thumbsticks (pitch left, bank right)", () => cfg.swapSticks, v => cfg.swapSticks = v);
  small(ground, "Recoverable impacts stay at the collision location. Moderate steep slopes slide downhill; extreme landing slopes restart at the summit. Walking off a cliff still enters flight. Sea level is a walkable surface for this sandbox. Full movement input gradually accelerates to peak running speed. Half analog deflection targets walking pace. Shift / RUN toggles extra acceleration, not a higher speed cap. Turning sprint off does not reduce achieved speed. Space / Jump with no forward or backward input is vertical. Moving jumps remain upright on safe terrain; forward jumps into a dangerous drop immediately unfold the suit. Neutral airborne controls hold body orientation; gravity and aerodynamics still change the flight path. Release Space / Jump before pressing again for boost. Sprint resets on takeoff or restart.");
  let streaming = field("Terrain streaming");
  range(streaming, "Generation workers (0 = automatic)", 0, 6, 1, () => cfg.terrainWorkerCount, v => cfg.terrainWorkerCount = v, v => v === 0 ? "Auto" : v + " workers");
  small(streaming, "Terrain and tree meshes are generated on Web Workers when available. Root patches and nearby terrain are prioritized; completed geometry is uploaded in small batches. Automatic uses up to 4 workers on mobile and 6 on desktop, subject to available CPU cores.");
  let forest = field("Forest detail");
  range(forest, "Tree sample spacing", 4, 30, 1, () => cfg.treeSpacing, v => cfg.treeSpacing = v, v => v + " m");
  range(forest, "Tree mesh coverage multiplier", 1, 5, .25, () => cfg.treeDistanceScale, v => cfg.treeDistanceScale = v, v => v.toFixed(2) + "×");
  range(forest, "Forest grove detail", 0, 2, .1, () => cfg.forestDetail, v => cfg.forestDetail = v, v => v.toFixed(1) + "×");
  range(forest, "Minimum visible 3D tree height", 0, 12, .5, () => cfg.treeGeometryPixels, v => cfg.treeGeometryPixels = v, v => v === 0 ? "Always draw" : v + " px");
  small(forest, "Small distant trees are represented by mipmapped canopy textures. Optical zoom can bring individual tree geometry back into view.");
  small(forest, "Individual conifers use progressively simpler geometry on larger patches. The distant landscape uses climate-aware forest coverage and material contrast; it does not render millions of full trees.");
  let quality = field("Terrain mesh detail");
  check(quality, "Detailed terrain materials", () => cfg.terrainMaterials, v => cfg.terrainMaterials = v);
  range(quality, "Landscape texture relief and contrast", 0, 2, .1, () => cfg.landscapeTextureStrength, v => cfg.landscapeTextureStrength = v, v => v.toFixed(1) + "×");
  check(quality, "Volumetric clouds", () => cfg.clouds, v => cfg.clouds = v);
  select(quality, "Cloud quality", [ [ "low", "Low · 14 volume samples" ], [ "balanced", "Balanced · 24 volume samples" ], [ "high", "High · 36 volume samples" ] ], () => cfg.cloudQuality, v => cfg.cloudQuality = v);
  range(quality, "Cloud coverage", 0, 1, .01, () => cfg.cloudCoverage, v => cfg.cloudCoverage = v, v => Math.round(v * 100) + "%");
  check(quality, "Nearby conifer trees", () => cfg.terrainTrees, v => cfg.terrainTrees = v);
  select(quality, "Polygon density", [ [ "low", "Low · economy" ], [ "balanced", "Balanced · dense close terrain" ], [ "high", "High · dense terrain" ], [ "ultra", "Ultra · maximum geometry" ] ], () => cfg.terrainMesh, v => cfg.terrainMesh = v);
  range(quality, "Geometry patch budget multiplier", .5, 4, .25, () => cfg.terrainPatchMultiplier, v => cfg.terrainPatchMultiplier = v, v => v.toFixed(2) + "×");
  range(quality, "Mesh subdivisions multiplier", .5, 2, .125, () => cfg.terrainMeshDensity, v => cfg.terrainMeshDensity = v, v => v.toFixed(3) + "×");
  small(quality, "Experimental geometry range: patch budget controls how many terrain pieces may be refined; mesh density controls subdivisions per piece. Both increase memory and generation cost. A 2× subdivision multiplier can produce roughly 4× triangles per patch. A conservative requested-mesh estimate limits optional refinement to 256 MiB on mobile or 512 MiB on desktop; critical ground patches may exceed this allowance.");
  buttons(quality, [ [ 1, "Baseline" ], [ 1.5, "1.5× patches" ], [ 2, "2× patches" ], [ 4, "4× stress test" ] ], v => {
    cfg.terrainPatchMultiplier = v;
    buildSettings();
  });
  range(quality, "Physical rock relief", 0, 2, .1, () => cfg.terrainDetail, v => cfg.terrainDetail = v, v => Math.round(v * 100) + "%");
  range(quality, "Rounded summit radius", 0, 10, .5, () => cfg.summitCrownRadius, v => cfg.summitCrownRadius = v, v => v === 0 ? "Off" : v + " m");
  check(quality, "Natural cliff launch peaks", () => cfg.summitCliffs, v => cfg.summitCliffs = v);
  range(quality, "Crest detail wavelength", 2, 10, .5, () => cfg.summitWidth, v => cfg.summitWidth = v, v => v + " m");
  small(quality, "Green valleys, climate-aware forests, exposed rock, alpine snow and stable 512px mipmapped materials. High and Ultra increase mesh subdivisions and distance coverage; the performance readout shows rendered triangles and trees. Nearby trees are deterministic visual geometry; distant forests use terrain colors. Continuous high-resolution heightfield: local mesh refinement is guaranteed before distant terrain receives its polygon budget. Distant meshes filter frequencies too fine for their vertex spacing. Collision always samples full detail. Ridged noise has rounded crests; selected natural high points have walkable asymmetric shelves and optional steep carved headwalls opening into the valley; no raised launch mounds.");
  let controls = field("Camera");
  check(controls, "First-person view", () => cfg.firstPerson, v => cfg.firstPerson = v);
  range(controls, "Camera distance", ZOOM_MIN_STEP, ZOOM_MAX_STEP, 1, () => cfg.cameraZoomStep, v => {
    cfg.cameraZoomStep = v;
    cfg.cameraDistance = zoomDistance(v);
  }, v => lengthText(zoomDistance(v)) + " · step " + v);
  range(controls, "Horizontal field of view", 40, 140, 1, () => cfg.fov, v => cfg.fov = v, v => v + "°");
  check(controls, "Follow velocity in flight (smooth chase camera)", () => cfg.velocityCamera, v => {
    cfg.velocityCamera = v;
  });
  small(controls, "Takeoff retains the running heading. Third-person camera orbits through all 360 degrees; terrain obstruction shortens its distance instead of flipping the view. Wheel detents adjust separation by 0.5 m; mobile pinch moves away and spread moves closer. Camera zoom never changes physical forces. Camera separation settles independently of flight speed. Optical FOV and hold-C zoom are independent.");
  range(controls, "Chase camera recovery speed", 2, 20, .5, () => cfg.cameraRecovery, v => cfg.cameraRecovery = v, v => v.toFixed(1));
  check(controls, "Return camera behind player", () => cfg.autoCamera, v => cfg.autoCamera = v);
  check(controls, "Fixed world heading (instead of player-relative camera)", () => cfg.worldCamera, setWorldCamera);
  let cameraControls = controls;
  controls = field("Jetpack & braking");
  let boostGInput = document.createElement("input");
  boostGInput.type = "number";
  boostGInput.min = 0;
  boostGInput.max = 1e3;
  boostGInput.step = "any";
  boostGInput.setAttribute("aria-label", "Maximum booster acceleration in Earth-standard G");
  let boostGSlider = range(controls, "Maximum booster acceleration (G)", 0, 1e3, .1, () => cfg.boost / STANDARD_G, v => {
    cfg.boost = clamp(v, 0, 1e3) * STANDARD_G;
    boostGInput.value = v;
    pathStamp = -Infinity;
  }, v => formatBoostG(v * STANDARD_G) + " · " + (v * STANDARD_G).toLocaleString("en-CA", {
    maximumFractionDigits: 2
  }) + " m/s²");
  boostGInput.value = Number((cfg.boost / STANDARD_G).toFixed(6));
  controls.appendChild(boostGInput);
  function setBoostG(v) {
    if (Number.isFinite(v)) cfg.boost = clamp(v, 0, 1e3) * STANDARD_G;
    boostGInput.value = Number((cfg.boost / STANDARD_G).toFixed(6));
    boostGSlider.refresh();
    pathStamp = -Infinity;
  }
  boostGInput.onchange = () => setBoostG(Number(boostGInput.value));
  buttons(controls, [ [ 0, "0 G" ], [ 1, "1 G" ], [ 5, "5 G" ], [ 10, "10 G" ], [ 100, "100 G" ], [ 1e3, "1,000 G" ] ], setBoostG);
  small(controls, "One G is 9.80665 m/s², independent of local planetary gravity. Throttle scales this maximum. Thrust is applied along the actual body headward axis, not along the velocity or camera. Gravity and drag remain active; pitching up redirects thrust and can only climb if the net forces and momentum permit.");
  range(controls, "Booster throttle", 0, 1, .01, () => cfg.throttle, v => setThrottle(v), v => Math.round(v * 100) + "%");
  select(controls, "Brake mechanism", [ [ "air", "Aerodynamic brake" ], [ "powered", "Powered reverse assist" ] ], () => cfg.brakeMode, v => cfg.brakeMode = v);
  range(controls, "Air brake extra drag coefficient", 0, 3, .05, () => cfg.brakeDrag, v => cfg.brakeDrag = v, v => v.toFixed(2));
  range(controls, "Powered brake acceleration", 0, 200, 1, () => cfg.brakeStrength, v => cfg.brakeStrength = v, v => v + " m/s²");
  range(controls, "Brake throttle", 0, 1, .01, () => cfg.brakeThrottle, v => setBrakeThrottle(v), v => Math.round(v * 100) + "%");
  range(cameraControls, "Switch speed tape to Mach at", .5, 1, .05, () => cfg.machSwitch, v => cfg.machSwitch = v, v => "M " + v.toFixed(2));
  range(cameraControls, "Mouse yoke full-deflection travel", 40, 300, 5, () => cfg.yokeRange, v => cfg.yokeRange = v, v => v + " px");
  small(controls, "Left drag (or a one-finger touch drag) adjusts the camera offset in yaw and pitch without moving the character. The velocity-following chase camera recenters after look input ends in flight. Right drag acts like an analog WASD controller: up/down walks forward/back on the ground or dives/pulls up in flight; left/right turns on the ground or banks in flight; Alt / Hold brake slows actual velocity. Adjust live throttle with Q/E or the HUD; hold Space/BOOST, or toggle continuous boost with B. O / ORBIT opens the orbital speed selector (1×–25× or Off). Q/E steer yaw without banking in Orbit; U toggles automatic orbit terrain avoidance. Terrain impacts remain enabled.");
  let touch = field("Mobile touch controls");
  range(touch, "Radial dead zone", .05, .35, .01, () => cfg.touchDeadzone, v => cfg.touchDeadzone = v, v => Math.round(v * 100) + "%");
  range(touch, "Directional (cross-axis) dead zone", 0, .3, .01, () => cfg.touchAxisDeadzone, v => cfg.touchAxisDeadzone = v, v => Math.round(v * 100) + "%");
  range(touch, "Fine-control response curve", 1, 3, .05, () => cfg.touchCurve, v => cfg.touchCurve = v, v => v.toFixed(2));
  range(touch, "Input smoothing", 0, .2, .005, () => cfg.touchSmoothing, v => cfg.touchSmoothing = v, v => Math.round(v * 1e3) + " ms");
  range(touch, "Control opacity", .25, 1, .05, () => cfg.touchOpacity, v => cfg.touchOpacity = v, v => Math.round(v * 100) + "%");
  range(touch, "Touch camera look speed", .25, 3, .05, () => cfg.touchLookSpeed, v => cfg.touchLookSpeed = v, v => v.toFixed(2) + "×");
  range(touch, "Two-finger look return speed", .5, 8, .1, () => cfg.touchLookReturn, v => cfg.touchLookReturn = v, v => v.toFixed(1) + "/s");
  small(touch, "Landscape only. Left stick banks / turns (left-right only); right stick pitches / walks (up-down only). Swap thumbsticks mirrors them. YAW buttons still steer without banking. On the open screen, drag one finger to move the camera (left-right orbits, up-down tilts) and it stays there; drag two fingers for a temporary look that eases back to the previous view when you let go; pinch with the same two fingers for chase distance. Dead zone, response curve and smoothing apply to each stick along its own axis.");
  let character = field("Pilot appearance");
  check(character, "Use Mint Wingsuit Flyer GLB", () => cfg.pilotUseGLB, v => {
    cfg.pilotUseGLB = v;
    updatePilotStatus();
  });
  let glbFile = document.createElement("input");
  glbFile.type = "file";
  glbFile.accept = ".glb,model/gltf-binary";
  glbFile.setAttribute("aria-label", "Import Wingsuit Flyer GLB");
  glbFile.onchange = () => importPilotFile(glbFile.files[0]);
  character.appendChild(glbFile);
  let glbStatus = document.createElement("small");
  glbStatus.id = "pilotGLBStatus";
  glbStatus.textContent = importedPilotStatus;
  character.appendChild(glbStatus);
  check(character, "Reference reconstruction (GLB disabled)", () => !cfg.pilotClassicMesh, v => {
    cfg.pilotClassicMesh = !v;
    updatePilotStatus();
  });
  check(character, "Articulated character animations", () => cfg.pilotAnimation, v => cfg.pilotAnimation = v);
  range(character, "Character height", 1.2, 2.3, .01, () => cfg.pilotScale, v => cfg.pilotScale = v, v => v.toFixed(2) + " m");
  small(character, "The original Mint GLB now has a runtime walking rig: folded membranes, alternating arms and legs, grounded feet and an exact original spread-wing flight pose. Disable Articulated character animations to compare the untouched static pose. Other unrecognized GLBs remain static. Imported files are stored locally; the packaged model loads automatically.");
  let system = field("Prototype");
  small(system, "Planet laboratory. Real spherical terrain and articulated original Wingsuit Lowpoly model by simon.nzc (CC BY 4.0). See assets/WINGSUIT-CREDITS.md for attribution. Extreme-radius precision, terrain cracks and mobile performance require playtesting.");
  small(system, "Factory reset and JSON import/export are available in Settings files.");
  organizeSettings();
}

addEventListener("keydown", e => {
  let k = e.key.toLowerCase();
  if (loadingGame) return;
  if (settingsOpen) {
    if (k === "escape") closeSettings();
    return;
  }
  if ([ "INPUT", "SELECT", "TEXTAREA" ].includes(e.target?.tagName) && !active) return;
  if(k==="escape"&&!$("orbitSpeedMenu").hidden){e.preventDefault();setOrbitMenu(false);return;}if(k==="escape"||k==="p"||k==="k"){
    e.preventDefault();
    if (e.repeat) return;
    if (k === "k") {
      if (active) pause();
      $("controlHelp").open = true;
      return;
    }
    if (active) pause(); else if (launched && !crashed && k === "p") launch(); else if (launched && !crashed && k === "escape" && !isFullscreen() && performance.now() - lastFullscreenExit > 500) launch();
    return;
  }
  if (!active) {
    if (!e.repeat && k === "enter" && ![ "BUTTON", "SUMMARY", "INPUT", "SELECT" ].includes(e.target?.tagName)) {
      e.preventDefault();
      launch();
    } else if (!e.repeat && k === "l" && !launched) {
      e.preventDefault();
      walkLaunch();
    }
    return;
  }
  if ([ "throttleLive", "brakeLive" ].includes(e.target?.id) && [ "arrowup", "arrowdown", "arrowleft", "arrowright", "home", "end", "pageup", "pagedown" ].includes(k)) return;
  if (k === " ") {
    e.preventDefault();
    if (!e.repeat && !spaceDown) {
      spaceDown = true;
      pressJumpBoost();
    }
    return;
  }
  if (k === "shift") {
    if (!e.repeat) toggleSprint();
    return;
  }
  if (k === "z" || k === "x") {
    e.preventDefault();
    setBrakeThrottle(cfg.brakeThrottle + (k === "x" ? .05 : -.05));
    saveSettings();
    return;
  }
  if (k === "alt") {
    e.preventDefault();
    if (orbitLock && active) releaseOrbit();
    pathStamp = -Infinity;
  }
  if(k==="q"||k==="e"){e.preventDefault();if(orbitCruise){keys[k]=true;return;}
    setThrottle(cfg.throttle + (k === "e" ? .05 : -.05));
    saveSettings();
    return;
  }
  keys[k] = true;
  if ([ " ", "arrowup", "arrowdown", "arrowleft", "arrowright", "enter" ].includes(k)) e.preventDefault();
  if (orbitLock && active && [ "w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " " ].includes(k)) releaseOrbit();
  if (e.repeat) return;
  if(k==="o"||k==="i")toggleOrbitMenu();if(k==="u")toggleOrbitAvoid();if(k==="y")toggleOrbitFree();
  if (k === "b") toggleBoostLatch();
  if (k === "enter" && !active) launch();
  if (k === "l" && !launched && !active) walkLaunch();
  if (k === "p") pause();
  if (k === "r") restartWorld();
  if (k === "v") {
    clearCameraPinch();
    cfg.firstPerson = !cfg.firstPerson;
    saveSettings();
  }
  if (k === "t") {
    cfg.prediction = !cfg.prediction;
    pathStamp = -Infinity;
    saveSettings();
  }
  if (k === "h") {
    cfg.instruments = !cfg.instruments;
    saveSettings();
  }
  if (k === "f") fullscreen();
  if (k === "g") {
    cfg.grid = !cfg.grid;
    saveSettings();
  }
});

addEventListener("keyup", e => {
  if (e.key === " ") {
    releaseJumpBoost();
    e.preventDefault();
    return;
  }
  keys[e.key.toLowerCase()] = false;
  if (e.key.toLowerCase() === "alt") {
    e.preventDefault();
    pathStamp = -Infinity;
  }
});

function pauseOnFocusLoss() {
  releaseJumpBoost();
  boostLatched = false;
  clearTouch();
  if (active) pause();
}

addEventListener("blur", pauseOnFocusLoss);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseOnFocusLoss();
});

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

let fullscreenPending = false, previousFullscreen = isFullscreen(), lastFullscreenExit = -Infinity;

function lockLandscape() {
  if ((active || startingFlight) && !settingsOpen && mobile && isFullscreen()) try {
    screen.orientation?.lock?.("landscape")?.catch?.(() => {});
  } catch (e) {}
}

function portraitBlocked() {
  return active && !settingsOpen && mobile && matchMedia("(orientation:portrait)").matches;
}

function enterFullscreen() {
  if (isFullscreen()) {
    lockLandscape();
    return;
  }
  if (fullscreenPending) return;
  let root = document.documentElement, request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) return;
  try {
    fullscreenPending = true;
    let result = request.call(root);
    if (result && typeof result.then === "function") Promise.resolve(result).then(lockLandscape).catch(() => {}).finally(() => {
      fullscreenPending = false;
    }); else fullscreenPending = false;
  } catch (e) {
    fullscreenPending = false;
  }
}

function fullscreen() {
  if (!isFullscreen()) {
    enterFullscreen();
    return;
  }
  let exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    let result = exit?.call(document);
    result?.catch?.(() => {});
  } catch (e) {}
}

function syncFullscreen() {
  let on = isFullscreen(), b = $("full"), left = previousFullscreen && !on;
  previousFullscreen = on;
  if (on) lockLandscape(); else if (mobile) try {
    screen.orientation?.unlock?.();
  } catch (e) {}
  b.textContent = on ? "Exit full" : "Full";
  b.setAttribute("aria-pressed", String(on));
  if (left) {
    lastFullscreenExit = performance.now();
    if (active && !settingsOpen && !crashed) {
      pause();
      $("msg").querySelector("p").textContent = "Fullscreen exited. Resume to return to fullscreen.";
    }
  }
}

let portraitMedia = matchMedia("(orientation:portrait)");

portraitMedia.addEventListener?.("change", () => {
  if (mobile) {
    clearTouch();
    last = 0;
    if (isFullscreen()) lockLandscape();
  }
});

document.addEventListener("fullscreenchange", syncFullscreen);

document.addEventListener("webkitfullscreenchange", syncFullscreen);

$("pause").onclick = pause;

$("quickPause").onclick = pause;

function restartWorld(){if(loadingGame)return;if(cfg.randomOnRestart){cfg.seed=Math.floor(Math.random()*2147483647);saveSettings();clearChunks();}return prepareWorldMenu(false);}
$("restart").onclick = restartWorld;

$("walkLaunch").onclick = walkLaunch;

$("viewToggle").onclick = () => {
  clearCameraPinch();
  cfg.firstPerson = !cfg.firstPerson;
  saveSettings();
};

$("pathToggle").onclick = () => {};

$("pathToggle").disabled = true;

$("pathToggle").title = "Disabled during flight model validation";

$("brakeLive").oninput = e => setBrakeThrottle(Number(e.target.value) / 100);

$("brakeLive").onchange = saveSettings;

$("brakeDown").onclick = () => {
  setBrakeThrottle(cfg.brakeThrottle - .05);
  saveSettings();
};

$("brakeUp").onclick = () => {
  setBrakeThrottle(cfg.brakeThrottle + .05);
  saveSettings();
};

$("brakeButton").onpointerdown = e => {
  if (!active || player.grounded) return;
  e.preventDefault();
  $("brakeButton").setPointerCapture(e.pointerId);
  if (orbitLock) releaseOrbit();
  brakeHeld = true;
  pathStamp = -Infinity;
};

$("brakeButton").onpointerup = $("brakeButton").onpointercancel = $("brakeButton").onlostpointercapture = () => {
  brakeHeld = false;
  pathStamp = -Infinity;
};

$("throttleLive").oninput = e => setThrottle(Number(e.target.value) / 100);

$("throttleLive").onchange = saveSettings;

$("throttleDown").onclick = () => {
  setThrottle(cfg.throttle - .05);
  saveSettings();
};

$("throttleUp").onclick = () => {
  setThrottle(cfg.throttle + .05);
  saveSettings();
};

$("boostLatch").onclick = toggleBoostLatch;

$("orbitCruiseToggle").onclick=toggleOrbitMenu;
$("orbitSpeedExpand").onclick=toggleOrbitMenu;
for(const b of $("orbitSpeedMenu").querySelectorAll("[data-orbit-speed]"))b.onclick=()=>selectOrbitSpeed(Number(b.dataset.orbitSpeed));
document.addEventListener("pointerdown",e=>{if(!$("orbitSpeedMenu").hidden&&!$("orbitSelector").contains(e.target))setOrbitMenu(false);});
$("orbitAvoidToggle").onclick=toggleOrbitAvoid;
$("orbitFreeToggle").onclick=e=>{e.preventDefault();toggleOrbitFree();};
bindOrbitRudder("rudderLeft",-1);bindOrbitRudder("rudderRight",1);

$("launch").onclick = launch;

$("full").onclick = fullscreen;

$("settingsOpen").onclick = openSettings;

$("settingsClose").onclick = closeSettings;

$("gridToggle").onclick = () => {
  cfg.grid = !cfg.grid;
  saveSettings();
};
// Center dead zone plus sloped axial dead zone: exact zero perpendicular to cardinal commands.

function stickVector(x, y, dead = .16, curve = 1.65, axis = .1) {
  let m = Math.hypot(x, y);
  if (m <= dead) return [ 0, 0 ];
  let scale = Math.max(1, m), u = x / scale, v = y / scale;
  let ax = Math.max(axis, Math.abs(v) * axis * 1.5), ay = Math.max(axis, Math.abs(u) * axis * 1.5);
  let filter = (n, d) => Math.sign(n) * Math.max(0, (Math.abs(n) - d) / (1 - d));
  let sx = filter(u, ax), sy = filter(v, ay), length = Math.hypot(sx, sy);
  if (length < 1e-9) return [ 0, 0 ];
  let gain = Math.pow(clamp((Math.min(m, 1) - dead) / (1 - dead), 0, 1), curve);
  return [ sx === 0 ? 0 : sx / length * gain, sy === 0 ? 0 : sy / length * gain ];
}

function smoothStick(value, target, dt, smoothing) {
  let t = smoothing <= 0 ? 1 : 1 - Math.exp(-dt / smoothing);
  return [ 0, 1 ].map(i => target[i] === 0 ? 0 : mix(value[i], target[i], t));
}

// axis "x" or "y" locks a stick to one direction (input and knob travel); null keeps it two-axis.
function bindStick(id, set, axis = null) {
  let e = $(id), knob = e.querySelector("i"), pid = null, origin = null, target = [ 0, 0 ], value = [ 0, 0 ], reach = 1;
  function reset() {
    let old = pid;
    pid = null;
    origin = null;
    target = value = [ 0, 0 ];
    set(value);
    knob.style.transform = "";
    if (old !== null && e.hasPointerCapture?.(old)) e.releasePointerCapture(old);
  }
  stickResets.push(reset);
  stickUpdates.push(dt => {
    if (pid === null) return;
    value = smoothStick(value, target, dt, cfg.touchSmoothing);
    set(value);
  });
  function move(ev) {
    if (ev.pointerId !== pid || !active) return;
    let x = axis === "y" ? 0 : (ev.clientX - origin[0]) / reach, y = axis === "x" ? 0 : (ev.clientY - origin[1]) / reach, m = Math.max(1, Math.hypot(x, y));
    target = stickVector(x, y, cfg.touchDeadzone, cfg.touchCurve, cfg.touchAxisDeadzone);
    value = value.map((v, i) => target[i] === 0 ? 0 : v);
    set(value);
    knob.style.transform = "translate(" + x / m * reach + "px," + y / m * reach + "px)";
  }
  e.onpointerdown = ev => {
    if (!active || portraitBlocked() || pid !== null) return;
    ev.preventDefault();
    let r = e.getBoundingClientRect();
    pid = ev.pointerId;
    reach = Math.max(1, r.width * .33);
    origin = [ ev.clientX, ev.clientY ];
    if (cfg.floatingSticks) {
      reach = Math.max(1, r.width * .3);
    }
    e.setPointerCapture(pid);
    move(ev);
  };
  e.onpointermove = move;
  e.onpointerup = e.onpointercancel = e.onlostpointercapture = ev => {
    if (ev.pointerId === pid) reset();
  };
}

// Split flight sticks: the left stick (#camStick, id kept for layout CSS) only banks / turns,
// the right stick (#flightStick) only pitches / walks forward and back. Swap Sticks mirrors them.
let stickBank = 0, stickPitch = 0;

function applySplitSticks() {
  steer = [ stickBank, stickPitch ];
  if (active && orbitLock && Math.hypot(...steer) > .12) releaseOrbit();
}

bindStick("camStick", v => {
  stickBank = v[0];
  applySplitSticks();
}, "x");

bindStick("flightStick", v => {
  stickPitch = v[1];
  applySplitSticks();
}, "y");

stickResets.push(() => {
  const old = touchJumpPointer;
  touchJumpPointer = null;
  boostHeld = false;
  const b = $("boost");
  if (old !== null && b.hasPointerCapture?.(old)) b.releasePointerCapture(old);
  b.classList.remove("engaged");
});

let mobileBrakePointer = null;

stickResets.push(() => {
  let old = mobileBrakePointer;
  mobileBrakePointer = null;
  if (old !== null && $("mobileBrake").hasPointerCapture?.(old)) $("mobileBrake").releasePointerCapture(old);
  $("mobileBrake").setAttribute("aria-pressed", "false");
});

$("mobileBrake").onpointerdown = e => {
  if (!active || player.grounded || portraitBlocked() || mobileBrakePointer !== null) return;
  e.preventDefault();
  e.stopPropagation();
  mobileBrakePointer = e.pointerId;
  $("mobileBrake").setPointerCapture(e.pointerId);
  if (orbitLock) releaseOrbit();
  brakeHeld = true;
  pathStamp = -Infinity;
};

$("mobileBrake").onpointerup = $("mobileBrake").onpointercancel = $("mobileBrake").onlostpointercapture = e => {
  if (e.pointerId !== mobileBrakePointer) return;
  mobileBrakePointer = null;
  brakeHeld = false;
  pathStamp = -Infinity;
};

$("cameraReset").onclick = () => {
  dropTouchLook();
  camYaw = 0;
  camPitch = .22;
  camRoll = 0;
  camManual = false;
  chaseFrame = null;
};

$("mobileHudToggle").onclick = () => {
  let on = document.body.classList.toggle("mobile-minimal");
  $("mobileHudToggle").setAttribute("aria-pressed", String(on));
};

$("sprintTouch").onclick = toggleSprint;

$("boost").onpointerdown = e => {
  if (!active || portraitBlocked() || touchJumpPointer !== null) return;
  e.preventDefault();
  e.stopPropagation();
  touchJumpPointer = e.pointerId;
  $("boost").setPointerCapture(e.pointerId);
  if (player.grounded) {
    jumpQueued = true;
    boostHeld = false;
    boostLatched = false;
  } else {
    if (orbitLock) releaseOrbit();
    boostHeld = true;
    pathStamp = -Infinity;
  }
  $("boost").classList.add("engaged");
};

$("boost").onpointerup = $("boost").onpointercancel = $("boost").onlostpointercapture = e => {
  if (touchJumpPointer !== e.pointerId) return;
  touchJumpPointer = null;
  boostHeld = false;
  pathStamp = -Infinity;
  $("boost").classList.remove("engaged");
};

for (const id of [ "boost", "mobileBrake", "camStick", "flightStick" ]) {
  const el = $(id);
  el.addEventListener("touchstart", e => {
    if (e.cancelable) e.preventDefault();
  }, {
    passive: false
  });
  el.addEventListener("contextmenu", e => {
    e.preventDefault();
    e.stopPropagation();
  });
}

canvas.oncontextmenu = e => e.preventDefault();
// Suppress Android long-press selection and context menus only on gameplay UI.

function gameUiGesture(e) {
  let t = e.target;
  return !!(t?.closest?.("#world,#instruments,#hud,#sticks,#msg,#rotatePrompt") && !t.closest("input,textarea,select,[contenteditable=true]"));
}

for (let type of [ "selectstart", "contextmenu", "dragstart" ]) document.addEventListener(type, e => {
  if (gameUiGesture(e)) e.preventDefault();
}, {
  capture: true
});

document.addEventListener("pointerdown", e => {
  if (e.pointerType === "touch" && gameUiGesture(e)) {
    let selection = window.getSelection?.();
    if (selection && !selection.isCollapsed) selection.removeAllRanges();
  }
}, {
  capture: true,
  passive: true
});
// Chase distance is a whole-number zoom step: 16 steps per factor of ten,
// 6.8 m at step 0, from about 1.9 m out to about 2e11 m. Every notch is the
// same ratio, so zooming feels even and speeds up in metres the farther out
// you are, and stepping back in always lands on exactly the same distances.
const ZOOM_MIN_STEP = -9, ZOOM_MAX_STEP = 168, ZOOM_STEPS_PER_DECADE = 16;

function zoomDistance(step) {
  // Literal numbers: settings are normalised before the constants above exist.
  return 6.8 * Math.pow(10, step / 16);
}

function changeCameraZoom(steps, save = true) {
  if (cfg.firstPerson || !Number.isFinite(steps) || !steps) return;
  const next = clamp(Math.round((cfg.cameraZoomStep | 0) + steps), ZOOM_MIN_STEP, ZOOM_MAX_STEP);
  if (next === cfg.cameraZoomStep) return;
  cfg.cameraZoomStep = next;
  cfg.cameraDistance = zoomDistance(next);
  if (save) saveSettings();
}

let wheelRemainder = 0, wheelSign = 0;

function wheelNotches(delta, mode) {
  if (!Number.isFinite(delta) || delta === 0) return 0;
  let sign = Math.sign(delta), abs = Math.abs(delta);
  // Mouse wheels commonly report three lines or 100/120 CSS pixels per detent.
  if (mode === 1) return sign * Math.max(1, Math.round(abs / 3));
  if (mode === 2) return sign * Math.max(1, Math.round(abs));
  if (abs >= 40) {
    wheelRemainder = 0;
    wheelSign = sign;
    return sign * Math.max(1, Math.round(abs / (abs % 120 === 0 ? 120 : 100)));
  }
  if (sign !== wheelSign) wheelRemainder = 0;
  wheelSign = sign;
  wheelRemainder += abs;
  let n = Math.floor(wheelRemainder / 100);
  wheelRemainder -= n * 100;
  return sign * n;
}

canvas.addEventListener("wheel", e => {
  if (settingsOpen || cfg.firstPerson) return;
  e.preventDefault();
  changeCameraZoom(wheelNotches(e.deltaY, e.deltaMode));
}, {
  passive: false
});

const cameraTouches = new Map();

let cameraPinchSpan = null, cameraPinchDirty = false, pinchSteps = 0;

function pinchSpan() {
  if (cameraTouches.size !== 2) return null;
  let [ a, b ] = cameraTouches.values();
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function touchMidpoint() {
  let [ a, b ] = cameraTouches.values();
  return [ (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 ];
}

// Same direction as mouse drag. Speed 1 turns about 2.4 rad across the short side of the screen.
function applyTouchLook(dx, dy) {
  let k = cfg.touchLookSpeed * 2.4 / Math.max(240, Math.min(innerWidth, innerHeight));
  camYaw = wrapAngle(camYaw - dx * k);
  camPitch = wrapAngle(camPitch + dy * k);
}

function clearCameraPinch() {
  let ids = [ ...cameraTouches.keys() ];
  cameraTouches.clear();
  dropTouchLook();
  cameraPinchSpan = null;
  if (cameraPinchDirty) saveSettings();
  cameraPinchDirty = false;
  for (let id of ids) if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
}

// Touch camera on the open screen:
// one finger drags the view (yaw left/right, pitch up/down) and it stays there;
// two fingers drag a temporary look that eases back once a finger lifts;
// pinch / spread with the same two fingers still sets chase distance.
function cameraTouchDown(e) {
  if (settingsOpen || portraitBlocked() || cameraTouches.size >= 2) return;
  e.preventDefault();
  cameraTouches.set(e.pointerId, [ e.clientX, e.clientY ]);
  canvas.setPointerCapture(e.pointerId);
  cameraPinchSpan = pinchSpan();
  if (cameraTouches.size === 1) {
    touchLook = {
      mode: "one",
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      live: false
    };
  } else {
    // Keep the original home if a previous two-finger look is still easing back.
    lookHome ||= {
      yaw: camYaw,
      pitch: camPitch,
      manual: camManual
    };
    lookReturning = false;
    camManual = true;
    touchLook = {
      mode: "two",
      mid: touchMidpoint()
    };
  }
}

function cameraTouchMove(e) {
  if (!cameraTouches.has(e.pointerId)) return;
  if (settingsOpen || portraitBlocked()) {
    clearCameraPinch();
    return;
  }
  e.preventDefault();
  cameraTouches.set(e.pointerId, [ e.clientX, e.clientY ]);
  if (touchLook?.mode === "two" && cameraTouches.size === 2) {
    let mid = touchMidpoint();
    applyTouchLook(mid[0] - touchLook.mid[0], mid[1] - touchLook.mid[1]);
    touchLook.mid = mid;
  } else if (touchLook?.mode === "one" && touchLook.id === e.pointerId) {
    if (!touchLook.live) {
      // Ignore tap jitter; a real drag also cancels any two-finger spring-back in progress.
      if (Math.hypot(e.clientX - touchLook.sx, e.clientY - touchLook.sy) < 6) return;
      touchLook.live = true;
      lookHome = null;
      lookReturning = false;
      camManual = true;
    }
    applyTouchLook(e.clientX - touchLook.x, e.clientY - touchLook.y);
    touchLook.x = e.clientX;
    touchLook.y = e.clientY;
  }
  let span = pinchSpan();
  if (span !== null && cameraPinchSpan !== null && !cfg.firstPerson) {
    // Pinch in: zoom out. Spread: zoom in. One step per 6% change in finger span.
    pinchSteps += Math.log(cameraPinchSpan / Math.max(1, span)) / Math.log(1.06);
    const whole = Math.trunc(pinchSteps), old = cfg.cameraZoomStep;
    if (whole) {
      pinchSteps -= whole;
      changeCameraZoom(whole, false);
      cameraPinchDirty ||= old !== cfg.cameraZoomStep;
    }
  }
  cameraPinchSpan = span;
}

function cameraTouchEnd(e) {
  if (!cameraTouches.delete(e.pointerId)) return;
  if (touchLook?.mode === "two") {
    // Two-finger look ended: ease back to the saved view; the remaining finger is ignored until lifted.
    lookReturning = !!lookHome;
    touchLook = {
      mode: "spent"
    };
  } else if (touchLook?.mode === "one" && touchLook.id === e.pointerId) touchLook = null;
  if (!cameraTouches.size) touchLook = null;
  cameraPinchSpan = pinchSpan();
  if (cameraPinchDirty) {
    saveSettings();
    cameraPinchDirty = false;
  }
  if (canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
}

canvas.onpointerdown = e => {
  if (!active || settingsOpen) return;
  if (e.pointerType === "touch") {
    cameraTouchDown(e);
    return;
  }
  if (settingsOpen) return;
  if (e.button === 0) {
    e.preventDefault();
    camManual = true;
    dragCam = [ e.pointerId, e.clientX, e.clientY ];
    canvas.setPointerCapture(e.pointerId);
  } else if (e.button === 2 && active && !crashed) {
    e.preventDefault();
    yokeDrag = [ e.pointerId, e.clientX, e.clientY ];
    yoke = [ 0, 0 ];
    canvas.classList.add("yoke-active");
    canvas.setPointerCapture(e.pointerId);
  }
};

canvas.onpointermove = e => {
  if (e.pointerType === "touch") {
    cameraTouchMove(e);
    return;
  }
  if (dragCam && e.pointerId === dragCam[0]) {
    if (!(e.buttons & 1)) dragCam = null; else {
      camYaw = wrapAngle(camYaw - (e.clientX - dragCam[1]) * .008);
      camPitch = wrapAngle(camPitch + (e.clientY - dragCam[2]) * .008);
      dragCam = [ e.pointerId, e.clientX, e.clientY ];
    }
  }
  if (yokeDrag && e.pointerId === yokeDrag[0]) {
    if (!(e.buttons & 2)) {
      clearYoke();
      return;
    }
    let range = Math.max(1, cfg.yokeRange), x = (e.clientX - yokeDrag[1]) / range, y = (e.clientY - yokeDrag[2]) / range;
    let m = Math.max(1, Math.hypot(x, y));
    yoke = [ x / m, y / m ];
    if (orbitLock && Math.hypot(...yoke) > .08) releaseOrbit();
  }
};

canvas.onpointerup = e => {
  if (e.pointerType === "touch") {
    cameraTouchEnd(e);
    return;
  }
  if (e.button === 0 && dragCam && e.pointerId === dragCam[0]) dragCam = null;
  if (e.button === 2 && yokeDrag && e.pointerId === yokeDrag[0]) clearYoke();
};

canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (cameraTouches.has(e.pointerId)) {
    cameraTouchEnd(e);
    return;
  }
  if (dragCam && e.pointerId === dragCam[0]) dragCam = null;
  if (yokeDrag && e.pointerId === yokeDrag[0]) clearYoke();
};
// Startup and launch pipeline. No simulated progress: stages correspond to completed work.

// Menu entry does not survey the planet, request model binaries or generate terrain.
let loadingGame=false,startingFlight=false,worldPreparing=false,frameStarted=false,pilotLoadPromise=null,pilotRequestKey="";let pendingTerrainRefresh=0;
function ensurePilotForPlay(){
  const key=[cfg.pilotUseGLB,cfg.pilotClassicMesh].join(":");
  if(!pilotLoadPromise||pilotRequestKey!==key){pilotRequestKey=key;pilotLoadPromise=loadPilot().catch(e=>console.warn("Pilot asset fallback",e));}
  return pilotLoadPromise;
}
function loadingProgress(title,stage,detail,percent=null){
  const screen=$("loadingScreen"),bar=$("loadBar");screen.hidden=false;
  $("loadTitle").textContent=title;$("loadStage").textContent=stage;$("loadDetail").textContent=detail;
  if(percent===null){bar.removeAttribute("value");$("loadPercent").textContent="—";}
  else{const v=clamp(percent,0,100);bar.value=v;$("loadPercent").textContent=Math.floor(v)+"%";}
}
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
function loadingError(e){
  loadingGame=startingFlight=worldPreparing=false;active=false;launched=false;
  $("loadingScreen").hidden=true;$("msg").hidden=false;
  $("walkLaunch").hidden=false;$("skyStart").hidden=false;$("launch").textContent="Assisted rim launch";
  $("error").style.display="block";$("error").textContent="Loading failed: "+(e?.message||String(e));console.error(e);syncMenuUI();
}
async function generateSummit(title,start,end){
  const work=findSummitSteps();let slice=performance.now();
  for(;;){const result=work.next();if(result.done)return result.value;
    loadingProgress(title,"Planet calibration",result.value.detail,start+(end-start)*result.value.fraction);
    if(performance.now()-slice>=8){await nextPaint();slice=performance.now();}
  }
}
function essentialTerrainKeys(nearGround){
  const keys=new Set(roots.map(n=>n.key));
  if(!nearGround||!player)return keys;
  const uv=cubeUV(radial(player.x,player.z));let n=roots.find(n=>containsUV(n,uv));
  while(n&&splitKeys.has(n.key)){const cs=children(n);for(const c of cs)keys.add(c.key);n=cs.find(c=>containsUV(c,uv));}
  return keys;
}
async function waitTerrain(title,start,end,nearGround){
  // Give up only when progress stalls, not after a fixed total time, so slow devices still load.
  let lastProgress=performance.now(),lastReady=-1;let best=0;await nextPaint();
  for(;;){
    const critical=essentialTerrainKeys(nearGround);let ready=0;for(const k of critical)if(chunks.has(k))ready++;
    if(ready!==lastReady){lastReady=ready;lastProgress=performance.now();}
    const total=critical.size,remaining=Math.max(0,terrainWanted.size-Array.from(terrainWanted).filter(k=>chunks.has(k)).length);
    const f=total?ready/total:0;best=Math.max(best,f);
    loadingProgress(title,"Essential terrain",ready+" / "+total+" essential patches · "+remaining+" patches queued for streaming",start+(end-start)*best);
    if(roots.length===6&&total&&ready===total)return;
    if(performance.now()-lastProgress>30000)throw Error("Essential terrain did not become ready. Retry launch or reduce terrain quality.");
    await nextPaint();
  }
}
function prepareWorldMenu(boot=false){clearOrbitModes();orbitLock=null;
  if(loadingGame)return;
  active=launched=crashed=startingFlight=worldPreparing=false;
  player=undefined;pendingTerrainRefresh=0;last=0;clearTouch();
  try{screen.orientation?.unlock?.();}catch(e){}
  $("msg").hidden=false;$("msg").querySelector("h1").textContent="Infinite Descent";
  $("msg").querySelector("p").textContent="Choose a summit, assisted rim launch or custom altitude. World assets load only when you start.";
  $("launch").textContent="Assisted rim launch";$("walkLaunch").hidden=false;$("skyStart").hidden=false;
  $("pause").hidden=true;$("pause").textContent="Resume";
  $("skyAltitude").value=cfg.startAltitudeKm;$("skyValidation").textContent="";
  $("loadingScreen").hidden=true;$("error").style.display="none";
  if(!pilotLoadPromise&&!importedPilot&&!pilotAsset)$("modelStatus").textContent="Pilot assets deferred until launch";
  $("perfStatus").textContent="Menu · terrain streaming paused";
  if(!frameStarted){frameStarted=true;requestAnimationFrame(frame);}
  syncMenuUI();
}
function altitudeRequest(value, ground) {
  const km = Number(value);
  if (!Number.isFinite(km) || km < .001 || km > 1e6) return {
    error: "Enter an altitude from 0.001 to 1,000,000 km."
  };
  const y = km * 1e3;
  if (y <= ground + 1) return {
    error: "Altitude must be above the summit surface (" + formatDistance(ground) + ")."
  };
  return {
    y: y,
    km: km
  };
}

function spawnAltitude(y){clearOrbitModes();
  const x = player.x, z = player.z, yaw = player.yaw || 0, ground = groundHeight(x, z), pitch = Math.PI / 2;
  clearTouch();
  orbitLock = null;
  boostLatched = false;
  airAccumulator = 0;
  last = 0;
  chaseFrame = null;
  chaseDistance = null;
  camManual = false;
  camYaw = 0;
  camPitch = .22;
  camRoll = 0;
  tapeRunStart = null;
  zoomPhase = 0;
  player = {
    x: x,
    y: y,
    z: z,
    yaw: yaw,
    pitch: pitch,
    bank: 0,
    attitude: levelFrame(yaw, pitch, 0),
    speed: 0,
    vel: [ 0, 0, 0 ],
    distance: 0,
    highest: y,
    stalled: false,
    gLoad: 0,
    grounded: false,
    takeoff: false,
    jumping: false,
    flightControl: null,
    walkingPhase: 0
  };
  lastSafe = {
    x: x,
    z: z,
    y: ground + 1,
    yaw: yaw
  };
  initialY = y;
  spawnOrigin = {
    x: x,
    y: y,
    z: z
  };
  groundHeading = yaw;
  resetPilotPose(false);
  pathStamp = -Infinity;
  prediction = {
    points: [],
    hit: null,
    seconds: 0,
    distance: 0
  };
  crashed = false;
  launched = true;
  updateChunks(x, z, true);
}

async function beginFlight(mode,labKind){
  if(loadingGame||settingsOpen)return;
  let altitude=null;
  if(mode==="sky"){
    const km=Number($("skyAltitude").value);
    if(!Number.isFinite(km)||km<.001||km>1e6){$("skyValidation").textContent="Enter an altitude from 0.001 to 1,000,000 km.";return;}
    altitude=km*1000;cfg.startAltitudeKm=km;saveSettings();$("skyValidation").textContent="";
  }
  loadingGame=startingFlight=worldPreparing=true;active=false;
  syncMenuUI();enterFullscreen();$("msg").hidden=true;$("error").style.display="none";
  const title=mode==="sky"?"Preparing free fall":mode==="walk"?"Preparing summit":mode==="lab"?"Preparing flight lab":"Preparing rim launch";
  try{
    loadingProgress(title,"Initialization","Loading selected pilot and preparing planet…",0);
    await nextPaint();
    ensureSurface();const pilot=ensurePilotForPlay();
    await generateSummit(title,5,35);
    reset(false);$("msg").hidden=true;
    if(mode==="sky"){
      const request=altitudeRequest(altitude/1000,groundHeight(player.x,player.z));
      if(request.error){prepareInvalidAltitude(request.error);return;}
      spawnAltitude(altitude);
    }else if(mode==="walk"){walkLaunchPrepared();}
    else if(mode==="lab"){spawnFlightLab(labKind);}
    else launchPrepared();
    active=false;worldPreparing=false;
    const nearGround=mode==="walk"||mode==="rim"||player.y-groundHeight(player.x,player.z)<3000;
    loadingProgress(title,"Essential terrain",nearGround?"Preparing the local landing and launch terrain…":"Preparing coarse planetary surface…",40);
    await waitTerrain(title,40,85,nearGround);
    loadingProgress(title,"Pilot model","Finishing selected pilot (reference fallback available)…",90);
    let timer;await Promise.race([pilot,new Promise(resolve=>{timer=setTimeout(resolve,3000);})]);clearTimeout(timer);
    loadingProgress(title,"Ready","Ready to play · remaining terrain detail streams in flight",100);await nextPaint();
    $("walkLaunch").hidden=true;$("skyStart").hidden=true;$("msg").hidden=true;$("loadingScreen").hidden=true;
    loadingGame=startingFlight=worldPreparing=false;clearTouch();active=launched=true;last=0;lockLandscape();syncMenuUI();
  }catch(e){loadingError(e);}
}
function prepareInvalidAltitude(message){
  loadingGame=startingFlight=worldPreparing=false;prepareWorldMenu(false);$("skyValidation").textContent=message;
}
async function resumeWithTerrain(){
  if(loadingGame||!player)return;
  ensurePilotForPlay();enterFullscreen();
  if(pendingTerrainRefresh===2){
    loadingGame=startingFlight=true;active=false;worldPreparing=false;
    $("msg").hidden=true;syncMenuUI();
    try{
      loadingProgress("Resuming flight","Essential terrain","Applying terrain quality changes…",0);await nextPaint();
      updateChunks(player.x,player.z,true);
      await waitTerrain("Resuming flight",5,95,player.grounded||player.y-groundHeight(player.x,player.z)<3000);
      loadingProgress("Resuming flight","Ready","Remaining detail streams in flight",100);await nextPaint();
      $("loadingScreen").hidden=true;loadingGame=startingFlight=false;
    }catch(e){loadingError(e);return;}
  }else if(pendingTerrainRefresh===1)updateChunks(player.x,player.z,true);
  pendingTerrainRefresh=0;
  launchPrepared();last=0;lockLandscape();syncMenuUI();
}
function launch(){
  if(loadingGame||settingsOpen)return;
  if(launched||crashed)return resumeWithTerrain();
  return beginFlight("rim");
}
function walkLaunch() {
  return beginFlight("walk");
}

$("skyLaunch").onclick = () => beginFlight("sky");

for (const b of document.querySelectorAll("[data-alt]")) b.onclick = () => {
  $("skyAltitude").value = b.dataset.alt;
  $("skyValidation").textContent = "";
};

$("skyAltitude").oninput = () => {
  $("skyValidation").textContent = "";
};

try {
  syncFullscreen();
  prepareWorldMenu(true);
} catch (e) {
  loadingError(e);
}
