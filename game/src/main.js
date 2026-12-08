// Boot and the loop: fit the 1280x720 stage to the window, wire the keyboard and
// mouse, step the match at a fixed rate, and paint the layers in order. A ?shot=
// query stages one of the screenshot scenes instead of starting a game.

import { createMatch, stepMatch, kickBall, tackleBall, controlledPlayer, say, matchClock } from './match.js';
import { createPitchLayer, drawLightPools, drawVignette, drawCrowdCheer } from './pitch.js';
import { drawShadows, drawPlayers, drawBall, drawReferee } from './actors.js';
import { stageShot } from './shots.js';
import {
  drawScoreboard, drawClock, drawCommentary, drawControls,
  drawTitleCard, drawFullTime, drawGoalFlash, drawAim,
} from './ui.js';

const W = 1280;
const H = 720;
const STEP = 1 / 120;

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const pitchLayer = createPitchLayer(seed);
const game = {
  screen: 'title',
  time: 0,
  match: shot ? stageShot(shot, seed) : createMatch(seed),
  scale: 1,
  ox: 0,
  oy: 0,
  dpr: 1,
};

window.__game = game;

resize();
window.addEventListener('resize', resize);

if (shot) {
  game.screen = game.match.mode === 'fulltime' ? 'fulltime' : 'playing';
  render(0);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    render(0);
    window.__shotReady = true;
  }));
} else {
  bindInput();
  requestAnimationFrame(loop);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(240, window.innerHeight);
  game.dpr = dpr;
  game.scale = Math.min(w / W, h / H);
  game.ox = (w - W * game.scale) / 2;
  game.oy = (h - H * game.scale) / 2;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}

function bindInput() {
  const keys = { up: false, down: false, left: false, right: false, sprint: false };
  const setKey = (code, down) => {
    if (code === 'KeyW' || code === 'ArrowUp') keys.up = down;
    else if (code === 'KeyS' || code === 'ArrowDown') keys.down = down;
    else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = down;
    else if (code === 'KeyD' || code === 'ArrowRight') keys.right = down;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.sprint = down;
    else return false;
    return true;
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (setKey(e.code, true)) {
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (game.screen === 'playing') tackleBall(game.match, controlledPlayer(game.match));
      else if (game.screen === 'title') startMatch();
    } else if (e.code === 'KeyR') {
      restart();
    } else if (e.code === 'Enter' && game.screen === 'title') {
      startMatch();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (setKey(e.code, false)) e.preventDefault();
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
  window.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const aim = toStage(e.clientX, e.clientY);
    if (game.pointer) { game.pointer.x = aim.x; game.pointer.y = aim.y; game.pointer.inside = true; }
    if (game.screen === 'title') { startMatch(); return; }
    if (game.screen !== 'playing') return;
    kickBall(game.match, controlledPlayer(game.match), aim.x, aim.y);
  });
  window.addEventListener('pointermove', (e) => {
    const aim = toStage(e.clientX, e.clientY);
    game.pointer.x = aim.x;
    game.pointer.y = aim.y;
    game.pointer.inside = true;
  });
  window.addEventListener('pointerleave', () => { game.pointer.inside = false; });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  game.keys = keys;
  game.pointer = { x: 640, y: 360, inside: false };
}

function toStage(clientX, clientY) {
  return {
    x: (clientX - game.ox) / game.scale,
    y: (clientY - game.oy) / game.scale,
  };
}

function startMatch() {
  game.screen = 'playing';
  game.time = 0;
  say(game.match, 'Kick-off at the Harbour cage', 3);
  setStatus('Kick-off. Harbour in amber, Foundry in navy.');
}

function restart() {
  game.match = createMatch(seed);
  game.screen = 'playing';
  game.time = 0;
  say(game.match, 'Kick-off at the Harbour cage', 3);
  setStatus('Rematch under way.');
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

let last = performance.now();
let acc = 0;

function loop(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  game.time += dt;
  acc += dt;

  if (game.screen === 'playing') {
    game.match.input = game.keys ?? game.match.input;
    let steps = 0;
    while (acc >= STEP && steps < 12) {
      stepMatch(game.match, STEP);
      acc -= STEP;
      steps++;
    }
    if (game.match.mode === 'fulltime') {
      game.screen = 'fulltime';
      setStatus(`Full time. ${finalLine()}. Press R for a rematch.`);
    }
  } else {
    acc = 0;
  }

  render(game.time);
  requestAnimationFrame(loop);
}

function finalLine() {
  const m = game.match;
  return `HARBOUR ${m.score.home} - ${m.score.away} FOUNDRY`;
}

function render(time) {
  const s = game.scale;
  const d = game.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04090e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(d * s, 0, 0, d * s, d * game.ox, d * game.oy);

  const match = game.match;
  ctx.drawImage(pitchLayer, 0, 0);
  drawLightPools(ctx, Math.sin(time * 0.7));
  if (match.flash) {
    const left = Math.max(0, match.flash.until - match.elapsed);
    drawCrowdCheer(ctx, time, Math.min(1, left / 1.6));
  }
  drawShadows(ctx, match);
  drawReferee(ctx, match);
  drawPlayers(ctx, match);
  drawBall(ctx, match);
  drawVignette(ctx);
  if (game.screen === 'playing') drawAim(ctx, match, game.pointer ?? match.aim);

  if (game.screen === 'fulltime') drawFullTime(ctx, match);

  drawScoreboard(ctx, match);
  drawClock(ctx, match);
  drawCommentary(ctx, match);
  if (game.screen !== 'title') drawControls(ctx, match);
  drawGoalFlash(ctx, match);

  if (game.screen === 'title') drawTitleCard(ctx, time);
}

// Keep the clock text honest in the title bar for anyone tabbing through.
setInterval(() => {
  if (!shot) document.title = `Extra Time — ${matchClock(game.match).text} · HARBOUR ${game.match.score.home}-${game.match.score.away} FOUNDRY`;
}, 1000);
