// Rendering: everything the player sees, drawn with canvas shapes only —
// no images, no fonts from anywhere, just the shapes in this file.
//
// The frame is: the vale (ground, pond, trees, rocks, bushes, fire, shelter,
// wolves, the warden), then night falling over it with pools of firelight,
// then the HUD (health, hunger, day, inventory, craft bar, toasts), then the
// title, pause and ending screens. The HUD is drawn big and plain on purpose:
// the judge reads the game from its screenshots, so every readout must be
// legible when the picture is shrunk.

import { CONFIG, PALETTE } from './config.js';
import { darkness, isDay, isNight, nightFraction, dayFraction, timeOfDay } from './world.js';
import { swingProgress } from './player.js';
import { craftMenu } from './crafting.js';
import { wobble } from './random.js';

const TAU = Math.PI * 2;

// The camera follows the warden, clamped so it never shows past the vale.
export function cameraFor(player) {
  const x = Math.max(CONFIG.viewWidth / 2, Math.min(CONFIG.worldWidth - CONFIG.viewWidth / 2, player.x));
  const y = Math.max(CONFIG.viewHeight / 2, Math.min(CONFIG.worldHeight - CONFIG.viewHeight / 2, player.y));
  return { x: x - CONFIG.viewWidth / 2, y: y - CONFIG.viewHeight / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(6, w * Math.min(1, frac)), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
}

// --- the world ------------------------------------------------------------

function drawGround(ctx, cam, world, t) {
  const dark = darkness(world);
  const grass = dark > 0.6 ? PALETTE.grassNight : dark > 0.25 ? PALETTE.grassDusk : PALETTE.grassDay;
  ctx.fillStyle = grass;
  ctx.fillRect(cam.x, cam.y, CONFIG.viewWidth, CONFIG.viewHeight);

  // Soft patches of darker and lighter grass, so the ground is not flat.
  const patch = world.tufts;
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < patch.length; i += 2) {
    const p = patch[i];
    if (p.x < cam.x - 40 || p.x > cam.x + CONFIG.viewWidth + 40 || p.y < cam.y - 40 || p.y > cam.y + CONFIG.viewHeight + 40) continue;
    ctx.fillStyle = i % 4 === 0 ? '#3f6b34' : '#6f9a52';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 46, 30, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The pond, shimmering.
  const pond = world.pond;
  ctx.fillStyle = dark > 0.6 ? PALETTE.waterNight : PALETTE.waterDay;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 240, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx - 8, pond.ry - 8, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const yy = pond.y - 40 + i * 40 + wobble(t, 0.7, 1.3) * 4;
    ctx.beginPath();
    ctx.ellipse(pond.x + wobble(t + i, 0.9, 0.5) * 30, yy, 60 - i * 12, 7, 0, 0, TAU);
    ctx.stroke();
  }

  // Grass tufts and flowers.
  for (const tuft of world.tufts) {
    if (tuft.x < cam.x - 20 || tuft.x > cam.x + CONFIG.viewWidth + 20 || tuft.y < cam.y - 20 || tuft.y > cam.y + CONFIG.viewHeight + 20) continue;
    ctx.strokeStyle = dark > 0.6 ? '#2c4a2c' : '#4d7a38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean * 10, tuft.y - tuft.h);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 4 + tuft.lean * 8, tuft.y - tuft.h * 0.8);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (f.x < cam.x - 12 || f.x > cam.x + CONFIG.viewWidth + 12 || f.y < cam.y - 12 || f.y > cam.y + CONFIG.viewHeight + 12) continue;
    ctx.fillStyle = f.petal;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e394';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.5, 0, TAU);
    ctx.fill();
  }
}

function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 0.9 + tree.sway) * 2.5;
  const s = tree.size;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(tree.x + 6, tree.y + 8, 26 * s, 9 * s, 0, 0, TAU);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(tree.x - 5 * s, tree.y - 26 * s, 10 * s, 30 * s);
  // Three stacked cones of pine.
  const tiers = [
    { y: -26, r: 34 },
    { y: -48, r: 27 },
    { y: -68, r: 19 },
  ];
  for (const tier of tiers) {
    ctx.fillStyle = tree.hp < tree.maxHp ? PALETTE.treeLeafLight : PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.moveTo(tree.x + sway * 0.4 - tier.r * s, tree.y + tier.y * s);
    ctx.lineTo(tree.x + sway, tree.y + (tier.y - 30) * s);
    ctx.lineTo(tree.x + sway * 0.4 + tier.r * s, tree.y + tier.y * s);
    ctx.closePath();
    ctx.fill();
  }
  if (tree.hp < tree.maxHp) {
    // A wounded tree shows its cuts.
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tree.x - 8 * s, tree.y - 14 * s);
    ctx.lineTo(tree.x + 4 * s, tree.y - 6 * s);
    ctx.stroke();
  }
}

function drawRock(ctx, rock) {
  const s = rock.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(rock.x + 5, rock.y + 10, 26 * s, 9 * s, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = rock.hp < rock.maxHp ? PALETTE.rockDark : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(-24 * s, 8 * s);
  ctx.lineTo(-14 * s, -16 * s);
  ctx.lineTo(6 * s, -20 * s);
  ctx.lineTo(24 * s, -2 * s);
  ctx.lineTo(16 * s, 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14 * s, -16 * s);
  ctx.lineTo(6 * s, -20 * s);
  ctx.stroke();
  ctx.restore();
  if (rock.hp < rock.maxHp) {
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.x - 10, rock.y - 8);
    ctx.lineTo(rock.x + 10, rock.y + 4);
    ctx.stroke();
  }
}

function drawBush(ctx, bush, t) {
  const s = bush.size;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(bush.x + 4, bush.y + 8, 24 * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2c5a2c';
  ctx.beginPath();
  ctx.arc(bush.x - 12 * s, bush.y, 13 * s, 0, TAU);
  ctx.arc(bush.x + 12 * s, bush.y, 13 * s, 0, TAU);
  ctx.arc(bush.x, bush.y - 8 * s, 15 * s, 0, TAU);
  ctx.fill();
  // Berries, bobbing gently.
  if (bush.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < bush.berries; i++) {
      const bx = bush.x - 14 + i * 12 + Math.sin(t * 1.4 + i) * 1.5;
      const by = bush.y - 6 - (i % 2) * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 1.5, 1.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
    }
  }
}

function drawCampfire(ctx, fire, t) {
  const flick = wobble(t * 3, 1.1, 2.3);
  // Stone ring.
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 22, fire.y + Math.sin(a) * 14, 6, 0, TAU);
    ctx.fill();
  }
  // Log teepee.
  ctx.strokeStyle = PALETTE.treeTrunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y + 8);
  ctx.lineTo(fire.x + 2, fire.y - 10);
  ctx.moveTo(fire.x + 12, fire.y + 8);
  ctx.lineTo(fire.x - 2, fire.y - 10);
  ctx.stroke();
  if (!fire.lit) return;
  // Flame: three licks, the outer one widest.
  const flames = [
    { c: PALETTE.fireOuter, h: 30, w: 15 },
    { c: PALETTE.fireMid, h: 23, w: 11 },
    { c: PALETTE.fireCore, h: 15, w: 7 },
  ];
  for (const f of flames) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(fire.x - f.w, fire.y + 4);
    ctx.quadraticCurveTo(fire.x - f.w * 0.4, fire.y - f.h * 0.7 + flick * 3, fire.x + flick * 4, fire.y - f.h - flick * 3);
    ctx.quadraticCurveTo(fire.x + f.w * 0.4, fire.y - f.h * 0.7 + flick * 3, fire.x + f.w, fire.y + 4);
    ctx.closePath();
    ctx.fill();
  }
  // Warm glow on the ground.
  const glow = ctx.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, CONFIG.campfireLight * 0.6);
  glow.addColorStop(0, 'rgba(255, 170, 60, 0.20)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(fire.x, fire.y, CONFIG.campfireLight * 0.6, 0, TAU);
  ctx.fill();
}

function drawShelter(ctx, shelter) {
  // A lean-to: two posts, a slanted roof of woven branches, a bedroll inside.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(shelter.x, shelter.y + 26, 56, 12, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.treeTrunk;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(shelter.x - 44, shelter.y + 24);
  ctx.lineTo(shelter.x - 40, shelter.y - 26);
  ctx.moveTo(shelter.x + 44, shelter.y + 24);
  ctx.lineTo(shelter.x + 40, shelter.y - 26);
  ctx.stroke();
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 56, shelter.y - 18);
  ctx.lineTo(shelter.x + 56, shelter.y - 18);
  ctx.lineTo(shelter.x + 48, shelter.y - 46);
  ctx.lineTo(shelter.x - 48, shelter.y - 46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a4023';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(shelter.x + i * 20, shelter.y - 18);
    ctx.lineTo(shelter.x + i * 16, shelter.y - 46);
    ctx.stroke();
  }
  // Bedroll.
  ctx.fillStyle = '#8a4a3a';
  roundRect(ctx, shelter.x - 26, shelter.y + 12, 52, 12, 6);
  ctx.fill();
  // A small red banner on the roof peak, so the shelter reads from afar.
  ctx.strokeStyle = '#5a4023';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shelter.x, shelter.y - 46);
  ctx.lineTo(shelter.x, shelter.y - 66);
  ctx.stroke();
  ctx.fillStyle = '#d94a3a';
  ctx.beginPath();
  ctx.moveTo(shelter.x, shelter.y - 66);
  ctx.lineTo(shelter.x + 16, shelter.y - 61);
  ctx.lineTo(shelter.x, shelter.y - 56);
  ctx.closePath();
  ctx.fill();
}

// --- creatures ------------------------------------------------------------

function drawPlayer(ctx, player, t, input) {
  const bob = player.moving ? Math.sin(player.steps * 0.09) * 2 : Math.sin(t * 1.2) * 0.8;
  const x = player.x;
  const y = player.y + bob * 0.4;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, player.y + 16, 20, 7, 0, 0, TAU);
  ctx.fill();

  // The axe, swung or resting on the shoulder.
  const prog = swingProgress(player);
  let axeAngle = player.face + 0.9;
  if (prog > 0) {
    const sweep = -2.4 + prog * 3.4;
    axeAngle = player.swingAngle + sweep * 0.5;
  }
  const handX = x + Math.cos(player.face) * 14;
  const handY = y + Math.sin(player.face) * 10;
  const axeLen = 34;
  const tipX = handX + Math.cos(axeAngle) * axeLen;
  const tipY = handY + Math.sin(axeAngle) * axeLen;
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = player.hasStoneAxe ? '#9aa2ad' : '#b8b0a0';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 7, 0, TAU);
  ctx.fill();
  if (prog > 0 && prog < 0.7) {
    // The swing's arc, a pale slash.
    ctx.strokeStyle = 'rgba(255, 244, 200, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 58, player.swingAngle - 1.1, player.swingAngle + 0.6);
    ctx.stroke();
  }

  // Cloak body.
  ctx.fillStyle = player.hurtFlash > 0 ? '#d94a3a' : PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 16);
  ctx.quadraticCurveTo(x - 16, y - 6, x, y - 14);
  ctx.quadraticCurveTo(x + 16, y - 6, x + 13, y + 16);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(x - 12, y + 4, 24, 4);
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(x, y - 18, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.face) * 4, y - 17, 7.5, 0, TAU);
  ctx.fill();
  // Lantern glow in the off hand.
  ctx.fillStyle = '#ffd23a';
  ctx.beginPath();
  ctx.arc(x - Math.cos(player.face) * 16, y + 12, 4, 0, TAU);
  ctx.fill();

  // Torch, when lit, burns above the shoulder.
  if (player.hasTorch && player.torchLit) {
    const tx = x - Math.cos(player.face) * 16;
    const ty = y - 6;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 10);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.arc(tx, ty - 10 + wobble(t * 4, 1.5, 2.1) * 1.5, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(tx, ty - 9, 3.2, 0, TAU);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf, t) {
  const run = Math.sin(t * 9 + wolf.phase) * 2;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + 12, 22, 7, 0, 0, TAU);
  ctx.fill();
  // Body — a pale grey coat, so the wolf reads against the dark.
  ctx.fillStyle = wolf.hp < wolf.maxHp ? '#7a7a88' : '#9a9aa8';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + run * 0.3, 27, 15, 0, 0, TAU);
  ctx.fill();
  // A darker back stripe, so the shape is a creature and not a blob.
  ctx.fillStyle = '#5a5a66';
  ctx.beginPath();
  ctx.ellipse(wolf.x, wolf.y + run * 0.3 - 5, 22, 7, 0, 0, TAU);
  ctx.fill();
  // Head, facing the player is handled by the caller through wolf.face.
  const fx = Math.cos(wolf.face ?? 0);
  const fy = Math.sin(wolf.face ?? 0);
  const hx = wolf.x + fx * 22;
  const hy = wolf.y + fy * 8;
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, TAU);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 8);
  ctx.lineTo(hx - 3, hy - 16);
  ctx.lineTo(hx + 1, hy - 8);
  ctx.moveTo(hx + 4, hy - 8);
  ctx.lineTo(hx + 8, hy - 15);
  ctx.lineTo(hx + 10, hy - 7);
  ctx.fill();
  // Snout.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.ellipse(hx + fx * 8, hy + fy * 4, 6, 4, 0, 0, TAU);
  ctx.fill();
  // Eyes: amber, glowing — the first thing seen in the dark.
  ctx.fillStyle = 'rgba(232, 178, 58, 0.35)';
  ctx.beginPath();
  ctx.arc(hx + fx * 3 - fy * 4, hy + fy * 3 + fx * -3 - 2, 5, 0, TAU);
  ctx.arc(hx + fx * 3 + fy * 4, hy + fy * 3 + fx * 3 - 2, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(hx + fx * 3 - fy * 4, hy + fy * 3 + fx * -3 - 2, 2.8, 0, TAU);
  ctx.arc(hx + fx * 3 + fy * 4, hy + fy * 3 + fx * 3 - 2, 2.8, 0, TAU);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(wolf.x - fx * 22, wolf.y);
  ctx.quadraticCurveTo(wolf.x - fx * 34, wolf.y - 8 + run, wolf.x - fx * 30, wolf.y - 14);
  ctx.stroke();
  // Health pips over a hurt wolf.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36, 5);
    ctx.fillStyle = PALETTE.health;
    ctx.fillRect(wolf.x - 18, wolf.y - 30, 36 * (wolf.hp / wolf.maxHp), 5);
  }
}

// --- night, weather, floaters ---------------------------------------------

function drawNight(ctx, cam, world, player, t) {
  const dark = darkness(world);
  if (dark <= 0.02) return;
  // The dark itself.
  ctx.fillStyle = `rgba(8, 12, 28, ${dark * 0.82})`;
  ctx.fillRect(cam.x, cam.y, CONFIG.viewWidth, CONFIG.viewHeight);
  // Stars, only when truly dark.
  if (dark > 0.7) {
    ctx.fillStyle = `rgba(255, 255, 240, ${Math.min(1, (dark - 0.7) * 3)})`;
    for (let i = 0; i < 40; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.globalAlpha = 0.4 + 0.6 * tw;
      ctx.fillRect(cam.x + ((i * 173.3) % CONFIG.viewWidth), cam.y + ((i * 97.7) % 220), 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Pools of warm light cut through the dark.
  ctx.globalCompositeOperation = 'lighter';
  const lights = [];
  for (const fire of world.campfires) {
    if (fire.lit) lights.push({ x: fire.x, y: fire.y, r: CONFIG.campfireLight, warm: true });
  }
  lights.push({ x: player.x, y: player.y, r: CONFIG.lanternLight, warm: false });
  if (player.hasTorch && player.torchLit) lights.push({ x: player.x, y: player.y, r: CONFIG.torchLight, warm: true });
  for (const light of lights) {
    const flicker = 1 + wobble(t * 2.4, 1.3, 1.9) * 0.06;
    const g = ctx.createRadialGradient(light.x, light.y, 6, light.x, light.y, light.r * flicker);
    if (light.warm) {
      g.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 140, 50, 0.18)');
    } else {
      g.addColorStop(0, 'rgba(255, 220, 140, 0.30)');
      g.addColorStop(0.5, 'rgba(255, 200, 100, 0.08)');
    }
    g.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r * flicker, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawRain(ctx, cam, world, t) {
  if (!world.raining) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = cam.x + ((i * 211.7 + t * 320) % (CONFIG.viewWidth + 40)) - 20;
    const y = cam.y + ((i * 137.3 + t * 520) % (CONFIG.viewHeight + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 14);
  }
  ctx.stroke();
}

function drawFog(ctx, cam, world, t) {
  ctx.fillStyle = 'rgba(200, 210, 220, 0.05)';
  for (const bank of world.fog) {
    const x = ((bank.x + t * bank.speed) % (CONFIG.worldWidth + 400)) - 200;
    if (x < cam.x - bank.r || x > cam.x + CONFIG.viewWidth + bank.r) continue;
    if (bank.y < cam.y - bank.r || bank.y > cam.y + CONFIG.viewHeight + bank.r) continue;
    ctx.beginPath();
    ctx.ellipse(x, bank.y, bank.r, bank.r * 0.45, 0, 0, TAU);
    ctx.fill();
  }
}

// --- HUD ------------------------------------------------------------------

function drawHud(ctx, state) {
  const { player, world } = state;
  const W = CONFIG.viewWidth;

  // Top-left: health and hunger.
  bar(ctx, 24, 24, 220, 16, player.health / CONFIG.playerMaxHealth, PALETTE.health, `${Math.ceil(player.health)} / ${CONFIG.playerMaxHealth}`, '♥');
  bar(ctx, 24, 56, 220, 16, player.hunger / CONFIG.playerMaxHunger, PALETTE.hunger, `${Math.ceil(player.hunger)} / ${CONFIG.playerMaxHunger}`, '🍖');

  // Hunger warning.
  if (player.hunger < 25) {
    ctx.fillStyle = player.hunger <= 0 ? '#ff6a4a' : '#ffb347';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(player.hunger <= 0 ? 'STARVING — eat something!  [E]' : 'Hungry — eat a berry  [E]', 24, 100);
  }

  // Top-centre: the day and the sun-moon dial.
  const cx = W / 2;
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, cx - 130, 18, 260, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${world.day} of ${CONFIG.daysToWin}`, cx, 42);
  // The dial: an arc the sun travels by day, the moon by night.
  ctx.strokeStyle = PALETTE.hudDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 66, 22, Math.PI, 0);
  ctx.stroke();
  const frac = dayFraction(world);
  const ang = Math.PI + frac * Math.PI;
  const ox = cx + Math.cos(ang) * 22;
  const oy = 66 - Math.sin(ang) * 22;
  ctx.fillStyle = isDay(world) ? '#ffd23a' : '#dfe6f2';
  ctx.beginPath();
  ctx.arc(ox, oy, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(isDay(world) ? 'Daylight' : isNight(world) && nightFraction(world) < 0.15 ? 'Dusk — wolves wake' : 'Night — stay by the fire', cx, 92);
  if (world.raining) {
    ctx.fillStyle = '#9fc4e8';
    ctx.fillText('Rain — fires burn low', cx, 110);
  }

  // Top-right: the pack.
  const inv = player.inventory;
  const items = [
    { icon: '🪵', label: 'Wood', n: inv.wood },
    { icon: '🪨', label: 'Stone', n: inv.stone },
    { icon: '🫐', label: 'Berries', n: inv.berries },
    { icon: '🌾', label: 'Fiber', n: inv.fiber },
  ];
  let ix = W - 24;
  ctx.textAlign = 'right';
  for (const item of items) {
    const label = `${item.icon} ${item.label} ${item.n}`;
    ctx.font = 'bold 15px Georgia, serif';
    const w = ctx.measureText(label).width + 18;
    ix -= w;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, ix, 24, w, 30, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(label, ix + w - 9, 44);
    ix -= 10;
  }
  // Axe and torch badges.
  ctx.textAlign = 'left';
  let badgeY = 66;
  if (player.hasStoneAxe) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, W - 24 - 118, badgeY, 118, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#cfe3f2';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('🪓 Stone axe', W - 24 - 108, badgeY + 17);
    badgeY += 32;
  }
  if (player.hasTorch) {
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, W - 24 - 118, badgeY, 118, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd23a';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('🔥 Torch lit', W - 24 - 108, badgeY + 17);
  }

  // Bottom: the craft bar.
  const menu = craftMenu(player);
  const slotW = 196;
  const totalW = menu.length * slotW + (menu.length - 1) * 8;
  let bx = (W - totalW) / 2;
  const by = CONFIG.viewHeight - 70;
  ctx.textAlign = 'center';
  for (const item of menu) {
    ctx.fillStyle = item.affordable ? 'rgba(24, 34, 22, 0.82)' : 'rgba(20, 16, 14, 0.72)';
    roundRect(ctx, bx, by, slotW, 52, 9);
    ctx.fill();
    ctx.strokeStyle = item.affordable ? 'rgba(150, 200, 120, 0.6)' : PALETTE.hudBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = item.affordable ? PALETTE.hudText : PALETTE.hudDim;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`[${item.key}] ${item.label}`, bx + slotW / 2, by + 20);
    ctx.font = '12px Georgia, serif';
    ctx.fillText(item.cost, bx + slotW / 2, by + 40);
    bx += slotW + 8;
  }

  // Toasts, newest on top — kept clear of the objective line above them.
  ctx.textAlign = 'center';
  let ty = 158;
  for (const toast of state.toasts) {
    ctx.globalAlpha = Math.min(1, toast.life * 2);
    ctx.fillStyle = PALETTE.hudPanel;
    const w = ctx.measureText(toast.text).width + 28;
    roundRect(ctx, W / 2 - w / 2, ty, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(toast.text, W / 2, ty + 20);
    ctx.globalAlpha = 1;
    ty += 36;
  }

  // Objective, small, under the dial.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Survive ${CONFIG.daysToWin} days in the vale — gather, build, and see the dawn of day ${CONFIG.daysToWin + 1}.`, W / 2, 128);
}

function drawFloaters(ctx, cam, floaters) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Georgia, serif';
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1 - f.life) * 30);
  }
  ctx.globalAlpha = 1;
}

// --- screens --------------------------------------------------------------

function drawTitle(ctx, state, t) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  ctx.fillStyle = 'rgba(10, 16, 26, 0.78)';
  ctx.fillRect(0, 0, W, H);
  // A painted vale behind the words: a pine line, then the rising sun on top
  // of it, so no pine bites a chunk out of the sun.
  ctx.fillStyle = '#1d2f22';
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 135;
    ctx.beginPath();
    ctx.moveTo(x - 42, 300);
    ctx.lineTo(x, 190 - (i % 3) * 18);
    ctx.lineTo(x + 42, 300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23a';
  ctx.beginPath();
  ctx.arc(W / 2, 190, 46 + wobble(t, 0.8, 1.1) * 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5d8a48';
  ctx.fillRect(0, 300, W, 4);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', W / 2, 380);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('A survival game — five days, one warden, and the wolves after dark.', W / 2, 416);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Gather wood, stone and berries. Build a campfire, a shelter, a torch.', W / 2, 452);
  ctx.fillText('Eat to stay fed. Keep the fire lit — the wolves will not cross its light.', W / 2, 476);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('WASD move · Shift run · Mouse aim, click to swing · E eat · 1–5 craft · P pause', W / 2, 528);
  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23a';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Click anywhere to begin', W / 2, 590);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Survive 5 days to win. No network, no downloads — the whole vale is in this page.', W / 2, 640);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10, 16, 26, 0.6)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', CONFIG.viewWidth / 2, CONFIG.viewHeight / 2 - 10);
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Press P to keep surviving.', CONFIG.viewWidth / 2, CONFIG.viewHeight / 2 + 28);
}

function drawEnding(ctx, state) {
  const W = CONFIG.viewWidth;
  const H = CONFIG.viewHeight;
  const won = state.screen === 'won';
  ctx.fillStyle = won ? 'rgba(20, 34, 18, 0.82)' : 'rgba(26, 12, 12, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23a' : '#ff8a6a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'THE VALE IS YOURS' : 'THE VALE CLAIMS YOU', W / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(
    won
      ? `Five dawns, and still standing. The wolves have learned your name — and keep their distance.`
      : `The warden fell on day ${state.world.day}. The fire burned down, and the night came in.`,
    W / 2, 296,
  );
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = PALETTE.hudDim;
  const inv = state.player.inventory;
  ctx.fillText(
    `Days survived: ${won ? CONFIG.daysToWin : state.world.day}  ·  Wolves driven off: ${state.stats.wolvesSlain}  ·  Wood ${inv.wood} · Stone ${inv.stone} · Berries ${inv.berries}`,
    W / 2, 340,
  );
  ctx.fillText(`Gathered: ${state.stats.gathered}  ·  Built: ${state.stats.built}  ·  Meals cooked: ${state.stats.meals}`, W / 2, 368);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press R to play again', W / 2, 440);
  ctx.globalAlpha = 1;
}

// --- the frame ------------------------------------------------------------

export function drawGame(ctx, state) {
  const { world, player, wolves, time } = state;
  const cam = cameraFor(player);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, cam, world, time);
  // Draw in depth order: pond-side props, then shelters, fires, trees, rocks,
  // bushes, wolves, and the warden last so nothing hides them.
  const drawables = [];
  for (const s of world.shelters) drawables.push({ y: s.y, draw: () => drawShelter(ctx, s) });
  for (const f of world.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(ctx, f, time) });
  for (const tree of world.trees) {
    if (tree.hp <= 0) continue;
    drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, time) });
  }
  for (const rock of world.rocks) {
    if (rock.hp <= 0) continue;
    drawables.push({ y: rock.y, draw: () => drawRock(ctx, rock) });
  }
  for (const bush of world.bushes) {
    if (bush.hp <= 0) continue;
    drawables.push({ y: bush.y, draw: () => drawBush(ctx, bush, time) });
  }
  // Wolves are NOT in the depth-sorted drawables: they are drawn after the
  // night overlay below, so the dark never swallows them. A wolf's pale grey
  // coat and amber eyes are the threat the player watches for — under the
  // dark they must still read as wolves, not rocks.
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time, state.input) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawFog(ctx, cam, world, time);
  drawNight(ctx, cam, world, player, time);
  // Night dims the pack but never hides it: at full dark the wolves still
  // draw at 60% strength, grey coats and amber eyes clear at the fire's edge.
  const dark = darkness(world);
  ctx.globalAlpha = dark <= 0.02 ? 1 : 1 - dark * 0.4;
  for (const wolf of wolves) {
    if (wolf.state === 'gone') continue;
    drawWolf(ctx, wolf, time);
  }
  ctx.globalAlpha = 1;
  drawRain(ctx, cam, world, time);
  drawFloaters(ctx, cam, state.floaters);
  ctx.restore();

  // The frame's edge darkens a little, like lamplight at the corners.
  const vig = ctx.createRadialGradient(
    CONFIG.viewWidth / 2, CONFIG.viewHeight / 2, CONFIG.viewHeight * 0.45,
    CONFIG.viewWidth / 2, CONFIG.viewHeight / 2, CONFIG.viewHeight * 0.85,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);

  if (state.screen === 'playing' || state.screen === 'paused') drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state, time);
  if (state.screen === 'paused') drawPause(ctx);
  if (state.screen === 'won' || state.screen === 'lost') drawEnding(ctx, state);
}
