// NEON CLASH — shots: deterministic ?shot=fight|fireball|end staging.
// Stages scenes from the real rules (no randomness in the staged frame)
// and freezes the world so the screenshot catches the exact frame.
import { GROUND_Y } from './config.js';
import { spawnFireball } from './combat.js';

export function applyShot(game, shot) {
  const [p1, p2] = game.fighters;
  game.hideOverlays();
  // Cleared AFTER startMatch below (startMatch shows the ROUND announce).

  if (shot === 'fight') {
    // 2P match running, both fighters near centre, P2 hurt, P1 mid-punch
    // with hit sparks at the contact point.
    game.startMatch('2p');
    game.announce = { text: '', sub: '', t: 0, dur: 0, color: '' };
    game.state = 'fight';
    game.timer = 57;
    game.hintT = 6;
    p1.x = 380; p1.y = GROUND_Y; p1.facing = 1;
    p2.x = 580; p2.y = GROUND_Y; p2.facing = -1;
    p2.hp = 72; p2.ghostHp = 72;
    p2.state = 'hit'; p2.stateT = 0; p2.hitStun = 0.28;
    p1.state = 'attack'; p1.attack = 'punch'; p1.attackT = 0.05; p1.hitDone = true;
    // Frozen starburst of large sparks at the punch contact point.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 10 + (i % 3) * 9;
      game.particles.push({
        kind: 'spark', x: 452 + Math.cos(a) * r, y: GROUND_Y - 88 + Math.sin(a) * r,
        vx: 0, vy: 0, life: 0.4, maxLife: 0.5, size: 5, color: i % 2 ? '#fde047' : '#ffffff',
      });
    }
    game.addFloater(560, GROUND_Y - 150, '-6', '#fde047');
    game.frozen = true;
    return;
  }

  if (shot === 'fireball') {
    // P1 far left firing, one fireball mid-screen, P2 far right.
    game.startMatch('2p');
    game.announce = { text: '', sub: '', t: 0, dur: 0, color: '' };
    game.state = 'fight';
    game.timer = 56;
    game.hintT = 6;
    p1.x = 120; p1.y = GROUND_Y; p1.facing = 1;
    p2.x = 880; p2.y = GROUND_Y; p2.facing = -1;
    p1.state = 'attack'; p1.attack = 'fire'; p1.attackT = 0.18; p1.fireSpawned = true;
    const proj = spawnFireball(p1, game);
    proj.x = 480;
    proj.trail = [
      { x: 400, y: proj.y }, { x: 420, y: proj.y }, { x: 440, y: proj.y },
      { x: 460, y: proj.y }, { x: 480, y: proj.y },
    ];
    game.frozen = true;
    return;
  }

  if (shot === 'end') {
    // Match over: VOLT WINS! 2 — 0, EMBER KO'd on the ground, P1 win pose.
    // Winner far left, loser far right so neither hides behind the overlay buttons.
    game.startMatch('2p');
    game.wins = [2, 0];
    game.round = 2;
    p1.x = 200; p1.facing = 1;
    p2.x = 780; p2.facing = -1;
    p2.fallKO();
    p2.koAngle = Math.PI / 2;
    p2.hp = 0; p2.ghostHp = 0;
    p1.winPose();
    game.endMatch();
    game.frozen = true;
  }
}
