/* fighters.js — the two fighters of Forge Clash: their looks, bodies and moves.
   BRAM the Ember Smith is heavy: slow, short on speed, huge on damage.
   LYRA the Storm Singer is swift: faster startups, a quicker projectile, lighter hits.
   Every move has a distinct reach: punch short, kick mid, special long (a projectile). */

const STAGE = { left: 46, right: 978, ground: 540, top: 60 };

/* Reach is the max centre-to-centre distance at which the move connects. */
const FIGHTER_DEFS = [
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Ember Smith',
    colors: { skin: '#e8b07e', cloth: '#b3301e', clothDark: '#7e1f12', accent: '#ffb347', trim: '#ffd98a', hair: '#3a1c0d' },
    w: 66, h: 178,
    walkSpeed: 3.4, jumpVel: -13.5, gravity: 0.7,
    weapon: 'hammer',
    moves: {
      punch:   { label: 'Ember Jab',    reach: 102, damage: 7,  startup: 6,  active: 4, recover: 11, pushback: 5,  hitstop: 3 },
      kick:    { label: 'Forge Kick',   reach: 140, damage: 12, startup: 10, active: 5, recover: 17, pushback: 8,  hitstop: 5 },
      special: { label: 'Molten Bolt',  reach: 9999, damage: 14, startup: 12, active: 2, recover: 21, pushback: 10, hitstop: 6, cooldown: 160, projSpeed: 7.5, projColor: '#ff9a2e' },
    },
  },
  {
    id: 'lyra',
    name: 'LYRA',
    title: 'the Storm Singer',
    colors: { skin: '#f2c9a0', cloth: '#1e6fb3', clothDark: '#123f6e', accent: '#4fd2ff', trim: '#bdeaff', hair: '#e8e4ff' },
    w: 58, h: 168,
    walkSpeed: 4.2, jumpVel: -14.5, gravity: 0.7,
    weapon: 'spear',
    moves: {
      punch:   { label: 'Storm Jab',    reach: 98,  damage: 5,  startup: 4,  active: 4, recover: 9,  pushback: 4,  hitstop: 3 },
      kick:    { label: 'Gale Kick',    reach: 134, damage: 9,  startup: 7,  active: 5, recover: 14, pushback: 7,  hitstop: 5 },
      special: { label: 'Storm Lance',  reach: 9999, damage: 11, startup: 10, active: 2, recover: 18, pushback: 8,  hitstop: 6, cooldown: 130, projSpeed: 9.5, projColor: '#5fe8ff' },
    },
  },
];

function createFighter(def, x, facing) {
  return {
    def,
    name: def.name,
    title: def.title,
    colors: def.colors,
    w: def.w, h: def.h,
    x, y: STAGE.ground, vx: 0, vy: 0,
    facing, // 1 = faces right, -1 = faces left
    onGround: true,
    hp: 100, hpShown: 100,
    state: 'idle', // idle | walk | jump | attack | block | hit | ko | win
    stateT: 0,
    attack: null, // { move, kind, t, hasHit, fired }
    attackKind: null,
    blocking: false,
    specialCooldown: 0,
    roundsWon: 0,
    walkPhase: 0,
  };
}

/* Edge-triggered attack request: returns true when the attack starts. */
function tryAttack(f, kind) {
  if (f.state === 'ko' || f.state === 'hit' || f.state === 'attack') return false;
  const move = f.def.moves[kind];
  if (!move) return false;
  if (kind === 'special' && f.specialCooldown > 0) return false;
  f.attack = { move, kind, t: 0, hasHit: false, fired: false };
  f.attackKind = kind;
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  if (kind === 'special') f.specialCooldown = move.cooldown;
  return true;
}

/* One 60 Hz step of a fighter's body: movement, jumping, blocking, attack timing. */
function updateFighter(f, input, foe, G) {
  f.stateT++;
  if (f.specialCooldown > 0) f.specialCooldown--;

  if (f.state === 'ko' || f.state === 'win') {
    f.vx = 0;
    applyFighterPhysics(f);
    return;
  }

  if (f.state === 'hit') {
    applyFighterPhysics(f);
    if (f.stateT >= 12) { f.state = 'idle'; f.stateT = 0; }
    return;
  }

  if (f.state === 'attack') {
    const a = f.attack;
    a.t++;
    const total = a.move.startup + a.move.active + a.move.recover;
    if (a.t >= total) { f.attack = null; f.attackKind = null; f.state = 'idle'; f.stateT = 0; }
    applyFighterPhysics(f);
    return;
  }

  // Face the foe whenever free.
  f.facing = foe.x >= f.x ? 1 : -1;

  // Blocking: hold back-away? No — block is its own key, standing still.
  f.blocking = !!input.block && f.onGround;
  if (f.blocking) {
    f.state = 'block';
    f.vx = 0;
    applyFighterPhysics(f);
    return;
  }

  const speed = f.def.walkSpeed;
  if (input.left) { f.vx = -speed; f.state = 'walk'; f.walkPhase += 0.22; }
  else if (input.right) { f.vx = speed; f.state = 'walk'; f.walkPhase += 0.22; }
  else { f.vx = 0; if (f.onGround) f.state = 'idle'; }

  if (input.jump && f.onGround) {
    f.vy = f.def.jumpVel;
    f.onGround = false;
    f.state = 'jump';
    SoundEngine.jump();
  }
  if (!f.onGround) f.state = 'jump';

  applyFighterPhysics(f);
}

/* Gravity, ground, stage walls and keeping the two bodies from overlapping. */
function applyFighterPhysics(f) {
  f.x += f.vx;
  f.y += f.vy;
  if (!f.onGround) {
    f.vy += f.def.gravity;
    if (f.y >= STAGE.ground) { f.y = STAGE.ground; f.vy = 0; f.onGround = true; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } }
  }
  if (f.x < STAGE.left + f.w / 2) f.x = STAGE.left + f.w / 2;
  if (f.x > STAGE.right - f.w / 2) f.x = STAGE.right - f.w / 2;
}

function separateFighters(a, b) {
  const minGap = (a.w + b.w) / 2 + 4;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minGap) return;
  const push = (minGap - Math.abs(dx)) / 2;
  const dir = dx >= 0 ? 1 : -1;
  a.x -= dir * push;
  b.x += dir * push;
  if (a.x < STAGE.left + a.w / 2) { a.x = STAGE.left + a.w / 2; b.x = a.x + minGap; }
  if (b.x > STAGE.right - b.w / 2) { b.x = STAGE.right - b.w / 2; a.x = b.x - minGap; }
}
