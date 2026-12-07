// Formations, pressing and keeper behaviour. Each side fields five: a keeper, two
// defenders and two forwards. The shape slides with the ball, one player always
// closes it down, a second covers, and the back pair picks up the nearest opponent.

import { FIELD, MOUTH } from './field.js';

export const TEAMS = {
  home: { key: 'home', name: 'HARBOUR', short: 'HAR', color: '#f4a63a', dark: '#b9741f', attack: 1 },
  away: { key: 'away', name: 'FOUNDRY', short: 'FOU', color: '#2f5aa8', dark: '#1d3566', attack: -1 },
};

// fx runs from the side's own goal line (0) to the opponent's (1); y is absolute.
export const FORMATION = [
  { role: 'gk', fx: 0.035, y: 375 },
  { role: 'def', fx: 0.25, y: 252 },
  { role: 'def', fx: 0.25, y: 498 },
  { role: 'fwd', fx: 0.54, y: 306 },
  { role: 'fwd', fx: 0.62, y: 446 },
];

const WIDTH = FIELD.right - FIELD.left;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function anchorFor(teamKey, slot) {
  const team = TEAMS[teamKey];
  const x = team.attack === 1
    ? FIELD.left + slot.fx * WIDTH
    : FIELD.right - slot.fx * WIDTH;
  return { x, y: slot.y };
}

export function nearestToBall(match, teamKey, includeKeeper = true) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== teamKey) continue;
    if (!includeKeeper && p.role === 'gk') continue;
    const d = (p.x - match.ball.x) ** 2 + (p.y - match.ball.y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Who has the ball: the nearest player inside a control radius, else null. */
export function carrierOf(match) {
  let best = null;
  let bestD = 30;
  for (const p of match.players) {
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * Turn the match state into a desired velocity for every player the human does not
 * control. Called once per fixed step; match.js integrates the velocities.
 */
export function driveAI(match, dt) {
  const ball = match.ball;
  const carrier = carrierOf(match);

  for (const teamKey of ['home', 'away']) {
    const mates = match.players.filter((p) => p.team === teamKey);
    const controlled = mates.find((p) => p.controlled);
    const keeper = mates.find((p) => p.role === 'gk');
    const chaser = nearestToBall(match, teamKey, false);
    const others = mates
      .filter((p) => p !== chaser && p.role !== 'gk')
      .sort((a, b) => dist2(a, ball) - dist2(b, ball));
    const cover = others[0];
    const team = TEAMS[teamKey];

    for (const p of mates) {
      if (p.controlled) continue;
      p.sprinting = false;

      if (p.role === 'gk') {
        steerKeeper(match, p, dt);
        continue;
      }

      const home = anchorFor(teamKey, p.slot);
      const push = (ball.x - 640) * 0.30;
      const driftY = (ball.y - 375) * 0.22;
      let tx = home.x + push;
      let ty = home.y + driftY;
      let speed = 196;

      // Chaser closes the ball down; the covering player sits goal-side of it.
      if (p === chaser) {
        const lead = 0.12;
        tx = ball.x + ball.vx * lead;
        ty = ball.y + ball.vy * lead;
        speed = 214;
      } else if (p === cover) {
        const ownGoalX = team.attack === 1 ? FIELD.left : FIELD.right;
        tx = ball.x + (ownGoalX - ball.x) * 0.18;
        ty = ball.y + (375 - ball.y) * 0.15;
        speed = 206;
      } else {
        // Hold width and pick up the nearest opponent when defending.
        const opponent = nearestOpponent(match, p);
        const defending = (team.attack === 1 && ball.x < 640) || (team.attack === -1 && ball.x > 640);
        if (defending && opponent) {
          tx = opponent.x + (team.attack === 1 ? 26 : -26);
          ty = opponent.y;
        }
      }

      if (p === controlled) continue;
      const dst = Math.hypot(tx - p.x, ty - p.y);
      if (dst < 6) { p.desiredVX = 0; p.desiredVY = 0; continue; }
      const k = Math.min(1, dst / 46);
      p.desiredVX = ((tx - p.x) / dst) * speed * k;
      p.desiredVY = ((ty - p.y) / dst) * speed * k;
    }

    if (keeper) keepGoalSide(keeper, carrier, teamKey);
  }
}

function nearestOpponent(match, p) {
  let best = null;
  let bestD = Infinity;
  for (const o of match.players) {
    if (o.team === p.team) continue;
    const d = dist2(o, p);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

function steerKeeper(match, p, dt) {
  const ball = match.ball;
  const team = TEAMS[p.team];
  const lineX = team.attack === 1 ? FIELD.left + 22 : FIELD.right - 22;
  const mouthMid = (MOUTH.top + MOUTH.bottom) / 2;
  const ownThird = team.attack === 1 ? ball.x < FIELD.left + 300 : ball.x > FIELD.right - 300;
  const threat = ownThird && Math.abs(ball.y - mouthMid) < 150;

  let tx = lineX;
  let ty = clamp(ball.y * 0.72 + mouthMid * 0.28, MOUTH.top - 12, MOUTH.bottom + 12);
  let speed = 158;

  if (threat) {
    // Narrow the angle, then rush the ball if it is close and slow.
    const towardBall = (ball.x - p.x) * (team.attack === 1 ? 1 : -1);
    if (towardBall > 0 && towardBall < 105) {
      tx = ball.x + (team.attack === 1 ? -18 : 18);
      ty = ball.y;
      speed = 208;
    }
    p.sprinting = true;
  }

  const dst = Math.hypot(tx - p.x, ty - p.y);
  if (dst < 4) { p.desiredVX = 0; p.desiredVY = 0; return; }
  p.desiredVX = ((tx - p.x) / dst) * speed;
  p.desiredVY = ((ty - p.y) / dst) * speed;
}

/** Keepers pivot to cover the near post between the ball and the goal. */
export function keepGoalSide(keeper, carrier, teamKey) {
  if (!carrier || carrier.team === teamKey) { keeper.pose = 'idle'; return; }
  const nearPost = carrier.y < 375 ? MOUTH.top + 18 : MOUTH.bottom - 18;
  keeper.cover = nearPost;
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}
