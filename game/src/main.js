// Embervale — boot and the game loop. A shot query (?shot=gather&seed=7) freezes
// one deterministic scene for the screenshots; otherwise the game plays live.
'use strict';

(function () {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || 7;
  const shot = params.get('shot') || '';

  let world = createWorld(seed);
  if (shot) applyShot(world, shot);

  const hooks = {
    startGame() {
      AudioFX.unlock();
      world.state = 'playing';
      say(world, 'Day 1 — gather by daylight, light the beacon before Day 3 ends.');
    },
    togglePause() {
      if (world.state === 'playing') world.state = 'paused';
      else if (world.state === 'paused') world.state = 'playing';
    },
    restart() {
      world = createWorld(seed);
      world.state = 'playing';
      say(world, 'Day 1 — gather by daylight, light the beacon before Day 3 ends.');
    },
  };

  bindInput(world, canvas, hooks);
  // Play-test hook: the live world, for scripted checks (keyboard play, the
  // night spawn, the beacon win) without touching the game itself.
  window.__embervale = { get world() { return world; }, hooks };
  // Clicking the canvas starts from the title and restarts after an ending.
  // (bindInput handles the in-play clicks.)
  canvas.addEventListener('mousedown', () => {
    if (world.state === 'title') hooks.startGame();
    else if (world.state === 'won' || world.state === 'lost') hooks.restart();
  });

  // Keep the status line truthful for screen readers.
  const status = document.getElementById('status');
  function announce() {
    if (!status) return;
    const p = world.player;
    status.textContent = 'Embervale, day ' + world.day + ' of ' + CONFIG.daysToSurvive +
      ', health ' + Math.ceil(p.health) + ', hunger ' + Math.ceil(p.hunger) +
      ', warmth ' + Math.ceil(p.warmth) + ', wood ' + world.inventory.wood +
      ', stone ' + world.inventory.stone + ', state ' + world.state + '.';
  }

  let last = performance.now();
  let announcedAt = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // In shot mode the scene is frozen: the screenshot is one fixed frame.
    if (!shot) updateWorld(world, dt);
    Renderer.draw(world, canvas);
    if (now - announcedAt > 2000) { announcedAt = now; announce(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
