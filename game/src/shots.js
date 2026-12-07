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

function stageCover(match) {
  resetKickoff(match, 'home', true);
  match.elapsed = 0;
  match.score.home = 0;
  match.score.away = 0;
  match.mode = 'playing';
  match.commentary = { text: 'Kick-off at the Harbour cage — a full house under the lights', until: 3 };
  // A touch of life: the two centre forwards lean in over the spot.
  for (const p of match.players) {
    if (p.role === 'fwd') {
      const dir = TEAMS[p.team].attack;
      p.x += dir * 10;
      p.y += p.slot.y < 375 ? -8 : 8;
      p.pose = 'idle';
    }
  }
}

function stageGoal(match) {
  match.elapsed = 37.2;
  match.score.home = 1;
  match.score.away = 0;
  match.mode = 'playing';
  match.commentary = { text: 'A shot from distance!', until: 99 };

  const ball = match.ball;
  ball.x = 1032;
  ball.y = 348;
  ball.vx = 690;
  ball.vy = -18;
  ball.lastTouch = 'home';
  ball.trail = [];
  for (let i = 0; i < 16; i++) {
    const k = i / 15;
    ball.trail.push({
      x: 1032 - (1 - k) * 210,
      y: 348 + (1 - k) * 42,
      v: 0.45 + 0.55 * k,
    });
  }

  place(match, 'home', 4, 930, 366, 'kick');
  place(match, 'home', 3, 872, 286, 'idle');
  place(match, 'home', 1, 760, 470, 'idle');
  place(match, 'home', 2, 690, 300, 'idle');
  place(match, 'away', 1, 1064, 300, 'idle');
  place(match, 'away', 2, 1076, 442, 'idle');
  place(match, 'away', 3, 812, 410, 'idle');
  place(match, 'away', 4, 750, 292, 'idle');
  const keeper = place(match, 'away', 0, 1176, 356, 'dive');
  keeper.dive = 1;
  keeper.diveAngle = Math.PI - 0.10;
  keeper.vx = -90;
  keeper.vy = 46;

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
  for (const p of match.players) p.controlled = false;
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
