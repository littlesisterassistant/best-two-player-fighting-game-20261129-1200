/* game.js — Forge Clash boot, input, the 60 Hz loop, the state machine,
   a simple CPU opponent, the ?selftest=1 checks and the ?shot= staging. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  canvas, ctx,
  frame: 0,
  state: 'title', // title | howto | intro | fight | roundEnd | matchEnd
  stateT: 0,
  p1: createFighter(FIGHTER_DEFS[0], 340, 1),
  p2: createFighter(FIGHTER_DEFS[1], 684, -1),
  projectiles: [],
  particles: [],
  floaters: [],
  hitstop: 0,
  shake: 0,
  timerFrames: 60 * 60,
  round: 1,
  roundWinner: null,
  roundByTimeout: false,
  matchWinner: null,
  cpuMode: false,
  keys: {},
  uiButtons: [],
  frozen: false, // shot staging: render once, never advance
  selftest: false,
};

const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL', special: 'Semicolon' };

function readInput(keys, map) {
  return {
    left: !!keys[map.left],
    right: !!keys[map.right],
    jump: !!keys[map.jump],
    block: !!keys[map.block],
  };
}

function pressAttack(keys, map, f) {
  if (keys[map.punch]) tryAttack(f, 'punch');
  else if (keys[map.kick]) tryAttack(f, 'kick');
  else if (keys[map.special]) tryAttack(f, 'special');
}

/* A simple CPU for P2: walk in, strike in range, block sometimes, jump rarely. */
function cpuInput(G) {
  const f = G.p2, foe = G.p1;
  const dist = Math.abs(foe.x - f.x);
  const input = { left: false, right: false, jump: false, block: false };
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'ko') return input;
  if (foe.attack && foe.attack.t < foe.attack.move.startup + 2 && dist < 180 && Math.random() < 0.3) {
    input.block = true;
    return input;
  }
  if (dist > 130) {
    if (foe.x < f.x) input.left = true; else input.right = true;
  } else {
    const r = Math.random();
    if (r < 0.4) tryAttack(f, 'kick');
    else if (r < 0.7) tryAttack(f, 'punch');
    else if (r < 0.8 && f.specialCooldown <= 0) tryAttack(f, 'special');
    else if (r < 0.85) input.jump = true;
  }
  return input;
}

/* One 60 Hz step of the fight (not the title): fighters, projectiles, timer. */
function stepFight(G) {
  const in1 = readInput(G.keys, P1_KEYS);
  pressAttack(G.keys, P1_KEYS, G.p1);
  const in2 = G.cpuMode ? cpuInput(G) : readInput(G.keys, P2_KEYS);
  if (!G.cpuMode) pressAttack(G.keys, P2_KEYS, G.p2);

  updateFighter(G.p1, in1, G.p2, G);
  updateFighter(G.p2, in2, G.p1, G);
  separateFighters(G.p1, G.p2);

  // Melee resolution and special firing, both ways.
  for (const [att, def] of [[G.p1, G.p2], [G.p2, G.p1]]) {
    maybeFireSpecial(att, G);
    resolveMelee(att, def, G);
  }
  updateProjectiles(G);
  updateTimer(G);
}

function stepGame(G) {
  G.frame++;
  if (G.hitstop > 0) { G.hitstop--; updateParticles(G); return; }
  if (G.shake > 0) G.shake--;

  switch (G.state) {
    case 'title':
    case 'howto':
      spawnAmbientEmber(G);
      updateParticles(G);
      break;
    case 'intro':
      G.stateT++;
      updateParticles(G);
      if (G.stateT === 55) SoundEngine.bell();
      if (G.stateT >= 100) { G.state = 'fight'; G.stateT = 0; }
      break;
    case 'fight':
      stepFight(G);
      updateParticles(G);
      break;
    case 'roundEnd':
      G.stateT++;
      updateParticles(G);
      if (G.stateT >= 150) advanceAfterRound(G);
      break;
    case 'matchEnd':
      G.stateT++;
      updateParticles(G);
      break;
  }
}

function spawnAmbientEmber(G) {
  if (G.frame % 6 !== 0) return;
  G.particles.push({
    kind: 'ember',
    x: 60 + Math.random() * 904, y: 640,
    vx: (Math.random() - 0.5) * 0.6, vy: -0.8 - Math.random() * 1.2,
    life: 120, maxLife: 120,
    color: Math.random() < 0.5 ? '#ff9a2e' : '#ffb347',
    size: 1.5 + Math.random() * 2,
  });
  if (G.frame % 30 === 0) {
    G.particles.push({
      kind: 'ember', x: 512 + (Math.random() - 0.5) * 200, y: 470,
      vx: (Math.random() - 0.5) * 0.5, vy: -1.5 - Math.random(),
      life: 60, maxLife: 60, color: '#ff7a1a', size: 2 + Math.random() * 2,
    });
  }
}

function render(G) {
  const ctx = G.ctx;
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawScene(ctx, G);
  if (G.state === 'title') {
    drawTitle(ctx, G);
  } else if (G.state === 'howto') {
    drawHowTo(ctx, G);
  } else {
    drawProjectiles(ctx, G);
    drawFighter(ctx, G.p2);
    drawFighter(ctx, G.p1);
    drawParticles(ctx, G);
    drawHUD(ctx, G);
    if (G.state === 'intro') {
      const n = G.stateT < 55 ? 'ROUND ' + G.round : 'FIGHT!';
      drawBanner(ctx, n, G.stateT < 55 ? G.p1.name + ' vs ' + G.p2.name : null, G.stateT < 55 ? '#f3e2c7' : '#ffd23e');
    } else if (G.state === 'roundEnd') {
      if (G.roundWinner) drawBanner(ctx, G.roundByTimeout ? 'TIME UP!' : 'K.O.!', G.roundWinner.name + ' WINS THE ROUND', '#ffd23e');
      else drawBanner(ctx, 'DRAW', 'No one takes the round', '#f3e2c7');
    } else if (G.state === 'matchEnd') {
      drawBanner(ctx, G.matchWinner.name + ' WINS!', G.matchWinner.title + ' takes the forge  ·  ' + G.matchWinner.roundsWon + ' – ' + (G.matchWinner === G.p1 ? G.p2.roundsWon : G.p1.roundsWon), '#ffd23e');
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Arial';
      ctx.fillStyle = '#f3e2c7';
      ctx.fillText('Press ENTER for a rematch — or ESC for the title screen', 512, 400);
      ctx.textAlign = 'left';
    }
  }
  ctx.restore();
}

let last = 0;
let acc = 0;
function loop(t) {
  if (G.frozen) return;
  requestAnimationFrame(loop);
  if (!last) last = t;
  acc += Math.min(100, t - last);
  last = t;
  while (acc >= 1000 / 60) {
    stepGame(G);
    acc -= 1000 / 60;
  }
  render(G);
}

/* ---------------- input ---------------- */

const GAME_KEYS = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL', 'Semicolon',
]);

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { SoundEngine.toggleMute(); return; }
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  SoundEngine.ensure();
  G.keys[e.code] = true;

  if (e.code === 'Enter') {
    if (G.state === 'title') { SoundEngine.click(); G.cpuMode = false; resetMatch(G); }
    else if (G.state === 'matchEnd') { SoundEngine.click(); resetMatch(G); }
    else if (G.state === 'howto') { G.state = 'title'; G.stateT = 0; }
  } else if (e.code === 'KeyC') {
    if (G.state === 'title') { SoundEngine.click(); G.cpuMode = true; resetMatch(G); }
  } else if (e.code === 'KeyH') {
    if (G.state === 'title') { SoundEngine.click(); G.state = 'howto'; G.stateT = 0; }
    else if (G.state === 'howto') { G.state = 'title'; G.stateT = 0; }
  } else if (e.code === 'Escape') {
    if (G.state === 'howto' || G.state === 'matchEnd') { G.state = 'title'; G.stateT = 0; }
  }
});

window.addEventListener('keyup', (e) => { G.keys[e.code] = false; });

canvas.addEventListener('mousedown', (e) => {
  SoundEngine.ensure();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  for (const b of G.uiButtons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      SoundEngine.click();
      if (b.id === 'start2p') { G.cpuMode = false; resetMatch(G); }
      else if (b.id === 'startcpu') { G.cpuMode = true; resetMatch(G); }
      else if (b.id === 'howto') { G.state = 'howto'; G.stateT = 0; }
      else if (b.id === 'back') { G.state = 'title'; G.stateT = 0; }
      return;
    }
  }
  if (G.state === 'matchEnd') resetMatch(G);
});

/* ---------------- self-test (?selftest=1) ---------------- */

function runSelfTests() {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail || '' });

  resetMatch(G);
  G.state = 'fight';
  G.stateT = 0;
  check('both fighters spawn', G.p1.hp === 100 && G.p2.hp === 100 && G.p1.x === 340 && G.p2.x === 684, 'p1@' + G.p1.x + ' p2@' + G.p2.x);

  // Punch hits inside its reach.
  G.p2.x = G.p1.x + 60; G.p2.y = STAGE.ground;
  const hpBefore = G.p2.hp;
  tryAttack(G.p1, 'punch');
  for (let i = 0; i < 30; i++) stepFight(G);
  check('punch hits in range', G.p2.hp < hpBefore, 'hp ' + hpBefore + ' -> ' + G.p2.hp);

  // Punch misses outside its reach.
  resetMatch(G); G.state = 'fight';
  G.p2.x = G.p1.x + 400; G.p2.y = STAGE.ground;
  const hpFar = G.p2.hp;
  tryAttack(G.p1, 'punch');
  for (let i = 0; i < 30; i++) stepFight(G);
  check('punch misses out of range', G.p2.hp === hpFar, 'hp stayed ' + hpFar);

  // Block cuts damage to 20% — hold the real block key, as a player would.
  resetMatch(G); G.state = 'fight';
  G.p2.x = G.p1.x + 60; G.p2.y = STAGE.ground;
  G.keys[P2_KEYS.block] = true;
  const hpBlock = G.p2.hp;
  tryAttack(G.p1, 'punch');
  for (let i = 0; i < 30; i++) stepFight(G);
  G.keys[P2_KEYS.block] = false;
  const blockedDmg = hpBlock - G.p2.hp;
  check('block reduces damage', blockedDmg > 0 && blockedDmg <= 2, 'blocked damage ' + blockedDmg);

  // Kick reaches further than punch.
  resetMatch(G); G.state = 'fight';
  G.p2.x = G.p1.x + 120; G.p2.y = STAGE.ground;
  const hpKick = G.p2.hp;
  tryAttack(G.p1, 'kick');
  for (let i = 0; i < 40; i++) stepFight(G);
  check('kick hits at mid range', G.p2.hp < hpKick, 'hp ' + hpKick + ' -> ' + G.p2.hp);

  // Special fires a projectile that travels and hits.
  resetMatch(G); G.state = 'fight';
  G.p2.x = G.p1.x + 300; G.p2.y = STAGE.ground;
  const hpSpec = G.p2.hp;
  tryAttack(G.p1, 'special');
  for (let i = 0; i < 90; i++) stepFight(G);
  check('special projectile hits at long range', G.p2.hp < hpSpec, 'hp ' + hpSpec + ' -> ' + G.p2.hp);

  // KO ends the round with a winner.
  resetMatch(G); G.state = 'fight';
  G.p2.hp = 5; G.p2.hpShown = 5;
  G.p2.x = G.p1.x + 60; G.p2.y = STAGE.ground;
  tryAttack(G.p1, 'punch');
  for (let i = 0; i < 30; i++) stepFight(G);
  check('KO ends the round', G.state === 'roundEnd' && G.roundWinner === G.p1 && G.p1.roundsWon === 1, 'state ' + G.state);

  // Reset restores a fresh match.
  resetMatch(G);
  check('reset restores match', G.p1.hp === 100 && G.p2.hp === 100 && G.p1.roundsWon === 0 && G.p2.roundsWon === 0 && G.round === 1, 'round ' + G.round);

  // Timer counts down during a fight.
  G.state = 'fight';
  const t0 = G.timerFrames;
  for (let i = 0; i < 60; i++) stepFight(G);
  check('timer counts down', G.timerFrames === t0 - 60, 'timer ' + t0 + ' -> ' + G.timerFrames);

  const passed = results.filter((r) => r.ok).length;
  const allOk = passed === results.length;
  const payload = { passed: allOk, checks: results.length + ' checks, ' + passed + ' passed', results };
  const el = document.getElementById('selftest');
  el.hidden = false;
  el.textContent = JSON.stringify(payload);
  document.title = allOk ? 'SELFTEST:PASS' : 'SELFTEST:FAIL';
  console.log('SELFTEST ' + (allOk ? 'PASS' : 'FAIL') + ' ' + passed + '/' + results.length);
  for (const r of results) console.log('SELFTEST ' + (r.ok ? 'ok  ' : 'FAIL') + ' ' + r.name + ' — ' + r.detail);
  render(G);
  return allOk;
}

/* ---------------- screenshot staging (?shot=title|fight|special|ko) ---------------- */

function stageShot(kind) {
  G.frozen = true;
  // Hide the controls hint under the canvas: the page must fit in 1024x640
  // exactly, or the title screen's third button is cut off in the shot.
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  resetMatch(G);
  if (kind === 'title') {
    G.state = 'title';
    G.stateT = 0;
    render(G);
    return;
  }
  G.state = 'fight';
  G.stateT = 0;
  if (kind === 'fight') {
    // Mid-fight: Bram's kick connecting, Lyra reeling, both bars chipped.
    G.p1.hp = 78; G.p1.hpShown = 78;
    G.p2.hp = 64; G.p2.hpShown = 64;
    G.timerFrames = 47 * 60;
    G.p1.x = 430; G.p2.x = 560;
    G.p1.facing = 1; G.p2.facing = -1;
    tryAttack(G.p1, 'kick');
    G.p1.attack.t = G.p1.def.moves.kick.startup + 1;
    G.p2.state = 'hit'; G.p2.stateT = 3;
    spawnSparks(G, 545, 445, '#ffd23e', 12);
    addFloater(G, 560, 380, '-12', '#ffd23e');
  } else if (kind === 'special') {
    // Bram's Molten Bolt halfway across the forge toward Lyra.
    G.p1.hp = 82; G.p1.hpShown = 82;
    G.p2.hp = 55; G.p2.hpShown = 55;
    G.timerFrames = 33 * 60;
    G.p1.x = 360; G.p2.x = 660;
    G.p1.facing = 1; G.p2.facing = -1;
    G.p1.attack = { move: G.p1.def.moves.special, kind: 'special', t: 14, hasHit: false, fired: true };
    G.p1.attackKind = 'special';
    G.p1.state = 'attack'; G.p1.stateT = 14;
    G.projectiles.push({ x: 520, y: 448, vx: 7.5, owner: G.p1, damage: 14, color: '#ff9a2e', r: 13, life: 100 });
    G.p2.state = 'block'; G.p2.blocking = true;
    spawnTrail(G, 500, 448, '#ff9a2e');
    spawnTrail(G, 480, 448, '#ff9a2e');
  } else if (kind === 'ko') {
    // Round over: Lyra down, Bram victorious, K.O. banner up.
    G.p1.hp = 71; G.p1.hpShown = 71;
    G.p2.hp = 0; G.p2.hpShown = 0;
    G.timerFrames = 21 * 60;
    G.p1.x = 470; G.p2.x = 580;
    G.p1.facing = 1; G.p2.facing = -1;
    G.p1.roundsWon = 1;
    G.p2.state = 'ko'; G.p2.stateT = 40;
    G.p1.state = 'win'; G.p1.stateT = 40;
    G.state = 'roundEnd';
    G.stateT = 60;
    G.roundWinner = G.p1;
    G.roundByTimeout = false;
    spawnSparks(G, 580, 450, '#ffd23e', 16);
  }
  render(G);
}

/* ---------------- boot ---------------- */

(function boot() {
  const q = new URLSearchParams(window.location.search);
  if (q.get('selftest') === '1') {
    G.selftest = true;
    runSelfTests();
    return;
  }
  const shot = q.get('shot');
  if (shot) {
    stageShot(shot);
    return;
  }
  requestAnimationFrame(loop);
})();
