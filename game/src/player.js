// The warden: the character the player walks, feeds and keeps alive.
//
// Movement is WASD or arrows; holding Shift sprints at the cost of hunger.
// The axe swing is an arc in front of the player, aimed with the mouse.
// Eating, crafting and building all live here as small verbs the main loop calls.

import { CONFIG } from './config.js';
import { clampToWorld } from './world.js';

export function createPlayer() {
  return {
    x: 1300,
    y: 950,
    face: -Math.PI / 2, // facing up at spawn
    moving: false,
    sprinting: false,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0 },
    hasStoneAxe: false,
    hasTorch: false,
    torchLit: false,
    swingTimer: 0, // seconds left in the current swing
    swingAngle: 0, // where the current swing is aimed
    swingHitDone: false,
    hurtFlash: 0,
    eatFlash: 0,
    steps: 0,
  };
}

// Move the player by the held keys for dt seconds. Returns true while moving.
export function movePlayer(player, keys, dt) {
  let dx = 0;
  let dy = 0;
  if (keys.left) dx -= 1;
  if (keys.right) dx += 1;
  if (keys.up) dy -= 1;
  if (keys.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  player.sprinting = player.moving && keys.sprint;
  if (!player.moving) return false;
  const len = Math.hypot(dx, dy);
  const speed = CONFIG.playerSpeed * (player.sprinting ? 1.45 : 1);
  const next = clampToWorld(player.x + (dx / len) * speed * dt, player.y + (dy / len) * speed * dt, CONFIG.playerRadius);
  player.x = next.x;
  player.y = next.y;
  player.face = Math.atan2(dy, dx);
  player.steps += speed * dt;
  return true;
}

// Start an axe swing toward an angle, if the cooldown has passed.
export function startSwing(player, angle) {
  if (player.swingTimer > 0) return false;
  player.swingTimer = CONFIG.swingCooldown;
  player.swingAngle = angle;
  player.swingHitDone = false;
  return true;
}

// How far through the current swing we are, 0..1 (0 when not swinging).
export function swingProgress(player) {
  if (player.swingTimer <= 0) return 0;
  return 1 - player.swingTimer / CONFIG.swingCooldown;
}

export function tickSwing(player, dt) {
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.eatFlash > 0) player.eatFlash -= dt;
}

// Hunger and health for one tick. `context` says whether the player is warm
// (by a fire), sheltered, or freezing in the dark. Returns a note when the
// player starves, freezes, or dies — '' otherwise.
export function tickVitals(player, dt, context) {
  const drain = context.resting ? CONFIG.hungerDrainResting : player.sprinting ? CONFIG.hungerDrainSprint : CONFIG.hungerDrain;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  let note = '';
  if (player.hunger <= 0) {
    player.health -= CONFIG.starveDrain * dt;
    note = 'starving';
  }
  if (context.freezing) {
    player.health -= CONFIG.freezeDrain * dt;
    if (!note) note = 'freezing';
  }
  if (context.warm && player.hunger > 25 && player.health > 0) {
    player.health = Math.min(CONFIG.playerMaxHealth, player.health + CONFIG.fireRegen * dt);
  } else if (context.sheltered && player.hunger > 25 && player.health > 0) {
    player.health = Math.min(CONFIG.playerMaxHealth, player.health + CONFIG.shelterRegen * dt);
  }
  if (player.health <= 0) {
    player.health = 0;
    return 'dead';
  }
  return note;
}

// Eat one berry from the pack. Returns true when one was eaten.
export function eatBerry(player) {
  if (player.inventory.berries <= 0 || player.hunger >= CONFIG.playerMaxHunger) return false;
  player.inventory.berries -= 1;
  player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.berryHunger);
  player.eatFlash = 0.6;
  return true;
}

// Eat a cooked meal. Returns true when one was eaten.
export function eatMeal(player) {
  if (player.hunger >= CONFIG.playerMaxHunger) return false;
  player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.mealHunger);
  player.eatFlash = 0.6;
  return true;
}

// Hurt the player by n. Returns true when the hit kills.
export function hurtPlayer(player, n) {
  player.health = Math.max(0, player.health - n);
  player.hurtFlash = 0.35;
  return player.health <= 0;
}

// Add gathered goods to the pack.
export function collect(player, kind, amount) {
  player.inventory[kind] = (player.inventory[kind] ?? 0) + amount;
}

// Can the player afford this recipe? (recipe is one of CONFIG.recipes.)
export function canAfford(player, recipe) {
  return (Object.keys(recipe)).every((key) => {
    if (key === 'label' || key === 'key') return true;
    return (player.inventory[key] ?? 0) >= recipe[key];
  });
}

// Pay for a recipe. Call only after canAfford returned true.
export function payFor(player, recipe) {
  for (const key of Object.keys(recipe)) {
    if (key === 'label' || key === 'key') continue;
    player.inventory[key] -= recipe[key];
  }
}
