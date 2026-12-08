// Staged scenes for the three screenshots: ?shot=cover|goal|fulltime. Each one is
// the real match model with its clock, score and players set to a moment, so the
// capture is a genuine render of the same code the game runs.

import { createMatch, resetKickoff } from './match.js';
import { anchorFor, TEAMS } from './teams.js';

export function stageShot(name, seed = 7) {
  const match = createMatch(seed);

  if (name === 'goal') stageGoal(match);
  else if (name === 'fulltime') stageFullTime(match);
  else stageCover(match);

  match.shot = name;
  return match;
}

// A passing move down the right: the ball has just left the passer's boot, the
// winger is running onto it, and the aim line shows the pass being played.
function stageCover(match) {
  resetKickoff(match, 'home', true);
  match.elapsed = 68.4;
  match.score.home = 2;
  match.score.away = 1;
  match.mode = 'playing';
  match.commentary = { text: 'Harbour switch it right — Marsh is away down the flank', until: 99 };
  match.stats = { shots: 7, tackles: 5, saves: 3 };

  const ball = match.ball;
  ball.x = 744;
  ball.y = 272;
  ball.vx = 430;
  ball.vy = -118;
  ball.lastTouch = 'home';
  ball.trail = flightTrail(744, 272, 58, 34, 15);

  const passer = place(match, 'home', 4, 700, 320, 'kick');
  passer.stamina = 0.58;
  passer.vx = 160;
  passer.vy = -40;
  passer.controlled = true;
  match.controlledId = passer.id;

  const winger = place(match, 'home', 2, 944, 216, 'idle');
  winger.vx = 210;
  winger.vy = -18;
  winger.stamina = 0.34;

  place(match, 'home', 3, 690, 470, 'idle').vx = 130;
  place(match, 'home', 1, 452, 334, 'idle');
  place(match, 'home', 0, 118, 366, 'idle');
  place(match, 'away', 1, 1046, 330, 'idle').vx = -70;
  place(match, 'away', 2, 998, 472, 'idle').vx = -50;
  place(match, 'away', 3, 996, 246, 'idle').vx = -110;
  place(match, 'away', 4, 786, 372, 'idle').vx = -120;
  place(match, 'away', 0, 1180, 356, 'idle');

  match.ref = { x: 892, y: 566, vx: -40, vy: 0 };
  match.aim = { x: winger.x + 26, y: winger.y + 4, inside: true };
}

// The ball in the net: a shot from distance has beaten the keeper, the crowd is
// up and the goal flash is on screen.
function stageGoal(match) {
  match.elapsed = 41.2;
  match.score.home = 1;
  match.score.away = 0;
  match.mode = 'playing';
  match.flash = { text: 'GOAL!', team: 'home', until: 42.6 };
  match.commentary = { text: 'GOAL! HARBOUR lead — a shot from distance', until: 99 };
  match.stats = { shots: 5, tackles: 3, saves: 2 };

  const ball = match.ball;
  ball.x = 1228;
  ball.y = 366;
  ball.vx = 70;
  ball.vy = 0;
  ball.lastTouch = 'home';
  ball.trail = flightTrail(1228, 366, 300, -14, 18);

  place(match, 'home', 4, 902, 338, 'celebrate');
  place(match, 'home', 3, 846, 292, 'celebrate');
  place(match, 'home', 1, 742, 462, 'idle').vx = 90;
  place(match, 'home', 2, 688, 288, 'idle');
  place(match, 'home', 0, 120, 366, 'idle');
  place(match, 'away', 1, 1034, 300, 'idle');
  place(match, 'away', 2, 1052, 444, 'idle');
  place(match, 'away', 3, 812, 408, 'idle');
  place(match, 'away', 4, 760, 282, 'idle');
  const keeper = place(match, 'away', 0, 1198, 432, 'dive');
  keeper.dive = 1;
  keeper.diveAngle = Math.PI - 0.42;

  match.ref = { x: 860, y: 520, vx: -30, vy: 0 };
  for (const p of match.players) p.controlled = false;
}

function stageFullTime(match) {
  match.elapsed = 90;
  match.score.home = 3;
  match.score.away = 2;
  match.mode = 'fulltime';
  match.stamp = 5400;
  match.commentary = { text: 'FULL TIME: HARBOUR 3 - 2 FOUNDRY', until: 999 };

  const spots = [
    ['home', 0, 128, 380], ['home', 1, 330, 290], ['home', 2, 388, 470],
    ['home', 3, 560, 330], ['home', 4, 612, 430],
    ['away', 0, 1182, 366], ['away', 1, 980, 392], ['away', 2, 1062, 268],
    ['away', 3, 720, 342], ['away', 4, 792, 470],
  ];
  for (const [team, index, x, y] of spots) place(match, team, index, x, y, 'idle');

  const ball = match.ball;
  ball.x = 646;
  ball.y = 392;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail = [];
  match.flash = null;
  match.ref = { x: 640, y: 512, vx: 0, vy: 0 };
  for (const p of match.players) p.controlled = false;
}

// Ghosts behind a ball that has travelled back along (dx, dy) from (x, y).
function flightTrail(x, y, dx, dy, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    out.push({
      x: x - dx * (1 - k),
      y: y - dy * (1 - k),
      v: 0.35 + 0.6 * k,
    });
  }
  return out;
}

function place(match, team, index, x, y, pose) {
  const p = match.players.find((pl) => pl.team === team && pl.index === index);
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.pose = pose ?? 'idle';
  p.slot = p.slot ?? anchorFor(team, { fx: 0.5, y });
  return p;
}
