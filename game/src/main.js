// NEON CLASH — main: Game state machine, loop, flow, DOM overlays.
// States: title -> intro (0.85s) -> fight -> roundEnd (2.0s) -> matchEnd;
// paused overlays intro/fight/roundEnd. Exposes window.__game for testing.
import {
  GROUND_Y, H, HINT_TIME, INTRO_TIME, ROUNDS_TO_WIN, ROUND_END_TIME,
  ROUND_TIME, SPAWN_X, W, FIGHTER_DEFS,
} from './config.js';
import { Sound } from './audio.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { Fighter } from './fighter.js';
import {
  endRound, meleeHit, separate, spawnFireball, updateProjectiles,
} from './combat.js';
import {
  drawBackground, drawFighter, drawFloaters, drawHUD, drawParticles, drawProjectiles,
} from './render.js';
import { applyShot } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = new Sound();
    this.input = new Input();
    this.fighters = [
      new Fighter(0, FIGHTER_DEFS[0]),
      new Fighter(1, FIGHTER_DEFS[1]),
    ];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.state = 'title';
    this.pausedFrom = null;
    this.mode = '2p';
    this.round = 1;
    this.wins = [0, 0];
    this.timer = ROUND_TIME;
    this.introT = 0;
    this.roundEndT = 0;
    this.hintT = 0;
    this.hitstop = 0;
    this.shakeT = 0;
    this.shakeMag = 0;
    this.combo = [{ count: 0, t: 0 }, { count: 0, t: 0 }];
    this.announce = { text: '', sub: '', t: 0, dur: 0, color: '' };
    this.frozen = false; // ?shot= staging freezes the world, render continues
    this.time = 0;
    this.lastTs = 0;
    this.muted = false;

    this.input.onKey = (code) => this.handleGlobalKey(code);
    this.wireDom();
    this.showTitle();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  // --- DOM overlays ---------------------------------------------------------
  $(id) { return document.getElementById(id); }

  wireDom() {
    this.$('btn2p').addEventListener('click', () => { this.sound.ensure(); this.sound.click(); this.startMatch('2p'); });
    this.$('btnCPU').addEventListener('click', () => { this.sound.ensure(); this.sound.click(); this.startMatch('cpu'); });
    this.$('btnRematch').addEventListener('click', () => { this.sound.click(); this.rematch(); });
    this.$('btnMenu').addEventListener('click', () => { this.sound.click(); this.toMenu(); });
    this.$('muteBtn').addEventListener('click', () => this.toggleMute());
  }

  showOnly(id) {
    for (const el of ['title', 'end', 'pause']) {
      this.$(el).classList.toggle('hidden', el !== id);
    }
    if (!id) for (const el of ['title', 'end', 'pause']) this.$(el).classList.add('hidden');
  }

  showTitle() { this.showOnly('title'); }
  showPause() { this.showOnly('pause'); }
  hideOverlays() { this.showOnly(null); }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.setMuted(this.muted);
    this.$('muteBtn').textContent = this.muted ? '🔇' : '🔊';
    this.$('muteBtn').classList.toggle('muted', this.muted);
  }

  handleGlobalKey(code) {
    if (code === 'KeyM') { this.toggleMute(); return; }
    if (code === 'KeyP') {
      if (this.state === 'paused') this.resume();
      else if (this.state === 'intro' || this.state === 'fight' || this.state === 'roundEnd') this.pause();
      return;
    }
    if (code === 'Escape') {
      if (this.state === 'paused' || this.state === 'matchEnd') this.toMenu();
      return;
    }
    if (code === 'Enter' && this.state === 'title') { this.sound.ensure(); this.startMatch('2p'); return; }
    if (code === 'KeyC' && this.state === 'title') { this.sound.ensure(); this.startMatch('cpu'); return; }
    if (code === 'KeyR' && this.state === 'matchEnd') { this.rematch(); return; }
  }

  // --- Flow -----------------------------------------------------------------
  startMatch(mode) {
    this.mode = mode;
    this.fighters[1].isCPU = mode === 'cpu';
    this.wins = [0, 0];
    this.round = 1;
    this.startRound();
  }

  rematch() {
    this.hideOverlays();
    this.startMatch(this.mode);
  }

  toMenu() {
    this.state = 'title';
    this.pausedFrom = null;
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.announce = { text: '', sub: '', t: 0, dur: 0, color: '' };
    this.fighters[0].reset(SPAWN_X[0], 1);
    this.fighters[1].reset(SPAWN_X[1], -1);
    this.showTitle();
  }

  startRound() {
    this.fighters[0].reset(SPAWN_X[0], 1);
    this.fighters[1].reset(SPAWN_X[1], -1);
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.combo = [{ count: 0, t: 0 }, { count: 0, t: 0 }];
    this.timer = ROUND_TIME;
    this.hitstop = 0;
    this.state = 'intro';
    this.introT = INTRO_TIME;
    this.hintT = 0;
    this.hideOverlays();
    this.showAnnounce(`ROUND ${this.round}`, this.round === 1 ? 'First to 2 round wins' : '', INTRO_TIME, '#f8fafc');
    this.sound.round();
  }

  pause() {
    this.pausedFrom = this.state;
    this.state = 'paused';
    this.showPause();
  }

  resume() {
    this.state = this.pausedFrom || 'fight';
    this.pausedFrom = null;
    this.hideOverlays();
  }

  knockOut(winner, loser) {
    if (this.state !== 'fight') return;
    endRound(this, 'ko', winner.index);
  }

  endMatch() {
    this.state = 'matchEnd';
    this.announce = { text: '', sub: '', t: 0, dur: 0, color: '' };
    const winner = this.wins[0] >= ROUNDS_TO_WIN ? 0 : 1;
    const name = this.fighters[winner].name;
    this.$('endTitle').textContent = `${name} WINS!`;
    this.$('endTitle').style.color = this.fighters[winner].def.body;
    this.$('endScore').textContent = `${this.wins[0]} — ${this.wins[1]}`;
    this.showOnly('end');
  }

  showAnnounce(text, sub, dur, color) {
    this.announce = { text, sub: sub || '', t: dur, dur, color: color || '#f8fafc' };
  }

  // --- Juice helpers ----------------------------------------------------------
  shake(mag, dur) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  spawnSparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 260;
      this.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.3 + Math.random() * 0.2, maxLife: 0.5, size: 2 + Math.random() * 3, color,
      });
    }
  }

  spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 50,
        life: 0.4, maxLife: 0.4, size: 2 + Math.random() * 2, color: 'rgba(180,160,220,0.7)',
      });
    }
  }

  addRing(x, y) {
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, size: 26, color: '#ffffff' });
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 0.8 });
  }

  // --- Loop -------------------------------------------------------------------
  loop(ts) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, this.lastTs ? (ts - this.lastTs) / 1000 : 0.016);
    this.lastTs = ts;
    this.time += dt;
    if (!this.frozen) this.update(dt);
    this.render();
    this.input.endFrame();
  }

  update(dt) {
    if (this.announce.t > 0) this.announce.t -= dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    else this.shakeMag = 0;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 46 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const c of this.combo) if (c.t > 0) c.t -= dt;

    if (this.state === 'title' || this.state === 'matchEnd' || this.state === 'paused') {
      // Idle scene behind the overlays: fighters stand at their spawns.
      for (const f of this.fighters) f.face(this.fighters[1 - f.index]);
      return;
    }

    if (this.state === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) {
        this.state = 'fight';
        this.hintT = HINT_TIME;
        this.showAnnounce('FIGHT!', '', 0.7, '#fde047');
        this.sound.fight();
      }
      return;
    }

    if (this.state === 'roundEnd') {
      this.roundEndT -= dt;
      for (const f of this.fighters) f.update(dt, { left: false, right: false, jump: false, block: false, punch: false, kick: false, fire: false }, this);
      if (this.roundEndT <= 0) {
        if (this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN) {
          this.endMatch();
        } else if (this.lastRoundDraw) {
          this.lastRoundDraw = false;
          this.startRound(); // DRAW replays the same round number
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    // fight
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    this.timer -= dt;
    if (this.hintT > 0) this.hintT -= dt;

    const [p1, p2] = this.fighters;
    p1.face(p2);
    p2.face(p1);

    const ctl1 = this.input.controls(P1_KEYS);
    let ctl2;
    if (p2.isCPU) {
      const ai = p2.aiThink(dt, p1, this.projectiles);
      ctl2 = { ...ai };
      if (!p2.aiNew) { ctl2.punch = false; ctl2.kick = false; ctl2.fire = false; ctl2.jump = false; }
      p2.aiNew = false;
      if (ctl2.jump) ctl2.jump = p2.onGround;
    } else {
      ctl2 = this.input.controls(P2_KEYS);
    }

    const spawn1 = p1.update(dt, ctl1, this);
    if (spawn1 === 'fire') spawnFireball(p1, this);
    const spawn2 = p2.update(dt, ctl2, this);
    if (spawn2 === 'fire') spawnFireball(p2, this);

    meleeHit(p1, p2, this);
    meleeHit(p2, p1, this);
    updateProjectiles(dt, this);
    separate(this.fighters);

    if (this.timer <= 0) {
      this.timer = 0;
      if (p1.hp === p2.hp) {
        this.lastRoundDraw = true;
        endRound(this, 'timeup', null);
      } else {
        endRound(this, 'timeup', p1.hp > p2.hp ? 0 : 1);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.setTransform(2, 0, 0, 2, 0, 0); // DPR 2
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (this.shakeT > 0) {
      ctx.translate((Math.random() - 0.5) * this.shakeMag, (Math.random() - 0.5) * this.shakeMag);
    }
    drawBackground(ctx, this.time);
    drawProjectiles(ctx, this.projectiles, this.time);
    for (const f of this.fighters) drawFighter(ctx, f, this.time);
    drawParticles(ctx, this.particles);
    drawFloaters(ctx, this.floaters);
    drawHUD(ctx, this, this.time);
    ctx.restore();
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);

window.__game = {
  Game: game,
  startMatch: (mode) => game.startMatch(mode),
  rematch: () => game.rematch(),
  toMenu: () => game.toMenu(),
};

// ?shot= staging (screenshots): deterministic scenes from the real rules.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(game, shot);
