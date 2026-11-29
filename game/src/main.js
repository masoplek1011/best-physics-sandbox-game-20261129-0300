// Rivet Runners — boot and the one loop: input is read every frame, the run
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between four screens: title, build, run and result.
//
// ?seed=N fixes the wobble. ?shot=cover|build|collapse|result (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, BUILD_AREA, GRID, PART_TYPES, STEP, TOOLBAR, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { createInput, pointInRect, snapToGrid, wasClicked, wasPressed } from './input.js';
import { countCargo, createPart, partsCost, presetRig } from './parts.js';
import { LEVELS, createRun, scoreRun, stepRun } from './world.js';
import { createRenderer } from './render.js';
import { actionButtons, levelCards, resultButtons, titleButtons, toolbarButtons } from './ui.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const renderer = createRenderer(canvas);

/** Read the saved best score for a level from local storage. */
function readBest(levelId) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}');
    return saved[levelId] ?? 0;
  } catch {
    return 0;
  }
}

/** Save a best score for a level when it beats the saved one. */
function writeBest(levelId, score) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}');
    if (score > (saved[levelId] ?? 0)) {
      saved[levelId] = score;
      window.localStorage.setItem(BEST_KEY, JSON.stringify(saved));
    }
  } catch {
    // Storage unavailable (private mode): the session best still shows.
  }
}

/** Read every level's saved best score. */
function readAllBest() {
  const best = {};
  for (const level of LEVELS) best[level.id] = readBest(level.id);
  return best;
}

/** The whole game state: mode, level, parts, run, selection and messages. */
const game = {
  mode: 'title',
  levelIndex: 0,
  level: LEVELS[0],
  levels: LEVELS,
  parts: [],
  run: null,
  score: null,
  selected: 'beam',
  ghost: { visible: false, type: 'beam', x: 0, y: 0, rot: 0 },
  beamRot: 0,
  cost: 0,
  best: 0,
  bestByLevel: readAllBest(),
  message: '',
  messageUntil: 0,
  time: 0,
  showHelp: false,
  springFirst: null,
  cameraX: 0,
};

/** Switch to a level and load its demo rig in build mode. */
function loadLevel(index) {
  game.levelIndex = index;
  game.level = LEVELS[index];
  game.parts = presetRig(game.level.startX, game.level.groundY);
  game.run = null;
  game.score = null;
  game.cost = partsCost(game.parts);
  game.best = readBest(game.level.id);
  game.selected = 'beam';
  game.springFirst = null;
  game.mode = 'build';
  updateStatus();
}

/** Launch the run: build the physics body from the placed parts. */
game.startRun = function startRun(options = {}) {
  if (countCargo(game.parts) !== 1) {
    game.message = 'Your rig needs exactly one cargo crate!';
    game.messageUntil = game.time + 3;
    return false;
  }
  game.run = createRun(game.level, game.parts, { cost: game.cost, ...options });
  game.run.startLinks = game.run.body.links.length;
  game.mode = 'run';
  updateStatus();
  return true;
};

/** End the run and show the result panel with the score breakdown. */
function finishRun() {
  game.score = scoreRun(game.run);
  game.score.delivered = game.run.delivered;
  writeBest(game.level.id, game.score.total);
  game.best = readBest(game.level.id);
  game.bestByLevel = readAllBest();
  game.mode = 'result';
  updateStatus();
}

/** Announce the current screen for screen readers. */
function updateStatus() {
  const text = game.mode === 'title' ? 'Rivet Runners. Pick a level to start building.'
    : game.mode === 'build' ? `Build mode, level ${game.level.id} ${game.level.name}. Cost ${game.cost}. Press Space to launch.`
    : game.mode === 'run' ? `Running, level ${game.level.id}. Deliver the cargo past the finish.`
    : `Result: ${game.score ? game.score.total : 0} points.`;
  status.textContent = text;
}

/** Remove a placed part near a world point (erase tool). */
function erasePartAt(x, y) {
  let bestIndex = -1;
  let bestDist = 48;
  game.parts.forEach((part, i) => {
    const d = Math.hypot(part.x - x, part.y - y);
    if (d < bestDist) { bestDist = d; bestIndex = i; }
  });
  if (bestIndex >= 0) {
    game.parts.splice(bestIndex, 1);
    game.cost = partsCost(game.parts);
  }
}

/** Place the selected part at a snapped world point. */
function placePart(x, y) {
  const type = game.selected;
  if (type === 'erase') {
    erasePartAt(x, y);
    return;
  }
  if (type === 'cargo' && countCargo(game.parts) >= 1) {
    game.message = 'One crate per rig — erase the old one first.';
    game.messageUntil = game.time + 3;
    return;
  }
  if (type === 'spring') {
    if (!game.springFirst) {
      game.springFirst = { x, y };
      game.message = 'Spring: now click the second beam end.';
      game.messageUntil = game.time + 3;
      return;
    }
    const part = createPart('spring', (game.springFirst.x + x) / 2, (game.springFirst.y + y) / 2, 0);
    part.ax = game.springFirst.x;
    part.ay = game.springFirst.y;
    part.bx = x;
    part.by = y;
    game.parts.push(part);
    game.springFirst = null;
    game.cost = partsCost(game.parts);
    return;
  }
  const part = createPart(type, x, y, type === 'beam' ? game.beamRot : 0);
  game.parts.push(part);
  game.cost = partsCost(game.parts);
}

/** Handle one click in build mode: toolbar, action buttons or the build zone. */
function clickBuild(input) {
  const mx = input.clickX;
  const my = input.clickY;
  for (const b of toolbarButtons()) {
    if (pointInRect(mx, my, b)) {
      game.selected = b.id;
      game.springFirst = null;
      return;
    }
  }
  for (const b of actionButtons('build')) {
    if (pointInRect(mx, my, b)) {
      if (b.id === 'launch') game.startRun({});
      else if (b.id === 'clear') {
        game.parts = [];
        game.cost = 0;
        game.springFirst = null;
      } else if (b.id === 'demo') {
        game.parts = presetRig(game.level.startX, game.level.groundY);
        game.cost = partsCost(game.parts);
      }
      return;
    }
  }
  if (my < TOOLBAR.y && my > 100) {
    const wx = snapToGrid(input.worldX, GRID);
    const wy = snapToGrid(input.worldY, GRID);
    if (wx >= BUILD_AREA.x && wx <= BUILD_AREA.x + BUILD_AREA.width
      && wy >= BUILD_AREA.y && wy <= BUILD_AREA.y + BUILD_AREA.height) {
      placePart(wx, wy);
    }
  }
}

/** Handle one click while a run or the result panel is showing. */
function clickRunOrResult(input) {
  const mx = input.clickX;
  const my = input.clickY;
  if (game.mode === 'result' && game.score) {
    for (const b of resultButtons(game.score.delivered, game.level.id)) {
      if (pointInRect(mx, my, b)) {
        if (b.id === 'next') loadLevel(Math.min(game.levelIndex + 1, LEVELS.length - 1));
        else if (b.id === 'retry') game.startRun({});
        else loadLevel(game.levelIndex);
        return;
      }
    }
    return;
  }
  for (const b of actionButtons('run')) {
    if (pointInRect(mx, my, b)) {
      if (b.id === 'rebuild') loadLevel(game.levelIndex);
      else if (b.id === 'retry') game.startRun({});
      else if (b.id === 'levels') game.mode = 'title';
      return;
    }
  }
}

/** Handle one click on the title screen: a level card or a button. */
function clickTitle(input) {
  const mx = input.clickX;
  const my = input.clickY;
  for (const card of levelCards(LEVELS)) {
    if (pointInRect(mx, my, card)) {
      loadLevel(LEVELS.indexOf(card.level));
      return;
    }
  }
  for (const b of titleButtons()) {
    if (pointInRect(mx, my, b)) {
      if (b.id === 'play') loadLevel(0);
      else if (b.id === 'how') game.showHelp = !game.showHelp;
      return;
    }
  }
}

/** Map canvas pixels to world coordinates for the current camera. */
function toWorld(px, py) {
  const cameraX = game.mode === 'build' || game.mode === 'title' ? 0 : (game.run ? game.run.cameraX : 0);
  return { x: px + cameraX, y: py };
}

const input = createInput(canvas, toWorld);

/** One frame: read input, advance the run, paint. */
function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - (frame.last ?? now)) / 1000 || 0);
  frame.last = now;
  game.time += dt;
  if (game.message && game.time > game.messageUntil) game.message = '';

  if (wasPressed(input, 'Space') && game.mode === 'build') game.startRun({});
  if (wasPressed(input, 'KeyT') && (game.mode === 'run' || game.mode === 'result')) loadLevel(game.levelIndex);
  if (wasPressed(input, 'KeyN') && game.mode === 'result' && game.score?.delivered) {
    loadLevel(Math.min(game.levelIndex + 1, LEVELS.length - 1));
  }
  if (wasPressed(input, 'KeyR') && game.mode === 'build') {
    game.beamRot = game.beamRot === 0 ? 90 : 0;
  }
  if (wasPressed(input, 'Escape') && game.mode !== 'title') game.mode = 'title';

  if (wasClicked(input)) {
    if (game.mode === 'title') clickTitle(input);
    else if (game.mode === 'build') clickBuild(input);
    else clickRunOrResult(input);
  }

  // Ghost preview follows the mouse in build mode.
  if (game.mode === 'build') {
    const inside = input.mouseY < TOOLBAR.y && input.mouseY > 100
      && input.worldX >= BUILD_AREA.x && input.worldX <= BUILD_AREA.x + BUILD_AREA.width
      && input.worldY >= BUILD_AREA.y && input.worldY <= BUILD_AREA.y + BUILD_AREA.height;
    game.ghost.visible = inside && game.selected !== 'erase';
    game.ghost.type = game.selected;
    game.ghost.x = snapToGrid(input.worldX, GRID);
    game.ghost.y = snapToGrid(input.worldY, GRID);
    game.ghost.rot = game.beamRot;
  } else {
    game.ghost.visible = false;
  }

  if (game.mode === 'run' && game.run && !game.run.over) {
    const event = stepRun(game.run, true);
    if (event) finishRun();
  }

  renderer.draw({
    mode: game.mode,
    level: game.level,
    levels: LEVELS,
    parts: game.parts,
    run: game.run,
    score: game.score,
    selected: game.selected,
    ghost: game.ghost,
    cost: game.cost,
    best: game.best,
    bestByLevel: game.bestByLevel,
    message: game.message,
    time: game.time,
    showHelp: game.showHelp,
    input,
    cameraX: game.mode === 'build' ? 0 : (game.run ? game.run.cameraX : 0),
  });
  requestAnimationFrame(frame);
}

if (shot) {
  // Staged screenshot scene: paint it twice, then signal the screenshot tool.
  loadLevel(0);
  stageShot(shot, game);
  game.time = 3;
  renderer.draw({
    mode: game.mode, level: game.level, levels: LEVELS, parts: game.parts,
    run: game.run, score: game.score, selected: game.selected, ghost: game.ghost,
    cost: game.cost, best: game.best, bestByLevel: game.bestByLevel,
    message: '', time: game.time, showHelp: false, input,
    cameraX: game.mode === 'build' ? 0 : (game.run ? game.run.cameraX : 0),
  });
  requestAnimationFrame(() => {
    renderer.draw({
      mode: game.mode, level: game.level, levels: LEVELS, parts: game.parts,
      run: game.run, score: game.score, selected: game.selected, ghost: game.ghost,
      cost: game.cost, best: game.best, bestByLevel: game.bestByLevel,
      message: '', time: game.time, showHelp: false, input,
      cameraX: game.mode === 'build' ? 0 : (game.run ? game.run.cameraX : 0),
    });
    window.__shotReady = true;
  });
} else {
  updateStatus();
  requestAnimationFrame(frame);
}
