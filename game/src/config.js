// Emberfall Vale — every number that tunes the game lives here, in one place,
// so the loop can be balanced without hunting through the other files.

export const CONFIG = {
  // Canvas the game draws into (the page stretches it to the window).
  viewWidth: 1280,
  viewHeight: 720,

  // The vale itself, in world pixels.
  worldWidth: 2600,
  worldHeight: 1900,

  // One full day: 100 s of daylight, then 70 s of night.
  dayLengthSec: 100,
  nightLengthSec: 70,

  // The warden.
  playerRadius: 20,
  playerSpeed: 205,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  // Hunger drains this much per second; faster while sprinting, slower while resting.
  hungerDrain: 0.55,
  hungerDrainSprint: 1.05,
  hungerDrainResting: 0.22,
  // Health drains while starving, and while freezing outside firelight at night.
  starveDrain: 2.2,
  freezeDrain: 1.1,
  // Health comes back near a lit campfire while fed, and a little in a shelter.
  fireRegen: 2.6,
  shelterRegen: 1.4,

  // The axe.
  swingArc: 1.9, // radians of the swing, centred on the aim
  swingReach: 86,
  swingCooldown: 0.42,
  swingDamage: 34,
  axeDamage: 34, // stone axe doubles gather and damage
  stoneAxeDamage: 68,

  // What the vale gives.
  treeWood: 3,
  treeHits: 3,
  rockStone: 3,
  rockHits: 3,
  bushBerries: 3,
  bushHits: 2,
  grassFiber: 1,

  // Wolves.
  wolfRadius: 18,
  wolfSpeed: 148,
  wolfSpeedNight: 172,
  wolfHealth: 68,
  wolfBite: 9,
  wolfBiteCooldown: 0.9,
  wolfSpawnNight: 3, // how many prowl on night one
  wolfSpawnGrowth: 1, // one more each night after
  wolfRepelRadius: 150, // a lit campfire keeps them this far out

  // Firelight.
  campfireLight: 210,
  torchLight: 120,
  lanternLight: 90,

  // Crafting: what each thing costs, in { wood, stone, berries, fiber }.
  recipes: {
    campfire: { wood: 5, stone: 3, berries: 0, fiber: 0, label: 'Campfire', key: '1' },
    shelter: { wood: 8, stone: 0, berries: 0, fiber: 4, label: 'Shelter', key: '2' },
    torch: { wood: 2, stone: 0, berries: 0, fiber: 1, label: 'Torch', key: '3' },
    meal: { wood: 0, stone: 0, berries: 3, fiber: 0, label: 'Cooked meal', key: '4' },
    stoneAxe: { wood: 2, stone: 3, berries: 0, fiber: 0, label: 'Stone axe', key: '5' },
  },
  mealHunger: 45,
  berryHunger: 12,

  // Winning and losing.
  daysToWin: 5,

  // Weather.
  rainChancePerDay: 0.45,
  fogDrift: 12,
};

// Colours of the vale, kept in one palette so the HUD and the world match.
export const PALETTE = {
  grassDay: '#5d8a48',
  grassNight: '#1d2f22',
  grassDusk: '#4a6b3e',
  dirt: '#8a6b46',
  dirtDark: '#6b543a',
  waterDay: '#3f7fa8',
  waterNight: '#16283a',
  treeTrunk: '#6b4a2c',
  treeLeaf: '#2f6b2f',
  treeLeafLight: '#4d8a3a',
  rock: '#8d8d94',
  rockDark: '#66666e',
  berry: '#c23b5e',
  playerCloak: '#b0703a',
  playerHood: '#7a4a22',
  playerSkin: '#e8c39a',
  wolf: '#5a5a66',
  wolfDark: '#3c3c46',
  wolfEye: '#e8b23a',
  fireCore: '#ffd23a',
  fireMid: '#ff7a2a',
  fireOuter: '#ff4a1a',
  hudPanel: 'rgba(12, 18, 26, 0.72)',
  hudBorder: 'rgba(232, 220, 192, 0.35)',
  hudText: '#e8dcc0',
  hudDim: '#a89a7c',
  health: '#d94a3a',
  hunger: '#e8a23a',
  stamina: '#6ab8d9',
};
