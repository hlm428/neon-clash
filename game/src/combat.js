// NEON CLASH — combat: melee hit resolution, fireballs, KO / time-up.
// Pure rules: the Game owns the fighters, this module owns how hits land.
import {
  ARENA, ATTACKS, CHIP_DAMAGE, CHIP_KNOCKBACK, COMBO_WINDOW, FIREBALL_RADIUS,
  HITSTOP_HEAVY, HITSTOP_LIGHT, HIT_METER_GAIN, MELEE_VERTICAL, MEGA,
} from './config.js';

// Melee hit test: defender ahead of attacker (dx in (-12, range+20))
// and vertical gap < 70px. One hit per swing (hitDone flag).
export function meleeHit(att, def, game) {
  if (att.state !== 'attack' || att.hitDone) return;
  const spec = ATTACKS[att.attack];
  if (!spec || att.attack === 'fire') return;
  if (att.attackT < spec.activeStart || att.attackT > spec.activeEnd) return;
  const dx = (def.x - att.x) * att.facing;
  if (dx <= -12 || dx >= spec.range + 20) return;
  if (Math.abs(def.y - att.y) >= MELEE_VERTICAL) return;
  att.hitDone = true;
  resolveHit(att, def, spec.damage, spec.stun, spec.knockback, spec.meter, game);
}

export function resolveHit(att, def, dmg, stun, knockback, meterGain, game, isFireball = false) {
  const blocked = def.blocking && def.onGround && def.facing === -att.facing;
  if (blocked) {
    def.takeChip(CHIP_DAMAGE, CHIP_KNOCKBACK, att.x);
    game.sound.block();
    game.spawnSparks((att.x + def.x) / 2, def.y - 88, '#9be7ff', 6);
    game.addFloater(def.x, def.y - 150, '-1', '#9be7ff');
    game.combo[att.index] = { count: 0, t: 0 };
    game.hitstop = HITSTOP_LIGHT;
    return;
  }
  def.takeHit(dmg, stun, knockback, att.x);
  att.meter = Math.min(100, att.meter + meterGain);
  game.hitstop = dmg >= 9 ? HITSTOP_HEAVY : HITSTOP_LIGHT;
  game.shake(4 + dmg * 0.4, 0.22);
  game.spawnSparks(def.x - att.facing * 18, def.y - 88, '#fde047', dmg >= 9 ? 14 : 9);
  game.addFloater(def.x, def.y - 150, `-${dmg}`, '#fde047');
  // Combo counter (1.2s window, resets on block).
  const combo = game.combo[att.index];
  combo.count = combo.t > 0 ? combo.count + 1 : 1;
  combo.t = COMBO_WINDOW;
  if (dmg >= 9) game.sound.kick();
  else if (!isFireball) game.sound.punch();
  if (def.hp <= 0) game.knockOut(att, def);
}

export function spawnFireball(att, game) {
  const mega = att.meter >= 100;
  const spec = ATTACKS.fire;
  const proj = {
    owner: att.index,
    x: att.x + att.facing * 44,
    y: att.y - 86,
    vx: att.facing * (mega ? MEGA.speed : spec.speed),
    r: mega ? MEGA.radius : FIREBALL_RADIUS,
    damage: mega ? MEGA.damage : spec.damage,
    stun: spec.stun,
    knockback: spec.knockback,
    mega,
    color: mega ? MEGA.color : att.def.glow,
    life: 4,
    trail: [],
  };
  game.projectiles.push(proj);
  if (mega) {
    att.meter = 0;
    game.addFloater(att.x, att.y - 170, 'MEGA BLAST!', '#ffe14d');
  }
  return proj;
}

export function updateProjectiles(dt, game) {
  const list = game.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.x += p.vx * dt;
    p.life -= dt;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 7) p.trail.shift();

    // Fireballs cancel each other on contact (white burst + ring).
    let dead = false;
    for (let j = list.length - 1; j >= 0; j--) {
      const q = list[j];
      if (q === p || q.owner === p.owner) continue;
      if (Math.abs(q.x - p.x) < p.r + q.r + 4 && Math.abs(q.y - p.y) < 40) {
        game.spawnSparks((p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 16);
        game.addRing((p.x + q.x) / 2, (p.y + q.y) / 2);
        list.splice(Math.max(i, j), 1);
        list.splice(Math.min(i, j), 1);
        dead = true;
        break;
      }
    }
    if (dead) continue;

    // Hit a fighter: low band around chest height, so a jump dodges it.
    const def = game.fighters[1 - p.owner];
    if (def.state !== 'ko' && Math.abs(p.x - def.x) < p.r + 16
      && Math.abs(p.y - (def.y - 86)) < 52) {
      resolveHit(game.fighters[p.owner], def, p.damage, p.stun, p.knockback, ATTACKS.fire.meter, game, true);
      game.sound.fire();
      list.splice(i, 1);
      continue;
    }

    if (p.x < -30 || p.x > 990 || p.life <= 0) list.splice(i, 1);
  }
}

// Keep fighters apart (unless one is KO'd) and inside the arena.
export function separate(fighters) {
  const [a, b] = fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const gap = b.x - a.x;
  if (Math.abs(gap) < ARENA.minSep) {
    const push = (ARENA.minSep - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, a.x - dir * push));
    b.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, b.x + dir * push));
  }
}

// Round end: KO (loser falls, winner poses) or TIME UP / DRAW.
export function endRound(game, kind, winnerIndex) {
  const [p1, p2] = game.fighters;
  if (kind === 'ko') {
    const loser = game.fighters[1 - winnerIndex];
    const winner = game.fighters[winnerIndex];
    loser.fallKO();
    winner.winPose();
    game.showAnnounce('K.O.!', '', 1.6);
    game.sound.ko();
    game.shake(10, 0.4);
    game.wins[winnerIndex] += 1;
  } else if (kind === 'timeup') {
    if (winnerIndex === null) {
      game.lastRoundDraw = true;
      game.showAnnounce('DRAW', 'Round replayed', 1.6);
    } else {
      game.fighters[winnerIndex].winPose();
      game.showAnnounce('TIME UP', `${game.fighters[winnerIndex].name} takes the round`, 1.6);
      game.wins[winnerIndex] += 1;
    }
    game.sound.round();
  }
  game.state = 'roundEnd';
  game.roundEndT = 2.0;
}

export { HIT_METER_GAIN };
