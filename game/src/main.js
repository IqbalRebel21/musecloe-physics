// WRECKSMITH — main.js
// The game itself: the loop, the mouse and keyboard, the budget, the goals
// and the win banner. Physics lives in physics.js, drawing in render.js,
// tools in tools.js — this file only wires them together.

import { createWorld, stepWorld, pointSpeed, circleSpeed } from './physics.js';
import { LEVELS, WORLD_W, WORLD_H, GROUND_Y } from './levels.js';
import { TOOLS, GRID, snapToGrid, findPointNear, findCircleNear, createDragState, placeBeam, spawnKind, spawnCost, eraseNear, detonate, quake, beamCost } from './tools.js';
import { MATERIALS } from './materials.js';
import { renderGame } from './render.js';
import { ensureAudio, sounds, setMuted, isMuted } from './audio.js';
import { shotFromUrl, setupShotScene, advanceShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const goalBanner = document.getElementById('goal-banner');
const budgetLabel = document.getElementById('budget');
const levelName = document.getElementById('level-name');
const levelBrief = document.getElementById('level-brief');
const timerLabel = document.getElementById('timer');
const toolbar = document.getElementById('toolbar');
const levelBar = document.getElementById('level-bar');

const game = {
  world: null,
  particles: [],
  shake: { strength: 0 },
  ghost: null,
  mouse: { x: 0, y: 0, inside: false, down: false },
  tool: TOOLS[0],
  drag: createDragState(),
  grabTarget: null,
  level: LEVELS[0],
  levelExtra: null,
  spent: 0,
  paused: false,
  elapsed: 0,
  standTimer: 0,
  highestPointY: GROUND_Y,
  orbLost: false,
  won: false,
  winShown: false,
  shotMode: 0,
  shotSteps: 0,
  shotDone: false,
  bombs: [],
  carts: [],
};
window.__game = game;

function budgetLeft() {
  if (!Number.isFinite(game.level.budget)) return Infinity;
  return game.level.budget - game.spent;
}

function canAfford(cost) {
  return budgetLeft() >= cost;
}

function charge(cost) {
  game.spent += cost;
  updateBudget();
}

function updateBudget() {
  if (!Number.isFinite(game.level.budget)) {
    budgetLabel.textContent = 'Budget: ∞ free play';
  } else {
    budgetLabel.textContent = `Budget: $${Math.max(0, budgetLeft())} of $${game.level.budget} left`;
  }
}

function updateGoal() {
  const state = {
    cart: game.levelExtra?.cart ?? null,
    orb: game.levelExtra?.orb ?? null,
    orbLost: game.orbLost,
    elapsed: game.elapsed,
    standTimer: game.standTimer,
    highestPointY: game.highestPointY,
  };
  const result = game.level.goal(state);
  goalBanner.textContent = result.label;
  goalBanner.classList.toggle('won', !!result.done);
  if (result.done && !game.winShown) {
    game.winShown = true;
    game.won = true;
    sounds.win();
  }
}

function loadLevel(level) {
  game.level = level;
  game.world = createWorld({ iterations: 8 });
  game.particles = [];
  game.shake = { strength: 0 };
  game.ghost = null;
  game.spent = 0;
  game.elapsed = 0;
  game.standTimer = 0;
  game.highestPointY = GROUND_Y;
  game.orbLost = false;
  game.won = false;
  game.winShown = false;
  game.bombs = [];
  game.carts = [];
  game.levelExtra = level.setup(game.world) ?? null;
  if (game.levelExtra?.cart) game.carts.push(game.levelExtra.cart);
  levelName.textContent = level.name;
  levelBrief.textContent = level.brief;
  updateBudget();
  updateGoal();
  document.querySelectorAll('#level-bar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.level === level.id);
  });
}

function buildToolbar() {
  toolbar.innerHTML = '';
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.dataset.tool = tool.id;
    const cost = tool.kind === 'beam'
      ? `$${MATERIALS[tool.material].cost}`
      : tool.kind === 'spawn'
        ? `$${spawnCost(tool.spawn)}`
        : 'free';
    btn.innerHTML = `<b>${tool.label}</b><span>${cost} · ${tool.key}</span>`;
    btn.addEventListener('click', () => selectTool(tool));
    toolbar.appendChild(btn);
  }
  selectTool(TOOLS[0]);
}

function selectTool(tool) {
  game.tool = tool;
  game.drag = createDragState();
  game.ghost = null;
  document.querySelectorAll('#toolbar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === tool.id);
  });
}

function buildLevelBar() {
  levelBar.innerHTML = '';
  for (const level of LEVELS) {
    const btn = document.createElement('button');
    btn.dataset.level = level.id;
    btn.textContent = level.name;
    btn.addEventListener('click', () => {
      ensureAudio();
      loadLevel(level);
      sounds.click();
    });
    levelBar.appendChild(btn);
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_W,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_H,
  };
}

function onMouseDown(event) {
  ensureAudio();
  const pos = canvasPos(event);
  game.mouse.down = true;
  game.mouse.x = pos.x;
  game.mouse.y = pos.y;
  const tool = game.tool;
  if (tool.kind === 'beam') {
    const sx = snapToGrid(pos.x);
    const sy = snapToGrid(pos.y);
    game.drag.active = true;
    game.drag.startX = sx;
    game.drag.startY = sy;
    game.drag.curX = sx;
    game.drag.curY = sy;
    game.ghost = { x1: sx, y1: sy, x2: sx, y2: sy };
  } else if (tool.kind === 'spawn') {
    const cost = spawnCost(tool.spawn);
    if (!canAfford(cost)) {
      goalBanner.textContent = 'Not enough budget for that part!';
      return;
    }
    const item = spawnKind(game.world, tool.spawn, snapToGrid(pos.x), snapToGrid(pos.y) - 10);
    if (item) {
      charge(cost);
      sounds.place();
      if (tool.spawn === 'bomb') {
        game.bombs.push({ circle: item, fuse: 1.4 });
      }
    }
  } else if (tool.kind === 'grab') {
    const p = findPointNear(game.world, pos.x, pos.y, 24);
    const c = findCircleNear(game.world, pos.x, pos.y, 10);
    game.grabTarget = p ?? c ?? null;
  } else if (tool.kind === 'erase') {
    const removed = eraseNear(game.world, pos.x, pos.y);
    if (removed) sounds.click();
  }
}

function onMouseMove(event) {
  const pos = canvasPos(event);
  game.mouse.x = pos.x;
  game.mouse.y = pos.y;
  game.mouse.inside = true;
  if (game.drag.active) {
    game.drag.curX = snapToGrid(pos.x);
    game.drag.curY = snapToGrid(pos.y);
    game.ghost = {
      x1: game.drag.startX, y1: game.drag.startY,
      x2: game.drag.curX, y2: game.drag.curY,
    };
  }
  if (game.grabTarget) {
    const t = game.grabTarget;
    const nx = pos.x;
    const ny = pos.y;
    // Dragging sets the point's velocity toward the cursor, so it swings.
    t.px = t.x - (nx - t.x) * 0.4;
    t.py = t.y - (ny - t.y) * 0.4;
    t.x = nx;
    t.y = ny;
  }
}

function onMouseUp() {
  game.mouse.down = false;
  if (game.drag.active) {
    const tool = game.tool;
    const cost = beamCost(game.world, tool);
    if (canAfford(cost)) {
      const beam = placeBeam(
        game.world, tool,
        game.drag.startX, game.drag.startY,
        game.drag.curX, game.drag.curY,
      );
      if (beam) {
        charge(cost);
        sounds.place();
      }
    } else {
      goalBanner.textContent = 'Not enough budget for that beam!';
    }
  }
  game.drag.active = false;
  game.ghost = null;
  game.grabTarget = null;
}

function onMouseLeave() {
  game.mouse.inside = false;
  game.ghost = null;
  game.grabTarget = null;
}

function updateBombs(dt) {
  for (const bomb of game.bombs) {
    bomb.fuse -= dt;
    if (bomb.fuse <= 0 && game.world.circles.includes(bomb.circle)) {
      game.world.circles = game.world.circles.filter((c) => c !== bomb.circle);
      detonate(game.world, bomb.circle, game.particles, game.shake);
      sounds.boom();
    }
  }
  game.bombs = game.bombs.filter((b) => b.fuse > 0);
}

function updateCarts(dt) {
  // The motor: each wheel is pushed forward until it rolls at cruise speed.
  // The axle points ride on the wheels (a follower in the engine), so the
  // chassis hangs from them and the bridge feels the cart's weight.
  for (const cart of game.carts) {
    for (const wheel of cart.wheels) {
      const vx = wheel.x - wheel.px;
      if (vx < 2.2) wheel.px -= 0.35;
    }
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function updateTowerTimer(dt, snappedCount) {
  if (game.level.id !== 'tower') return;
  let top = GROUND_Y;
  for (const p of game.world.points) {
    if (p.y < top) top = p.y;
  }
  game.highestPointY = top;
  const height = GROUND_Y - top;
  if (height >= 150 && snappedCount === 0) {
    game.standTimer += dt;
  } else if (snappedCount > 0) {
    game.standTimer = Math.max(0, game.standTimer - dt * 2);
  }
}

function updateOrbState() {
  if (game.level.id !== 'orb' || !game.levelExtra?.orb) return;
  const orb = game.levelExtra.orb;
  if (Math.abs(orb.x - 640) > 150 || orb.y < GROUND_Y - 260) {
    game.orbLost = true;
  }
}

function spawnDebris(beam) {
  const mx = (beam.a.x + beam.b.x) / 2;
  const my = (beam.a.y + beam.b.y) / 2;
  const mat = MATERIALS[beam.material];
  for (let i = 0; i < 8; i++) {
    game.particles.push({
      x: mx + (Math.random() - 0.5) * 20,
      y: my + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 260,
      vy: -40 - Math.random() * 160,
      life: 0.4 + Math.random() * 0.4, max: 0.8,
      size: 1.5 + Math.random() * 2.5,
      color: mat.color,
    });
  }
}

// One simulation step: bombs, cart motors, the physics itself, then the
// debris and sounds of anything that snapped. Both play mode and screenshot
// mode run this, so a frozen scene is the same physics as the live game.
function simulateStep(dt) {
  updateBombs(dt);
  updateCarts(dt);
  const snapped = stepWorld(game.world, dt);
  for (const beam of snapped) {
    spawnDebris(beam);
    const sound = MATERIALS[beam.material]?.snapSound ?? 'crack';
    sounds[sound]();
    game.shake.strength = Math.max(game.shake.strength, 5);
  }
  // Hard impacts thud.
  for (const c of game.world.circles) {
    if (circleSpeed(c) > 9 && c.y + c.r >= GROUND_Y - 2) sounds.thud(0.7);
  }
  updateParticles(dt);
  return snapped;
}

function frame() {
  requestAnimationFrame(frame);
  const dt = 1 / 60;
  if (game.paused) {
    renderGame(ctx, game, dt);
    return;
  }
  if (game.shotMode) {
    simulateStep(dt);
    renderGame(ctx, game, dt);
    advanceShot(game);
    return;
  }
  game.elapsed += dt;
  const snapped = simulateStep(dt);
  updateTowerTimer(dt, snapped.length);
  updateOrbState();
  updateGoal();
  const mins = Math.floor(game.elapsed / 60);
  const secs = Math.floor(game.elapsed % 60).toString().padStart(2, '0');
  timerLabel.textContent = `⏱ ${mins}:${secs}`;
  renderGame(ctx, game, dt);
}

function bindControls() {
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') {
      e.preventDefault();
      game.paused = !game.paused;
      goalBanner.textContent = game.paused ? 'Paused — press Space to resume' : game.level.brief;
    } else if (e.key === 'r' || e.key === 'R') {
      loadLevel(game.level);
    } else if (e.key === 'q' || e.key === 'Q') {
      quake(game.world, game.shake);
      sounds.thud(1);
    } else if (e.key === 'g' || e.key === 'G') {
      game.world.gravity = -game.world.gravity;
      goalBanner.textContent = game.world.gravity < 0 ? 'Gravity flipped — everything falls UP!' : 'Gravity back to normal.';
    } else if (e.key === 'm' || e.key === 'M') {
      setMuted(!isMuted());
    } else {
      const tool = TOOLS.find((t) => t.key === e.key);
      if (tool) selectTool(tool);
    }
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    game.paused = !game.paused;
  });
  document.getElementById('btn-restart').addEventListener('click', () => loadLevel(game.level));
  document.getElementById('btn-quake').addEventListener('click', () => {
    quake(game.world, game.shake);
    sounds.thud(1);
  });
  document.getElementById('btn-gravity').addEventListener('click', () => {
    game.world.gravity = -game.world.gravity;
  });
  document.getElementById('btn-mute').addEventListener('click', (e) => {
    setMuted(!isMuted());
    e.target.textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  });
}

buildToolbar();
buildLevelBar();
bindControls();

const shot = shotFromUrl();
if (shot > 0) {
  game.shotMode = shot;
  setupShotScene(game, shot);
  document.getElementById('hud').style.display = 'none';
  document.getElementById('help').style.display = 'none';
} else {
  loadLevel(LEVELS[0]);
}
requestAnimationFrame(frame);
