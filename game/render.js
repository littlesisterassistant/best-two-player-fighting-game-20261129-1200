/* render.js — everything Forge Clash shows, drawn on one canvas:
   the forge stage, the two fighters in their poses, the HUD and the banners. */

function drawScene(ctx, G) {
  // Forge-dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#1c0d08');
  sky.addColorStop(0.55, '#3a1608');
  sky.addColorStop(0.8, '#57230c');
  sky.addColorStop(1, '#241207');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 640);

  // Furnace glow, pulsing.
  const pulse = 0.75 + Math.sin(G.frame * 0.05) * 0.08;
  const glow = ctx.createRadialGradient(512, 430, 20, 512, 430, 420);
  glow.addColorStop(0, `rgba(255,150,40,${0.5 * pulse})`);
  glow.addColorStop(0.5, 'rgba(200,70,10,0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 640);

  // Far wall: anvil, bellows and hanging chains in silhouette.
  ctx.fillStyle = '#241009';
  ctx.fillRect(90, 400, 150, 140);
  ctx.beginPath(); ctx.moveTo(90, 400); ctx.lineTo(165, 372); ctx.lineTo(240, 400); ctx.closePath(); ctx.fill();
  ctx.fillRect(790, 420, 130, 120);
  ctx.beginPath(); ctx.arc(855, 420, 62, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#160a05';
  ctx.lineWidth = 7;
  for (const cx of [300, 700]) {
    ctx.beginPath(); ctx.moveTo(cx, 0);
    for (let y = 0; y < 300; y += 22) ctx.lineTo(cx + (y % 44 === 0 ? 5 : -5), y);
    ctx.stroke();
  }

  // Lava cracks on the floor.
  ctx.fillStyle = '#2e150a';
  ctx.fillRect(0, STAGE.ground, 1024, 100);
  ctx.fillStyle = '#3d1e0d';
  ctx.fillRect(0, STAGE.ground, 1024, 6);
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.55 + Math.sin(G.frame * 0.07) * 0.15;
  for (const [x0, x1, y0] of [[120, 260, 585], [620, 760, 600], [840, 940, 575], [380, 470, 610]]) {
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.lineTo((x0 + x1) / 2, y0 + 8); ctx.lineTo(x1, y0 + 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Torches at the stage edges.
  drawTorch(ctx, 30, STAGE.ground, G.frame);
  drawTorch(ctx, 994, STAGE.ground, G.frame + 30);
}

function drawTorch(ctx, x, groundY, frame) {
  const flick = Math.sin(frame * 0.3 + x) * 3;
  const flame = ctx.createRadialGradient(x, groundY - 58, 2, x, groundY - 58, 26);
  flame.addColorStop(0, 'rgba(255,220,120,0.9)');
  flame.addColorStop(0.5, 'rgba(255,130,30,0.5)');
  flame.addColorStop(1, 'rgba(255,90,0,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.arc(x, groundY - 58, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.ellipse(x + flick * 0.3, groundY - 58, 7, 13 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2c14';
  ctx.fillRect(x - 4, groundY - 48, 8, 48);
}

/* One fighter, posed by state: walk cycle, attack reach, block guard, hit recoil, KO. */
function drawFighter(ctx, f) {
  const c = f.colors;
  const dir = f.facing;
  const groundY = f.y;
  const hipY = groundY - 78;
  const chestY = groundY - 118;
  const headY = groundY - 132;

  // Shadow, scaled with the fighter.
  const s = f.h / 148;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, groundY + 4, f.w * 0.75 * s, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scale about the feet and lean about the feet (a hit leans the body back).
  // Local x=0 is the fighter's centre (the old translate(f.x, 0) put it there),
  // so the pivot is (0, groundY) in local space.
  const lean = f.state === 'hit' ? -dir * 0.22 : f.state === 'walk' ? dir * 0.06 : 0;
  ctx.save();
  ctx.translate(f.x, 0);
  ctx.translate(0, groundY);
  ctx.scale(s, s);
  ctx.rotate(lean);
  ctx.translate(0, -groundY);

  if (f.state === 'ko') {
    // Lying flat on the floor.
    ctx.translate(0, groundY - 16);
    ctx.rotate(dir * 0.06);
    ctx.fillStyle = c.clothDark;
    ctx.fillRect(-70, -14, 140, 28);
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(dir * 78, -6, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath(); ctx.arc(dir * 78, -12, 13, Math.PI, 0); ctx.fill();
    // Dizzy stars.
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i++) {
      const sx = dir * 78 + Math.cos(G.frame * 0.08 + i * 2.1) * 24;
      const sy = -34 + Math.sin(G.frame * 0.08 + i * 2.1) * 6;
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
    ctx.restore();
    return;
  }

  const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;

  // Legs.
  ctx.strokeStyle = c.clothDark;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(-8 + step, groundY - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(10 - step, groundY - 2); ctx.stroke();

  // Attack leg: kick extends toward the foe, far enough to reach a mid-range hit.
  if (f.attackKind === 'kick' && f.attack && f.attack.t >= f.attack.move.startup - 2) {
    ctx.strokeStyle = c.cloth;
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(0, hipY + 6);
    ctx.lineTo(dir * 88, hipY + 18); ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.fillRect(dir > 0 ? dir * 84 : dir * 84 - 14, hipY + 10, 14, 14);
  }

  // Torso: broad for Bram, slim for Lyra.
  ctx.fillStyle = c.cloth;
  const torsoW = f.def.id === 'bram' ? 52 : 40;
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, chestY, torsoW, hipY - chestY + 6, 8);
  ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.fillRect(-torsoW / 2, chestY + 26, torsoW, 5);

  // Head + hair / crest.
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(0, headY, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.hair;
  if (f.def.id === 'bram') {
    ctx.beginPath(); ctx.arc(0, headY - 6, 16, Math.PI, 0); ctx.fill();
    ctx.fillRect(-16, headY - 8, 32, 6);
  } else {
    ctx.beginPath(); ctx.arc(-dir * 4, headY - 9, 15, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(dir * 6, headY - 22, 6, 26);
  }
  // Eyes: determined glare toward the foe.
  ctx.fillStyle = '#1a0d06';
  ctx.fillRect(dir * 6, headY - 3, 5, 3);
  ctx.fillRect(dir * 6, headY - 3, 5, 3);

  // Arms and weapon, posed by state.
  drawArms(ctx, f, chestY, hipY);
  ctx.restore();

  // Special cooldown ring under a fighter whose special is recharging.
  if (f.specialCooldown > 0 && f.state !== 'ko') {
    const frac = 1 - f.specialCooldown / f.def.moves.special.cooldown;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(f.x, groundY + 16, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = f.colors.accent;
    ctx.beginPath(); ctx.arc(f.x, groundY + 16, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
  }
}

function drawArms(ctx, f, chestY, hipY) {
  const c = f.colors;
  const dir = f.facing;
  const shoulderY = chestY + 12;

  // Rear arm, always tucked.
  ctx.strokeStyle = c.clothDark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-dir * 8, shoulderY); ctx.lineTo(-dir * 20, shoulderY + 26); ctx.stroke();

  if (f.state === 'block') {
    // Guard up across the chest.
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(0, shoulderY); ctx.lineTo(dir * 26, shoulderY + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 4, shoulderY + 16); ctx.lineTo(dir * 28, shoulderY + 18); ctx.stroke();
    ctx.fillStyle = 'rgba(160,220,255,0.35)';
    ctx.beginPath(); ctx.arc(dir * 30, shoulderY + 10, 26, -Math.PI / 2, Math.PI / 2); ctx.fill();
    return;
  }

  if (f.attackKind === 'punch' && f.attack && f.attack.t >= f.attack.move.startup - 2) {
    // Punching arm driven straight at the foe.
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(0, shoulderY); ctx.lineTo(dir * 58, shoulderY + 2); ctx.stroke();
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(dir * 62, shoulderY + 2, 8, 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (f.attackKind === 'special' && f.attack && f.attack.t >= f.attack.move.startup - 2) {
    // Both hands forward, casting.
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(0, shoulderY); ctx.lineTo(dir * 44, shoulderY - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 14); ctx.lineTo(dir * 40, shoulderY + 6); ctx.stroke();
    ctx.fillStyle = f.def.moves.special.projColor;
    ctx.beginPath(); ctx.arc(dir * 52, shoulderY - 4, 9 + Math.sin(G.frame * 0.4) * 2, 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (f.attackKind === 'kick' && f.attack) {
    // Kicking: both arms out for balance, weapon not drawn mid-kick.
    ctx.strokeStyle = c.skin;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(0, shoulderY); ctx.lineTo(-dir * 34, shoulderY - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 12); ctx.lineTo(dir * 30, shoulderY - 2); ctx.stroke();
    return;
  }

  // Idle / walk: weapon held at rest.
  ctx.strokeStyle = c.skin;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, shoulderY); ctx.lineTo(dir * 16, shoulderY + 30); ctx.stroke();
  drawWeapon(ctx, f, dir * 18, shoulderY + 34);
}

function drawWeapon(ctx, f, wx, wy) {
  const c = f.colors;
  if (f.def.weapon === 'hammer') {
    // Rested diagonally on the shoulder, head up.
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(-0.55 * f.facing);
    ctx.strokeStyle = '#b98a5a';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -40); ctx.stroke();
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(-14, -54, 28, 14);
    ctx.fillStyle = c.accent;
    ctx.fillRect(-14, -54, 28, 4);
    ctx.restore();
  } else {
    ctx.strokeStyle = '#8a6a3f';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx, wy + 26); ctx.lineTo(wx + f.facing * 8, wy - 52); ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(wx + f.facing * 8, wy - 66);
    ctx.lineTo(wx + f.facing * 8 - 7, wy - 48);
    ctx.lineTo(wx + f.facing * 8 + 7, wy - 48);
    ctx.closePath(); ctx.fill();
  }
}

/* Health bars, names, round pips, timer and special meters. */
function drawHUD(ctx, G) {
  // Smooth the shown health toward the real health.
  for (const f of [G.p1, G.p2]) {
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 0.8);
    else f.hpShown = f.hp;
  }
  drawHealthBar(ctx, G.p1, 40, 26, false);
  drawHealthBar(ctx, G.p2, 984, 26, true);

  // Timer disc.
  ctx.fillStyle = '#120a06';
  ctx.beginPath(); ctx.arc(512, 52, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(512, 52, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(G.timerFrames / 60)), 512, 53);

  // Round pips under each bar.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < G.p1.roundsWon ? '#ffb347' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(66 + i * 26, 78, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < G.p2.roundsWon ? '#4fd2ff' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(958 - i * 26, 78, 8, 0, Math.PI * 2); ctx.fill();
  }

  // Special meters: "SP READY" when the cooldown is done.
  drawSpecialMeter(ctx, G.p1, 40, 92, false);
  drawSpecialMeter(ctx, G.p2, 984, 92, true);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawHealthBar(ctx, f, edgeX, y, flip) {
  const w = 400, h = 26;
  const x = flip ? edgeX - w : edgeX;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const frac = Math.max(0, f.hpShown / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (flip) { grad.addColorStop(0, '#37b6ff'); grad.addColorStop(1, '#7ce7ff'); }
  else { grad.addColorStop(0, '#ff5a2a'); grad.addColorStop(1, '#ffb347'); }
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - w * frac, y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px Arial';
  ctx.textBaseline = 'middle';
  if (flip) { ctx.textAlign = 'right'; ctx.fillText(f.name + '  ' + f.title, x + w, y + h + 20); }
  else { ctx.textAlign = 'left'; ctx.fillText(f.name + '  ' + f.title, x, y + h + 20); }
}

function drawSpecialMeter(ctx, f, edgeX, y, flip) {
  const w = 150, h = 10;
  const x = flip ? edgeX - w : edgeX;
  const frac = 1 - f.specialCooldown / f.def.moves.special.cooldown;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = f.colors.accent;
  ctx.fillRect(x, y, w * frac, h);
  ctx.fillStyle = '#f3e2c7';
  ctx.font = 'bold 12px Arial';
  ctx.textBaseline = 'middle';
  if (flip) { ctx.textAlign = 'right'; ctx.fillText(frac >= 1 ? 'SP READY — ' + f.def.moves.special.label : f.def.moves.special.label, x + w, y + 22); }
  else { ctx.textAlign = 'left'; ctx.fillText(frac >= 1 ? 'SP READY — ' + f.def.moves.special.label : f.def.moves.special.label, x, y + 22); }
}

function drawProjectiles(ctx, G) {
  for (const p of G.projectiles) {
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r + 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  for (const fl of G.floaters) {
    ctx.globalAlpha = Math.min(1, fl.life / 20);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, 1024, 110);
  ctx.font = 'bold 84px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(text, 512, 292);
  ctx.fillStyle = color || '#ffd23e';
  ctx.fillText(text, 512, 292);
  if (sub) {
    ctx.font = 'bold 26px Arial';
    ctx.fillStyle = '#f3e2c7';
    ctx.fillText(sub, 512, 340);
  }
  ctx.restore();
}

/* Title screen: logo, the two fighters, mode buttons and the move list. */
function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, 1024, 640);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 96px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText('FORGE CLASH', 512, 110);
  const titleGrad = ctx.createLinearGradient(300, 60, 724, 160);
  titleGrad.addColorStop(0, '#ff5a2a');
  titleGrad.addColorStop(0.5, '#ffb347');
  titleGrad.addColorStop(1, '#4fd2ff');
  ctx.fillStyle = titleGrad;
  ctx.fillText('FORGE CLASH', 512, 110);
  ctx.font = 'bold 24px Arial';
  ctx.fillStyle = '#f3e2c7';
  ctx.fillText('EMBER vs STORM  —  a two-player duel in the forge', 512, 168);

  // Fighter cards.
  drawTitleCard(ctx, G.p1, 262, 250);
  drawTitleCard(ctx, G.p2, 762, 250);

  // Buttons (hitboxes stored for the mouse handler).
  G.uiButtons = [
    { id: 'start2p', x: 312, y: 470, w: 400, h: 52, label: 'START — TWO PLAYERS  (Enter)' },
    { id: 'startcpu', x: 312, y: 532, w: 400, h: 52, label: 'START — VS CPU  (C)' },
    { id: 'howto', x: 312, y: 594, w: 400, h: 40, label: 'HOW TO PLAY  (H)' },
  ];
  for (const b of G.uiButtons) {
    ctx.fillStyle = b.id === 'howto' ? 'rgba(0,0,0,0.55)' : '#b3301e';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(b.label, 512, b.y + b.h / 2 + 1);
  }
  ctx.textAlign = 'left';
}

function drawTitleCard(ctx, f, cx, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.roundRect(cx - 150, y - 60, 300, 130, 10); ctx.fill();
  ctx.strokeStyle = f.colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cx - 150, y - 60, 300, 130, 10); ctx.stroke();
  ctx.fillStyle = f.colors.accent;
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(f.name, cx, y - 28);
  ctx.fillStyle = '#f3e2c7';
  ctx.font = '17px Arial';
  ctx.fillText(f.title, cx, y - 2);
  ctx.font = '15px Arial';
  ctx.fillStyle = '#cbb28e';
  ctx.fillText('Punch ' + f.def.moves.punch.damage + ' dmg · short  |  Kick ' + f.def.moves.kick.damage + ' dmg · mid', cx, y + 26);
  ctx.fillText('Special: ' + f.def.moves.special.label + ' ' + f.def.moves.special.damage + ' dmg · long', cx, y + 48);
}

/* How-to screen: controls and the moves with their ranges. */
function drawHowTo(ctx, G) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, 1024, 640);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px "Arial Black", Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('HOW TO PLAY', 512, 90);
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = '#f3e2c7';
  ctx.fillText('Best of 3 rounds · 60 second timer · first to 2 round wins takes the forge', 512, 140);

  const rows = [
    ['Move', 'P1 — BRAM', 'P2 — LYRA', 'Range'],
    ['Walk', 'A / D', '← / →', '—'],
    ['Jump', 'W', '↑', '—'],
    ['Block (cuts damage to 20%)', 'S', '↓', '—'],
    ['Punch — Ember / Storm Jab', 'F', 'K', 'SHORT'],
    ['Kick — Forge / Gale Kick', 'G', 'L', 'MID'],
    ['Special — Molten Bolt / Storm Lance', 'H', ';', 'LONG'],
  ];
  let y = 200;
  ctx.font = '20px Arial';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    ctx.font = i === 0 ? 'bold 20px Arial' : '20px Arial';
    ctx.fillStyle = i === 0 ? '#ffb347' : '#f3e2c7';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], 150, y);
    ctx.textAlign = 'center';
    ctx.fillText(r[1], 500, y);
    ctx.fillText(r[2], 660, y);
    ctx.fillStyle = i === 0 ? '#ffb347' : (r[3] === 'LONG' ? '#4fd2ff' : r[3] === 'MID' ? '#ffb347' : r[3] === 'SHORT' ? '#ff8a5a' : '#f3e2c7');
    ctx.fillText(r[3], 830, y);
    y += 42;
  }
  ctx.fillStyle = '#cbb28e';
  ctx.font = '18px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Block only guards the front — jump over a projectile or trade blows. M mutes the sound.', 512, 540);
  ctx.fillStyle = '#b3301e';
  ctx.beginPath(); ctx.roundRect(362, 570, 300, 44, 8); ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(362, 570, 300, 44, 8); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px Arial';
  ctx.fillText('BACK  (H / Esc)', 512, 593);
  G.uiButtons = [{ id: 'back', x: 362, y: 570, w: 300, h: 44, label: 'BACK' }];
  ctx.textAlign = 'left';
}
