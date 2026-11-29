// WRECKSMITH — render.js
// Everything the eye sees: sky, ground, beams with their materials, rolling
// circles, dust and debris, the ghost of the beam you are placing, and the
// red glow of a beam about to snap. The toolbar and goal banner are DOM; this
// file only paints the canvas.

import { MATERIALS, stressColor } from './materials.js';

function skyGradient(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7ec8f2');
  g.addColorStop(0.55, '#bfe6f7');
  g.addColorStop(0.75, '#e8f3d8');
  g.addColorStop(1, '#f2e3c2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawClouds(ctx, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const clouds = [
    { x: 120, y: 70, s: 1 },
    { x: 480, y: 110, s: 0.7 },
    { x: 830, y: 60, s: 1.2 },
    { x: 1120, y: 130, s: 0.8 },
  ];
  for (const c of clouds) {
    const x = ((c.x + t * 6) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30 * c.s, c.y + 4, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 32 * c.s, c.y + 5, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx, w, groundY) {
  ctx.fillStyle = '#a8cf8e';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(220, groundY - 90, 480, groundY - 20);
  ctx.quadraticCurveTo(760, groundY - 110, 1040, groundY - 30);
  ctx.quadraticCurveTo(1180, groundY - 60, w, groundY - 10);
  ctx.lineTo(w, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fb573';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(300, groundY - 50, 640, groundY - 8);
  ctx.quadraticCurveTo(980, groundY - 60, w, groundY - 14);
  ctx.lineTo(w, groundY);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, world, groundY, w) {
  // Dirt and grass only where a ground segment actually is, so a canyon
  // reads as a gap instead of a painted line. Cliff faces close each end.
  for (const g of world.grounds) {
    const x1 = Math.max(0, g.x1);
    const x2 = Math.min(w, g.x2);
    const top = Math.min(g.y1, g.y2);
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x1, top, x2 - x1, 720 - top);
    ctx.fillStyle = '#7d9b52';
    ctx.fillRect(x1, top, x2 - x1, 14);
    ctx.fillStyle = '#5d3f24';
    for (let x = x1 + 24; x < x2 - 10; x += 74) {
      ctx.beginPath();
      ctx.ellipse(x, top + 42, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
    // Cliff faces at the segment ends that stop inside the canvas.
    ctx.fillStyle = '#5d3f24';
    if (g.x1 > 0) ctx.fillRect(g.x1 - 3, top, 6, 720 - top);
    if (g.x2 < w) ctx.fillRect(g.x2 - 3, top, 6, 720 - top);
  }
}

function drawBeam(ctx, beam) {
  const mat = MATERIALS[beam.material];
  const { a, b } = beam;
  if (beam.material === 'rope') {
    // A rope sags between its ends.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const sag = Math.min(26, Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = mat.width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my + sag, b.x, b.y);
    ctx.stroke();
    return;
  }
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  ctx.fillStyle = mat.color;
  ctx.fillRect(0, -mat.width / 2, len, mat.width);
  ctx.fillStyle = mat.light;
  ctx.fillRect(0, -mat.width / 2, len, 1.6);
  ctx.fillStyle = mat.dark;
  ctx.fillRect(0, mat.width / 2 - 1.6, len, 1.6);
  // Wood grain: a couple of darker streaks along the beam.
  if (beam.material === 'wood') {
    ctx.strokeStyle = 'rgba(90, 58, 20, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4, -1);
    ctx.lineTo(len - 4, -1);
    ctx.moveTo(6, 1.5);
    ctx.lineTo(len - 6, 1.5);
    ctx.stroke();
  }
  ctx.restore();
  // Joint bolts at both ends.
  ctx.fillStyle = mat.dark;
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stress glow: a beam near its limit burns red.
  const glow = stressColor(beam.stress, beam.breakStrain);
  if (glow) {
    ctx.strokeStyle = glow;
    ctx.lineWidth = mat.width + 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawCircle(ctx, c, t) {
  ctx.save();
  ctx.translate(c.x, c.y);
  if (c.kind === 'wheel') {
    ctx.fillStyle = '#2f333d';
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(0, 0, c.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    // Spokes, rotating with the wheel's roll.
    ctx.strokeStyle = '#9aa0ab';
    ctx.lineWidth = 2.5;
    const rot = (c.x / c.r) * 0.9;
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * c.r * 0.45, Math.sin(a) * c.r * 0.45);
      ctx.lineTo(Math.cos(a) * c.r * 0.92, Math.sin(a) * c.r * 0.92);
      ctx.stroke();
    }
  } else if (c.kind === 'bomb') {
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -c.r);
    ctx.quadraticCurveTo(6, -c.r - 8, 10, -c.r - 6);
    ctx.stroke();
    const flick = 3 + Math.sin(t * 30) * 1.5;
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.arc(10, -c.r - 6, flick, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'orb') {
    const pulse = 1 + Math.sin(t * 4) * 0.08;
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, c.r * 2.2 * pulse);
    glow.addColorStop(0, 'rgba(255, 217, 74, 0.55)');
    glow.addColorStop(1, 'rgba(255, 217, 74, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, c.r * 2.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(-c.r * 0.3, -c.r * 0.35, c.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(-c.r * 0.3, -c.r * 0.35, c.r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, c.r - 1, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhostBeam(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ghost.x1, ghost.y1);
  ctx.lineTo(ghost.x2, ghost.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  for (const [x, y] of [[ghost.x1, ghost.y1], [ghost.x2, ghost.y2]]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f333d';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnapPoints(ctx, world, x, y) {
  // Highlight free joints near the cursor so the player sees what will join.
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < 26) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function renderGame(ctx, game, dt) {
  const { world, particles, shake, ghost, mouse } = game;
  const w = 1280;
  const h = 720;
  ctx.save();
  if (shake.strength > 0.3) {
    const s = shake.strength;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    shake.strength *= 0.88;
  }
  skyGradient(ctx, w, h);
  drawClouds(ctx, world.time);
  drawHills(ctx, w, 640);
  drawGround(ctx, world, 640, w);
  for (const beam of world.beams) drawBeam(ctx, beam);
  for (const c of world.circles) drawCircle(ctx, c, world.time);
  drawParticles(ctx, particles);
  drawGhostBeam(ctx, ghost);
  if (mouse.inside && game.tool && game.tool.kind === 'beam') {
    drawSnapPoints(ctx, world, mouse.x, mouse.y);
  }
  ctx.restore();
}
