// NEON CLASH — constants: arena, physics, attacks, round rules.
// One clear job: every number the rest of the game plays by lives here.
export const W = 960;
export const H = 540;
export const GROUND_Y = 452; // feet line of both fighters

export const ARENA = { minX: 46, maxX: 914, minSep: 46 };
export const WALK_SPEED = 265; // px/s
export const JUMP_V = -780; // px/s
export const GRAVITY = 2100; // px/s^2

export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3
export const INTRO_TIME = 0.85; // "ROUND n" announce
export const ROUND_END_TIME = 2.0; // "K.O.!" hold before next round
export const HINT_TIME = 6; // controls hint shown at the start of each fight

// Attacks (ground only, one active window each).
// damage / stun / knockback / meter are the exact spec numbers.
export const ATTACKS = {
  punch: { duration: 0.22, activeStart: 0.05, activeEnd: 0.14, range: 64, damage: 6, stun: 0.28, knockback: 190, meter: 10 },
  kick: { duration: 0.33, activeStart: 0.10, activeEnd: 0.21, range: 84, damage: 9, stun: 0.38, knockback: 330, meter: 14 },
  fire: { duration: 0.38, spawnAt: 0.18, cooldown: 1.0, damage: 8, speed: 460, stun: 0.35, knockback: 210, meter: 8 },
};
export const MEGA = { damage: 16, speed: 580, radius: 20, color: '#ffe14d' };
export const FIREBALL_RADIUS = 12;
export const CHIP_DAMAGE = 1;
export const CHIP_KNOCKBACK = 130;
export const HIT_METER_GAIN = 4; // meter gained for taking a hit

export const HITSTOP_LIGHT = 0.06;
export const HITSTOP_HEAVY = 0.09; // heavy hits (>= 9 dmg)
export const COMBO_WINDOW = 1.2; // seconds to keep a combo alive
export const GHOST_DELAY = 0.45; // ghost HP bar holds, then drains
export const GHOST_RATE = 42; // ghost HP drain, HP per second
export const MELEE_VERTICAL = 70; // max vertical gap for a melee hit

export const FIGHTER_DEFS = [
  {
    name: 'VOLT',
    body: '#22d3ee',
    pants: '#0f2a43',
    glove: '#67e8f9',
    headband: '#67e8f9',
    hair: '#1e293b',
    hairStyle: 'flat', // sleek swept hair
    glow: '#22d3ee',
  },
  {
    name: 'EMBER',
    body: '#fb923c',
    pants: '#431407',
    glove: '#f87171',
    headband: '#f87171',
    hair: '#c2410c',
    hairStyle: 'spiky', // spiky orange hair
    glow: '#fb923c',
  },
];

export const SPAWN_X = [280, 680]; // P1 / P2 start positions
