// WRECKSMITH — tools.js
// The build toolbar: every tool the player picks, what it costs, and what a
// click or drag does to the world. Build tools snap to a 20px grid and to
// nearby free points so structures join up instead of floating.

import { makePoint, makeBeam, makeCircle, addPoint, addBeam, addCircle, pointSpeed } from './physics.js';
import { MATERIALS, SPAWN_KINDS } from './materials.js';
import { beamBetweenPoints, pointAt, makeCrate } from './levels.js';

export const GRID = 20;

export function snapToGrid(v) {
  return Math.round(v / GRID) * GRID;
}

export const TOOLS = [
  { id: 'beam-wood', kind: 'beam', material: 'wood', label: 'Wood beam', key: '1' },
  { id: 'beam-steel', kind: 'beam', material: 'steel', label: 'Steel beam', key: '2' },
  { id: 'rope', kind: 'beam', material: 'rope', label: 'Rope', key: '3' },
  { id: 'ball', kind: 'spawn', spawn: 'ball', label: 'Ball', key: '4' },
  { id: 'crate', kind: 'spawn', spawn: 'box', label: 'Crate', key: '5' },
  { id: 'wheel', kind: 'spawn', spawn: 'wheel', label: 'Wheel', key: '6' },
  { id: 'wreck', kind: 'spawn', spawn: 'heavyBall', label: 'Wrecking ball', key: '7' },
  { id: 'bomb', kind: 'spawn', spawn: 'bomb', label: 'Bomb', key: '8' },
  { id: 'grab', kind: 'grab', label: 'Grab / drag', key: '9' },
  { id: 'erase', kind: 'erase', label: 'Eraser', key: '0' },
];

// Find a free point near (x, y), or null. Lets beams join existing joints.
export function findPointNear(world, x, y, radius = 16) {
  let best = null;
  let bestD = radius;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function findCircleNear(world, x, y, radius = 30) {
  let best = null;
  let bestD = radius;
  for (const c of world.circles) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD + c.r) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

// Drag state for the beam tool: where the drag started, and the live preview.
export function createDragState() {
  return { active: false, startPoint: null, startX: 0, startY: 0, curX: 0, curY: 0 };
}

export function beamCost(world, tool) {
  return MATERIALS[tool.material].cost;
}

// Place one beam between two points. Returns the beam, or null if too short.
export function placeBeam(world, tool, ax, ay, bx, by) {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 12) return null;
  const a = findPointNear(world, ax, ay) ?? pointAt(world, ax, ay);
  const b = findPointNear(world, bx, by) ?? pointAt(world, bx, by);
  if (a === b) return null;
  // Don't stack an identical beam on top of one that is already there.
  for (const beam of world.beams) {
    if ((beam.a === a && beam.b === b) || (beam.a === b && beam.b === a)) return null;
  }
  return beamBetweenPoints(world, a, b, tool.material);
}

export function spawnKind(world, spawnId, x, y) {
  const kind = SPAWN_KINDS[spawnId];
  if (!kind) return null;
  if (spawnId === 'box') {
    return makeCrate(world, x, y, kind.size);
  }
  const circle = makeCircle(x, y, kind.radius, {
    kind: spawnId, color: kind.color, bouncy: kind.bouncy, heavy: !!kind.heavy,
  });
  addCircle(world, circle);
  return circle;
}

export function spawnCost(spawnId) {
  return SPAWN_KINDS[spawnId]?.cost ?? 0;
}

// Remove the beam, circle or crate nearest (x, y). Returns what it removed.
export function eraseNear(world, x, y) {
  let bestBeam = null;
  let bestD = 18;
  for (const beam of world.beams) {
    const mx = (beam.a.x + beam.b.x) / 2;
    const my = (beam.a.y + beam.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD) {
      bestBeam = beam;
      bestD = d;
    }
  }
  if (bestBeam) {
    world.beams = world.beams.filter((b) => b !== bestBeam);
    return { type: 'beam', item: bestBeam };
  }
  const circle = findCircleNear(world, x, y, 20);
  if (circle) {
    world.circles = world.circles.filter((c) => c !== circle);
    return { type: 'circle', item: circle };
  }
  return null;
}

// A bomb goes off: everything near it gets shoved away, beams nearby snap.
export function detonate(world, bomb, particles, shake) {
  const R = 190;
  const power = 900;
  for (const p of world.points) {
    const dx = p.x - bomb.x;
    const dy = p.y - bomb.y;
    const d = Math.hypot(dx, dy);
    if (d < R && d > 1) {
      const f = (1 - d / R) * power;
      p.px -= (dx / d) * f * 0.016;
      p.py -= (dy / d) * f * 0.016;
    }
  }
  for (const c of world.circles) {
    if (c === bomb) continue;
    const dx = c.x - bomb.x;
    const dy = c.y - bomb.y;
    const d = Math.hypot(dx, dy);
    if (d < R && d > 1) {
      const f = (1 - d / R) * power;
      c.px -= (dx / d) * f * 0.016;
      c.py -= (dy / d) * f * 0.016;
    }
  }
  for (const beam of world.beams) {
    const mx = (beam.a.x + beam.b.x) / 2;
    const my = (beam.a.y + beam.b.y) / 2;
    if (Math.hypot(mx - bomb.x, my - bomb.y) < R * 0.7) beam.broken = true;
  }
  world.beams = world.beams.filter((b) => !b.broken);
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 420;
    particles.push({
      x: bomb.x, y: bomb.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.5 + Math.random() * 0.5, max: 1,
      size: 2 + Math.random() * 4,
      color: ['#ff9d2e', '#ff5a1f', '#ffd94a', '#8a8f99'][i % 4],
    });
  }
  shake.strength = Math.max(shake.strength, 14);
}

// A quake: the ground itself shudders sideways for a moment.
export function quake(world, shake) {
  for (const p of world.points) {
    if (!p.pinned) p.px -= (Math.random() - 0.5) * 14;
  }
  for (const c of world.circles) {
    c.px -= (Math.random() - 0.5) * 14;
  }
  shake.strength = Math.max(shake.strength, 10);
}
