// Embervale — tuning constants. One place for every number the game balances on,
// so the day/night rhythm, costs and threats can be read (and tweaked) at a glance.
'use strict';

const CONFIG = {
  // World
  worldWidth: 2400,
  worldHeight: 1800,
  viewWidth: 1280,
  viewHeight: 720,

  // Time: one full day lasts 150 seconds. Day runs 06:00-20:00, night 20:00-06:00.
  dayLengthSec: 150,
  daysToSurvive: 3,
  dayStartHour: 6,

  // Player
  playerSpeed: 235, // px per second
  playerRadius: 20,
  gatherRange: 150,
  swingArc: 1.9, // radians, half-angle of the axe swing
  swingReach: 95,
  swingCooldownSec: 0.38,

  // Vitals
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrainPerSec: 0.55,
  warmthDrainNightPerSec: 2.4,
  warmthRegenFirePerSec: 9,
  healthDrainStarvingPerSec: 2.5,
  healthRegenPerSec: 1.6, // only while fed and safe, during the day

  // Resources in the world
  treeCount: 26,
  rockCount: 14,
  bushCount: 12,
  fiberCount: 18,
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  fiberYield: 2,
  treeHits: 3,
  rockHits: 3,

  // Crafting & building costs
  campfireCost: { wood: 5, stone: 3 },
  shelterCost: { wood: 8, fiber: 2 },
  beaconCost: { wood: 10, stone: 10 },
  torchCost: { wood: 2, fiber: 1 },

  // Threats: gloomwolves only hunt at night.
  wolvesPerNight: [2, 3, 4],
  wolfSpeed: 150,
  wolfRadius: 18,
  wolfHealth: 2,
  wolfDamage: 9,
  wolfAttackCooldownSec: 1.1,
  wolfAttackRange: 46,

  // Eating
  berryHunger: 22,
  berryHeal: 4,
};

// Building footprints (px) used by placement and collision.
const BUILDINGS = {
  campfire: { radius: 26, lightRadius: 240 },
  shelter: { radius: 46, lightRadius: 0 },
  beacon: { radius: 40, lightRadius: 320 },
};
