// NEON CLASH — Fighter: state machine, movement, attacks, AI.
// A fighter is a procedural stick figure standing on the rooftop floor.
// y is the feet position; vy is vertical velocity; facing is 1 (right) or -1.
import {
  ARENA, ATTACKS, GRAVITY, GROUND_Y, JUMP_V, WALK_SPEED,
} from './config.js';

export class Fighter {
  constructor(index, def) {
    this.index = index;
    this.def = def;
    this.name = def.name;
    this.x = 0;
    this.y = GROUND_Y;
    this.vy = 0;
    this.facing = index === 0 ? 1 : -1;
    this.hp = 100;
    this.ghostHp = 100; // displayed (delayed) HP for the ghost drain
    this.ghostDelay = 0;
    this.meter = 0;
    this.state = 'idle'; // idle | walk | jump | block | attack | hit | ko | win
    this.stateT = 0;
    this.attack = null; // 'punch' | 'kick' | 'fire'
    this.attackT = 0;
    this.hitDone = false;
    this.fireSpawned = false;
    this.fireCooldown = 0;
    this.onGround = true;
    this.walkPhase = 0;
    this.koAngle = 0; // 0 upright -> ~90deg lying down
    this.isCPU = false;
    // Attack input buffer: a press landing in the last frames of an attack
    // is held briefly so punches chain into kicks instead of being lost.
    this.buffered = null;
    this.bufferT = 0;
    // AI brain
    this.aiTimer = 0;
    this.aiNew = false; // true on the frame aiThink made a fresh decision (edges live once)
    this.aiCtl = { left: false, right: false, jump: false, block: false, punch: false, kick: false, fire: false };
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.ghostHp = 100;
    this.ghostDelay = 0;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.attack = null;
    this.attackT = 0;
    this.hitDone = false;
    this.fireSpawned = false;
    this.fireCooldown = 0;
    this.onGround = true;
    this.walkPhase = 0;
    this.koAngle = 0;
    this.aiTimer = 0;
  }

  get grounded() { return this.onGround; }
  get blocking() { return this.state === 'block'; }
  get busy() { return this.state === 'attack' || this.state === 'hit' || this.state === 'ko'; }

  face(opponent) {
    if (this.state !== 'ko') this.facing = opponent.x >= this.x ? 1 : -1;
  }

  startAttack(name) {
    const spec = ATTACKS[name];
    if (!spec) return false;
    if (name === 'fire' && this.fireCooldown > 0) return false;
    this.attack = name;
    this.attackT = 0;
    this.hitDone = false;
    this.fireSpawned = false;
    this.state = 'attack';
    this.stateT = 0;
    if (name === 'fire') this.fireCooldown = spec.cooldown;
    return true;
  }

  takeHit(dmg, stun, knockback, fromX) {
    this.hp = Math.max(0, this.hp - dmg);
    this.ghostDelay = 0.45;
    this.meter = Math.min(100, this.meter + 4);
    if (this.hp <= 0) return; // KO is handled by the Game
    this.state = 'hit';
    this.stateT = 0;
    this.hitStun = stun;
    const dir = this.x >= fromX ? 1 : -1;
    this.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, this.x + dir * knockback * 0.06));
  }

  takeChip(dmg, knockback, fromX) {
    this.hp = Math.max(0, this.hp - dmg);
    this.ghostDelay = 0.45;
    const dir = this.x >= fromX ? 1 : -1;
    this.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, this.x + dir * knockback * 0.06));
  }

  fallKO() {
    this.state = 'ko';
    this.stateT = 0;
    this.attack = null;
  }

  winPose() {
    this.state = 'win';
    this.stateT = 0;
    this.attack = null;
  }

  // One frame of the fighter. ctl is {left,right,jump,block,punch,kick,fire}.
  // Returns 'fire' when a fireball must spawn this frame.
  update(dt, ctl, game) {
    this.stateT += dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.bufferT > 0) {
      this.bufferT -= dt;
      if (this.bufferT <= 0) this.buffered = null;
    }
    // Buffer attack presses that arrive while busy (attack / hitstun).
    if (ctl.punch) { this.buffered = 'punch'; this.bufferT = 0.18; }
    else if (ctl.kick) { this.buffered = 'kick'; this.bufferT = 0.18; }
    else if (ctl.fire) { this.buffered = 'fire'; this.bufferT = 0.18; }

    // Ghost HP drains toward real HP after a short hold.
    if (this.ghostHp > this.hp) {
      if (this.ghostDelay > 0) this.ghostDelay -= dt;
      else this.ghostHp = Math.max(this.hp, this.ghostHp - 42 * dt);
    } else {
      this.ghostHp = this.hp;
    }

    if (this.state === 'ko') {
      this.koAngle = Math.min(Math.PI / 2, this.koAngle + dt * 6);
      return null;
    }
    if (this.state === 'win') return null;

    if (this.state === 'hit') {
      if (this.stateT >= (this.hitStun || 0.28)) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this.applyGravity(dt);
      return null;
    }

    if (this.state === 'attack') {
      const spec = ATTACKS[this.attack];
      this.attackT += dt;
      if (this.attack === 'fire' && !this.fireSpawned && this.attackT >= spec.spawnAt) {
        this.fireSpawned = true;
        return 'fire';
      }
      if (this.attackT >= spec.duration) {
        this.attack = null;
        this.state = 'idle';
        this.stateT = 0;
      }
      this.applyGravity(dt);
      return null;
    }

    // Free states: idle / walk / jump / block.
    if (ctl.block && this.onGround) {
      this.state = 'block';
    } else if (!this.onGround) {
      this.state = 'jump';
      // Air drift (slower than walking).
      if (ctl.left) this.x -= WALK_SPEED * 0.8 * dt;
      if (ctl.right) this.x += WALK_SPEED * 0.8 * dt;
    } else if (ctl.left || ctl.right) {
      this.state = 'walk';
      const dir = ctl.left ? -1 : 1;
      this.x += dir * WALK_SPEED * dt;
      this.walkPhase += dt * 11;
    } else {
      this.state = 'idle';
    }

    // Attacks start only from the ground (buffered press wins over a fresh one).
    if (this.onGround && !this.busy) {
      const atk = this.buffered && this.bufferT > 0
        ? this.buffered
        : ctl.punch ? 'punch' : ctl.kick ? 'kick' : ctl.fire ? 'fire' : null;
      this.buffered = null;
      this.bufferT = 0;
      if (atk === 'punch') { this.startAttack('punch'); game.sound.punch(); }
      else if (atk === 'kick') { this.startAttack('kick'); game.sound.kick(); }
      else if (atk === 'fire') {
        if (this.startAttack('fire')) {
          if (this.meter >= 100) game.sound.mega();
          else game.sound.fire();
        }
      }
    }

    if (ctl.jump && this.onGround && this.state !== 'block' && this.state !== 'attack') {
      this.vy = JUMP_V;
      this.onGround = false;
      this.state = 'jump';
      game.sound.jump();
      game.spawnDust(this.x, GROUND_Y, 6);
    }

    this.applyGravity(dt);
    this.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, this.x));
    return null;
  }

  applyGravity(dt) {
    if (!this.onGround) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        if (!this.onGround) {
          this.onGround = true;
          this.state = 'idle';
          this.stateT = 0;
        }
      }
    }
  }

  // --- CPU brain -----------------------------------------------------------
  // Re-thinks every 0.12–0.24s. Returns a fresh control snapshot.
  aiThink(dt, opponent, projectiles) {
    this.aiTimer -= dt;
    if (this.aiTimer > 0) return this.aiCtl;
    this.aiTimer = 0.12 + Math.random() * 0.12;
    const ctl = { left: false, right: false, jump: false, block: false, punch: false, kick: false, fire: false };
    const dx = opponent.x - this.x;
    const dist = Math.abs(dx);
    const dirTo = dx > 0 ? 'right' : 'left';

    // Dodge or block an incoming fireball.
    const incoming = projectiles.find((p) => p.owner !== this.index
      && Math.sign(p.vx) === Math.sign(dx) * -1
      && Math.abs(p.x - this.x) < 260);
    if (incoming) {
      const r = Math.random();
      if (r < 0.45) ctl.jump = true;
      else if (r < 0.8) ctl.block = true;
      this.aiCtl = ctl;
      this.aiNew = true;
      return ctl;
    }

    // Sometimes block when the opponent is mid-attack.
    if (opponent.state === 'attack' && dist < 140 && Math.random() < 0.3) {
      ctl.block = true;
      this.aiCtl = ctl;
      this.aiNew = true;
      return ctl;
    }

    if (dist > 300) {
      // Far: approach, sometimes fire.
      ctl[dirTo] = true;
      if (Math.random() < 0.22) ctl.fire = true;
    } else if (dist > 95) {
      // Mid: keep approaching, occasionally fire or jump in.
      ctl[dirTo] = true;
      const r = Math.random();
      if (r < 0.05) ctl.fire = true;
      else if (r < 0.12) ctl.jump = true;
    } else {
      // In range: punch 42% / kick 26% / block 10% / step back 10% / jump 7% / fire 5%.
      const r = Math.random();
      if (r < 0.42) ctl.punch = true;
      else if (r < 0.68) ctl.kick = true;
      else if (r < 0.78) ctl.block = true;
      else if (r < 0.88) ctl[dirTo === 'right' ? 'left' : 'right'] = true;
      else if (r < 0.95) ctl.jump = true;
      else ctl.fire = true;
    }
    this.aiCtl = ctl;
    this.aiNew = true;
    return ctl;
  }
}
