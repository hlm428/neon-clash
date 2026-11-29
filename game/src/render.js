// NEON CLASH — render: background, fighter poses/drawing, HUD, particles,
// floaters. All procedural canvas drawing; no images, no external assets.
// A tiny seeded RNG keeps the skyline identical every load (stable screenshots).
import { GROUND_Y, H, W } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261129);
const STARS = Array.from({ length: 70 }, () => ({
  x: rng() * W, y: rng() * 210, r: 0.5 + rng() * 1.4, phase: rng() * Math.PI * 2, speed: 0.6 + rng() * 1.8,
}));
function makeBuildings(count, yBase, hMin, hMax, col) {
  const out = [];
  let x = -20;
  while (x < W + 20) {
    const w = 34 + rng() * 56;
    const h = hMin + rng() * (hMax - hMin);
    const wins = [];
    const cols = Math.floor(w / 16);
    const rows = Math.floor(h / 22);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rng() < 0.34) {
          wins.push({ x: 6 + c * 16, y: 10 + r * 22, warm: rng() < 0.72, on: rng() });
        }
      }
    }
    out.push({ x, y: yBase - h, w, h, wins, col });
    x += w + 4 + rng() * 14;
  }
  return out;
}
const FAR_BUILDINGS = makeBuildings(14, 452, 120, 260, '#1b1038');
const NEAR_BUILDINGS = makeBuildings(12, 452, 70, 170, '#120a24');
const CROWD = Array.from({ length: 42 }, (_, i) => ({
  x: 20 + (i / 41) * (W - 40) + (rng() - 0.5) * 14, h: 12 + rng() * 16, bob: rng() * Math.PI * 2,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, t) {
  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#150b2e');
  sky.addColorStop(0.42, '#2a1650');
  sky.addColorStop(0.72, '#160a26');
  sky.addColorStop(1, '#0d0618');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Twinkling stars (top 210px).
  for (const s of STARS) {
    const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#e6e9ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Glowing moon, top right.
  const moonX = 812, moonY = 96, moonR = 34;
  const mg = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 110);
  mg.addColorStop(0, 'rgba(255,244,196,0.55)');
  mg.addColorStop(0.4, 'rgba(255,244,196,0.14)');
  mg.addColorStop(1, 'rgba(255,244,196,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(moonX - 110, moonY - 110, 220, 220);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,200,130,0.5)';
  ctx.beginPath();
  ctx.arc(moonX - 11, moonY - 6, 6, 0, Math.PI * 2);
  ctx.arc(moonX + 9, moonY + 11, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Two slow sweeping spotlights.
  for (let i = 0; i < 2; i++) {
    const baseX = i === 0 ? 180 : 780;
    const sway = Math.sin(t * 0.22 + i * 2.4) * 150;
    const grad = ctx.createLinearGradient(baseX, 0, baseX + sway, 452);
    grad.addColorStop(0, 'rgba(150,120,255,0.10)');
    grad.addColorStop(1, 'rgba(150,120,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - 14, 0);
    ctx.lineTo(baseX + 14, 0);
    ctx.lineTo(baseX + sway + 90, 452);
    ctx.lineTo(baseX + sway - 90, 452);
    ctx.closePath();
    ctx.fill();
  }

  // Buildings, far then near, with flickering lit windows.
  for (const layer of [FAR_BUILDINGS, NEAR_BUILDINGS]) {
    for (const b of layer) {
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      for (const win of b.wins) {
        const flick = 0.55 + 0.45 * Math.sin(t * 1.7 + win.on * 12);
        ctx.globalAlpha = 0.35 + 0.6 * flick;
        ctx.fillStyle = win.warm ? '#ffd166' : '#9be7ff';
        ctx.fillRect(b.x + win.x, b.y + win.y, 7, 10);
      }
      ctx.globalAlpha = 1;
    }
  }

  // Neon sign, top-left.
  ctx.save();
  ctx.translate(96, 128);
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2;
  roundRect(ctx, -58, -34, 116, 68, 10);
  ctx.stroke();
  ctx.shadowColor = '#22d3ee';
  ctx.fillStyle = '#f5f3ff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEON', 0, -2);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('CLASH', 0, 24);
  ctx.restore();

  // Crowd silhouettes behind the rooftop edge.
  ctx.fillStyle = '#0a0616';
  for (const c of CROWD) {
    const bob = Math.sin(t * 1.4 + c.bob) * 2;
    ctx.beginPath();
    ctx.arc(c.x, 452 - c.h + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(c.x - 6, 452 - c.h + 4 + bob, 12, c.h);
  }

  // Rooftop floor with faint perspective lines.
  const floor = ctx.createLinearGradient(0, 452, 0, H);
  floor.addColorStop(0, '#241a3d');
  floor.addColorStop(1, '#0d0716');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 452, W, H - 452);
  ctx.strokeStyle = 'rgba(139,92,246,0.16)';
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(480 + i * 60, 452);
    ctx.lineTo(480 + i * 170, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 486);
  ctx.lineTo(W, 486);
  ctx.stroke();

  // Glowing ground line: cyan left half, orange right half.
  ctx.save();
  ctx.shadowBlur = 12;
  ctx.lineWidth = 3;
  ctx.shadowColor = '#22d3ee';
  ctx.strokeStyle = '#22d3ee';
  ctx.beginPath();
  ctx.moveTo(0, 452);
  ctx.lineTo(480, 452);
  ctx.stroke();
  ctx.shadowColor = '#fb923c';
  ctx.strokeStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(480, 452);
  ctx.lineTo(W, 452);
  ctx.stroke();
  ctx.restore();
}

// --- Fighter drawing -------------------------------------------------------
// Procedural stick figure: torso, jointed limbs, round head with hair,
// headband with two waving tails, one visible eye. Poses by state.
export function drawFighter(ctx, f, t) {
  const d = f.def;
  const x = f.x;
  const y = f.y;
  const dir = f.facing;
  ctx.save();
  ctx.translate(x, y);
  if (f.state === 'ko') {
    // Rotate to lying on the ground.
    ctx.rotate(-dir * f.koAngle * 0.94);
    ctx.translate(0, -6);
  }
  ctx.scale(dir, 1);
  const bob = f.state === 'idle' ? Math.sin(t * 2.4 + f.index * 2) * 1.6 : 0;
  const flash = f.state === 'hit' ? 0.65 : 1;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Shadow (drawn in world space, so undo the translate trick).
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 6, 34, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  if (f.state === 'ko') {
    ctx.rotate(-dir * f.koAngle * 0.94);
    ctx.translate(0, -6);
  }
  ctx.scale(dir, 1);
  ctx.globalAlpha = flash;

  const hipY = -62 + bob * 0.4;
  const shoulderY = -104 + bob;
  const headY = -128 + bob;

  // Legs.
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  const kickExt = f.state === 'attack' && f.attack === 'kick'
    ? Math.sin(Math.min(1, f.attackT / 0.12) * Math.PI) * 46 : 0;
  const crouch = f.state === 'block' ? 8 : 0;
  ctx.strokeStyle = d.pants;
  ctx.lineWidth = 9;
  // Back leg.
  ctx.beginPath();
  ctx.moveTo(0, hipY + crouch);
  ctx.lineTo(-14 - legSwing * 0.6, -34 + crouch);
  ctx.lineTo(-20 - legSwing, 0);
  ctx.stroke();
  // Front leg (extends on kick).
  ctx.beginPath();
  ctx.moveTo(0, hipY + crouch);
  ctx.lineTo(12 + legSwing * 0.6 + kickExt * 0.4, -34 + crouch);
  ctx.lineTo(18 + legSwing + kickExt, kickExt > 4 ? -34 : 0);
  ctx.stroke();

  // Torso.
  ctx.strokeStyle = d.body;
  ctx.lineWidth = 13;
  ctx.shadowColor = d.glow;
  ctx.shadowBlur = f.state === 'attack' && f.attack === 'fire' ? 16 : 6;
  ctx.beginPath();
  ctx.moveTo(0, hipY + crouch);
  ctx.lineTo(f.state === 'hit' ? -8 : 2, shoulderY + crouch);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Arms.
  const punchExt = f.state === 'attack' && f.attack === 'punch'
    ? Math.sin(Math.min(1, f.attackT / 0.09) * Math.PI) * 44 : 0;
  const castGlow = f.state === 'attack' && f.attack === 'fire';
  ctx.strokeStyle = d.body;
  ctx.lineWidth = 8;
  // Back arm (guard).
  ctx.beginPath();
  ctx.moveTo(2, shoulderY + crouch);
  ctx.lineTo(-12, shoulderY + 16 + crouch);
  ctx.lineTo(-4, shoulderY + 26 + crouch);
  ctx.stroke();
  // Front arm: punch extends, block raises both, fire charges.
  ctx.beginPath();
  ctx.moveTo(2, shoulderY + crouch);
  if (f.state === 'block') {
    ctx.lineTo(16, shoulderY - 6 + crouch);
    ctx.lineTo(26, shoulderY - 18 + crouch);
  } else if (castGlow) {
    ctx.lineTo(20, shoulderY + 6 + crouch);
    ctx.lineTo(34, shoulderY + 2 + crouch);
  } else {
    ctx.lineTo(14 + punchExt * 0.5, shoulderY + 12 + crouch);
    ctx.lineTo(22 + punchExt, shoulderY + 8 + crouch);
  }
  ctx.stroke();

  // Gloves.
  ctx.fillStyle = d.glove;
  ctx.shadowColor = d.glow;
  ctx.shadowBlur = castGlow ? 18 : 4;
  // Back glove.
  ctx.beginPath();
  ctx.arc(-4, shoulderY + 26 + crouch, 7, 0, Math.PI * 2);
  ctx.fill();
  // Front glove (charged glow while casting a fireball).
  const fx = f.state === 'block' ? 26 : castGlow ? 34 : 22 + punchExt;
  const fy = f.state === 'block' ? shoulderY - 18 + crouch : castGlow ? shoulderY + 2 + crouch : shoulderY + 8 + crouch;
  ctx.beginPath();
  ctx.arc(fx, fy, castGlow ? 10 : 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Head.
  ctx.fillStyle = '#ffe0c2';
  ctx.beginPath();
  ctx.arc(4, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  if (d.hairStyle === 'spiky') {
    ctx.moveTo(-11, headY - 6);
    ctx.lineTo(-16, headY - 22);
    ctx.lineTo(-6, headY - 14);
    ctx.lineTo(-2, headY - 26);
    ctx.lineTo(4, headY - 15);
    ctx.lineTo(12, headY - 24);
    ctx.lineTo(14, headY - 10);
    ctx.lineTo(18, headY - 4);
    ctx.lineTo(8, headY - 2);
    ctx.closePath();
  } else {
    ctx.arc(2, headY - 4, 15, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(16, headY + 2);
    ctx.lineTo(-10, headY + 2);
    ctx.closePath();
  }
  ctx.fill();
  // Headband + two waving tails.
  ctx.strokeStyle = d.headband;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-11, headY - 8);
  ctx.quadraticCurveTo(4, headY - 14, 18, headY - 8);
  ctx.stroke();
  const wave = Math.sin(t * 5 + f.index * 3) * 4;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, headY - 6);
  ctx.quadraticCurveTo(-24, headY - 2 + wave, -30, headY + 8 + wave);
  ctx.moveTo(-10, headY - 4);
  ctx.quadraticCurveTo(-22, headY + 8 - wave, -26, headY + 18 - wave);
  ctx.stroke();
  // One visible eye.
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(11, headY - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Win pose: raised front arm is drawn by the caller via state; add a fist pump.
  if (f.state === 'win') {
    ctx.strokeStyle = d.body;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(2, shoulderY);
    ctx.lineTo(18, shoulderY - 34);
    ctx.stroke();
    ctx.fillStyle = d.glove;
    ctx.beginPath();
    ctx.arc(19, shoulderY - 38, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- Projectiles / particles / floaters ------------------------------------
export function drawProjectiles(ctx, projectiles, t) {
  for (const p of projectiles) {
    // Trail.
    for (let i = 0; i < p.trail.length; i++) {
      const tp = p.trail[i];
      const a = (i / p.trail.length) * 0.35;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, p.r * (0.4 + 0.6 * (i / p.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 22;
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 1.6);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, floaters) {
  ctx.textAlign = 'center';
  for (const fl of floaters) {
    const a = Math.max(0, Math.min(1, fl.life / 0.5));
    ctx.globalAlpha = a;
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = fl.color;
    ctx.shadowColor = fl.color;
    ctx.shadowBlur = 8;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

// --- HUD --------------------------------------------------------------------
function healthBar(ctx, x, y, w, h, frac, ghostFrac, color, alignRight) {
  ctx.save();
  ctx.fillStyle = '#0b0714';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  // Ghost (delayed) damage, red.
  const gw = w * ghostFrac;
  ctx.fillStyle = '#dc2626';
  if (alignRight) roundRect(ctx, x + w - gw, y + 2, gw, h - 4, 4);
  else roundRect(ctx, x, y + 2, gw, h - 4, 4);
  ctx.fill();
  // Live HP.
  const hw = w * frac;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#f8fafc');
  ctx.fillStyle = grad;
  if (alignRight) roundRect(ctx, x + w - hw, y + 2, hw, h - 4, 4);
  else roundRect(ctx, x, y + 2, hw, h - 4, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
  ctx.restore();
}

export function drawHUD(ctx, game, t) {
  const [p1, p2] = game.fighters;
  // Labels.
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('P1 · VOLT', 26, 34);
  ctx.textAlign = 'right';
  ctx.fillText('EMBER · P2', W - 26, 34);

  // Health bars 400x22.
  healthBar(ctx, 24, 42, 400, 22, p1.hp / 100, p1.ghostHp / 100, '#22d3ee', false);
  healthBar(ctx, W - 24 - 400, 42, 400, 22, p2.hp / 100, p2.ghostHp / 100, '#fb923c', true);

  // Round pips under each bar.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < game.wins[0] ? '#22d3ee' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(40 + i * 24, 78, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < game.wins[1] ? '#fb923c' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(W - 40 - i * 24, 78, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer circle, centre (red under 10s).
  const cx = W / 2, cy = 56;
  ctx.save();
  ctx.fillStyle = '#0b0714';
  ctx.strokeStyle = game.timer <= 10 && game.state === 'fight' ? '#ef4444' : '#a78bfa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = game.timer <= 10 && game.state === 'fight' ? '#fca5a5' : '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(Math.max(0, game.timer))), cx, cy + 1);
  ctx.restore();

  // Meter bars 400x8 under each health bar + MEGA READY label.
  const meterY = 90;
  for (const [f, x, color, alignRight] of [[p1, 24, '#22d3ee', false], [p2, W - 24 - 400, '#fb923c', true]]) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, meterY, 400, 8, 4);
    ctx.fill();
    const mw = 400 * (f.meter / 100);
    ctx.fillStyle = f.meter >= 100 ? '#ffe14d' : color;
    if (mw > 0) {
      if (alignRight) roundRect(ctx, x + 400 - mw, meterY, mw, 8, 4);
      else roundRect(ctx, x, meterY, mw, 8, 4);
      ctx.fill();
    }
    if (f.meter >= 100) {
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillStyle = '#ffe14d';
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText('MEGA READY!', alignRight ? x + 400 : x, meterY + 22);
    }
  }

  // Combo text under the meters.
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  const c0 = game.combo[0];
  if (c0.count >= 2 && c0.t > 0) {
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(`COMBO x${c0.count}`, 26, 130);
  }
  ctx.textAlign = 'right';
  const c1 = game.combo[1];
  if (c1.count >= 2 && c1.t > 0) {
    ctx.fillStyle = '#fb923c';
    ctx.fillText(`COMBO x${c1.count}`, W - 26, 130);
  }

  // Controls hint, first 6s of each fight.
  if (game.state === 'fight' && game.hintT > 0) {
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · R fireball', 24, 528);
    ctx.textAlign = 'right';
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , punch · . kick · / fireball', 880, 528);
  }

  // Centre announce (scale-in, fade-out).
  const an = game.announce;
  if (an.text && an.t > 0) {
    const age = an.dur - an.t;
    const scale = age < 0.15 ? 0.6 + (age / 0.15) * 0.4 : 1;
    const alpha = an.t < 0.3 ? an.t / 0.3 : 1;
    ctx.save();
    ctx.translate(W / 2, 250);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.shadowColor = an.color || '#a78bfa';
    ctx.shadowBlur = 26;
    ctx.fillStyle = an.color || '#f8fafc';
    ctx.fillText(an.text, 0, 0);
    if (an.sub) {
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(an.sub, 0, 36);
    }
    ctx.restore();
  }
}
