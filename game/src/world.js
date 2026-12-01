// The vale: the ground the warden walks, everything that grows or lies in it,
// and the clock that turns day into night.
//
// The world is generated once from a seed, so the same seed always grows the
// same vale. Nodes carry their own hit points: a tree falls after enough axe
// swings, a rock breaks, a bush is picked bare and grows back by morning.

import { CONFIG } from './config.js';
import { makeRng, intBetween } from './random.js';

const WORLD_SEED = 20261130;

export function createWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);
  const world = {
    seed,
    time: 0, // seconds since dawn of day 1
    day: 1,
    raining: false,
    rainUntil: 0,
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    pond: { x: 1960, y: 420, rx: 220, ry: 130 },
    campfires: [],
    shelters: [],
    // Drifting fog banks, drawn over the world.
    fog: [],
  };

  const margin = 90;
  const place = (minX, maxX, minY, maxY) => ({
    x: minX + rng() * (maxX - minX),
    y: minY + rng() * (maxY - minY),
  });

  const farFrom = (p, others, dist) => others.every((o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 > dist * dist);
  const farFromPond = (p) => {
    const dx = (p.x - world.pond.x) / (world.pond.rx + 40);
    const dy = (p.y - world.pond.y) / (world.pond.ry + 40);
    return dx * dx + dy * dy > 1;
  };
  const farFromSpawn = (p) => (p.x - 1300) ** 2 + (p.y - 950) ** 2 > 180 * 180;

  for (let i = 0; i < 46; i++) {
    const p = place(margin, CONFIG.worldWidth - margin, margin, CONFIG.worldHeight - margin);
    if (!farFrom(p, world.trees, 110) || !farFromPond(p) || !farFromSpawn(p)) continue;
    world.trees.push({ ...p, kind: 'pine', hp: CONFIG.treeHits, maxHp: CONFIG.treeHits, sway: rng() * 6.28, size: 0.85 + rng() * 0.5 });
  }
  for (let i = 0; i < 26; i++) {
    const p = place(margin, CONFIG.worldWidth - margin, margin, CONFIG.worldHeight - margin);
    if (!farFrom(p, world.rocks, 130) || !farFromPond(p) || !farFromSpawn(p)) continue;
    world.rocks.push({ ...p, hp: CONFIG.rockHits, maxHp: CONFIG.rockHits, size: 0.8 + rng() * 0.6, rot: rng() * 6.28 });
  }
  for (let i = 0; i < 22; i++) {
    const p = place(margin, CONFIG.worldWidth - margin, margin, CONFIG.worldHeight - margin);
    if (!farFrom(p, world.bushes, 120) || !farFromPond(p) || !farFromSpawn(p)) continue;
    world.bushes.push({ ...p, hp: CONFIG.bushHits, maxHp: CONFIG.bushHits, berries: CONFIG.bushBerries, size: 0.9 + rng() * 0.4 });
  }
  for (let i = 0; i < 220; i++) {
    const p = place(30, CONFIG.worldWidth - 30, 30, CONFIG.worldHeight - 30);
    if (!farFromPond(p)) continue;
    world.tufts.push({ ...p, h: 8 + rng() * 10, lean: rng() * 0.6 - 0.3 });
  }
  for (let i = 0; i < 60; i++) {
    const p = place(40, CONFIG.worldWidth - 40, 40, CONFIG.worldHeight - 40);
    if (!farFromPond(p)) continue;
    world.flowers.push({ ...p, petal: ['#e8a2b8', '#f2e394', '#c9a2e8'][i % 3] });
  }
  for (let i = 0; i < 7; i++) {
    world.fog.push({ x: rng() * CONFIG.worldWidth, y: rng() * CONFIG.worldHeight, r: 180 + rng() * 160, speed: 6 + rng() * 10 });
  }
  return world;
}

// --- the clock ------------------------------------------------------------

// Seconds into the current day (0 is dawn).
export function timeOfDay(world) {
  return world.time % (CONFIG.dayLengthSec + CONFIG.nightLengthSec);
}

// 0..1 across the whole day-night cycle; 0 is dawn, dayLength/(day+night) is dusk.
export function dayFraction(world) {
  return timeOfDay(world) / (CONFIG.dayLengthSec + CONFIG.nightLengthSec);
}

// True while the sun is up.
export function isDay(world) {
  return timeOfDay(world) < CONFIG.dayLengthSec;
}

// True while the sun is down.
export function isNight(world) {
  return !isDay(world);
}

// How far through the night we are, 0 at dusk and 1 at dawn.
export function nightFraction(world) {
  if (isDay(world)) return 0;
  return (timeOfDay(world) - CONFIG.dayLengthSec) / CONFIG.nightLengthSec;
}

// A soft 0..1 for how dark the world is: 0 at noon, 1 at midnight.
export function darkness(world) {
  const t = timeOfDay(world);
  const day = CONFIG.dayLengthSec;
  const night = CONFIG.nightLengthSec;
  if (t < day * 0.75) return 0;
  if (t < day) return (t - day * 0.75) / (day * 0.25) * 0.55; // dusk settles in
  if (t < day + night * 0.15) return 0.55 + (t - day) / (night * 0.15) * 0.45; // full dark
  if (t < day + night * 0.85) return 1;
  return 1 - ((t - (day + night * 0.85)) / (night * 0.15)) * 0.75; // dawn lifts
}

// Advance the clock by dt seconds. Returns 'dawn' when a new day begins.
export function tickClock(world, dt) {
  const before = world.day;
  world.time += dt;
  const cycle = CONFIG.dayLengthSec + CONFIG.nightLengthSec;
  const day = Math.floor(world.time / cycle) + 1;
  if (day !== before) {
    world.day = day;
    // Rain sometimes rolls in with the new day.
    const rng = makeRng(world.seed + day * 7919);
    world.raining = rng() < CONFIG.rainChancePerDay;
    world.rainUntil = world.time + (world.raining ? 25 + rng() * 40 : 0);
    // Berry bushes grow their fruit back overnight.
    for (const bush of world.bushes) {
      bush.hp = bush.maxHp;
      bush.berries = CONFIG.bushBerries;
    }
    return 'dawn';
  }
  if (world.raining && world.time > world.rainUntil) world.raining = false;
  return null;
}

// --- gathering ------------------------------------------------------------

// The nearest gatherable node within reach of a point, or null.
export function nodeNear(world, x, y, reach) {
  let best = null;
  let bestD = reach * reach;
  const consider = (list, kind) => {
    for (const node of list) {
      if (node.hp <= 0) continue;
      const d = (node.x - x) ** 2 + (node.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { node, kind };
      }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  return best;
}

// A campfire's light at a point, 0..1, for warmth and wolf-repelling.
export function firelightAt(world, x, y) {
  let best = 0;
  for (const fire of world.campfires) {
    if (!fire.lit) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    const glow = Math.max(0, 1 - d / CONFIG.campfireLight);
    best = Math.max(best, glow);
  }
  return best;
}

// True when the point is under a shelter's roof.
export function underShelter(world, x, y) {
  return world.shelters.some((s) => Math.hypot(s.x - x, s.y - y) < 74);
}

// Keep a point inside the vale.
export function clampToWorld(x, y, radius) {
  return {
    x: Math.max(radius, Math.min(CONFIG.worldWidth - radius, x)),
    y: Math.max(radius, Math.min(CONFIG.worldHeight - radius, y)),
  };
}
