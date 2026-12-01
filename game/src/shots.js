// Demo scenes: fixed stagings of the game for its screenshots.
//
// A `?demo=` query on the page URL sets the game up in a chosen moment —
// day one at dawn, mid-chop at a pine, night at a lit campfire with wolves
// circling, or a finished camp with a shelter — so the screenshots are real
// renders of the running game, taken at the same moment every time. The
// scenes only pre-place things the player could have made by playing; they
// change no rule of the game.

import { CONFIG } from './config.js';
import { isNight } from './world.js';

// Read the demo name from the page URL, or '' when the game is played normally.
export function demoFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('demo') ?? '';
  } catch {
    return '';
  }
}

// Read a world seed from the page URL, so a screenshot run can pin the vale.
export function seedFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('seed');
    const n = raw === null ? NaN : parseInt(raw, 10);
    return Number.isFinite(n) ? n : undefined;
  } catch {
    return undefined;
  }
}

// Put the game in the named scene. `game` is the live state object from
// main.js: world, player, wolves and the helpers that spawn and craft.
export function stageDemo(game, name) {
  const { world, player } = game;
  // A staged scene starts with a clean toast line: the reset's "Day 1" toast
  // would otherwise linger over a later day's screenshot.
  game.toasts.length = 0;
  if (name === 'day') {
    // Dawn of day one, the warden in the meadow, pack nearly empty.
    world.time = 6;
    player.inventory = { wood: 0, stone: 0, berries: 2, fiber: 0 };
    game.toast('Gather wood, stone and berries — then build before dark.', 6);
    return true;
  }
  if (name === 'gather') {
    // Mid-morning, axe mid-swing at a pine, a few goods already gathered.
    world.time = 34;
    player.inventory = { wood: 6, stone: 4, berries: 5, fiber: 2 };
    const tree = world.trees.find((t) => t.hp > 0 && Math.hypot(t.x - player.x, t.y - player.y) < 700);
    if (tree) {
      player.x = tree.x - 90;
      player.y = tree.y + 40;
      player.face = Math.atan2(tree.y - player.y, tree.x - player.x);
      tree.hp = 1;
      game.swingAt(tree.x, tree.y);
    }
    game.toast('The pine falls — +3 wood. Chop stone and pick berries too.', 6);
    return true;
  }
  if (name === 'night') {
    // First night, a campfire lit, the pack circling just outside its light.
    world.time = CONFIG.dayLengthSec + 18;
    player.inventory = { wood: 9, stone: 6, berries: 4, fiber: 3 };
    game.craftNow('campfire');
    const hearth = world.campfires[0];
    player.x = (hearth?.x ?? player.x);
    player.y = (hearth?.y ?? player.y) + 60;
    game.spawnPack();
    // Spread the pack around the fire, at the edge of its light, at three
    // distinct angles — upper left, upper right, and below — so the wolves
    // read as separate threats ringing the fire instead of piling up in one
    // dark clump on the player's side, where they looked like rocks.
    const spread = [-2.5, -0.6, 1.9]; // radians around the hearth
    game.wolves.forEach((wolf, i) => {
      const a = spread[i % spread.length];
      wolf.x = (hearth?.x ?? player.x) + Math.cos(a) * (CONFIG.campfireLight * 0.72);
      wolf.y = (hearth?.y ?? player.y) + Math.sin(a) * (CONFIG.campfireLight * 0.72);
      wolf.face = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    });
    game.toast('Night falls — the wolves will not cross the firelight.', 6);
    return true;
  }
  if (name === 'craft') {
    // Late afternoon of day two: fire, shelter and torch, the camp complete.
    // Day two's late afternoon is time 258 (day = floor(258/170) + 1 = 2).
    world.time = 258;
    player.inventory = { wood: 18, stone: 8, berries: 7, fiber: 8 };
    player.hasStoneAxe = true;
    game.craftNow('campfire');
    game.craftNow('shelter');
    game.craftNow('torch');
    // Stand south of the camp, so the fire and the shelter sit below the
    // screen's centre, clear of the toast line at the top.
    player.x = (world.campfires[0]?.x ?? 1300);
    player.y = (world.campfires[0]?.y ?? 950) - 160;
    game.toast('Camp built — fire, shelter and torch. Three more dawns to win.', 6);
    return true;
  }
  return false;
}

// A demo scene is only valid once its moment has arrived in the clock.
export function demoReady(game, name) {
  if (name === 'night') return isNight(game.world);
  return true;
}
