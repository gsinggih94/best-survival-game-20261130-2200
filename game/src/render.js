// Embervale — everything the eye sees: terrain, the valley's things, the player,
// the wolves, the firelight that keeps the night at bay, and the whole HUD.
// All art is drawn in code; there are no image files.
'use strict';

const Renderer = (function () {
  let lightCanvas = null;
  let lightCtx = null;
  const groundRng = makeRng(99);
  const groundPatches = [];
  for (let i = 0; i < 220; i++) {
    groundPatches.push({
      x: groundRng() * CONFIG.worldWidth,
      y: groundRng() * CONFIG.worldHeight,
      r: 18 + groundRng() * 46,
      c: groundRng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,200,0.05)',
    });
  }

  function draw(world, canvas) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const p = world.player;
    // Camera follows the player, clamped to the world.
    const camX = Math.max(0, Math.min(CONFIG.worldWidth - W, p.x - W / 2));
    const camY = Math.max(0, Math.min(CONFIG.worldHeight - H, p.y - H / 2));
    world.camera = { x: camX, y: camY };
    const night = isNight(world);
    const hour = clockHour(world);

    drawGround(ctx, world, camX, camY, W, H, night);
    drawPond(ctx, world, camX, camY);
    drawBeaconRuin(ctx, world, camX, camY);
    for (const b of world.buildings) drawBuilding(ctx, world, b, camX, camY);
    for (const r of world.resources) drawResource(ctx, world, r, camX, camY);
    drawFlowers(ctx, world, camX, camY);
    for (const w of world.wolves) drawWolf(ctx, w, camX, camY, world.timeSec);
    drawPlayer(ctx, world, camX, camY);
    drawParticles(ctx, world, camX, camY);
    drawHoverHint(ctx, world, camX, camY);
    if (night) drawDarkness(ctx, world, W, H, camX, camY);
    drawHud(ctx, world, W, H, hour, night);
    if (world.buildMenuOpen) drawBuildMenu(ctx, world, W, H);
    if (world.state === 'title') drawTitle(ctx, world, W, H);
    if (world.state === 'paused') drawOverlay(ctx, W, H, 'Paused', 'Press P to keep surviving. Your fire is still burning.');
    if (world.state === 'won') drawOverlay(ctx, W, H, 'THE BEACON BURNS', 'You survived ' + CONFIG.daysToSurvive + ' days in Embervale. Days: ' + world.day + ' · Gathered: ' + world.stats.gathered + ' · Wolves beaten: ' + world.stats.wolvesBeaten + ' — press R to play again.', true);
    if (world.state === 'lost') drawOverlay(ctx, W, H, 'THE VALLEY KEEPS YOU', 'Day ' + world.day + ' of ' + CONFIG.daysToSurvive + ' · Gathered: ' + world.stats.gathered + ' · Built: ' + world.stats.built + ' — press R to try again.', false);
  }

  function drawGround(ctx, world, camX, camY, W, H, night) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (night) { g.addColorStop(0, '#2c3a2a'); g.addColorStop(1, '#243020'); }
    else { g.addColorStop(0, '#7fae56'); g.addColorStop(1, '#6a9c48'); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const pt of groundPatches) {
      const x = pt.x - camX;
      const y = pt.y - camY;
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
      ctx.fillStyle = pt.c;
      ctx.beginPath();
      ctx.arc(x, y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The valley's rim is the world's own edge; the ground simply ends there.
  }

  function drawPond(ctx, world, camX, camY) {
    const pond = world.pond;
    ctx.fillStyle = '#4d8fb8';
    ctx.beginPath();
    ctx.ellipse(pond.x - camX, pond.y - camY, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(pond.x - camX - 40, pond.y - camY - 30, 90, 26, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c5f7c';
    ctx.font = 'italic 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Stillwater Pond', pond.x - camX, pond.y - camY + 4);
  }

  function drawBeaconRuin(ctx, world, camX, camY) {
    const x = world.beaconRuin.x - camX;
    const y = world.beaconRuin.y - camY;
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f6f76';
    ctx.fillRect(x - 16, y - 52, 32, 56);
    ctx.fillStyle = '#54545c';
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 52);
    ctx.lineTo(x + 20, y - 52);
    ctx.lineTo(x + 8, y - 66);
    ctx.lineTo(x - 8, y - 66);
    ctx.closePath();
    ctx.fill();
    if (world.beaconLit) {
      const fl = 1 + Math.sin(world.timeSec * 9) * 0.15;
      ctx.fillStyle = 'rgba(255,170,40,0.35)';
      ctx.beginPath();
      ctx.arc(x, y - 58, 46 * fl, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 52);
      ctx.quadraticCurveTo(x, y - 96 * fl, x + 12, y - 52);
      ctx.closePath();
      ctx.fill();
    }
    // Label the ruin only when it sits clear of the HUD clock at the top.
    if (y > 130) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const labelX = Math.max(130, Math.min(CONFIG.viewWidth - 130, x));
      ctx.fillText(world.beaconLit ? 'THE BEACON' : 'OLD BEACON — build it (E)', labelX, y + 66);
    }
  }

  function drawBuilding(ctx, world, b, camX, camY) {
    const x = b.x - camX;
    const y = b.y - camY;
    if (b.kind === 'campfire') {
      ctx.fillStyle = '#7a7a82';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 16, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      const fl = 1 + Math.sin(b.t * 9) * 0.18;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(x - 13, y + 4);
      ctx.quadraticCurveTo(x, y - 34 * fl, x + 13, y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 4);
      ctx.quadraticCurveTo(x, y - 18 * fl, x + 6, y + 4);
      ctx.closePath();
      ctx.fill();
    } else if (b.kind === 'shelter') {
      ctx.fillStyle = '#9c6b34';
      ctx.beginPath();
      ctx.moveTo(x - 44, y + 26);
      ctx.lineTo(x, y - 34);
      ctx.lineTo(x + 44, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a4f22';
      ctx.beginPath();
      ctx.moveTo(x - 44, y + 26);
      ctx.lineTo(x, y - 34);
      ctx.lineTo(x + 10, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3d2c14';
      ctx.beginPath();
      ctx.arc(x, y + 14, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'beacon') {
      // The lit beacon tower itself is drawn by drawBeaconRuin's flame; the
      // tower body is drawn here so the building sits above the ground.
      ctx.fillStyle = '#8d8d94';
      ctx.fillRect(x - 20, y - 66, 40, 70);
      ctx.fillStyle = '#6f6f76';
      ctx.fillRect(x - 26, y - 74, 52, 12);
    }
  }

  function drawResource(ctx, world, r, camX, camY) {
    const x = r.x - camX;
    const y = r.y - camY;
    if (x < -80 || x > 1360 || y < -80 || y > 800) return;
    const sway = Math.sin(world.timeSec * 1.4 + r.sway) * 2;
    if (r.kind === 'tree') {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = '#2f7a2e';
      ctx.beginPath();
      ctx.arc(x + sway, y - 34, r.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f9c3a';
      ctx.beginPath();
      ctx.arc(x - 10 + sway, y - 46, r.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 12 + sway, y - 44, r.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.kind === 'rock') {
      ctx.fillStyle = '#8f959e';
      ctx.beginPath();
      ctx.moveTo(x - r.size, y + 12);
      ctx.lineTo(x - r.size * 0.6, y - r.size * 0.7);
      ctx.lineTo(x + r.size * 0.5, y - r.size * 0.8);
      ctx.lineTo(x + r.size, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(x - r.size * 0.6, y - r.size * 0.7);
      ctx.lineTo(x + r.size * 0.1, y - r.size * 0.85);
      ctx.lineTo(x + r.size * 0.5, y - r.size * 0.4);
      ctx.closePath();
      ctx.fill();
    } else if (r.kind === 'bush') {
      ctx.fillStyle = '#2e6b2a';
      ctx.beginPath();
      ctx.arc(x - 10, y, 15, 0, Math.PI * 2);
      ctx.arc(x + 10, y - 4, 15, 0, Math.PI * 2);
      ctx.arc(x, y - 12, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5484d';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 13, y - 6 + Math.sin(a) * 10, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (r.kind === 'fiber') {
      ctx.strokeStyle = '#c9d64a';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 6, y + 8);
        ctx.quadraticCurveTo(x + i * 7 + sway, y - 10, x + i * 9 + sway * 1.5, y - 18);
        ctx.stroke();
      }
    }
    // Hit points left, as small pips above a worked resource.
    if (r.hp < r.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 16, y - r.size - 46, 32, 6);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(x - 16, y - r.size - 46, 32 * (r.hp / r.maxHp), 6);
    }
  }

  function drawFlowers(ctx, world, camX, camY) {
    for (const f of world.flowers) {
      const x = f.x - camX;
      const y = f.y - camY;
      if (x < 0 || x > 1280 || y < 0 || y > 720) continue;
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWolf(ctx, w, camX, camY, t) {
    const x = w.x - camX;
    const y = w.y - camY;
    const bob = Math.sin(t * 6 + w.phase) * 2;
    ctx.fillStyle = w.flash > 0 ? '#5a5f6e' : '#23232e';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 20, y - 6 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 13, y - 14 + bob);
    ctx.lineTo(x + 16, y - 26 + bob);
    ctx.lineTo(x + 21, y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 21, y - 14 + bob);
    ctx.lineTo(x + 24, y - 26 + bob);
    ctx.lineTo(x + 29, y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes — the threat reads at a glance, even in the dark.
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.arc(x + 23, y - 8 + bob, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 29, y - 8 + bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < CONFIG.wolfHealth) {
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(x - 16, y - 34, 32, 5);
      ctx.fillStyle = '#7ee081';
      ctx.fillRect(x - 16, y - 34, 32 * (w.hp / CONFIG.wolfHealth), 5);
    }
  }

  function drawPlayer(ctx, world, camX, camY) {
    const p = world.player;
    const x = p.x - camX;
    const y = p.y - camY;
    const bob = p.moving ? Math.sin(world.timeSec * 12) * 2 : 0;
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak body.
    ctx.fillStyle = p.hurtTimer > 0 && Math.floor(world.timeSec * 12) % 2 === 0 ? '#e5484d' : '#b3541e';
    ctx.beginPath();
    ctx.arc(x, y + bob, CONFIG.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a3d12';
    ctx.beginPath();
    ctx.arc(x, y + 6 + bob, 14, 0, Math.PI);
    ctx.fill();
    // Face: hood and eyes in the facing direction.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x + fx * 7, y - 2 + fy * 7 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(x + fx * 10 - fy * 3, y - 3 + fy * 10 + fx * 3 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(x + fx * 10 + fy * 3, y - 3 + fy * 10 - fx * 3 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Axe, raised while swinging.
    const swing = p.swingAnim > 0 ? (0.22 - p.swingAnim) / 0.22 : 0;
    const axeAng = p.facing - 1.1 + swing * 2.2;
    const hx = x + Math.cos(axeAng) * 24;
    const hy = y + Math.sin(axeAng) * 24 + bob;
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(p.facing) * 10, y + Math.sin(p.facing) * 10 + bob);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    // Name tag.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WREN', x, y - 32 + bob);
  }

  function drawParticles(ctx, world, camX, camY) {
    for (const pt of world.particles) {
      ctx.globalAlpha = 1 - pt.t / pt.life;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - camX - pt.size / 2, pt.y - camY - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawHoverHint(ctx, world, camX, camY) {
    if (world.state !== 'playing') return;
    const near = nearestResource(world, null);
    if (near && near.dist < CONFIG.gatherRange) {
      const r = near.resource;
      ctx.strokeStyle = 'rgba(255,210,62,0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x - camX, r.y - camY - 8, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = r.kind === 'tree' ? 'Chop tree  (E / click)' : r.kind === 'rock' ? 'Mine rock  (E / click)' : r.kind === 'bush' ? 'Pick berries  (E / click)' : 'Gather fiber  (E / click)';
      ctx.fillText(label, r.x - camX, r.y - camY - 44);
    }
    const ruinD = Math.hypot(world.player.x - world.beaconRuin.x, world.player.y - world.beaconRuin.y);
    if (ruinD < 130 && !world.beaconLit) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press E — rebuild the beacon  (' + world.inventory.wood + '/10 wood, ' + world.inventory.stone + '/10 stone)', world.beaconRuin.x - camX, world.beaconRuin.y - camY + 88);
    }
  }

  function drawDarkness(ctx, world, W, H, camX, camY) {
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = W;
      lightCanvas.height = H;
      lightCtx = lightCanvas.getContext('2d');
    }
    const lc = lightCtx;
    lc.clearRect(0, 0, W, H);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = 'rgba(6,8,28,0.82)';
    lc.fillRect(0, 0, W, H);
    lc.globalCompositeOperation = 'destination-out';
    function hole(x, y, r) {
      const g = lc.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(x, y, r, 0, Math.PI * 2);
      lc.fill();
    }
    const p = world.player;
    hole(p.x - camX, p.y - camY, world.torchLit ? 210 : 120);
    for (const b of world.buildings) {
      if (b.kind === 'campfire') hole(b.x - camX, b.y - camY, 250 + Math.sin(b.t * 7) * 12);
      if (b.kind === 'beacon' && world.beaconLit) hole(b.x - camX, b.y - camY, 330);
    }
    ctx.drawImage(lightCanvas, 0, 0);
  }

  function bar(ctx, x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label + ' ' + Math.ceil(value), x + 6, y + h - 4);
  }

  function drawHud(ctx, world, W, H, hour, night) {
    const p = world.player;
    // Top-left vitals.
    bar(ctx, 16, 14, 210, 18, p.health / CONFIG.maxHealth, '#e5484d', '❤ Health', p.health);
    bar(ctx, 16, 38, 210, 18, p.hunger / CONFIG.maxHunger, '#f2a541', '🍖 Hunger', p.hunger);
    bar(ctx, 16, 62, 210, 18, p.warmth / CONFIG.maxWarmth, '#4da3ff', '🔥 Warmth', p.warmth);
    // Top-center: day + clock.
    const cx = W / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(cx, 44, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 44, 24, 0, Math.PI * 2);
    ctx.stroke();
    const ang = ((hour - 6) / 24) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = night ? '#cdd6ff' : '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, 44);
    ctx.lineTo(cx + Math.cos(ang) * 20, 44 + Math.sin(ang) * 20);
    ctx.stroke();
    ctx.fillStyle = night ? '#cdd6ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 20, 44 + Math.sin(ang) * 20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const hh = Math.floor(hour);
    const mm = Math.floor((hour - hh) * 60);
    ctx.fillText('Day ' + world.day + ' / ' + CONFIG.daysToSurvive + '  ·  ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (night ? '  ☾ Night' : '  ☀ Day'), cx, 92);
    // Objective line.
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(world.beaconLit ? 'The beacon burns — you did it!' : 'Goal: gather, build a campfire, and light the Old Beacon before the end of Day 3', cx, 112);
    // Top-right: inventory.
    const inv = world.inventory;
    const items = [
      ['🪵 Wood', inv.wood], ['🪨 Stone', inv.stone], ['🫐 Berries', inv.berries],
      ['🌾 Fiber', inv.fiber], ['🔦 Torch', inv.torch],
    ];
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px system-ui, sans-serif';
    items.forEach((it, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(W - 178, 12 + i * 26, 164, 22);
      ctx.fillStyle = '#fff';
      ctx.fillText(it[0] + '  × ' + it[1], W - 24, 28 + i * 26);
    });
    // Bottom hotbar.
    const slots = [
      ['1', '⛏ Axe', 'Space to swing'], ['2', '🔥 Campfire', 'B then 1 · 5🪵 3🪨'],
      ['3', '🏕 Shelter', 'B then 2 · 8🪵 2🌾'], ['4', '🔦 Torch', 'T · 2🪵 1🌾'],
      ['Q', '🫐 Eat berry', 'restores hunger'],
    ];
    const bw = 208;
    const totalW = slots.length * bw + (slots.length - 1) * 8;
    let bx = (W - totalW) / 2;
    ctx.textAlign = 'left';
    slots.forEach((s) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx, H - 56, bw, 44);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, H - 56, bw, 44);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('[' + s[0] + '] ' + s[1], bx + 8, H - 38);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(s[2], bx + 8, H - 20);
      bx += bw + 8;
    });
    // Toasts.
    ctx.textAlign = 'center';
    world.toasts.forEach((t, i) => {
      const a = t.t > t.life - 0.6 ? (t.life - t.t) / 0.6 : 1;
      ctx.globalAlpha = a;
      ctx.fillStyle = t.kind === 'good' ? '#7ee081' : '#fff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(t.text, W / 2, H - 76 - i * 22);
      ctx.globalAlpha = 1;
    });
    // Message line.
    if (world.messageTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const mw = ctx.measureText(world.message).width + 24;
      ctx.fillRect((W - mw) / 2, 128, mw, 26);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, W / 2, 146);
    }
    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · Click/E gather · Space swing · B build · Q eat · P pause · M mute', 16, H - 66);
    // Night threat banner.
    if (night && world.wolves.length > 0) {
      ctx.fillStyle = '#e5484d';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ ' + world.wolves.length + ' gloomwolve(s) hunting — stay near firelight!', W / 2, 168);
    }
  }

  function drawBuildMenu(ctx, world, W, H) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, H);
    const cards = [
      { kind: 'campfire', key: '1', title: '🔥 Campfire', cost: '5 wood + 3 stone', desc: 'Warmth and light. Wolves keep their distance from fire.' },
      { kind: 'shelter', key: '2', title: '🏕 Shelter', cost: '8 wood + 2 fiber', desc: 'Rest near it to recover health twice as fast.' },
      { kind: 'torch', key: '3', title: '🔦 Torch', cost: '2 wood + 1 fiber', desc: 'Carry light with you. The dark is less hungry near a flame.' },
    ];
    const cw = 300;
    const ch = 150;
    const gap = 20;
    const totalW = cards.length * cw + (cards.length - 1) * gap;
    let x = (W - totalW) / 2;
    const y = H / 2 - ch / 2 - 30;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Build  (B to close)', W / 2, y - 24);
    world.menuBoxes = [];
    cards.forEach((c) => {
      const afford = canAfford(world.inventory, c.kind === 'campfire' ? CONFIG.campfireCost : c.kind === 'shelter' ? CONFIG.shelterCost : CONFIG.torchCost);
      ctx.fillStyle = afford ? 'rgba(30,40,28,0.95)' : 'rgba(40,30,30,0.95)';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = afford ? '#7ee081' : '#e5484d';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('[' + c.key + '] ' + c.title, x + 16, y + 34);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(c.cost, x + 16, y + 62);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '13px system-ui, sans-serif';
      wrapText(ctx, c.desc, x + 16, y + 88, cw - 32, 18);
      world.menuBoxes.push({ x, y, w: cw, h: ch, kind: c.kind });
      x += cw + gap;
    });
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Campfire and shelter are raised where Wren stands. The beacon can only be rebuilt at its ruin, to the north.', W / 2, y + ch + 34);
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = w;
        yy += lh;
      } else line = test;
    }
    ctx.fillText(line, x, yy);
  }

  function drawTitle(ctx, world, W, H) {
    ctx.fillStyle = 'rgba(4,8,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('EMBERVALE', W / 2, H / 2 - 96);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Survive the long night. Light the Old Beacon.', W / 2, H / 2 - 58);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const lines = [
      'Gather wood, stone, berries and fiber by day. Eat to stay fed.',
      'Build a campfire for warmth, a shelter to rest, a torch to carry light.',
      'At night the gloomwolves hunt — fire keeps them back, your axe finishes them.',
      'Rebuild the Old Beacon (10 wood + 10 stone) before the end of Day 3 to win.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 16 + i * 24));
    ctx.fillStyle = '#7ee081';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('WASD / arrows to move · Click or E to gather · Space to swing · B to build · Q to eat', W / 2, H / 2 + 96);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(world.shotMode ? '' : 'Press Enter or click to begin', W / 2, H / 2 + 132);
  }

  function drawOverlay(ctx, W, H, title, sub, won) {
    ctx.fillStyle = won ? 'rgba(10,30,12,0.78)' : 'rgba(20,6,10,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd23e' : '#ff8a80';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(title, W / 2, H / 2 - 30);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    wrapTextCenter(ctx, sub, W / 2, H / 2 + 12, 900, 26);
  }

  function wrapTextCenter(ctx, text, cx, y, maxW, lh) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    const lines = [];
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    lines.push(line);
    for (const l of lines) { ctx.fillText(l, cx, yy); yy += lh; }
  }

  return { draw };
})();
