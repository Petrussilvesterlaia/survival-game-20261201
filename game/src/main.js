// Emberfall Vale — the game loop and the wiring between the pieces.
//
// One frame: read the input, move the warden, swing the axe, tick the clock,
// the wolves, the vitals and the fires, then draw. The game has four screens
// — title, playing, paused, and the ending (won or lost) — and a demo hook
// that stages screenshots (see shots.js). Everything the game does is
// deterministic from its seed except the player's own input.

import { CONFIG } from './config.js';
import { createWorld, tickClock, isDay, isNight, nodeNear, firelightAt, underShelter } from './world.js';
import { createPlayer, movePlayer, startSwing, swingProgress, tickSwing, tickVitals, eatBerry, eatMeal, hurtPlayer, collect } from './player.js';
import { createWolves, spawnNightPack, clearWolves, tickWolf, hurtWolf } from './wolves.js';
import { craft, tickCampfires } from './crafting.js';
import { createInput, wasPressed, endFrame } from './input.js';
import { drawGame } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { demoFromUrl, seedFromUrl, stageDemo } from './shots.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'title',
  world: null,
  player: null,
  wolves: createWolves(),
  input: null,
  time: 0, // wall time of the animation, for flicker and bobbing
  floaters: [],
  toasts: [],
  stats: { gathered: 0, built: 0, meals: 0, wolvesSlain: 0 },
  nightSpawned: false,
  demo: '',
  demoStaged: false,
};

function resetGame() {
  const seed = seedFromUrl();
  game.world = createWorld(seed);
  game.player = createPlayer();
  game.wolves = createWolves();
  game.floaters = [];
  game.toasts = [];
  game.stats = { gathered: 0, built: 0, meals: 0, wolvesSlain: 0 };
  game.nightSpawned = false;
  game.demoStaged = false;
  game.screen = 'playing';
  toast('Day 1 — gather by daylight, build before dark.', 5);
}

function toast(text, life = 4) {
  game.toasts.push({ text, life });
  if (game.toasts.length > 3) game.toasts.shift();
}

function floater(x, y, text, color = '#ffe9a8') {
  game.floaters.push({ x, y, text, color, life: 1 });
  if (game.floaters.length > 12) game.floaters.shift();
}

function swingAt(x, y) {
  const player = game.player;
  const angle = Math.atan2(y - player.y, x - player.x);
  if (startSwing(player, angle)) {
    sfx.chop();
    return true;
  }
  return false;
}

// Exposed to shots.js: craft without going through the key handler.
function craftNow(id) {
  const result = craft(game.player, game.world, id);
  if (result === 'campfire' || result === 'shelter') {
    game.stats.built += 1;
    sfx.craft();
  }
  return result;
}

function spawnPack() {
  spawnNightPack(game.wolves, game.world, game.player);
  game.nightSpawned = true;
}

// The axe lands: whatever the swing's arc covers takes the hit.
function resolveSwing() {
  const player = game.player;
  const prog = swingProgress(player);
  if (prog === 0 || player.swingHitDone || prog < 0.25) return;
  player.swingHitDone = true;
  const reach = CONFIG.swingReach;
  const arc = CONFIG.swingArc;
  const damage = player.hasStoneAxe ? CONFIG.stoneAxeDamage : CONFIG.swingDamage;
  const inArc = (x, y) => {
    const dx = x - player.x;
    const dy = y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + 30) return false;
    let diff = Math.atan2(dy, dx) - player.swingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) < arc / 2 + 0.35;
  };

  // Wolves first — a threat answers before a tree does.
  for (const wolf of game.wolves) {
    if (wolf.state === 'gone') continue;
    if (inArc(wolf.x, wolf.y)) {
      if (hurtWolf(wolf, damage)) {
        game.wolves.splice(game.wolves.indexOf(wolf), 1);
        game.stats.wolvesSlain += 1;
        floater(wolf.x, wolf.y - 20, 'Wolf driven off!', '#ffb347');
        toast('A wolf falls back into the dark.', 3);
        sfx.wolfDie();
      } else {
        floater(wolf.x, wolf.y - 20, `-${damage}`, '#ff8a6a');
        sfx.hurt();
      }
      return;
    }
  }

  const found = nodeNear(game.world, player.x + Math.cos(player.swingAngle) * 50, player.y + Math.sin(player.swingAngle) * 50, reach);
  if (!found) return;
  const { node, kind } = found;
  node.hp -= 1;
  const gain = player.hasStoneAxe ? 2 : 1;
  if (kind === 'tree') {
    sfx.chop();
    if (node.hp <= 0) {
      collect(player, 'wood', CONFIG.treeWood * gain);
      game.stats.gathered += CONFIG.treeWood * gain;
      floater(node.x, node.y - 60, `+${CONFIG.treeWood * gain} wood`, '#ffe9a8');
      toast('A pine falls. The wood is yours.', 2.5);
    } else {
      floater(node.x, node.y - 50, 'chop…', '#e8dcc0');
    }
  } else if (kind === 'rock') {
    sfx.mine();
    if (node.hp <= 0) {
      collect(player, 'stone', CONFIG.rockStone * gain);
      game.stats.gathered += CONFIG.rockStone * gain;
      floater(node.x, node.y - 50, `+${CONFIG.rockStone * gain} stone`, '#dfe6f2');
      toast('Stone, split clean. Good for a fire ring.', 2.5);
    } else {
      floater(node.x, node.y - 40, 'crack…', '#e8dcc0');
    }
  } else if (kind === 'bush') {
    sfx.pick();
    if (node.hp <= 0) {
      collect(player, 'berries', CONFIG.bushBerries);
      collect(player, 'fiber', CONFIG.grassFiber);
      game.stats.gathered += CONFIG.bushBerries + CONFIG.grassFiber;
      floater(node.x, node.y - 40, `+${CONFIG.bushBerries} berries  +${CONFIG.grassFiber} fiber`, '#e8a2b8');
      toast('Berries for the belly, fiber for the roof.', 2.5);
    } else {
      collect(player, 'berries', 1);
      game.stats.gathered += 1;
      floater(node.x, node.y - 40, '+1 berry', '#e8a2b8');
    }
  }
}

// One tick of the playing game.
function tickPlaying(dt) {
  const { world, player, input } = game;
  const event = tickClock(world, dt);

  if (event === 'dawn') {
    clearWolves(game.wolves);
    game.nightSpawned = false;
    if (world.day > CONFIG.daysToWin) {
      game.screen = 'won';
      sfx.win();
      return;
    }
    toast(`Day ${world.day} dawns — the wolves are gone.`, 5);
    sfx.dawn();
  }

  if (isNight(world) && !game.nightSpawned) {
    spawnPack();
    toast('Night falls — something moves in the treeline.', 5);
    sfx.dusk();
    if (game.wolves.length > 0) sfx.howl();
  }

  // Movement and the axe.
  movePlayer(player, input.keys, dt);
  tickSwing(player, dt);
  if (input.mouse.clicked && game.screen === 'playing') {
    const wx = input.mouse.x;
    const wy = input.mouse.y;
    // A click on the craft bar crafts; anywhere else swings the axe.
    const barHit = craftBarHit(wx, wy);
    if (barHit) {
      doCraft(barHit);
    } else {
      const camX = Math.max(CONFIG.viewWidth / 2, Math.min(CONFIG.worldWidth - CONFIG.viewWidth / 2, player.x)) - CONFIG.viewWidth / 2;
      const camY = Math.max(CONFIG.viewHeight / 2, Math.min(CONFIG.worldHeight - CONFIG.viewHeight / 2, player.y)) - CONFIG.viewHeight / 2;
      swingAt(camX + wx, camY + wy);
    }
  }
  resolveSwing();

  // Keys: eat, craft, pause, mute.
  if (wasPressed(input, 'KeyE')) {
    if (eatBerry(player)) {
      sfx.eat();
      floater(player.x, player.y - 40, '+12 hunger', '#e8a23a');
    }
  }
  for (const [index, id] of ['campfire', 'shelter', 'torch', 'meal', 'stoneAxe'].entries()) {
    if (wasPressed(input, `Digit${index + 1}`) || wasPressed(input, `Numpad${index + 1}`)) doCraft(id);
  }
  if (wasPressed(input, 'KeyP')) {
    game.screen = 'paused';
  }
  if (wasPressed(input, 'KeyM')) {
    const muted = toggleMute();
    toast(muted ? 'Sound off.' : 'Sound on.', 2);
  }

  // Wolves.
  for (const wolf of [...game.wolves]) {
    wolf.face = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    const bite = tickWolf(wolf, dt, world, player);
    if (bite !== null) {
      if (hurtPlayer(player, bite)) {
        game.screen = 'lost';
        sfx.lose();
        return;
      }
      sfx.hurt();
      floater(player.x, player.y - 40, `-${bite}`, '#ff8a6a');
    }
    if (wolf.state === 'gone') game.wolves.splice(game.wolves.indexOf(wolf), 1);
  }

  // Fire, shelter, hunger and health.
  tickCampfires(world, dt);
  const fire = firelightAt(world, player.x, player.y);
  const sheltered = underShelter(world, player.x, player.y);
  const freezing = isNight(world) && fire < 0.25 && !sheltered && !(player.hasTorch && player.torchLit);
  const note = tickVitals(player, dt, { warm: fire > 0.4, resting: sheltered || fire > 0.4, sheltered, freezing });
  if (note === 'dead') {
    game.screen = 'lost';
    sfx.lose();
    return;
  }
  if (note === 'starving') toast('Starving! Eat berries [E] or cook a meal [4].', 3);
  if (note === 'freezing') toast('Freezing! Get to the firelight.', 3);

  // Toasts and floaters age out.
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
  for (const f of game.floaters) f.life -= dt * 0.7;
  game.floaters = game.floaters.filter((f) => f.life > 0);
}

function doCraft(id) {
  const result = craft(game.player, game.world, id);
  if (result === '') return;
  if (result === 'meal') {
    eatMeal(game.player);
    game.stats.meals += 1;
    sfx.eat();
    toast('A cooked meal — warm, and worth every berry.', 3);
    return;
  }
  if (result === 'axe') {
    sfx.craft();
    toast('Stone axe — every swing gathers double.', 3);
    return;
  }
  if (result === 'torch') {
    sfx.craft();
    toast('Torch lit — its light walks with you.', 3);
    return;
  }
  if (result === 'campfire') {
    game.stats.built += 1;
    sfx.craft();
    toast('Campfire lit — the night keeps its distance.', 3);
    return;
  }
  if (result === 'shelter') {
    game.stats.built += 1;
    sfx.craft();
    toast('Shelter raised — rest here heals.', 3);
    return;
  }
  toast(result, 3);
}

// Which craft slot, if any, sits under this canvas point? '' when none.
function craftBarHit(x, y) {
  const slotW = 196;
  const menu = 5;
  const totalW = menu * slotW + (menu - 1) * 8;
  const bx = (CONFIG.viewWidth - totalW) / 2;
  const by = CONFIG.viewHeight - 66;
  if (y < by || y > by + 52 || x < bx || x > bx + totalW) return '';
  const slot = Math.floor((x - bx) / (slotW + 8));
  return ['campfire', 'shelter', 'torch', 'meal', 'stoneAxe'][slot] ?? '';
}

// The frame loop.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  const input = game.input;

  if (game.screen === 'title') {
    if (input.mouse.clicked || wasPressed(input, 'Enter') || wasPressed(input, 'Space')) {
      unlockAudio();
      resetGame();
      // Stage a demo scene right after the reset, if one was asked for.
      if (game.demo && !game.demoStaged) {
        game.demoStaged = stageDemo(game, game.demo);
        // Expose the helpers shots.js uses, bound to this live game.
        game.swingAt = swingAt;
        game.craftNow = craftNow;
        game.spawnPack = spawnPack;
        game.toast = toast;
      }
    }
  } else if (game.screen === 'playing') {
    tickPlaying(dt);
  } else if (game.screen === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) game.screen = 'playing';
  } else if (game.screen === 'won' || game.screen === 'lost') {
    if (wasPressed(input, 'KeyR')) {
      game.screen = 'title';
      game.world = createWorld(seedFromUrl());
      game.player = createPlayer();
      game.wolves = createWolves();
      game.demoStaged = false;
    }
  }

  // Demo scenes stage themselves on the first playing frame instead, so the
  // helpers above exist before stageDemo runs.
  if (game.demo && game.screen === 'playing' && !game.demoStaged) {
    game.swingAt = swingAt;
    game.craftNow = craftNow;
    game.spawnPack = spawnPack;
    game.toast = toast;
    game.demoStaged = stageDemo(game, game.demo);
  }

  drawGame(ctx, game);
  endFrame(input);
  requestAnimationFrame(frame);
}

// Boot.
game.input = createInput(canvas);
game.world = createWorld(seedFromUrl());
game.player = createPlayer();
game.demo = demoFromUrl();
// The title screen draws behind the first frame; the helpers exist from boot
// so a demo can stage even before the first click.
game.swingAt = swingAt;
game.craftNow = craftNow;
game.spawnPack = spawnPack;
game.toast = toast;
if (!canvas.getContext) {
  document.getElementById('fallback').style.display = 'flex';
} else {
  requestAnimationFrame(frame);
}

// A tiny handle for the playtest driver: the game's own state, read-only.
window.__emberfall = game;
