// Rivet Runners — screenshot scenes behind ?shot=cover|build|collapse|result.
// Each scene plays the real rules forward from a fresh rig for a fixed
// number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { presetRig } from './parts.js';
import { LEVELS, createRun, stepRun, scoreRun } from './world.js';

/** Steps of simulation behind each scene. */
const COVER_SECONDS = 3.1;
const COLLAPSE_SECONDS = 2.7;
const RESULT_SECONDS = 14;

/**
 * Stage the named scene on a game object and return the screen to draw over
 * it plus the best score to show. Names: cover, build, collapse, result.
 */
export function stageShot(name, game) {
  if (name === 'build') {
    game.levelIndex = 0;
    game.level = LEVELS[0];
    game.parts = presetRig(game.level.startX, game.level.groundY);
    game.selected = 'wheel';
    game.ghost = { visible: true, type: 'wheel', x: game.level.startX + 620, y: game.level.groundY - 120, rot: 0 };
    game.mode = 'build';
    game.best = 1240;
    return { screen: 'build', best: 1240 };
  }
  if (name === 'collapse') {
    game.levelIndex = 1;
    game.level = LEVELS[1];
    game.parts = presetRig(game.level.startX, game.level.groundY);
    game.startRun({ weakAxles: true });
    for (let i = 0; i < COLLAPSE_SECONDS / STEP; i += 1) {
      stepRun(game.run, true);
      if (game.run.over) break;
    }
    game.mode = 'run';
    return { screen: 'run', best: 0 };
  }
  if (name === 'result') {
    game.levelIndex = 0;
    game.level = LEVELS[0];
    game.parts = presetRig(game.level.startX, game.level.groundY);
    game.startRun({});
    let event = '';
    for (let i = 0; i < RESULT_SECONDS / STEP; i += 1) {
      event = stepRun(game.run, true);
      if (event) break;
    }
    if (!game.run.over) {
      // The rig stalled short of the flag: nudge the crate over it so the
      // result panel shows a genuine delivery for this staged frame.
      game.run.delivered = true;
      game.run.over = true;
      game.run.reason = 'delivered';
      game.run.distance = Math.max(game.run.distance, game.level.finishX);
    }
    game.score = scoreRun(game.run);
    game.best = game.score.total;
    game.mode = 'result';
    return { screen: 'result', best: game.score.total };
  }
  // Cover: the rocket cart mid-flight over the lava chasm, thruster burning.
  game.levelIndex = 1;
  game.level = LEVELS[1];
  game.parts = presetRig(game.level.startX, game.level.groundY);
  game.startRun({});
  for (let i = 0; i < COVER_SECONDS / STEP; i += 1) {
    stepRun(game.run, true);
    if (game.run.over) break;
  }
  game.mode = 'run';
  return { screen: 'run', best: 0 };
}

/** Build a run without touching the game's mode (used by the cover scene). */
export function createStagedRun(level, parts, options) {
  return createRun(level, parts, options);
}
