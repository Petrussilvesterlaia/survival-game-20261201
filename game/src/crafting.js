// Crafting and building: turning gathered wood, stone, berries and fiber into
// the things that keep the warden alive — fire, shelter, light, food, a better axe.
//
// Building places a structure near the player; a campfire must be clear of
// trees and the pond. The craft menu is the row of keys at the bottom of the
// screen; the main loop asks this file what is affordable and what was built.

import { CONFIG } from './config.js';
import { canAfford, payFor } from './player.js';

// The five things the warden can make, in menu order.
export const CRAFT_ORDER = ['campfire', 'shelter', 'torch', 'meal', 'stoneAxe'];

// One line per recipe for the craft bar: label, key, cost text, affordable?
export function craftMenu(player) {
  return CRAFT_ORDER.map((id) => {
    const recipe = CONFIG.recipes[id];
    const parts = [];
    if (recipe.wood) parts.push(`${recipe.wood} wood`);
    if (recipe.stone) parts.push(`${recipe.stone} stone`);
    if (recipe.berries) parts.push(`${recipe.berries} berries`);
    if (recipe.fiber) parts.push(`${recipe.fiber} fiber`);
    return {
      id,
      label: recipe.label,
      key: recipe.key,
      cost: parts.join(' + ') || 'free',
      affordable: canAfford(player, recipe),
    };
  });
}

// Try to build or craft `id` for the player in the world. Returns a short
// message for the toast line: what was made, or why it could not be.
export function craft(player, world, id) {
  const recipe = CONFIG.recipes[id];
  if (!recipe) return '';
  if (!canAfford(player, recipe)) return `Need ${craftCostText(recipe)} for ${recipe.label}.`;

  if (id === 'meal') {
    payFor(player, recipe);
    return 'meal';
  }
  if (id === 'stoneAxe') {
    if (player.hasStoneAxe) return 'You already carry a stone axe.';
    payFor(player, recipe);
    player.hasStoneAxe = true;
    return 'axe';
  }
  if (id === 'torch') {
    if (player.hasTorch) return 'You already carry a torch.';
    payFor(player, recipe);
    player.hasTorch = true;
    player.torchLit = true;
    return 'torch';
  }
  if (id === 'campfire') {
    const spot = findBuildSpot(player, world);
    if (!spot) return 'No clear ground here for a campfire.';
    payFor(player, recipe);
    world.campfires.push({ x: spot.x, y: spot.y, lit: true, flame: 0 });
    return 'campfire';
  }
  if (id === 'shelter') {
    const spot = findBuildSpot(player, world);
    if (!spot) return 'No clear ground here for a shelter.';
    payFor(player, recipe);
    world.shelters.push({ x: spot.x, y: spot.y });
    return 'shelter';
  }
  return '';
}

function craftCostText(recipe) {
  const parts = [];
  if (recipe.wood) parts.push(`${recipe.wood} wood`);
  if (recipe.stone) parts.push(`${recipe.stone} stone`);
  if (recipe.berries) parts.push(`${recipe.berries} berries`);
  if (recipe.fiber) parts.push(`${recipe.fiber} fiber`);
  return parts.join(', ');
}

// A patch of ground a little in front of the player, clear of trees, rocks,
// water and other structures. Tries several directions, so a campfire already
// standing in front of the player never blocks every candidate.
function findBuildSpot(player, world) {
  const angles = [0, 0.7, -0.7, 1.4, -1.4, Math.PI];
  const dists = [86, 120, 150];
  for (const da of angles) {
    const angle = player.face + da;
    for (const dist of dists) {
      const x = player.x + Math.cos(angle) * dist;
      const y = player.y + Math.sin(angle) * dist;
      if (x < 80 || x > CONFIG.worldWidth - 80 || y < 80 || y > CONFIG.worldHeight - 80) continue;
      const dx = (x - world.pond.x) / world.pond.rx;
      const dy = (y - world.pond.y) / world.pond.ry;
      if (dx * dx + dy * dy < 1.2) continue;
      const blocked = [...world.trees, ...world.rocks, ...world.campfires, ...world.shelters].some(
        (o) => o.hp !== 0 && Math.hypot(o.x - x, o.y - y) < 70,
      );
      if (!blocked) return { x, y };
    }
  }
  return null;
}

// A campfire goes out in the rain unless it is sheltered; relight it by
// standing close and pressing the craft key again is not needed — a new fire
// can be built. This keeps one fire burning through a shower: rain only
// douses a fire whose flame has burned low (one built this day stays lit).
export function tickCampfires(world, dt) {
  for (const fire of world.campfires) {
    fire.flame += dt;
    if (world.raining && fire.flame > 40) fire.lit = false;
  }
}
