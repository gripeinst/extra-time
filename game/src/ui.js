// The overlays: scoreboard, match clock, commentary ticker, the controls and
// stamina strip, the title card and the full-time banner. Everything is painted
// at the logical 1280x720 size so it reads the same at every window.

import { COLORS } from './pitch.js';
import { TEAMS } from './teams.js';
import { matchClock } from './match.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"Consolas", "Cascadia Mono", ui-monospace, monospace';

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, `rgba(16,32,46,${alpha})`);
  grad.addColorStop(0.55, `rgba(8,19,29,${alpha})`);
  grad.addColorStop(1, `rgba(5,13,20,${alpha})`);
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,220,235,0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawScoreboard(ctx, match) {
  panel(ctx, 350, 8, 580, 84);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Competition strap line.
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = 'rgba(226,240,246,0.62)';
  ctx.letterSpacing = '5px';
  ctx.fillText('EXTRA TIME', 640, 25);
  ctx.letterSpacing = '0px';

  const home = TEAMS.home;
  const away = TEAMS.away;
  const scoreText = `${match.score.home} - ${match.score.away}`;
  ctx.font = `800 36px ${FONT}`;
  const scoreW = ctx.measureText(scoreText).width;
  ctx.font = `800 27px ${FONT}`;
  const homeW = ctx.measureText(home.name).width;
  const awayW = ctx.measureText(away.name).width;

  const gap = 22;
  const total = homeW + scoreW + awayW + gap * 2;
  let x = 640 - total / 2;
  ctx.textAlign = 'left';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillStyle = home.color;
  ctx.fillText(home.name, x, 63);
  x += homeW + gap;
  ctx.fillStyle = '#f2f7f5';
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText(scoreText, x, 63);
  x += scoreW + gap;
  ctx.fillStyle = away.color;
  ctx.fillText(away.name, x, 63);
  ctx.restore();

  // Thin kit-colour bars under each name.
  ctx.fillStyle = home.color;
  ctx.fillRect(368, 80, 74, 3);
  ctx.fillStyle = away.color;
  ctx.fillRect(838, 80, 74, 3);
}

export function drawClock(ctx, match) {
  const clock = matchClock(match);
  panel(ctx, 990, 8, 220, 84);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = 'rgba(226,240,246,0.58)';
  ctx.letterSpacing = '2px';
  ctx.fillText('MATCH CLOCK', 1006, 27);
  ctx.letterSpacing = '0px';
  ctx.font = `700 30px ${MONO}`;
  ctx.fillStyle = clock.total >= 5400 ? '#ffd479' : '#eef6ee';
  ctx.fillText(clock.text, 1006, 54);

  // Progress line across the bottom of the panel.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(1006, 76, 188, 4);
  const grad = ctx.createLinearGradient(1006, 0, 1194, 0);
  grad.addColorStop(0, '#f4a63a');
  grad.addColorStop(1, '#2f5aa8');
  ctx.fillStyle = grad;
  ctx.fillRect(1006, 76, 188 * clock.progress, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1006 + 188 * clock.progress - 1, 74, 2, 8);
  ctx.restore();
}

export function drawCommentary(ctx, match) {
  const text = match.commentary?.text ?? '';
  if (!text) return;
  ctx.save();
  panel(ctx, 62, 654, 848, 58, 0.78);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4a63a';
  ctx.beginPath();
  ctx.arc(86, 683, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `500 19px ${FONT}`;
  ctx.fillStyle = '#e9f2ee';
  ctx.fillText(text, 102, 684);
  ctx.restore();
}

export function drawControls(ctx, match) {
  panel(ctx, 926, 654, 292, 58, 0.78);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 13.5px ${FONT}`;
  ctx.fillStyle = 'rgba(233,242,238,0.92)';
  ctx.fillText('WASD move  ·  SHIFT sprint', 944, 670);
  ctx.fillStyle = 'rgba(233,242,238,0.66)';
  ctx.font = `500 12.5px ${FONT}`;
  ctx.fillText('CLICK kick · SPACE tackle · R restart', 944, 688);

  const p = match.players.find((pl) => pl.id === match.controlledId);
  const stamina = p ? p.stamina : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(944, 701, 90, 3);
  ctx.fillStyle = stamina > 0.35 ? '#7fd6a4' : '#e2603f';
  ctx.fillRect(944, 701, 90 * stamina, 3);
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = 'rgba(233,242,238,0.45)';
  ctx.fillText('STAMINA', 1042, 702);
  ctx.restore();
}

/** A soft aim line and reticle from the ball to the cursor, so kicks are legible. */
export function drawAim(ctx, match, pointer) {
  if (!pointer || !pointer.inside) return;
  const p = match.players.find((pl) => pl.id === match.controlledId);
  if (!p) return;
  const ball = match.ball;
  ctx.save();
  const dx = pointer.x - ball.x;
  const dy = pointer.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const reach = Math.min(d, 560);
  const ex = ball.x + (dx / d) * reach;
  const ey = ball.y + (dy / d) * reach;
  // A teammate under the cursor is the pass target: ring him and lead the line to him.
  const mate = match.players.find((pl) => pl.team === p.team && pl.id !== p.id
    && Math.hypot(pl.x - pointer.x, pl.y - pointer.y) < 30);
  const goalX = mate ? mate.x : ex;
  const goalY = mate ? mate.y : ey;

  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = mate ? 'rgba(127,214,164,0.55)' : 'rgba(255,244,214,0.22)';
  ctx.lineWidth = mate ? 2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(goalX, goalY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (mate) {
    ctx.strokeStyle = 'rgba(127,214,164,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mate.x, mate.y, mate.r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  const reachK = Math.min(1, Math.hypot(pointer.x - p.x, pointer.y - p.y) / 560);
  ctx.strokeStyle = 'rgba(255,244,214,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 7 + reachK * 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pointer.x - 14, pointer.y);
  ctx.lineTo(pointer.x - 5, pointer.y);
  ctx.moveTo(pointer.x + 5, pointer.y);
  ctx.lineTo(pointer.x + 14, pointer.y);
  ctx.moveTo(pointer.x, pointer.y - 14);
  ctx.lineTo(pointer.x, pointer.y - 5);
  ctx.moveTo(pointer.x, pointer.y + 5);
  ctx.lineTo(pointer.x, pointer.y + 14);
  ctx.stroke();
  ctx.restore();
}

export function drawTitleCard(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,16,0.58)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const pulse = 0.72 + 0.28 * Math.sin(time * 2.6);
  ctx.shadowColor = 'rgba(255,196,90,0.55)';
  ctx.shadowBlur = 26;
  ctx.font = `900 78px ${FONT}`;
  ctx.fillStyle = '#fff4d6';
  ctx.fillText('EXTRA TIME', 640, 318);
  ctx.shadowBlur = 0;

  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = 'rgba(226,240,246,0.72)';
  ctx.letterSpacing = '3px';
  ctx.fillText('HARBOUR  v  FOUNDRY', 640, 378);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = 'rgba(244,166,58,0.92)';
  ctx.fillRect(560, 404, 160, 2);

  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = `rgba(255,244,214,${pulse})`;
  ctx.fillText('CLICK TO KICK OFF', 640, 448);

  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = 'rgba(226,240,246,0.50)';
  ctx.fillText('five-a-side  ·  90 seconds  ·  floodlit', 640, 492);
  ctx.restore();
}

export function drawFullTime(ctx, match) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,8,13,0.46)';
  ctx.fillRect(0, 0, 1280, 720);

  const x = 340;
  const y = 262;
  const w = 600;
  const h = 196;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(14,30,43,0.96)');
  grad.addColorStop(1, 'rgba(5,12,19,0.96)');
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.24)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 54px ${FONT}`;
  ctx.letterSpacing = '6px';
  ctx.fillStyle = '#fff4d6';
  ctx.fillText('FULL TIME', 640, y + 62);
  ctx.letterSpacing = '0px';

  ctx.font = `800 34px ${FONT}`;
  ctx.fillStyle = TEAMS.home.color;
  const result = `${TEAMS.home.name}  ${match.score.home} - ${match.score.away}  ${TEAMS.away.name}`;
  ctx.fillStyle = '#eef6ee';
  ctx.fillText(result, 640, y + 118);

  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = 'rgba(244,166,58,0.9)';
  ctx.fillText('Press R for a rematch', 640, y + 158);
  ctx.restore();
}

export function drawGoalFlash(ctx, match) {
  const flash = match.flash;
  if (!flash) return;
  const left = Math.max(0, flash.until - match.elapsed);
  const alpha = Math.min(1, left / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,190,80,0.7)';
  ctx.shadowBlur = 30;
  ctx.font = `900 92px ${FONT}`;
  ctx.fillStyle = '#fff4d6';
  ctx.letterSpacing = '10px';
  ctx.fillText(flash.text, 640, 210);
  ctx.letterSpacing = '0px';
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = TEAMS[flash.team].color;
  ctx.fillText(TEAMS[flash.team].name, 640, 268);
  ctx.restore();
}

export { COLORS };
