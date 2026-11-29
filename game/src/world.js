// Rivet Runners — the three gauntlet levels and the run itself: terrain
// polylines, lava pools, the finish line, run timing, delivery and scoring.

import { STEP, MAX_RUN_SECONDS } from './config.js';
import { buildVehicle, bodyCentre, cargoAlive, cargoReach, survivingLinks } from './parts.js';
import { stepPhysics } from './physics.js';

/** A ground polyline is a list of [x, y] points; gaps between polylines are jumps. */
export const LEVELS = [
  {
    id: 1,
    name: 'Dusty Crossing',
    tagline: 'One ramp, one gap. Learn to drive.',
    startX: 0,
    groundY: 560,
    finishX: 1560,
    terrain: [
      [[-80, 560], [480, 560], [620, 470], [940, 470]],
      [[1040, 540], [1400, 540], [1560, 470], [1900, 470]],
    ],
    lava: [{ x1: 940, x2: 1040, y: 620 }],
    hills: [{ x: 300, y: 560, w: 420, h: 90 }, { x: 1500, y: 470, w: 380, h: 70 }],
  },
  {
    id: 2,
    name: 'Lava Chasm',
    tagline: 'A wide burning gap. Mind the jump, mind the cargo.',
    startX: 0,
    groundY: 560,
    finishX: 2000,
    terrain: [
      [[-80, 560], [480, 560], [620, 460], [820, 460]],
      [[940, 520], [1300, 520], [1460, 440], [1800, 440], [2000, 440], [2300, 440]],
    ],
    lava: [{ x1: 820, x2: 940, y: 620 }],
    hills: [{ x: 200, y: 560, w: 380, h: 110 }, { x: 1700, y: 440, w: 420, h: 80 }],
  },
  {
    id: 3,
    name: 'The Gauntlet',
    tagline: 'Two gaps, one last climb. Only a stout rig delivers.',
    startX: 0,
    groundY: 560,
    finishX: 2900,
    terrain: [
      [[-80, 560], [480, 560], [620, 470], [760, 470]],
      [[860, 540], [1180, 540], [1320, 450], [1560, 450]],
      [[1660, 540], [2000, 540], [2160, 460], [2600, 460], [2900, 380], [3200, 380]],
    ],
    lava: [
      { x1: 760, x2: 860, y: 620 },
      { x1: 1560, x2: 1660, y: 620 },
    ],
    hills: [{ x: 180, y: 560, w: 360, h: 100 }, { x: 1200, y: 450, w: 400, h: 90 }, { x: 2600, y: 380, w: 460, h: 90 }],
  },
];

/** Turn a level's polylines into collision segments. */
export function levelSegments(level) {
  const segments = [];
  for (const line of level.terrain) {
    for (let i = 0; i < line.length - 1; i += 1) {
      segments.push({ x1: line[i][0], y1: line[i][1], x2: line[i + 1][0], y2: line[i + 1][1] });
    }
  }
  return segments;
}

/** Fresh run state for a level and a list of placed parts. */
export function createRun(level, parts, options = {}) {
  return {
    level,
    body: buildVehicle(parts, options),
    segments: levelSegments(level),
    time: 0,
    distance: 0,
    delivered: false,
    over: false,
    reason: '',
    cost: options.cost ?? 0,
    startLinks: 0,
    cameraX: 0,
  };
}

/** Score a finished run: distance + cargo bonus + surviving parts − material cost. */
export function scoreRun(run) {
  const distance = Math.max(0, Math.floor(run.distance));
  const cargoBonus = run.delivered ? 500 : 0;
  const partsBonus = survivingLinks(run.body) * 20;
  const timeBonus = run.delivered ? Math.max(0, Math.floor((MAX_RUN_SECONDS - run.time) * 10)) : 0;
  const total = distance + cargoBonus + partsBonus + timeBonus - run.cost;
  return { distance, cargoBonus, partsBonus, timeBonus, cost: run.cost, total: Math.max(0, total) };
}

/** Is the rig still moving anything at all (any live wheel or beam node)? */
export function rigAlive(run) {
  return run.body.particles.some((p) => !p.dead && !p.cargo);
}

/**
 * Advance one fixed step of a run. Returns an event string ('delivered',
 * 'lost', 'wrecked', 'timeout') when the run ends on this step, else ''.
 */
export function stepRun(run, running) {
  if (run.over) return '';
  run.time += STEP;
  stepPhysics(run.body, run.segments, run.level.terrain, run.level.lava, running);
  const reach = cargoReach(run.body);
  if (reach > run.distance) run.distance = reach;
  const centre = bodyCentre(run.body);
  const targetX = Math.max(0, Math.min(centre.x - 480, run.level.finishX + 300 - 960));
  run.cameraX += (targetX - run.cameraX) * 0.08;

  if (run.delivered === false && cargoAlive(run.body) && reach >= run.level.finishX) {
    run.delivered = true;
    run.over = true;
    run.reason = 'delivered';
    return 'delivered';
  }
  if (!cargoAlive(run.body)) {
    run.over = true;
    run.reason = 'lost';
    return 'lost';
  }
  if (!rigAlive(run)) {
    run.over = true;
    run.reason = 'wrecked';
    return 'wrecked';
  }
  if (run.time >= MAX_RUN_SECONDS) {
    run.over = true;
    run.reason = 'timeout';
    return 'timeout';
  }
  return '';
}
