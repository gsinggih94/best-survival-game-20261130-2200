// Embervale — the world and its rules: terrain, resources, the day/night clock,
// vitals, gathering, building, wolves, and the win/lose conditions.
// Everything here is pure game state; render.js only draws it.
'use strict';

function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    timeSec: 0, // seconds since 06:00 of day 1
    day: 1,
    state: 'title', // title | playing | paused | won | lost
    player: {
      x: 1200, y: 1080, facing: -Math.PI / 2, moving: false,
      health: CONFIG.maxHealth, hunger: CONFIG.maxHunger, warmth: CONFIG.maxWarmth,
      swingTimer: 0, swingAnim: 0, hurtTimer: 0,
    },
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0, torch: 0, pelt: 0 },
    resources: [],
    buildings: [],
    wolves: [],
    particles: [],
    toasts: [],
    log: [],
    stats: { gathered: 0, built: 0, wolvesBeaten: 0, nightsSurvived: 0 },
    buildMenuOpen: false,
    beaconLit: false,
    beaconRuin: { x: 1200, y: 420 },
    pond: { x: 480, y: 420, rx: 220, ry: 130 },
    message: '',
    messageTimer: 0,
    nightCounted: false,
    torchLit: false,
    muted: false,
  };

  // Scatter resources, keeping the spawn clearing and the beacon ruin clear.
  function clearOf(x, y, r) {
    if (Math.hypot(x - world.player.x, y - world.player.y) < r + 120) return false;
    if (Math.hypot(x - world.beaconRuin.x, y - world.beaconRuin.y) < r + 130) return false;
    if (Math.hypot((x - world.pond.x) / 1.7, y - world.pond.y) < 150) return false;
    return true;
  }
  function scatter(kind, count, minR, maxR) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 600) {
      guard++;
      const x = rngRange(rng, 90, CONFIG.worldWidth - 90);
      const y = rngRange(rng, 90, CONFIG.worldHeight - 90);
      if (!clearOf(x, y, 60)) continue;
      if (world.resources.some((o) => Math.hypot(o.x - x, o.y - y) < 95)) continue;
      world.resources.push({
        kind, x, y, hp: kind === 'tree' ? CONFIG.treeHits : kind === 'rock' ? CONFIG.rockHits : 1,
        maxHp: kind === 'tree' ? CONFIG.treeHits : kind === 'rock' ? CONFIG.rockHits : 1,
        sway: rng() * Math.PI * 2, size: rngRange(rng, minR, maxR),
      });
      placed++;
    }
  }
  scatter('tree', CONFIG.treeCount, 26, 34);
  scatter('rock', CONFIG.rockCount, 20, 30);
  scatter('bush', CONFIG.bushCount, 20, 26);
  scatter('fiber', CONFIG.fiberCount, 12, 18);
  // A few flower tufts for colour, never gathered.
  world.flowers = [];
  for (let i = 0; i < 40; i++) {
    world.flowers.push({ x: rngRange(rng, 60, CONFIG.worldWidth - 60), y: rngRange(rng, 60, CONFIG.worldHeight - 60), c: rngPick(rng, ['#e8a2c0', '#f2d16b', '#ffffff']) });
  }
  return world;
}

function clockHour(world) {
  return (CONFIG.dayStartHour + (world.timeSec / CONFIG.dayLengthSec) * 24) % 24;
}

function isNight(world) {
  const h = clockHour(world);
  return h >= 20 || h < 6;
}

function dayProgress(world) {
  return (world.timeSec / CONFIG.dayLengthSec) % 1;
}

function toast(world, text, kind) {
  world.toasts.push({ text, kind: kind || 'info', t: 0, life: 3.2 });
  if (world.toasts.length > 4) world.toasts.shift();
}

function say(world, text) {
  world.message = text;
  world.messageTimer = 4;
}

function addLog(world, text) {
  world.log.unshift(text);
  if (world.log.length > 5) world.log.pop();
}

function nearestResource(world, kind) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (kind && r.kind !== kind) continue;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best ? { resource: best, dist: bestD } : null;
}

function nearestBuilding(world, kind) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (kind && b.kind !== kind) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? { building: best, dist: bestD } : null;
}

function nearFire(world) {
  const p = world.player;
  for (const b of world.buildings) {
    if (b.kind === 'campfire' || (b.kind === 'beacon' && world.beaconLit)) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < 190) return true;
    }
  }
  return false;
}

function canAfford(inv, cost) {
  return Object.keys(cost).every((k) => (inv[k] || 0) >= cost[k]);
}

function pay(inv, cost) {
  for (const k of Object.keys(cost)) inv[k] -= cost[k];
}

function gather(world, resource) {
  const p = world.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = CONFIG.swingCooldownSec;
  p.swingAnim = 0.22;
  const dx = resource.x - p.x;
  const dy = resource.y - p.y;
  p.facing = Math.atan2(dy, dx);
  resource.hp -= 1;
  spawnChips(world, resource);
  AudioFX.chop();
  if (resource.hp > 0) return;
  // Depleted: grant the yield and remove it.
  const inv = world.inventory;
  if (resource.kind === 'tree') { inv.wood += CONFIG.treeWood; toast(world, '+' + CONFIG.treeWood + ' wood', 'good'); }
  if (resource.kind === 'rock') { inv.stone += CONFIG.rockStone; toast(world, '+' + CONFIG.rockStone + ' stone', 'good'); }
  if (resource.kind === 'bush') { inv.berries += CONFIG.bushBerries; toast(world, '+' + CONFIG.bushBerries + ' berries', 'good'); }
  if (resource.kind === 'fiber') { inv.fiber += CONFIG.fiberYield; toast(world, '+' + CONFIG.fiberYield + ' fiber', 'good'); }
  world.stats.gathered += 1;
  AudioFX.pickup();
  world.resources.splice(world.resources.indexOf(resource), 1);
}

function spawnChips(world, resource) {
  for (let i = 0; i < 6; i++) {
    world.particles.push({
      x: resource.x, y: resource.y - 10, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 90 - 20,
      t: 0, life: 0.6, color: resource.kind === 'tree' ? '#8a5a2b' : resource.kind === 'rock' ? '#9aa0a8' : '#7ec850',
      size: 3 + Math.random() * 3,
    });
  }
}

function swingAxe(world) {
  const p = world.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = CONFIG.swingCooldownSec;
  p.swingAnim = 0.22;
  AudioFX.swing();
  // Hit the nearest wolf inside the arc, else the nearest resource.
  let hitWolf = null;
  let bestD = Infinity;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < CONFIG.swingReach + 20 && d < bestD) {
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < CONFIG.swingArc) { hitWolf = w; bestD = d; }
    }
  }
  if (hitWolf) {
    hitWolf.hp -= 1;
    hitWolf.flash = 0.15;
    hitWolf.x += Math.cos(p.facing) * 26;
    hitWolf.y += Math.sin(p.facing) * 26;
    AudioFX.hit();
    if (hitWolf.hp <= 0) {
      world.wolves.splice(world.wolves.indexOf(hitWolf), 1);
      world.inventory.fiber += 2;
      world.stats.wolvesBeaten += 1;
      toast(world, 'Gloomwolf beaten! +2 fiber', 'good');
      addLog(world, 'A gloomwolf falls. Its pelt is good fiber.');
      AudioFX.wolfDown();
    }
    return;
  }
  const near = nearestResource(world, null);
  if (near && near.dist < CONFIG.gatherRange) gather(world, near.resource);
}

function tryBuild(world, kind) {
  const p = world.player;
  const inv = world.inventory;
  if (kind === 'campfire') {
    if (!canAfford(inv, CONFIG.campfireCost)) { say(world, 'Need 5 wood + 3 stone for a campfire.'); AudioFX.denied(); return; }
    pay(inv, CONFIG.campfireCost);
    world.buildings.push({ kind: 'campfire', x: p.x + Math.cos(p.facing) * 56, y: p.y + Math.sin(p.facing) * 56, lit: true, t: Math.random() * 10 });
    world.stats.built += 1;
    toast(world, 'Campfire built — warmth and light', 'good');
    addLog(world, 'Campfire crackling. The night feels less cold near it.');
    AudioFX.build();
  } else if (kind === 'shelter') {
    if (!canAfford(inv, CONFIG.shelterCost)) { say(world, 'Need 8 wood + 2 fiber for a shelter.'); AudioFX.denied(); return; }
    pay(inv, CONFIG.shelterCost);
    world.buildings.push({ kind: 'shelter', x: p.x + Math.cos(p.facing) * 70, y: p.y + Math.sin(p.facing) * 70, t: 0 });
    world.stats.built += 1;
    toast(world, 'Shelter built — rest restores health faster', 'good');
    addLog(world, 'A lean-to of branches and fiber. Home, of a sort.');
    AudioFX.build();
  } else if (kind === 'torch') {
    if (!canAfford(inv, CONFIG.torchCost)) { say(world, 'Need 2 wood + 1 fiber for a torch.'); AudioFX.denied(); return; }
    pay(inv, CONFIG.torchCost);
    inv.torch += 1;
    world.torchLit = true;
    toast(world, 'Torch lit — carry light into the dark', 'good');
    AudioFX.build();
  }
}

function tryBeacon(world) {
  const p = world.player;
  const d = Math.hypot(p.x - world.beaconRuin.x, p.y - world.beaconRuin.y);
  if (d > 130) { say(world, 'The old beacon ruin stands to the north. Reach it to rebuild it.'); return; }
  if (world.beaconLit) return;
  if (!canAfford(world.inventory, CONFIG.beaconCost)) {
    say(world, 'The beacon needs 10 wood + 10 stone. You have ' + world.inventory.wood + ' wood, ' + world.inventory.stone + ' stone.');
    AudioFX.denied();
    return;
  }
  pay(world.inventory, CONFIG.beaconCost);
  world.beaconLit = true;
  world.buildings.push({ kind: 'beacon', x: world.beaconRuin.x, y: world.beaconRuin.y, lit: true, t: 0 });
  world.stats.built += 1;
  AudioFX.beacon();
  winGame(world);
}

function eatBerry(world) {
  const p = world.player;
  if (world.inventory.berries <= 0) { say(world, 'No berries to eat. Pick some from the bushes.'); AudioFX.denied(); return; }
  world.inventory.berries -= 1;
  p.hunger = Math.min(CONFIG.maxHunger, p.hunger + CONFIG.berryHunger);
  p.health = Math.min(CONFIG.maxHealth, p.health + CONFIG.berryHeal);
  toast(world, 'Ate a berry  +hunger', 'good');
  AudioFX.eat();
}

function winGame(world) {
  world.state = 'won';
  addLog(world, 'The beacon burns. Dawn will find you alive.');
}

function loseGame(world) {
  world.state = 'lost';
  addLog(world, 'Wren falls in the valley...');
}

function spawnNightWolves(world) {
  const count = CONFIG.wolvesPerNight[Math.min(world.day - 1, 2)];
  const p = world.player;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + world.timeSec;
    const r = 520 + (i % 2) * 90;
    world.wolves.push({
      x: Math.max(60, Math.min(CONFIG.worldWidth - 60, p.x + Math.cos(ang) * r)),
      y: Math.max(60, Math.min(CONFIG.worldHeight - 60, p.y + Math.sin(ang) * r)),
      hp: CONFIG.wolfHealth, attackTimer: 0, flash: 0, phase: Math.random() * 6,
    });
  }
  say(world, 'Night falls — gloomwolves hunt. Stay near firelight!');
  AudioFX.howl();
  addLog(world, 'Eyes in the dark. The gloomwolves are out.');
}

function updateWorld(world, dt) {
  if (world.state !== 'playing') return;
  const p = world.player;
  // Clock.
  const wasNight = isNight(world);
  world.timeSec += dt;
  if (world.timeSec >= CONFIG.dayLengthSec) {
    world.timeSec -= CONFIG.dayLengthSec;
    world.day += 1;
    world.nightCounted = false;
    if (world.day > CONFIG.daysToSurvive) {
      // Survived the last night without lighting the beacon: a hollow ending.
      world.state = 'lost';
      addLog(world, 'Three days passed and the beacon stayed dark.');
      return;
    }
    say(world, 'Day ' + world.day + ' — ' + (CONFIG.daysToSurvive - world.day + 1) + ' day(s) left to light the beacon.');
  }
  const night = isNight(world);
  if (night && !wasNight && !world.nightCounted) {
    world.nightCounted = true;
    world.stats.nightsSurvived += 0;
    spawnNightWolves(world);
  }
  if (!night && wasNight) {
    world.wolves.length = 0;
    world.stats.nightsSurvived += 1;
    say(world, 'Dawn breaks. You survived the night.');
    addLog(world, 'Dawn. The wolves melt back into the trees.');
  }

  // Movement (set by input.js through world.moveX / moveY each frame).
  const mx = world.moveX || 0;
  const my = world.moveY || 0;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    const nx = p.x + (mx / len) * CONFIG.playerSpeed * dt;
    const ny = p.y + (my / len) * CONFIG.playerSpeed * dt;
    p.facing = Math.atan2(my, mx);
    // Keep inside the world and out of the pond.
    p.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, nx));
    p.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, ny));
    const pd = Math.hypot((p.x - world.pond.x) / 1.7, p.y - world.pond.y);
    if (pd < 120) {
      p.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, p.x - (mx / len) * CONFIG.playerSpeed * dt));
      p.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, p.y - (my / len) * CONFIG.playerSpeed * dt));
    }
  }
  if (p.swingTimer > 0) p.swingTimer -= dt;
  if (p.swingAnim > 0) p.swingAnim -= dt;
  if (p.hurtTimer > 0) p.hurtTimer -= dt;

  // Vitals.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec * dt);
  if (night) {
    if (nearFire(world) || world.torchLit) p.warmth = Math.min(CONFIG.maxWarmth, p.warmth + CONFIG.warmthRegenFirePerSec * dt * (nearFire(world) ? 1 : 0.25));
    else p.warmth = Math.max(0, p.warmth - CONFIG.warmthDrainNightPerSec * dt);
  } else {
    p.warmth = Math.min(CONFIG.maxWarmth, p.warmth + 4 * dt);
  }
  if (p.hunger <= 0) p.health -= CONFIG.healthDrainStarvingPerSec * dt;
  else if (!night && p.hunger > 50) {
    const nearShelter = nearestBuilding(world, 'shelter');
    p.health = Math.min(CONFIG.maxHealth, p.health + CONFIG.healthRegenPerSec * dt * (nearShelter && nearShelter.dist < 200 ? 2 : 1));
  }
  if (p.warmth <= 0) p.health -= 2 * dt;
  if (p.health <= 0) {
    p.health = 0;
    loseGame(world);
    return;
  }

  // Wolves hunt.
  for (const w of world.wolves) {
    if (w.flash > 0) w.flash -= dt;
    if (w.attackTimer > 0) w.attackTimer -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const ang = Math.atan2(p.y - w.y, p.x - w.x);
    const speed = CONFIG.wolfSpeed * (0.9 + 0.2 * Math.sin(world.timeSec * 2 + w.phase));
    if (d > CONFIG.wolfAttackRange) {
      w.x += Math.cos(ang) * speed * dt;
      w.y += Math.sin(ang) * speed * dt;
    } else if (w.attackTimer <= 0) {
      w.attackTimer = CONFIG.wolfAttackCooldownSec;
      p.health -= CONFIG.wolfDamage;
      p.hurtTimer = 0.5;
      AudioFX.hurt();
      say(world, 'A gloomwolf bites you! (-' + CONFIG.wolfDamage + ' health)');
      if (p.health <= 0) { p.health = 0; loseGame(world); return; }
    }
  }

  // Particles and toasts.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
    if (pt.t > pt.life) world.particles.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i--) {
    world.toasts[i].t += dt;
    if (world.toasts[i].t > world.toasts[i].life) world.toasts.splice(i, 1);
  }
  if (world.messageTimer > 0) world.messageTimer -= dt;
  for (const b of world.buildings) b.t += dt;
}
