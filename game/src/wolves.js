// The threat: shade wolves that prowl the vale after dark.
//
// A wolf spawns at the world's edge at dusk, hunts the warden by scent, and
// backs off from firelight — a lit campfire is a wall it will not cross. In
// daylight the pack melts back into the treeline. Killing one with the axe
// drops a pelt the warden can trade for warmth: two pelts mend 20 health at a
// campfire, a small mercy for a hard night.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { firelightAt } from './world.js';

export function createWolves() {
  return [];
}

let wolfId = 0;

// How many wolves this night should hold.
export function wolvesForNight(day) {
  return CONFIG.wolfSpawnNight + (day - 1) * CONFIG.wolfSpawnGrowth;
}

// Bring the night's pack in at the world's edges, away from the player.
export function spawnNightPack(wolves, world, player) {
  const count = wolvesForNight(world.day);
  const rng = makeRng(world.seed + world.day * 104729);
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = rng() * CONFIG.worldWidth; y = 60; }
    else if (edge === 1) { x = rng() * CONFIG.worldWidth; y = CONFIG.worldHeight - 60; }
    else if (edge === 2) { x = 60; y = rng() * CONFIG.worldHeight; }
    else { x = CONFIG.worldWidth - 60; y = rng() * CONFIG.worldHeight; }
    // Never spawn on top of the player.
    if (Math.hypot(x - player.x, y - player.y) < 420) {
      x = CONFIG.worldWidth - x;
      y = CONFIG.worldHeight - y;
    }
    wolves.push({
      id: wolfId++,
      x,
      y,
      hp: CONFIG.wolfHealth,
      maxHp: CONFIG.wolfHealth,
      biteTimer: 0,
      howl: 0.4 + rng() * 0.8,
      phase: rng() * 6.28,
      state: 'hunt',
    });
  }
}

// The pack leaves at dawn.
export function clearWolves(wolves) {
  wolves.length = 0;
}

// The nearest lit campfire to a point, or null when none burns.
function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const fire of world.campfires) {
    if (!fire.lit) continue;
    const d = (fire.x - x) ** 2 + (fire.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = fire;
    }
  }
  return best;
}

// One wolf's step: stalk the player, circle a campfire it cannot cross, bite
// when close. Returns 'bite' with the damage when a bite lands, else null.
export function tickWolf(wolf, dt, world, player) {
  const dist = Math.hypot(player.x - wolf.x, player.y - wolf.y);
  const fire = firelightAt(world, wolf.x, wolf.y);
  const speed = (isNightNow(world) ? CONFIG.wolfSpeedNight : CONFIG.wolfSpeed) * (wolf.state === 'flee' ? 1.5 : 1);
  let bite = null;

  if (wolf.state === 'flee') {
    // Run for the treeline.
    const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    wolf.x += Math.cos(away) * speed * dt;
    wolf.y += Math.sin(away) * speed * dt;
    if (dist > 700) wolf.state = 'gone';
    return null;
  }

  if (fire > 0.4) {
    // Firelight holds it: circle the fire itself, just outside its bright ring.
    const hearth = nearestFire(world, wolf.x, wolf.y);
    if (hearth) {
      const angle = Math.atan2(wolf.y - hearth.y, wolf.x - hearth.x) + dt * 0.7;
      const r = CONFIG.campfireLight * 0.75;
      wolf.x = hearth.x + Math.cos(angle) * r;
      wolf.y = hearth.y + Math.sin(angle) * r;
      wolf.howl -= dt;
      return null;
    }
  }

  if (dist > CONFIG.wolfRadius + 22) {
    // Close in, with a slight weave so the pack does not stack — but never
    // step into the bright ring of a fire.
    const wobble = Math.sin(world.time * 2.2 + wolf.phase) * 0.35;
    const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x) + wobble;
    const nx = wolf.x + Math.cos(angle) * speed * dt;
    const ny = wolf.y + Math.sin(angle) * speed * dt;
    if (firelightAt(world, nx, ny) <= 0.6) {
      wolf.x = nx;
      wolf.y = ny;
    } else {
      wolf.howl -= dt;
    }
  } else if (wolf.biteTimer <= 0 && fire <= 0.4) {
    wolf.biteTimer = CONFIG.wolfBiteCooldown;
    bite = CONFIG.wolfBite;
  }
  if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
  if (wolf.howl > 0) wolf.howl -= dt;
  return bite;
}

function isNightNow(world) {
  const t = world.time % (CONFIG.dayLengthSec + CONFIG.nightLengthSec);
  return t >= CONFIG.dayLengthSec;
}

// Hurt a wolf. Returns true when the blow kills it.
export function hurtWolf(wolf, damage) {
  wolf.hp -= damage;
  if (wolf.hp <= 0) {
    wolf.hp = 0;
    return true;
  }
  // A wounded wolf breaks off and runs.
  if (wolf.hp < wolf.maxHp * 0.4) wolf.state = 'flee';
  return false;
}
