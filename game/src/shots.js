// Embervale — deterministic scenes for the screenshots. Each preset puts the
// same seeded world into one frozen, readable moment: the title, a midday
// gather, a night under attack by the fire, and the lit beacon. The shots are
// real renders of the game's own code, taken in a browser.
'use strict';

// timeSec for a clock hour: the day starts at 06:00 and lasts dayLengthSec.
function timeForHour(hour) {
  const h = (hour - CONFIG.dayStartHour + 24) % 24;
  return (h / 24) * CONFIG.dayLengthSec;
}

function applyShot(world, name) {
  world.shotMode = true;
  const p = world.player;
  if (name === 'start') {
    world.state = 'title';
    world.timeSec = timeForHour(7);
    // Stand Wren low in the frame so the title text stays clear of the player.
    p.y = world.player.y + 220;
    return;
  }
  if (name === 'gather') {
    world.state = 'playing';
    world.timeSec = timeForHour(13);
    // Stand Wren beside a tree near the middle of the valley, mid-chop, with
    // a morning's gather already done.
    let tree = null;
    let bestD = Infinity;
    for (const r of world.resources) {
      if (r.kind !== 'tree') continue;
      const d = Math.hypot(r.x - 1200, r.y - 900);
      if (d < bestD) { bestD = d; tree = r; }
    }
    if (tree) {
      p.x = tree.x - 70;
      p.y = tree.y + 30;
      p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
      tree.hp = 1;
    }
    world.inventory = { wood: 6, stone: 2, berries: 3, fiber: 1, torch: 0, pelt: 0 };
    world.stats.gathered = 4;
    say(world, 'Chop the pines — the beacon will need every log.');
    return;
  }
  if (name === 'night') {
    world.state = 'playing';
    world.timeSec = timeForHour(23);
    world.inventory = { wood: 4, stone: 5, berries: 2, fiber: 3, torch: 1, pelt: 0 };
    world.torchLit = true;
    p.warmth = 46;
    p.hunger = 58;
    // A campfire at Wren's feet and two gloomwolves closing in.
    world.buildings.push({ kind: 'campfire', x: p.x + 90, y: p.y - 40, lit: true, t: 2.4 });
    world.wolves.push(
      { x: p.x - 200, y: p.y - 90, hp: 2, attackTimer: 0, flash: 0, phase: 1 },
      { x: p.x + 215, y: p.y + 110, hp: 2, attackTimer: 0, flash: 0, phase: 3 },
    );
    world.stats.built = 1;
    say(world, 'Night falls — gloomwolves hunt. Stay near firelight!');
    return;
  }
  if (name === 'beacon') {
    world.state = 'won';
    world.day = 3;
    world.timeSec = timeForHour(10);
    world.beaconLit = true;
    world.buildings.push({ kind: 'beacon', x: world.beaconRuin.x, y: world.beaconRuin.y, lit: true, t: 1 });
    world.buildings.push({ kind: 'campfire', x: p.x + 120, y: p.y + 60, lit: true, t: 0.7 });
    world.inventory = { wood: 2, stone: 1, berries: 4, fiber: 2, torch: 1, pelt: 0 };
    world.stats.gathered = 21;
    world.stats.built = 3;
    world.stats.wolvesBeaten = 3;
    p.x = world.beaconRuin.x - 60;
    p.y = world.beaconRuin.y + 190;
    p.facing = -Math.PI / 2;
    return;
  }
  world.state = 'title';
  world.timeSec = timeForHour(7);
}
