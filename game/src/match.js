// The match model: the five-a-side field, both squads, the ball, tackling, goals,
// the running clock and full time. One fixed step of simulate() is 1/120 s, so the
// ball's flight is the same wherever it is played.

import { makeRng } from './rng.js';
import { FIELD, MOUTH, CENTRE, MATCH_SECONDS, CLOCK_SCALE } from './field.js';
import { TEAMS, FORMATION, anchorFor, driveAI, nearestToBall, carrierOf } from './teams.js';

export { FIELD, MOUTH, MATCH_SECONDS, CLOCK_SCALE };
const PLAYER_R = 15;
const BALL_R = 10;

export function createMatch(seed = 7) {
  const match = {
    seed,
    rng: makeRng(seed),
    mode: 'playing',
    elapsed: 0,
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, r: BALL_R, trail: [], lastTouch: null, ignoreId: null, ignoreT: 0 },
    ref: { x: 500, y: 470, vx: 0, vy: 0 },
    commentary: { text: 'Kick-off at the Harbour cage', until: 3 },
    flash: null,
    pause: 0,
    tackle: 0,
    kickCool: 0,
    saveCool: 0,
    shotTimer: 0,
    stats: { shots: 0, tackles: 0, saves: 0 },
    input: { up: false, down: false, left: false, right: false, sprint: false },
    controlledId: null,
  };
  resetKickoff(match, 'home', true);
  return match;
}

/** Back to the centre spot; `side` takes the restart. */
export function resetKickoff(match, side = 'home', initial = false) {
  const ball = match.ball;
  ball.x = CENTRE.x;
  ball.y = CENTRE.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail.length = 0;
  ball.lastTouch = null;
  ball.ignoreId = null;
  ball.ignoreT = 0;

  match.players = [];
  let id = 0;
  for (const teamKey of ['home', 'away']) {
    FORMATION.forEach((slot, index) => {
      const spot = anchorFor(teamKey, slot);
      // The restarting side stands a step closer to the ball.
      const toward = teamKey === side ? 12 : 0;
      const p = {
        id: id++,
        team: teamKey,
        role: slot.role,
        slot,
        index,
        x: spot.x + (TEAMS[teamKey].attack === 1 ? toward : -toward),
        y: spot.y + (slot.role === 'fwd' ? (slot.y < 375 ? -6 : 6) : 0),
        vx: 0,
        vy: 0,
        r: PLAYER_R,
        stamina: 1,
        controlled: false,
        sprinting: false,
        desiredVX: 0,
        desiredVY: 0,
        pose: 'idle',
        dive: 0,
        shotCool: 0,
        number: index === 0 ? 1 : index + 1,
      };
      match.players.push(p);
    });
  }
  match.controlledId = pickControlled(match).id;
  match.mode = 'playing';
  match.pause = 0;
  if (!initial) {
    match.commentary = { text: `${TEAMS[side].name} restart from the centre`, until: match.elapsed + 3 };
  }
}

export function controlledPlayer(match) {
  return match.players.find((p) => p.id === match.controlledId) ?? null;
}

function pickControlled(match) {
  const homeOutfield = match.players.filter((p) => p.team === 'home' && p.role !== 'gk');
  let best = homeOutfield[0];
  let bestD = Infinity;
  for (const p of homeOutfield) {
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  for (const p of match.players) p.controlled = p === best;
  return best;
}

export function matchClock(match) {
  const total = Math.min(MATCH_SECONDS * 60, Math.floor(match.elapsed * CLOCK_SCALE));
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return {
    total,
    mm,
    ss,
    text: `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`,
    progress: Math.min(1, match.elapsed / MATCH_SECONDS),
  };
}

export function say(match, text, seconds = 2.6) {
  match.commentary = { text, until: match.elapsed + seconds };
}

/** The human's kick: aim at a point, power by how far away it is. */
export function kickBall(match, player, aimX, aimY) {
  const ball = match.ball;
  if (!player || match.mode !== 'playing' || match.pause > 0) return false;
  if (match.kickCool > 0) return false;  const reach = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (reach > 62) return false;
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const dist = Math.min(560, Math.hypot(aimX - player.x, aimY - player.y));
  const power = 360 + (dist / 560) * 520;
  ball.vx = (dx / len) * power + player.vx * 0.35;
  ball.vy = (dy / len) * power + player.vy * 0.35;
  ball.lastTouch = player.team;
  ball.ignoreId = player.id;
  ball.ignoreT = 0.26;
  player.pose = 'kick';
  player.kickT = 0.22;
  match.kickCool = 0.3;
  awardStamina(player, 0.04);
  match.stats.shots += power > 520 ? 1 : 0;
  if (power > 700) {
    const forward = (aimX - player.x) * TEAMS[player.team].attack > 0;
    say(match, forward ? 'A shot from distance!' : 'Cleared up the pitch!', 2.2);
  } else if (power < 420) {
    say(match, `${TEAMS[player.team].name} keep it simple`, 1.8);
  }
  return true;
}

/** Space: lunge at the ball. Wins it if an opponent is within a stride. */
export function tackleBall(match, player) {
  if (!player || match.mode !== 'playing') return;
  if (match.tackle > 0) return;
  const ball = match.ball;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (d > 74) return;
  if (match.kickCool > 0) return;
  match.tackle = 0.45;
  player.pose = 'tackle';
  player.kickT = 0.25;
  const carrier = carrierOf(match);
  const wins = carrier && carrier.team !== player.team;
  if (wins) {
    const angle = Math.atan2(ball.y - carrier.y, ball.x - carrier.x) + (match.rng() - 0.5) * 1.2;
    ball.vx = Math.cos(angle) * 430;
    ball.vy = Math.sin(angle) * 430;
    ball.lastTouch = player.team;
    ball.ignoreId = carrier.id;
    ball.ignoreT = 0.3;
    carrier.stumble = 0.5;
    match.stats.tackles += 1;
    say(match, `A crunching tackle from ${TEAMS[player.team].name}!`, 2.2);
  } else {
    ball.vx += (ball.x - player.x) * 6;
    ball.vy += (ball.y - player.y) * 6;
    ball.lastTouch = player.team;
  }
}

function awardStamina(player, amount) {
  player.stamina = Math.max(0, Math.min(1, player.stamina + amount));
}

export function stepMatch(match, dt) {
  if (match.mode !== 'playing') return;

  match.elapsed = Math.min(MATCH_SECONDS, match.elapsed + dt);
  if (match.elapsed >= MATCH_SECONDS) {
    match.mode = 'fulltime';
    match.ball.vx *= 0.2;
    match.ball.vy *= 0.2;
    say(match, 'FULL TIME at the Harbour cage', 999);
    return;
  }
  stepReferee(match, dt);

  match.tackle = Math.max(0, match.tackle - dt);
  match.kickCool = Math.max(0, match.kickCool - dt);
  match.saveCool = Math.max(0, match.saveCool - dt);
  match.shotTimer = Math.max(0, match.shotTimer - dt);

  if (match.pause > 0) {
    match.pause -= dt;
    dampPlayers(match, dt);
    // The ball rests in the net until the restart.
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.trail.length = 0;
    if (match.pause <= 0) resetKickoff(match, match.restartSide ?? 'home');
    return;
  }

  driveAI(match, dt);
  steerControlled(match, dt);
  aiShots(match);
  integratePlayers(match, dt);
  carryAndKick(match, dt);
  stepBall(match, dt);
  separatePlayers(match);
  updateControlled(match);

  if (match.flash && match.elapsed > match.flash.until) match.flash = null;
}

function steerControlled(match, dt) {
  const p = controlledPlayer(match);
  if (!p) return;
  const inp = match.input;
  let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  const sprinting = inp.sprint && p.stamina > 0.05 && len > 0;
  const base = sprinting ? 300 : 205;
  const speed = base * (0.88 + 0.12 * p.stamina);
  if (len > 0) {
    p.desiredVX = (dx / len) * speed;
    p.desiredVY = (dy / len) * speed;
    p.sprinting = sprinting;
    awardStamina(p, sprinting ? -0.26 * dt : 0.10 * dt);
  } else {
    p.desiredVX = 0;
    p.desiredVY = 0;
    p.sprinting = false;
    awardStamina(p, 0.16 * dt);
  }
}

function integratePlayers(match, dt) {
  for (const p of match.players) {
    if (p.shotCool > 0) p.shotCool -= dt;
    if (p.stumble > 0) {
      p.stumble -= dt;
      p.desiredVX *= 0.35;
      p.desiredVY *= 0.35;
    }
    const k = Math.min(1, dt * (p.team === 'home' && p.controlled ? 14 : 9));
    p.vx += (p.desiredVX - p.vx) * k;
    p.vy += (p.desiredVY - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(FIELD.left + p.r, Math.min(FIELD.right - p.r, p.x));
    p.y = Math.max(FIELD.top + p.r, Math.min(FIELD.bottom - p.r, p.y));
    if (p.kickT > 0) {
      p.kickT -= dt;
      if (p.kickT <= 0) p.pose = 'idle';
    }
    if (!p.sprinting) p.stamina = Math.min(1, p.stamina + 0.06 * dt);
  }
}

/** The referee keeps a stride off the play, always inside the cage. */
function stepReferee(match, dt) {
  const ref = match.ref;
  const ball = match.ball;
  const tx = Math.max(FIELD.left + 40, Math.min(FIELD.right - 40, ball.x - 90));
  const ty = Math.max(FIELD.top + 40, Math.min(FIELD.bottom - 40, ball.y + 85));
  const dx = tx - ref.x;
  const dy = ty - ref.y;
  const d = Math.hypot(dx, dy);
  if (d > 12) {
    ref.vx += ((dx / d) * 155 - ref.vx) * Math.min(1, dt * 5);
    ref.vy += ((dy / d) * 155 - ref.vy) * Math.min(1, dt * 5);
  } else {
    ref.vx *= 0.9;
    ref.vy *= 0.9;
  }
  ref.x += ref.vx * dt;
  ref.y += ref.vy * dt;
}

function dampPlayers(match, dt) {
  for (const p of match.players) {
    p.vx *= 0.9;
    p.vy *= 0.9;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kickT > 0) p.kickT -= dt;
  }
}

/**
 * The AI's shot: a forward who has the ball within range of the goal drives it at
 * the far corner. Without this the machine only ever knocked the ball around and
 * never threatened, which made the whole match feel like a passing drill.
 */
function aiShots(match) {
  const ball = match.ball;
  for (const p of match.players) {
    if (p.controlled || p.role === 'gk' || p.shotCool > 0) continue;
    if (Math.hypot(ball.x - p.x, ball.y - p.y) > 26) continue;
    const team = TEAMS[p.team];
    const goalX = team.attack === 1 ? FIELD.right - 6 : FIELD.left + 6;
    if (Math.abs(goalX - p.x) > 290) continue;

    const cornerY = 375 + (p.y < 375 ? 56 : -56);
    const dx = goalX - ball.x;
    const dy = cornerY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const power = 540 + match.rng() * 150;
    ball.vx = (dx / len) * power;
    ball.vy = (dy / len) * power;
    ball.lastTouch = p.team;
    ball.ignoreId = p.id;
    ball.ignoreT = 0.26;
    p.shotCool = 1.8 + match.rng() * 1.6;
    p.pose = 'kick';
    p.kickT = 0.2;
    match.stats.shots += 1;
  }
}

/** Dribble: the closest player in reach nudges the ball along; a fast ball bounces. */function carryAndKick(match, dt) {
  const ball = match.ball;
  let carrier = null;
  let bestD = Infinity;
  for (const p of match.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; carrier = p; }
  }
  if (!carrier) return;
  if (carrier.id === ball.ignoreId && ball.ignoreT > 0) return;
  const reach = carrier.r + ball.r + 8;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const playerSpeed = Math.hypot(carrier.vx, carrier.vy);

  if (bestD < reach && (ballSpeed < 520 || playerSpeed > 90)) {
    const nx = (ball.x - carrier.x) / (bestD || 1);
    const ny = (ball.y - carrier.y) / (bestD || 1);
    const ahead = carrier.r + ball.r - 3;
    ball.x = carrier.x + nx * ahead;
    ball.y = carrier.y + ny * ahead;
    ball.vx = carrier.vx * 1.05 + nx * 34;
    ball.vy = carrier.vy * 1.05 + ny * 34;
    ball.lastTouch = carrier.team;

    // Keepers do not dribble out: after a moment they boot it upfield.
    if (carrier.role === 'gk') {
      carrier.holdT = (carrier.holdT ?? 0) + dt;
      if (carrier.holdT > 0.7) {
        carrier.holdT = 0;
        const dir = TEAMS[carrier.team].attack;
        const targetX = CENTRE.x + dir * 260;
        const targetY = 200 + match.rng() * 350;
        const dx = targetX - ball.x;
        const dy = targetY - ball.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / len) * 640;
        ball.vy = (dy / len) * 640;
        ball.ignoreId = carrier.id;
        ball.ignoreT = 0.3;
        carrier.pose = 'kick';
        carrier.kickT = 0.25;
        say(match, `${TEAMS[carrier.team].name} clear their lines`, 1.8);
      }
    } else {
      carrier.holdT = 0;
    }
  } else if (bestD < reach + 2) {
    // Ball fired into a body: deflect it away.
    const nx = (ball.x - carrier.x) / (bestD || 1);
    const ny = (ball.y - carrier.y) / (bestD || 1);
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      const incoming = Math.hypot(ball.vx, ball.vy);
      ball.vx -= 1.6 * dot * nx;
      ball.vy -= 1.6 * dot * ny;
      ball.vx *= 0.72;
      ball.vy *= 0.72;
      if (carrier.role === 'gk' && incoming > 420 && match.saveCool <= 0) {
        match.saveCool = 4;
        match.stats.saves += 1;
        say(match, `A fine save from the ${TEAMS[carrier.team].name} keeper!`, 2.4);
      }
    }
  }
}

function stepBall(match, dt) {
  const ball = match.ball;
  ball.ignoreT = Math.max(0, ball.ignoreT - dt);
  ball.trailTick = (ball.trailTick ?? 0) + dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Ground friction, heavier once the ball is slow.
  const speed = Math.hypot(ball.vx, ball.vy);
  const drag = speed > 240 ? 0.85 : 1.6;
  const damp = Math.exp(-drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (speed < 9) { ball.vx = 0; ball.vy = 0; }

  if (speed > 250 && ball.trailTick > 0.016) {
    ball.trailTick = 0;
    ball.trail.push({ x: ball.x, y: ball.y, v: Math.min(1, speed / 900) });
    if (ball.trail.length > 18) ball.trail.shift();
  } else if (speed <= 250 && ball.trail.length > 0) {
    ball.trail.shift();
  }

  // Goal posts, then the frame.
  for (const px of [FIELD.left, FIELD.right]) {
    for (const py of [MOUTH.top, MOUTH.bottom]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < 5 + ball.r && d > 0) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.82;
          ball.vy *= 0.82;
          ball.x = px + nx * (5 + ball.r);
          ball.y = py + ny * (5 + ball.r);
        }
      }
    }
  }

  // Touchlines.
  if (ball.y < FIELD.top + ball.r || ball.y > FIELD.bottom - ball.r) {
    const side = ball.y < FIELD.top ? FIELD.top + ball.r : FIELD.bottom - ball.r;
    ball.y = side;
    ball.vy *= -0.55;
    ball.vx *= 0.75;
    if (Math.abs(ball.vy) < 40) {
      outOfPlay(match, 'throw-in', side, undefined, ball.x);
      return;
    }
  }

  // Goal lines: inside the mouth it is a goal, outside it is a kick-in.
  if (ball.x < FIELD.left) {
    if (ball.y > MOUTH.top && ball.y < MOUTH.bottom) {
      scoreGoal(match, 'away');
    } else {
      outOfPlay(match, 'kick-in', ball.y, 'home');
    }
    return;
  }
  if (ball.x > FIELD.right) {
    if (ball.y > MOUTH.top && ball.y < MOUTH.bottom) {
      scoreGoal(match, 'home');
    } else {
      outOfPlay(match, 'kick-in', ball.y, 'away');
    }
  }
}

function outOfPlay(match, kind, y, team, xHint) {
  const ball = match.ball;
  const side = team ?? (ball.lastTouch === 'home' ? 'away' : 'home');
  const x = kind === 'throw-in'
    ? Math.max(FIELD.left + 70, Math.min(FIELD.right - 70, xHint ?? ball.x))
    : (TEAMS[side].attack === 1 ? FIELD.left + 46 : FIELD.right - 46);
  ball.x = x;
  ball.y = Math.max(FIELD.top + 40, Math.min(FIELD.bottom - 40, y));
  ball.vx = 0;
  ball.vy = 0;
  ball.trail.length = 0;
  say(match, `${kind === 'throw-in' ? 'Throw-in' : 'Kick-in'} to ${TEAMS[side].name}`, 2);
  const nearest = nearestToBall(match, side, false);
  if (nearest) {
    nearest.x = x + (TEAMS[side].attack === 1 ? -26 : 26);
    nearest.y = y;
  }
}

function scoreGoal(match, team) {
  match.score[team] += 1;
  match.pause = 1.7;
  match.restartSide = team === 'home' ? 'away' : 'home';
  match.flash = { text: 'GOAL', until: match.elapsed + 2.2, team };
  const ball = match.ball;
  ball.trail.length = 0;
  ball.vx = 0;
  ball.vy = 0;
  for (const p of match.players) {
    if (p.team === team) { p.pose = 'celebrate'; p.vx *= 0.3; p.vy *= 0.3; }
    else { p.pose = 'idle'; }
  }
  say(match, `GOAL! ${TEAMS[team].name} make it ${match.score[team]}-${match.score[team === 'home' ? 'away' : 'home']}`, 3);
}

function separatePlayers(match) {
  const list = match.players;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.4;
          a.vy += ny * rel * 0.4;
          b.vx -= nx * rel * 0.4;
          b.vy -= ny * rel * 0.4;
        }
      }
    }
  }
}

function updateControlled(match) {
  const current = controlledPlayer(match);
  if (!current) { match.controlledId = pickControlled(match).id; return; }
  const nearest = nearestToBall(match, 'home');
  if (nearest && nearest !== current && nearest.role !== 'gk') {
    const dc = Math.hypot(current.x - match.ball.x, current.y - match.ball.y);
    const dn = Math.hypot(nearest.x - match.ball.x, nearest.y - match.ball.y);
    if (dn < dc - 55) {
      for (const p of match.players) p.controlled = p === nearest;
      match.controlledId = nearest.id;
    }
  }
}
