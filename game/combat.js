/* combat.js — hit resolution, blocking, projectiles, the timer and the rounds.
   Pure fight logic: it reads and writes the shared game state G, nothing else. */

function attackerInActiveFrames(f) {
  if (!f.attack) return false;
  const a = f.attack;
  return a.t >= a.move.startup && a.t < a.move.startup + a.move.active;
}

/* Resolve one melee swing while its active frames run. Called every fight step. */
function resolveMelee(attacker, defender, G) {
  const a = attacker.attack;
  if (!a || a.hasHit || a.kind === 'special') return;
  if (!attackerInActiveFrames(attacker)) return;
  const dist = Math.abs(defender.x - attacker.x);
  const verticalOverlap = Math.abs(defender.y - attacker.y) < 120;
  if (dist > a.move.reach || !verticalOverlap) return;
  a.hasHit = true;
  landHit(attacker, defender, a.move, G);
}

/* Damage, block, knockback, sparks, hit-stop and sound for one landed blow. */
function landHit(attacker, defender, move, G) {
  const facingAttacker = defender.x >= attacker.x;
  const defenderBlocks = defender.blocking && defender.onGround &&
    ((defender.facing === 1 && !facingAttacker) || (defender.facing === -1 && facingAttacker));
  let dmg = move.damage;
  if (defenderBlocks) {
    dmg = Math.max(1, Math.round(move.damage * 0.2));
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.state = 'block';
    defender.stateT = 0;
    defender.vx = (defender.x >= attacker.x ? 1 : -1) * 2;
    SoundEngine.block();
    spawnSparks(G, defender.x - defender.facing * 20, defender.y - 90, '#cfe8ff', 6);
    addFloater(G, defender.x, defender.y - 150, '-' + dmg, '#9fd8ff');
  } else {
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.vx = (defender.x >= attacker.x ? 1 : -1) * move.pushback;
    defender.attack = null;
    defender.attackKind = null;
    G.hitstop = move.hitstop;
    G.shake = move.damage >= 10 ? 7 : 4;
    spawnSparks(G, defender.x, defender.y - 95, '#ffd23e', move.damage >= 10 ? 14 : 9);
    addFloater(G, defender.x, defender.y - 150, '-' + dmg, defenderBlocks ? '#9fd8ff' : '#ffd23e');
    if (move.damage >= 10) SoundEngine.kick(); else SoundEngine.punch();
  }
  if (defender.hp <= 0) endRound(G, attacker);
}

/* Fire the special projectile once, at the end of the special's startup. */
function maybeFireSpecial(f, G) {
  const a = f.attack;
  if (!a || a.kind !== 'special' || a.fired) return;
  if (a.t < a.move.startup) return;
  a.fired = true;
  G.projectiles.push({
    x: f.x + f.facing * 46,
    y: f.y - 92,
    vx: f.facing * a.move.projSpeed,
    owner: f,
    damage: a.move.damage,
    color: a.move.projColor,
    r: 13,
    life: 130,
  });
  SoundEngine.special();
}

function updateProjectiles(G) {
  for (const p of G.projectiles) {
    p.x += p.vx;
    p.life--;
    spawnTrail(G, p.x, p.y, p.color);
    const foe = p.owner === G.p1 ? G.p2 : G.p1;
    const hit = Math.abs(foe.x - p.x) < foe.w / 2 + p.r + 4 && Math.abs(foe.y - p.y) < 130;
    if (hit && foe.state !== 'ko') {
      p.life = 0;
      const move = p.owner.def.moves.special;
      landHit(p.owner, foe, move, G);
    }
    if (p.x < STAGE.left - 30 || p.x > STAGE.right + 30) p.life = 0;
  }
  G.projectiles = G.projectiles.filter((p) => p.life > 0);
}

/* Sparks, embers and floating damage numbers. */
function spawnSparks(G, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      kind: 'spark', x, y,
      vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.7) * 8,
      life: 14 + Math.floor(Math.random() * 10), maxLife: 24,
      color, size: 2 + Math.random() * 3,
    });
  }
}

function spawnTrail(G, x, y, color) {
  G.particles.push({ kind: 'ember', x, y, vx: (Math.random() - 0.5) * 1.5, vy: -0.6 - Math.random(), life: 16, maxLife: 16, color, size: 2 + Math.random() * 2 });
}

function addFloater(G, x, y, text, color) {
  G.floaters.push({ x, y, text, color, life: 45 });
}

function updateParticles(G) {
  for (const p of G.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.kind === 'spark' ? 0.35 : -0.02;
    p.life--;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const fl of G.floaters) { fl.y -= 1.1; fl.life--; }
  G.floaters = G.floaters.filter((fl) => fl.life > 0);
  if (G.particles.length > 220) G.particles.splice(0, G.particles.length - 220);
}

/* The round timer: 60 frames a second, only while fighting. */
function updateTimer(G) {
  if (G.state !== 'fight') return;
  G.timerFrames--;
  if (G.timerFrames <= 0) {
    G.timerFrames = 0;
    const winner = G.p1.hp === G.p2.hp ? null : (G.p1.hp > G.p2.hp ? G.p1 : G.p2);
    endRound(G, winner, true);
  }
}

function endRound(G, winner, byTimeout) {
  if (G.state !== 'fight') return;
  G.state = 'roundEnd';
  G.stateT = 0;
  G.roundWinner = winner;
  G.roundByTimeout = !!byTimeout;
  if (winner) {
    winner.roundsWon++;
    winner.state = 'win';
    winner.stateT = 0;
    const loser = winner === G.p1 ? G.p2 : G.p1;
    if (loser.hp <= 0) { loser.state = 'ko'; loser.stateT = 0; }
    SoundEngine.roundWin();
  } else {
    SoundEngine.bell();
  }
  if (!byTimeout) SoundEngine.ko();
}

function startRound(G, n) {
  G.round = n;
  G.state = 'intro';
  G.stateT = 0;
  G.timerFrames = 60 * 60;
  G.projectiles = [];
  G.floaters = [];
  G.roundWinner = null;
  for (const f of [G.p1, G.p2]) {
    f.hp = 100; f.hpShown = 100;
    f.state = 'idle'; f.stateT = 0;
    f.attack = null; f.attackKind = null;
    f.specialCooldown = 0;
    f.vx = 0; f.vy = 0; f.onGround = true;
    f.blocking = false;
  }
  G.p1.x = 340; G.p1.y = STAGE.ground; G.p1.facing = 1;
  G.p2.x = 684; G.p2.y = STAGE.ground; G.p2.facing = -1;
}

function resetMatch(G) {
  G.p1.roundsWon = 0;
  G.p2.roundsWon = 0;
  G.matchWinner = null;
  startRound(G, 1);
}

/* After a round ends, move on: next round, or the match winner screen. */
function advanceAfterRound(G) {
  if (G.p1.roundsWon >= 2 || G.p2.roundsWon >= 2) {
    G.matchWinner = G.p1.roundsWon >= 2 ? G.p1 : G.p2;
    G.state = 'matchEnd';
    G.stateT = 0;
    return;
  }
  startRound(G, G.round + 1);
}
