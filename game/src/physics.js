// WRECKSMITH — physics.js
// A small 2D verlet physics engine: points, distance constraints (beams and
// ropes), rolling circles and static ground segments. Nothing here knows about
// the game: it only moves points, keeps sticks at their rest length, and
// reports which beams are under strain so they can snap.

export function makePoint(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    pinned: !!opts.pinned,
    radius: opts.radius ?? 2,
    mass: opts.mass ?? 1,
  };
}

export function makeBeam(a, b, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    material: opts.material ?? 'wood',
    // A beam breaks when its strain stays above breakStrain for a few steps.
    breakStrain: opts.breakStrain ?? 0.09,
    stiffness: opts.stiffness ?? 1,
    ropeOnly: !!opts.ropeOnly,
    broken: false,
    stress: 0,
    strainFrames: 0,
  };
}

export function makeCircle(x, y, r, opts = {}) {
  return {
    x, y, px: x, py: y, r,
    pinned: false,
    bouncy: opts.bouncy ?? 0.35,
    heavy: !!opts.heavy,
    kind: opts.kind ?? 'ball',
    color: opts.color ?? '#e8b23a',
  };
}

export function makeGround(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 };
}

export function createWorld(opts = {}) {
  return {
    gravity: opts.gravity ?? 1500,
    wind: 0,
    points: [],
    beams: [],
    circles: [],
    grounds: [],
    // Pairs that must move together: a wrecking ball hanging from its rope
    // point, or a cart axle riding on its wheel. 'circleFollowsPoint' seats
    // the circle on the point; 'pointFollowsCircle' seats the point on the
    // circle. Synced at the end of every step, in both play and shot mode.
    followers: [],
    iterations: opts.iterations ?? 8,
    time: 0,
  };
}

// Tie a circle and a point together so they share one position.
export function addFollower(world, circle, point, mode) {
  // Either way the two sit on top of each other, so they must never collide.
  circle.followerPoint = point;
  point.followerCircle = circle;
  world.followers.push({ circle, point, mode });
  return { circle, point, mode };
}

function syncFollowers(world) {
  for (const f of world.followers) {
    if (f.mode === 'circleFollowsPoint') {
      f.circle.x = f.point.x;
      f.circle.y = f.point.y;
      f.circle.px = f.point.px;
      f.circle.py = f.point.py;
    } else {
      f.point.x = f.circle.x;
      f.point.y = f.circle.y;
      f.point.px = f.circle.px;
      f.point.py = f.circle.py;
    }
  }
}

export function addPoint(world, point) {
  world.points.push(point);
  return point;
}

export function addBeam(world, beam) {
  world.beams.push(beam);
  return beam;
}

export function addCircle(world, circle) {
  world.circles.push(circle);
  return circle;
}

export function addGround(world, ground) {
  world.grounds.push(ground);
  return ground;
}

function integratePoint(p, world, dt) {
  if (p.pinned) return;
  const vx = (p.x - p.px) * 0.995;
  const vy = (p.y - p.py) * 0.995;
  p.px = p.x;
  p.py = p.y;
  p.x += vx + world.wind * dt * dt;
  p.y += vy + world.gravity * dt * dt;
}

function integrateCircle(c, world, dt) {
  const vx = (c.x - c.px) * 0.995;
  const vy = (c.y - c.py) * 0.995;
  c.px = c.x;
  c.py = c.y;
  c.x += vx + world.wind * dt * dt;
  c.y += vy + world.gravity * dt * dt;
}

function solveBeam(beam) {
  const { a, b } = beam;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = (dist - beam.rest) / dist;
  // Ropes only pull, never push.
  if (beam.ropeOnly && diff < 0) return;
  const k = 0.5 * beam.stiffness;
  const ox = dx * diff * k;
  const oy = dy * diff * k;
  const wa = a.pinned ? 0 : 1;
  const wb = b.pinned ? 0 : 1;
  const sum = wa + wb || 1;
  a.x += (ox * wa) / sum;
  a.y += (oy * wa) / sum;
  b.x -= (ox * wb) / sum;
  b.y -= (oy * wb) / sum;
  beam.stress = Math.abs(diff);
}

// Signed distance from a point to a ground segment, measured along the
// segment's upward normal. Negative means the point is under the ground.
function groundSignedDistance(p, g) {
  const dx = g.x2 - g.x1;
  const dy = g.y2 - g.y1;
  const len = Math.hypot(dx, dy) || 1;
  // Normal pointing up (negative y) so the ground's top side is positive.
  let nx = -dy / len;
  let ny = dx / len;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - g.x1) * dx + (p.y - g.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = g.x1 + dx * t;
  const cy = g.y1 + dy * t;
  const s = (p.x - cx) * nx + (p.y - cy) * ny;
  return { s, nx, ny, cx, cy };
}

function collidePointWithGrounds(p, world) {
  for (const g of world.grounds) {
    const { s, nx, ny } = groundSignedDistance(p, g);
    const min = p.radius + 1;
    if (s < min) {
      // Push out along the normal, however far under the point tunneled.
      p.x += nx * (min - s);
      p.y += ny * (min - s);
      // Kill the velocity into the ground (a small bounce stays).
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        const bounce = 0.25;
        p.px = p.x - (vx - (1 + bounce) * vn * nx);
        p.py = p.y - (vy - (1 + bounce) * vn * ny);
      }
    }
  }
}

function collideCircleWithGrounds(c, world) {
  for (const g of world.grounds) {
    const { s, nx, ny } = groundSignedDistance(c, g);
    if (s < c.r) {
      c.x += nx * (c.r - s);
      c.y += ny * (c.r - s);
      const vx = c.x - c.px;
      const vy = c.y - c.py;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        c.px = c.x - (vx - (1 + c.bouncy) * vn * nx);
        c.py = c.y - (vy - (1 + c.bouncy) * vn * ny);
      }
    }
  }
}

function collideCircleWithPoints(c, world) {
  for (const p of world.points) {
    // A circle never collides with the point it is tied to (its rope anchor
    // or a cart axle sits exactly on the circle's centre).
    if (c.followerPoint === p) continue;
    const dx = c.x - p.x;
    const dy = c.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = c.r + p.radius;
    if (d < min && d > 0.0001) {
      const push = (min - d) / d;
      const w = p.pinned ? 0 : 0.5;
      c.x += dx * push * (1 - w);
      c.y += dy * push * (1 - w);
      p.x -= dx * push * w;
      p.y -= dy * push * w;
    }
  }
}

function collideCircles(world) {
  const cs = world.circles;
  for (let i = 0; i < cs.length; i++) {
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i];
      const b = cs[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d < min && d > 0.0001) {
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

// One fixed step. Returns the beams that snapped this step.
export function stepWorld(world, dt) {
  const snapped = [];
  for (const p of world.points) integratePoint(p, world, dt);
  for (const c of world.circles) integrateCircle(c, world, dt);

  for (let i = 0; i < world.iterations; i++) {
    for (const beam of world.beams) {
      if (!beam.broken) solveBeam(beam);
    }
    for (const p of world.points) collidePointWithGrounds(p, world);
    for (const c of world.circles) collideCircleWithGrounds(c, world);
    collideCircles(world);
    for (const c of world.circles) collideCircleWithPoints(c, world);
  }

  // Strain check: a beam that stays overstretched for a few steps snaps.
  for (const beam of world.beams) {
    if (beam.broken) continue;
    if (beam.stress > beam.breakStrain) {
      beam.strainFrames += 1;
      if (beam.strainFrames >= 3) {
        beam.broken = true;
        snapped.push(beam);
      }
    } else {
      beam.strainFrames = 0;
    }
  }
  world.beams = world.beams.filter((b) => !b.broken || b.keepAfterBreak);
  syncFollowers(world);
  world.time += dt;
  return snapped;
}

// A point's speed, for impact sounds and screen shake.
export function pointSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py);
}

export function circleSpeed(c) {
  return Math.hypot(c.x - c.px, c.y - c.py);
}
