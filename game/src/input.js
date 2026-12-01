// Embervale — keyboard and mouse. WASD/arrows to walk, mouse click (or E) to
// gather what is near, Space to swing the axe, B for the build menu, Q to eat,
// T for a torch, P to pause, M to mute, R to restart after an ending.
'use strict';

function bindInput(world, canvas, hooks) {
  const keys = {};
  let mouse = { x: 0, y: 0, down: false };

  function updateMove() {
    let mx = 0;
    let my = 0;
    if (keys['arrowleft'] || keys['a']) mx -= 1;
    if (keys['arrowright'] || keys['d']) mx += 1;
    if (keys['arrowup'] || keys['w']) my -= 1;
    if (keys['arrowdown'] || keys['s']) my += 1;
    world.moveX = mx;
    world.moveY = my;
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys[k] = true;
    updateMove();
    if (world.state === 'title' && (k === 'enter' || k === ' ')) { hooks.startGame(); return; }
    if ((world.state === 'won' || world.state === 'lost') && k === 'r') { hooks.restart(); return; }
    if (world.state !== 'playing') return;
    if (k === 'p' || k === 'escape') { hooks.togglePause(); return; }
    if (k === 'm') { world.muted = !world.muted; AudioFX.setMuted(world.muted); say(world, world.muted ? 'Sound off' : 'Sound on'); return; }
    if (k === ' ') { swingAxe(world); return; }
    if (k === 'e') { interact(world); return; }
    if (k === 'q') { eatBerry(world); return; }
    if (k === 't') { tryBuild(world, 'torch'); return; }
    if (k === 'b') { world.buildMenuOpen = !world.buildMenuOpen; return; }
    if (world.buildMenuOpen && ['1', '2', '3'].includes(k)) {
      world.buildMenuOpen = false;
      tryBuild(world, k === '1' ? 'campfire' : k === '2' ? 'shelter' : 'torch');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    updateMove();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    world.mouseX = mouse.x;
    world.mouseY = mouse.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (world.state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    world.mouseX = x;
    world.mouseY = y;
    if (world.buildMenuOpen) {
      // Click a build-menu card if one was hit; the renderer records their boxes.
      const hit = (world.menuBoxes || []).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        world.buildMenuOpen = false;
        tryBuild(world, hit.kind);
        return;
      }
      world.buildMenuOpen = false;
      return;
    }
    clickGather(world, x, y);
  });

  function clickGather(world, sx, sy) {
    // Convert screen point to world point through the camera.
    const cam = world.camera || { x: 0, y: 0 };
    const wx = sx + cam.x;
    const wy = sy + cam.y;
    const p = world.player;
    // Face the click; if a resource is within reach, work it.
    p.facing = Math.atan2(wy - p.y, wx - p.x);
    const near = nearestResource(world, null);
    if (near && near.dist < CONFIG.gatherRange) {
      const dClick = Math.hypot(near.resource.x - wx, near.resource.y - wy);
      if (dClick < 90 || near.dist < 110) { gather(world, near.resource); return; }
    }
    // Clicking the beacon ruin works it.
    if (Math.hypot(world.beaconRuin.x - wx, world.beaconRuin.y - wy) < 70) tryBeacon(world);
    else swingAxe(world);
  }

  function interact(world) {
    // E: beacon first, then the nearest resource in reach.
    const ruinD = Math.hypot(world.player.x - world.beaconRuin.x, world.player.y - world.beaconRuin.y);
    if (ruinD < 130) { tryBeacon(world); return; }
    const near = nearestResource(world, null);
    if (near && near.dist < CONFIG.gatherRange) gather(world, near.resource);
    else swingAxe(world);
  }
}
