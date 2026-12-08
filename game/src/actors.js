// The moving pieces: players (with their shadows, numbers and dive poses) and the
// ball (with its shadow and speed trail). No state lives here; everything is read
// from the match the model steps.

import { TEAMS } from './teams.js';
import { FIELD } from './field.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

const KEEPER_TINT = { home: '#ffe0b0', away: '#bcd2f2' };

export function drawShadows(ctx, match) {
  ctx.save();
  for (const p of match.players) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 7, p.r * 0.95, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const loft = ballLoft(match.ball);
  ctx.fillStyle = `rgba(0,0,0,${0.32 - loft * 0.12})`;
  ctx.beginPath();
  ctx.ellipse(match.ball.x + 2, match.ball.y + 5 + loft * 9, 9 - loft * 1.5, 6 - loft * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 0 to 1: how high a struck ball is drawn, so a hard shot reads as lifting. */
export function ballLoft(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  return Math.max(0, Math.min(1, (speed - 380) / 520));
}

export function drawPlayers(ctx, match) {
  for (const p of match.players) {
    if (p.y > FIELD.bottom + 40) continue;
    drawPlayer(ctx, p);
  }
}

function drawPlayer(ctx, p) {
  const team = TEAMS[p.team];
  const keeper = p.role === 'gk';
  const base = keeper ? KEEPER_TINT[p.team] : team.color;
  const dark = team.dark;

  ctx.save();
  ctx.translate(p.x, p.y);

  // A keeper going full stretch gets arms, gloves and a body stretched along the
  // dive; everyone else is seen from above: boots, shoulders, arms and a head.
  const diving = p.dive > 0.02;
  if (diving) {
    drawDive(ctx, p, base, dark);
  } else {
    const moving = Math.hypot(p.vx, p.vy) > 25;
    const facing = moving ? Math.atan2(p.vy, p.vx) : (team.attack === 1 ? 0 : Math.PI);
    ctx.save();
    ctx.rotate(facing);

    // Boots, stepping as they run.
    const gait = moving ? Math.sin((p.x + p.y) * 0.22) * 3.5 : 0;
    ctx.fillStyle = 'rgba(12,20,26,0.92)';
    for (const [bx, by] of [[-p.r * 0.95 + gait, -p.r * 0.45], [-p.r * 0.95 - gait, p.r * 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(bx, by, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shoulders: an oval wider across than front to back.
    const grad = ctx.createRadialGradient(-p.r * 0.2, -p.r * 0.3, 1, 0, 0, p.r * 1.15);
    grad.addColorStop(0, lighten(base, 0.34));
    grad.addColorStop(0.58, base);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 0.7, p.r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,14,20,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Arms, out from the shoulders; keepers wear gloves on the ends.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = base;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.r * 0.15, side * p.r * 0.8);
      ctx.lineTo(p.r * 0.5, side * p.r * 1.3);
      ctx.stroke();
      ctx.fillStyle = keeper ? '#fff4d6' : '#e8c49a';
      ctx.beginPath();
      ctx.arc(p.r * 0.5, side * p.r * 1.3, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head and hair.
    ctx.fillStyle = '#e8c49a';
    ctx.beginPath();
    ctx.arc(p.r * 0.92, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(9,18,26,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(22,28,32,0.9)';
    ctx.beginPath();
    ctx.arc(p.r * 0.82, 0, 5, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();

    if (p.pose === 'kick') {
      // The striking leg swung through the ball, with a pale arc of the swing.
      ctx.strokeStyle = '#e8c49a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.r * 0.55, p.r * 0.34);
      ctx.lineTo(p.r * 1.32, p.r * 0.12);
      ctx.stroke();
      ctx.fillStyle = 'rgba(12,20,26,0.95)';
      ctx.beginPath();
      ctx.ellipse(p.r * 1.5, p.r * 0.08, 5.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,214,0.4)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.r * 0.4, p.r * 0.2, p.r * 1.15, -1.0, 0.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (p.pose === 'celebrate') {
    ctx.strokeStyle = 'rgba(255,244,214,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (p.controlled) {
    // Selection ring and a small chevron above the shoulder.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe9b6';
    ctx.beginPath();
    ctx.moveTo(0, -p.r - 13);
    ctx.lineTo(-5, -p.r - 21);
    ctx.lineTo(5, -p.r - 21);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawBall(ctx, match) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const loft = ballLoft(ball);
  const r = ball.r * (1 + loft * 0.22);
  const lift = loft * 5;

  // Trail: tapering ghosts behind a fast ball.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const k = (i + 1) / ball.trail.length;
    ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.42 * k * (t.v ?? 0.6)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, ball.r * (0.4 + 0.62 * k), 0, Math.PI * 2);
    ctx.fill();
  }

  // A soft halo so the ball stays the first thing the eye finds, even shrunk.
  const halo = ctx.createRadialGradient(ball.x, ball.y - lift, r * 0.6, ball.x, ball.y - lift, r * 3);
  halo.addColorStop(0, 'rgba(255,255,240,0.34)');
  halo.addColorStop(0.55, 'rgba(255,255,240,0.12)');
  halo.addColorStop(1, 'rgba(255,255,240,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r * 3, 0, Math.PI * 2);
  ctx.fill();

  // Its shadow, dropped a little further as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3 + lift * 0.6, r * 1.05, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(ball.x, ball.y - lift);
  const grad = ctx.createRadialGradient(-3, -4, 1, 0, 0, r + 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#f7f7f2');
  grad.addColorStop(1, '#c9ccc2');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25,35,30,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Seams: two short arcs that rotate with the ball's travel.
  ctx.rotate((ball.x + ball.y) * 0.02);
  ctx.strokeStyle = 'rgba(40,52,46,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, -0.9, 1.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, Math.PI * 0.7, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();

  if (speed > 620) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#fff8dc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDive(ctx, p, base, dark) {
  const ang = p.diveAngle ?? 0;
  const stretch = Math.min(1, p.dive);
  ctx.save();
  ctx.rotate(ang);

  // Trailing boot and leg.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-p.r * 0.55, p.r * 0.34);
  ctx.lineTo(-p.r * (1.2 + 0.3 * stretch), p.r * 0.82);
  ctx.moveTo(-p.r * 0.55, -p.r * 0.2);
  ctx.lineTo(-p.r * (1.05 + 0.2 * stretch), -p.r * 0.62);
  ctx.stroke();

  // Torso: an ellipse along the dive, lit from above.
  const grad = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, 1, 0, 0, p.r * 1.35);
  grad.addColorStop(0, lighten(base, 0.34));
  grad.addColorStop(0.6, base);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.r * (1.12 + 0.35 * stretch), p.r * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,14,20,0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Shirt stripe, so the torso has a front and a back.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-p.r * 0.5, 0);
  ctx.lineTo(p.r * 0.55, 0);
  ctx.stroke();

  // Arms reaching, gloves on the end.
  ctx.lineCap = 'round';
  ctx.strokeStyle = base;
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(p.r * 0.6, -p.r * 0.2);
  ctx.lineTo(p.r * 1.7, -p.r * 0.7);
  ctx.moveTo(p.r * 0.6, p.r * 0.22);
  ctx.lineTo(p.r * 1.62, p.r * 0.26);
  ctx.stroke();

  ctx.fillStyle = '#fff4d6';
  for (const [gx, gy] of [[p.r * 1.84, -p.r * 0.76], [p.r * 1.74, p.r * 0.28]]) {
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(9,18,26,0.65)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // Head at the leading shoulder, so the shape reads as a person, not a pill.
  ctx.fillStyle = '#e8c49a';
  ctx.beginPath();
  ctx.arc(p.r * 0.8, -p.r * 0.52, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(9,18,26,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** The referee in black, a stride off the play, with a pale collar. */
export function drawReferee(ctx, match) {
  const r = match.ref;
  if (!r) return;
  const moving = Math.hypot(r.vx, r.vy) > 20;
  const facing = moving ? Math.atan2(r.vy, r.vx) : Math.PI / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(r.x + 3, r.y + 7, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(r.x, r.y);
  ctx.rotate(facing);

  const gait = moving ? Math.sin((r.x + r.y) * 0.22) * 3.5 : 0;
  ctx.fillStyle = 'rgba(10,16,22,0.95)';
  for (const [bx, by] of [[-14 + gait, -6], [-14 - gait, 6]]) {
    ctx.beginPath();
    ctx.ellipse(bx, by, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const grad = ctx.createRadialGradient(-3, -4, 1, 0, 0, 16);
  grad.addColorStop(0, '#3a424b');
  grad.addColorStop(0.55, '#1a2027');
  grad.addColorStop(1, '#0a0f14');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.5, 14.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(238,246,238,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Collar and a hint of the whistle arm.
  ctx.strokeStyle = 'rgba(238,246,238,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(7, -4);
  ctx.lineTo(7, 4);
  ctx.stroke();

  ctx.fillStyle = '#e8c49a';
  ctx.beginPath();
  ctx.arc(13.8, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(9,18,26,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(22,28,32,0.92)';
  ctx.beginPath();
  ctx.arc(12.6, 0, 5, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();
  ctx.restore();
}

/** Mix a hex colour toward white; used for the lit side of a shirt. */function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}
