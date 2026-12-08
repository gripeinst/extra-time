// Paints the ground: a floodlit dockside cage at night. Everything static is drawn
// once into an offscreen layer (stands, crowd, mowing stripes, markings, goal nets)
// and blitted each frame; only the light pools and the vignette are live, so the
// match still runs at 60 fps on one core.

import { makeRng, range, speckle } from './rng.js';
import { FIELD, MOUTH } from './field.js';

export const COLORS = {
  night: '#071019',
  stand: '#0b1621',
  crowd: '#101c28',
  crowdWarm: '#2a2f2a',
  flood: '#fff4d6',
  turf: '#1f6b3a',
  stripeA: '#247a43',
  stripeB: '#1a5c32',
  line: '#eef6ee',
  home: '#f4a63a',
  homeDark: '#b9741f',
  away: '#2f5aa8',
  awayDark: '#1d3566',
  ball: '#f7f7f2',
  panel: '#0a1520',
};

const W = 1280;
const H = 720;
const GRASS = { left: 60, right: 1220, top: 100, bottom: 650 };

/** The whole static pitch, baked once into a canvas the renderer blits. */
export function createPitchLayer(seed = 7) {
  const rng = makeRng(seed);
  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = H;
  const g = layer.getContext('2d');
  paintStands(g, rng);
  paintTurf(g, rng);
  paintMarkings(g);
  paintGoals(g, rng);
  return layer;
}

function paintStands(g, rng) {
  g.fillStyle = COLORS.night;
  g.fillRect(0, 0, W, H);

  // Three tiers of terracing behind the touchlines, with a rail line between.
  const bands = [
    { x: 0, y: 650, w: W, h: 70, base: '#0e1b28' },
    { x: 0, y: 100, w: 60, h: 550, base: '#0f1d2b' },
    { x: 1220, y: 100, w: 60, h: 550, base: '#0f1d2b' },
  ];
  for (const b of bands) {
    const grad = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    grad.addColorStop(0, b.base);
    grad.addColorStop(0.55, '#0a1420');
    grad.addColorStop(1, '#060e16');
    g.fillStyle = grad;
    g.fillRect(b.x, b.y, b.w, b.h);
  }

  // Night sky over the far stand, with the harbour beyond it: cranes, containers
  // and a moored ship, all a shade darker than the sky.
  const sky = g.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, '#040b14');
  sky.addColorStop(0.5, '#081521');
  sky.addColorStop(1, '#0b1a26');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, 100);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(206,226,255,${0.10 + rng() * 0.35})`;
    g.fillRect(range(rng, 0, W), range(rng, 2, 34), 1, 1);
  }

  const SIL = '#07111a';
  // Containers stacked along the quay.
  for (let x = -10; x < W; x += range(rng, 22, 40)) {
    const h = range(rng, 8, 16);
    const w = range(rng, 20, 32);
    g.fillStyle = rng() < 0.18 ? 'rgba(150,84,36,0.55)' : SIL;
    g.fillRect(x, 56 - h, w, h);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(x + 1, 56 - h + 1, w - 2, 1);
  }
  // Warehouses.
  for (const [x, w, h] of [[40, 120, 18], [430, 150, 14], [880, 130, 17]]) {
    g.fillStyle = SIL;
    g.fillRect(x, 56 - h, w, h);
    g.beginPath();
    g.moveTo(x, 56 - h);
    g.lineTo(x + w / 2, 56 - h - 8);
    g.lineTo(x + w, 56 - h);
    g.closePath();
    g.fill();
  }
  // Gantry cranes.
  for (const cx of [210, 560, 760, 1080]) {
    g.strokeStyle = SIL;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, 58); g.lineTo(cx, 14);
    g.moveTo(cx, 20); g.lineTo(cx + 54, 20);
    g.moveTo(cx, 30); g.lineTo(cx + 30, 20);
    g.moveTo(cx + 54, 20); g.lineTo(cx + 54, 34);
    g.stroke();
    g.fillStyle = 'rgba(255,214,140,0.7)';
    g.fillRect(cx + 52, 34, 3, 3);
  }
  // A moored ship with a single mast light.
  g.fillStyle = SIL;
  g.beginPath();
  g.moveTo(660, 50); g.lineTo(820, 50); g.lineTo(808, 58); g.lineTo(672, 58);
  g.closePath();
  g.fill();
  g.fillRect(736, 30, 2, 20);
  g.fillStyle = 'rgba(255,238,190,0.9)';
  g.beginPath();
  g.arc(737, 29, 2.2, 0, Math.PI * 2);
  g.fill();

  // Crowd: tight rows of painted dots, denser at the front of the stand.
  const dot = (x, y, r) => {
    const warm = rng() < 0.1;
    const tone = warm
      ? ['#6b573c', '#7d6644', '#8f7549'][Math.floor(rng() * 3)]
      : ['#1c2e42', '#24384e', '#2b445c', '#16253a'][Math.floor(rng() * 4)];
    speckle(g, rng, x, y, r, tone, 0.95);
  };
  for (let row = 0; row < 3; row++) {
    const y = 66 + row * 11.5;
    for (let x = 8; x < W - 8; x += 7.2) {
      if (rng() < 0.88) dot(x + range(rng, -2, 2), y + range(rng, -2.2, 2.2), range(rng, 2.0, 3.4));
    }
  }
  for (let row = 0; row < 4; row++) {
    const y = 664 + row * 12.5;
    for (let x = 8; x < W - 8; x += 7.2) {
      if (rng() < 0.82) dot(x + range(rng, -2, 2), y + range(rng, -2, 2), range(rng, 2.0, 3.2));
    }
  }
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 10 : 1230;
    for (let col = 0; col < 4; col++) {
      const x = x0 + col * 12.5;
      for (let y = 112; y < 646; y += 7.5) {
        if (rng() < 0.76) dot(x + range(rng, -2, 2), y + range(rng, -2, 2), range(rng, 1.8, 2.9));
      }
    }
  }

  // Railings: two bright hairlines that lift the stands off the pitch.
  g.strokeStyle = 'rgba(180,205,220,0.16)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(0, 100.5); g.lineTo(W, 100.5);
  g.moveTo(0, 650.5); g.lineTo(W, 650.5);
  g.moveTo(60.5, 100); g.lineTo(60.5, 650);
  g.moveTo(1219.5, 100); g.lineTo(1219.5, 650);
  g.stroke();

  // Terrace steps behind the crowd: faint risers that give the stand depth.
  g.strokeStyle = 'rgba(150,185,205,0.09)';
  g.lineWidth = 1;
  for (const y of [64, 80, 96]) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(W, y + 0.5);
    g.stroke();
  }
  for (const y of [676, 700]) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(W, y + 0.5);
    g.stroke();
  }

  // Advertising boards along the front of each stand: a dark panel with dim
  // coloured blocks, so the touchline has a lit edge rather than a black gap.
  const board = (x, y, w, h) => {
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#162936');
    grad.addColorStop(1, '#0a161f');
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
    if (w > 60) {
      for (let i = 0; i * 46 < w - 8; i++) {
        g.fillStyle = i % 3 === 0
          ? 'rgba(244,166,58,0.16)'
          : i % 3 === 1 ? 'rgba(47,90,168,0.20)' : 'rgba(238,246,238,0.05)';
        g.fillRect(x + i * 46 + 3, y + 2, 40, h - 4);
      }
    }
    g.strokeStyle = 'rgba(190,220,235,0.14)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  };
  board(0, 92, W, 9);
  board(0, 649, W, 9);
  board(52, 100, 8, 550);
  board(1220, 100, 8, 550);

  // Four lamp banks in the stands, warm and slightly blown out.
  for (const [lx, ly] of [[196, 26], [1084, 26], [196, 694], [1084, 694]]) {
    const glow = g.createRadialGradient(lx, ly, 2, lx, ly, 110);
    glow.addColorStop(0, 'rgba(255,244,214,0.55)');
    glow.addColorStop(0.45, 'rgba(255,236,180,0.16)');
    glow.addColorStop(1, 'rgba(255,236,180,0)');
    g.fillStyle = glow;
    g.fillRect(lx - 116, ly - 110, 232, 220);
    g.fillStyle = 'rgba(255,250,232,0.9)';
    g.fillRect(lx - 40, ly - 8, 80, 2);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#fff6da' : '#ffe9b4';
      g.beginPath();
      g.ellipse(lx - 35 + i * 10, ly, 5.4, 4, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function paintTurf(g, rng) {
  // Run-off strip first, then the mown stripes inside the touchlines.
  const surround = g.createLinearGradient(0, GRASS.top, 0, GRASS.bottom);
  surround.addColorStop(0, '#174b2a');
  surround.addColorStop(0.5, '#1a5330');
  surround.addColorStop(1, '#123f24');
  g.fillStyle = surround;
  g.fillRect(GRASS.left, GRASS.top, GRASS.right - GRASS.left, GRASS.bottom - GRASS.top);

  const stripes = 20;
  const sw = (FIELD.right - FIELD.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? COLORS.stripeA : COLORS.stripeB;
    g.fillRect(FIELD.left + i * sw, FIELD.top, sw + 0.6, FIELD.bottom - FIELD.top);
  }

  // Two broad pools of keeper's-end light, so the turf is not evenly lit.
  const warm = g.createRadialGradient(640, 375, 60, 640, 375, 620);
  warm.addColorStop(0, 'rgba(216,255,214,0.10)');
  warm.addColorStop(0.55, 'rgba(216,255,214,0.025)');
  warm.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = warm;
  g.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);

  // Grass texture: short mower flecks, a few worn patches near the goals.
  for (let i = 0; i < 900; i++) {
    const x = range(rng, FIELD.left, FIELD.right);
    const y = range(rng, FIELD.top, FIELD.bottom);
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    g.fillRect(x, y, range(rng, 2, 7), 1);
  }
  for (const cx of [155, 1125]) {
    const patch = g.createRadialGradient(cx, 375, 8, cx, 375, 130);
    patch.addColorStop(0, 'rgba(196,178,120,0.10)');
    patch.addColorStop(1, 'rgba(196,178,120,0)');
    g.fillStyle = patch;
    g.fillRect(cx - 140, 235, 280, 280);
  }
}

function line(g, draw, width = 3) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.28)';
  g.lineWidth = width + 2;
  g.translate(1.5, 2);
  g.beginPath();
  draw(g);
  g.stroke();
  g.restore();
  g.save();
  g.strokeStyle = COLORS.line;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  draw(g);
  g.stroke();
  g.restore();
}

function paintMarkings(g) {
  const { left, right, top, bottom } = FIELD;
  const midY = (MOUTH.top + MOUTH.bottom) / 2;

  line(g, (p) => p.rect(left, top, right - left, bottom - top), 3.2);
  line(g, (p) => { p.moveTo(640, top); p.lineTo(640, bottom); }, 3);
  line(g, (p) => p.arc(640, midY, 80, 0, Math.PI * 2), 2.6);
  line(g, (p) => p.arc(640, midY, 9, 0, Math.PI * 2), 2.4);

  // Penalty and goal areas, mirrored, with the D arc outside each box.
  for (const side of [0, 1]) {
    const boxX = side === 0 ? left : right - 150;
    const goalX = side === 0 ? left : right - 60;
    line(g, (p) => p.rect(boxX, 240, 150, 270), 2.8);
    line(g, (p) => p.rect(goalX, 320, 60, 110), 2.6);
    const spotX = side === 0 ? left + 92 : right - 92;
    line(g, (p) => p.arc(spotX, midY, 5, 0, Math.PI * 2), 2.2);
    const a0 = side === 0 ? -0.78 : Math.PI - 0.78;
    line(g, (p) => p.arc(spotX, midY, 62, a0, a0 + 1.56), 2.4);
  }

  // Corner arcs.
  for (const [cx, cy, a] of [[left, top, 0], [right, top, Math.PI / 2], [right, bottom, Math.PI], [left, bottom, -Math.PI / 2]]) {
    line(g, (p) => p.arc(cx, cy, 16, a, a + Math.PI / 2), 2.2);
  }

  // Corner flags: a pole and a small pennant at each corner.
  const flagColours = ['#f4a63a', '#2f5aa8', '#f4a63a', '#2f5aa8'];
  const corners = [[left, top, 1], [right, top, -1], [right, bottom, -1], [left, bottom, 1]];
  corners.forEach(([cx, cy, dx], i) => {
    g.save();
    g.strokeStyle = 'rgba(238,246,238,0.7)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx, cy - 13);
    g.stroke();
    g.fillStyle = flagColours[i];
    g.beginPath();
    g.moveTo(cx, cy - 13);
    g.lineTo(cx + dx * 10, cy - 10);
    g.lineTo(cx, cy - 6.5);
    g.closePath();
    g.fill();
    g.restore();
  });
}

function paintGoals(g, rng) {
  for (const side of [0, 1]) {
    const goalLeft = side === 0 ? 40 : FIELD.right;
    const goalRight = goalLeft + 30;
    const top = MOUTH.top;
    const height = MOUTH.bottom - MOUTH.top;

    // Recessed mouth: darker than the turf, so the net reads.
    const recess = g.createLinearGradient(goalLeft, 0, goalRight, 0);
    recess.addColorStop(side === 0 ? 0 : 1, '#040c12');
    recess.addColorStop(side === 0 ? 1 : 0, '#0a1a22');
    g.fillStyle = recess;
    g.fillRect(goalLeft, top, 30, height);

    // Net: a fine mesh, denser at the back, with a couple of slack strands.
    g.save();
    g.strokeStyle = 'rgba(238,246,238,0.30)';
    g.lineWidth = 0.8;
    g.beginPath();
    for (let x = goalLeft + 3; x < goalRight; x += 4) {
      g.moveTo(x, top + 1);
      g.lineTo(x, top + height - 1);
    }
    for (let y = top + 4; y < top + height; y += 5) {
      g.moveTo(goalLeft + 1, y);
      g.lineTo(goalRight - 1, y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(238,246,238,0.16)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const y = top + 30 + i * 44 + range(rng, -6, 6);
      g.beginPath();
      g.moveTo(goalLeft + 4, y);
      g.quadraticCurveTo(goalLeft + 15, y + 7, goalRight - 3, y - 2);
      g.stroke();
    }
    g.restore();

    // Frame: back and sides bright, with a glow at the mouth.
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.94)';
    g.lineWidth = 3.4;
    g.lineJoin = 'round';
    g.strokeRect(goalLeft, top, 30, height);
    const mouthGlow = g.createLinearGradient(
      side === 0 ? goalRight : goalLeft - 26, 0,
      side === 0 ? goalRight + 26 : goalLeft, 0,
    );
    mouthGlow.addColorStop(0, 'rgba(255,244,214,0.20)');
    mouthGlow.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = mouthGlow;
    g.fillRect(side === 0 ? goalRight : goalLeft - 26, top - 6, 26, height + 12);
    g.restore();

    // Posts.
    const postX = side === 0 ? FIELD.left : FIELD.right;
    for (const y of [MOUTH.top, MOUTH.bottom]) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.arc(postX + 1.5, y + 2.5, 5.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f4fbf4';
      g.beginPath();
      g.arc(postX, y, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.arc(postX - 1.4, y - 1.6, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Warm elliptical pools under the four lamp banks. `pulse` drifts a little over time. */
export function drawLightPools(ctx, pulse = 0) {
  for (const [x, y, rx, ry] of [
    [230, 150, 430, 300],
    [1050, 150, 430, 300],
    [230, 600, 430, 300],
    [1050, 600, 430, 300],
  ]) {
    ctx.save();
    ctx.translate(x, y + pulse * 6);
    ctx.scale(rx / 430, ry / 430);
    const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, 430);
    grad.addColorStop(0, 'rgba(255,244,214,0.13)');
    grad.addColorStop(0.5, 'rgba(255,244,214,0.055)');
    grad.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 430, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Dark corners; drawn over the players, under the scoreboard. */
export function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(640, 380, 300, 640, 380, 780);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.46)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

/** The stands come alive for a goal: bobbing specks and a warm wash over the crowd. */
export function drawCrowdCheer(ctx, time, intensity) {
  if (intensity <= 0) return;
  ctx.save();
  const wash = ctx.createLinearGradient(0, 0, 0, 110);
  wash.addColorStop(0, `rgba(255,206,120,${0.16 * intensity})`);
  wash.addColorStop(1, 'rgba(255,206,120,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, 120);
  ctx.globalAlpha = 0.85 * intensity;
  for (let i = 0; i < 64; i++) {
    const x = 12 + ((i * 41.3) % 1256);
    const row = i % 7;
    const y = 14 + row * 12 + Math.sin(time * 8 + i * 1.7) * 3.5;
    ctx.fillStyle = i % 3 === 0 ? '#fff0c4' : i % 3 === 1 ? '#ffc45e' : '#9fd0ff';
    ctx.beginPath();
    ctx.arc(x, y, 1.9 + (i % 2) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.6 * intensity;
  for (let i = 0; i < 28; i++) {
    const x = 16 + ((i * 57.7) % 1248);
    const y = 664 + (i % 4) * 12 + Math.sin(time * 7 + i) * 3;
    ctx.fillStyle = i % 2 ? '#fff0c4' : '#ffc45e';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
