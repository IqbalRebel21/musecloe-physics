// WRECKSMITH — shots.js
// Screenshot mode: ?shot=1..4 in the page URL builds one fixed demo scene,
// runs the physics a set number of steps, then freezes — so a headless
// browser captures the same moment every time. These are real renders of the
// game's own code, not pictures drawn for the dossier.

import { createWorld } from './physics.js';
import { DEMO_SCENES } from './levels.js';

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const n = Number.parseInt(params.get('shot') ?? '', 10);
  if (n >= 1 && n <= 4) return n;
  return 0;
}

// Build the scene for shot n and return how many physics steps to run.
export function setupShotScene(game, n) {
  const names = ['bridge', 'collapse', 'build', 'orb'];
  const key = names[n - 1];
  const world = createWorld({ iterations: 8 });
  const result = DEMO_SCENES[key](world);
  game.world = world;
  game.particles = [];
  game.shake = { strength: 0 };
  game.ghost = result.ghost ?? null;
  game.shotSteps = result.steps;
  game.shotDone = false;
  game.paused = false;
  // The toolbar in the screenshots shows the tool that fits the scene.
  game.tool = key === 'build'
    ? { id: 'beam-wood', kind: 'beam', material: 'wood', label: 'Wood beam', key: '1' }
    : { id: 'grab', kind: 'grab', label: 'Grab / drag', key: '9' };
  return result;
}

// Run one frozen step per animation frame until the scene is ready.
export function advanceShot(game) {
  if (game.shotDone) return true;
  game.shotSteps -= 1;
  if (game.shotSteps <= 0) {
    game.shotDone = true;
    window.__shotReady = true;
    return true;
  }
  return false;
}
