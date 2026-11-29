// WRECKSMITH — levels.js
// Challenges and demo scenes. A level is a setup that fills a fresh world
// (ground, anchors, starting parts) plus a goal the player can see finishing.
// Demo scenes are the fixed, good-looking setups the screenshot mode builds.

import {
  makePoint, makeBeam, makeCircle, makeGround,
  addPoint, addBeam, addCircle, addGround, addFollower,
} from './physics.js';
import { MATERIALS } from './materials.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 640;

// --- building helpers -------------------------------------------------------

export function beamBetween(world, x1, y1, x2, y2, material = 'wood', pinStart = false, pinEnd = false) {
  const a = makePoint(x1, y1, { pinned: pinStart });
  const b = makePoint(x2, y2, { pinned: pinEnd });
  addPoint(world, a);
  addPoint(world, b);
  const mat = MATERIALS[material];
  const beam = makeBeam(a, b, {
    material,
    breakStrain: mat.breakStrain,
    stiffness: mat.stiffness,
    ropeOnly: !!mat.ropeOnly,
  });
  addBeam(world, beam);
  return beam;
}

export function beamBetweenPoints(world, a, b, material = 'wood') {
  const mat = MATERIALS[material];
  const beam = makeBeam(a, b, {
    material,
    breakStrain: mat.breakStrain,
    stiffness: mat.stiffness,
    ropeOnly: !!mat.ropeOnly,
  });
  addBeam(world, beam);
  return beam;
}

export function pointAt(world, x, y, pinned = false) {
  const p = makePoint(x, y, { pinned });
  addPoint(world, p);
  return p;
}

// A crate: four points, four edges and a diagonal, so it holds its shape.
export function makeCrate(world, cx, cy, size = 34, material = 'wood') {
  const h = size / 2;
  const tl = pointAt(world, cx - h, cy - h);
  const tr = pointAt(world, cx + h, cy - h);
  const br = pointAt(world, cx + h, cy + h);
  const bl = pointAt(world, cx - h, cy + h);
  beamBetweenPoints(world, tl, tr, material);
  beamBetweenPoints(world, tr, br, material);
  beamBetweenPoints(world, br, bl, material);
  beamBetweenPoints(world, bl, tl, material);
  beamBetweenPoints(world, tl, br, material);
  return { tl, tr, br, bl };
}

// A tower of stacked crates with cross-bracing, ready to fall.
export function makeTower(world, x, baseY, floors, material = 'wood') {
  const size = 46;
  let prev = null;
  for (let f = 0; f < floors; f++) {
    const cy = baseY - size / 2 - f * size;
    const crate = makeCrate(world, x + (f % 2 === 0 ? 0 : 6), cy, size, material);
    if (prev) {
      beamBetweenPoints(world, prev.tl, crate.bl, material);
      beamBetweenPoints(world, prev.tr, crate.br, material);
    }
    prev = crate;
  }
  return prev;
}

// A truss bridge across a gap: a top chord, a bottom chord, verticals and
// diagonals, so the deck holds its shape under a cart instead of sagging
// like a rope. The end posts drop to the cliff edges to anchor it.
export function makeBridge(world, x1, x2, y, material = 'wood') {
  const span = x2 - x1;
  const depth = 26;
  const bays = Math.max(4, Math.round(span / 52));
  const step = span / bays;
  const tops = [];
  const bottoms = [];
  for (let i = 0; i <= bays; i++) {
    const px = x1 + step * i;
    const pinned = i === 0 || i === bays;
    tops.push(pointAt(world, px, y, pinned));
    bottoms.push(pointAt(world, px, y + depth));
  }
  for (let i = 0; i < bays; i++) {
    beamBetweenPoints(world, tops[i], tops[i + 1], material);
    beamBetweenPoints(world, bottoms[i], bottoms[i + 1], material);
    beamBetweenPoints(world, tops[i], bottoms[i], material);
    beamBetweenPoints(world, bottoms[i], tops[i + 1], material);
  }
  beamBetweenPoints(world, tops[bays], bottoms[bays], material);
  // End posts down to the cliff edge, so the bridge reads as anchored.
  const postL = pointAt(world, x1, y + 40, false);
  const postR = pointAt(world, x2, y + 40, false);
  beamBetweenPoints(world, bottoms[0], postL, material);
  beamBetweenPoints(world, bottoms[bays], postR, material);
  return tops;
}

// A crane: a pinned pivot, a rope, and a heavy ball at the end. The ball
// rides on the rope's end point, so it swings like a real pendulum.
export function makeCraneBall(world, pivotX, pivotY, length = 190, radius = 26) {
  const pivot = pointAt(world, pivotX, pivotY, true);
  const ball = makeCircle(pivotX, pivotY + length, radius, {
    kind: 'heavyBall', color: '#3c3f47', heavy: true, bouncy: 0.2,
  });
  addCircle(world, ball);
  const anchor = pointAt(world, pivotX, pivotY + length, false);
  beamBetweenPoints(world, pivot, anchor, 'rope');
  addFollower(world, ball, anchor, 'circleFollowsPoint');
  return { pivot, ball, anchor };
}

// A motor cart: two rolling wheels with a beam chassis hanging from them.
// The wheels are circles; the axle points are re-seated on the wheels every
// step by the game loop, so the chassis follows the wheels.
export function makeCart(world, x, y) {
  const wheelR = 17;
  const wl = makeCircle(x - 26, y, wheelR, { kind: 'wheel', color: '#2f333d', bouncy: 0.35 });
  const wr = makeCircle(x + 26, y, wheelR, { kind: 'wheel', color: '#2f333d', bouncy: 0.35 });
  addCircle(world, wl);
  addCircle(world, wr);
  const axL = pointAt(world, wl.x, wl.y);
  const axR = pointAt(world, wr.x, wr.y);
  addFollower(world, wl, axL, 'pointFollowsCircle');
  addFollower(world, wr, axR, 'pointFollowsCircle');
  const topL = pointAt(world, x - 26, y - 30);
  const topR = pointAt(world, x + 26, y - 30);
  beamBetweenPoints(world, axL, axR, 'steel');
  beamBetweenPoints(world, axL, topL, 'steel');
  beamBetweenPoints(world, axR, topR, 'steel');
  beamBetweenPoints(world, topL, topR, 'steel');
  beamBetweenPoints(world, axL, topR, 'steel');
  beamBetweenPoints(world, axR, topL, 'steel');
  return { wheels: [wl, wr], axles: [axL, axR], topL, topR };
}

export function flatGround(world) {
  addGround(world, makeGround(-40, GROUND_Y, WORLD_W + 40, GROUND_Y));
}

export function canyonGround(world, gapX1, gapX2) {
  addGround(world, makeGround(-40, GROUND_Y, gapX1, GROUND_Y));
  addGround(world, makeGround(gapX2, GROUND_Y, WORLD_W + 40, GROUND_Y));
}

// --- challenges -------------------------------------------------------------

export const LEVELS = [
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    brief: 'No budget, no goal. Build anything, then break it.',
    budget: Infinity,
    setup(world) {
      flatGround(world);
      makeTower(world, 300, GROUND_Y, 4);
      makeTower(world, 980, GROUND_Y, 3, 'stone');
      makeCrate(world, 640, GROUND_Y - 20, 40);
    },
    goal() { return { done: false, label: 'Free play — build and break' }; },
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    brief: 'Span the canyon with $40 of parts, then roll the cart across.',
    budget: 40,
    setup(world) {
      canyonGround(world, 430, 850);
      const cart = makeCart(world, 330, GROUND_Y - 18);
      return { cart };
    },
    goal(state) {
      const cart = state.cart;
      if (!cart) return { done: false, label: 'Build a bridge, then roll!' };
      const cx = (cart.wheels[0].x + cart.wheels[1].x) / 2;
      const cy = (cart.wheels[0].y + cart.wheels[1].y) / 2;
      // A cart that fell into the canyon is not a crossing, however far it got.
      if (cy > 700) return { done: false, label: 'The cart fell into the canyon — press R and rebuild!' };
      if (cx > 900) return { done: true, label: 'CROSSED! The cart made it over.' };
      if (cx > 640) return { done: false, label: 'Halfway across — hold together!' };
      return { done: false, label: 'Get the cart to the far side →' };
    },
  },
  {
    id: 'tower',
    name: 'Tower Trial',
    brief: 'Build the tallest tower you can with $30. It must stand 10 seconds.',
    budget: 30,
    setup(world) {
      flatGround(world);
    },
    goal(state) {
      const top = state.highestPointY ?? GROUND_Y;
      const height = Math.max(0, Math.round(GROUND_Y - top));
      if (state.standTimer >= 10 && height >= 150) {
        return { done: true, label: `STANDING! ${height}px tall for 10s.` };
      }
      return { done: false, label: `Tower height: ${height}px — hold 10s` };
    },
  },
  {
    id: 'orb',
    name: 'Guard the Orb',
    brief: 'A wrecking ball swings at the golden orb. Shield it with $25 of parts.',
    budget: 25,
    setup(world) {
      flatGround(world);
      const orb = makeCircle(640, GROUND_Y - 16, 16, {
        kind: 'orb', color: '#ffd94a', bouncy: 0.55,
      });
      addCircle(world, orb);
      makeCraneBall(world, 640, 120, 300, 30);
      return { orb };
    },
    goal(state) {
      if (state.orbLost) return { done: false, label: 'The orb was knocked away!' };
      if (state.elapsed >= 20) return { done: true, label: 'OR B SAVED! 20 seconds survived.' };
      return { done: false, label: `Protect the orb — ${Math.max(0, 20 - Math.floor(state.elapsed))}s left` };
    },
  },
];

// --- screenshot demo scenes -------------------------------------------------
// Each builds a fixed scene and returns { steps, focus } — steps is how many
// physics steps to run before the picture is taken.

export const DEMO_SCENES = {
  // Cover: bridge over the canyon, cart mid-crossing, crane ball swinging.
  bridge(world) {
    canyonGround(world, 430, 850);
    makeBridge(world, 430, 850, 600, 'wood');
    const cart = makeCart(world, 560, 583);
    cart.wheels[0].px -= 2.2;
    cart.wheels[1].px -= 2.2;
    makeCraneBall(world, 1080, 110, 210, 28);
    makeTower(world, 180, GROUND_Y, 3);
    return { steps: 55, cart };
  },
  // A tower coming apart: debris in the air, dust everywhere.
  collapse(world) {
    flatGround(world);
    makeTower(world, 640, GROUND_Y, 6);
    makeTower(world, 420, GROUND_Y, 4, 'stone');
    // The bomb drops straight onto the tower's crown — no sideways throw.
    const bomb = makeCircle(640, 180, 12, { kind: 'bomb', color: '#22242a', bouncy: 0.1 });
    addCircle(world, bomb);
    makeCraneBall(world, 150, 100, 200, 26);
    return { steps: 70 };
  },
  // The build moment: half a bridge, a ghost beam being placed, snap points.
  build(world) {
    canyonGround(world, 430, 850);
    makeBridge(world, 430, 640, 600, 'wood');
    makeTower(world, 1020, GROUND_Y, 3);
    makeCrate(world, 240, GROUND_Y - 20, 40);
    return { steps: 40, ghost: { x1: 640, y1: 600, x2: 730, y2: 585 } };
  },
  // The orb under attack: dome of beams around it, ball swinging in.
  orb(world) {
    flatGround(world);
    const orb = makeCircle(640, GROUND_Y - 16, 16, {
      kind: 'orb', color: '#ffd94a', bouncy: 0.55,
    });
    addCircle(world, orb);
    // A dome of steel beams over the orb: an arch from one side to the other.
    const dome = [];
    for (let i = 0; i <= 6; i++) {
      const a = (Math.PI * i) / 6;
      dome.push(pointAt(world, 640 + Math.cos(a) * 90, GROUND_Y - 8 - Math.sin(a) * 95, i === 0 || i === 6));
    }
    for (let i = 0; i < 6; i++) beamBetweenPoints(world, dome[i], dome[i + 1], 'steel');
    // Triangulate the arch so it cannot fold flat under its own weight.
    beamBetweenPoints(world, dome[0], dome[2], 'steel');
    beamBetweenPoints(world, dome[2], dome[4], 'steel');
    beamBetweenPoints(world, dome[4], dome[6], 'steel');
    beamBetweenPoints(world, dome[1], dome[5], 'steel');
    const crane = makeCraneBall(world, 640, 110, 330, 30);
    // Start the ball swinging toward the dome.
    crane.anchor.px -= 3.5;
    return { steps: 60, orb };
  },
};
