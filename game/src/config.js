// Rivet Runners — shared constants: canvas size, physics step, part catalogue and costs.
// Every number the other modules use lives here so the balance can be tuned in one place.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const STEP = 1 / 60;
export const GRAVITY = 900;
export const GRID = 20;
export const MAX_RUN_SECONDS = 25;
export const BEST_KEY = 'rivet-runners-best';

/** Build-area bounds in world coordinates (the start of the current level). */
export const BUILD_AREA = { x: 60, y: 140, width: 1000, height: 430 };

/** Toolbar strip at the bottom of the canvas. */
export const TOOLBAR = { y: 636, height: 84 };

/** One catalogue entry per buildable part: id, label, cost, short help text. */
export const PART_TYPES = {
  beam: { id: 'beam', label: 'Beam', cost: 10, hint: 'Click to place a riveted beam. Press R to rotate.' },
  wheel: { id: 'wheel', label: 'Wheel', cost: 25, hint: 'Click near a beam to bolt on a motor wheel.' },
  spring: { id: 'spring', label: 'Spring', cost: 15, hint: 'Click two beam ends to join them with a spring strut.' },
  thruster: { id: 'thruster', label: 'Thruster', cost: 30, hint: 'Click a beam to bolt on a rocket thruster.' },
  cargo: { id: 'cargo', label: 'Cargo', cost: 0, hint: 'Click to strap the delivery crate to your rig.' },
  erase: { id: 'erase', label: 'Erase', cost: 0, hint: 'Click a part to remove it. Costs nothing.' },
};
export const PART_ORDER = ['beam', 'wheel', 'spring', 'thruster', 'cargo', 'erase'];

/** Colours used across the renderer, kept in one place. */
export const COLORS = {
  skyTop: '#1c2f57',
  skyBottom: '#7fb2d9',
  sun: '#ffd76a',
  ground: '#6b4a2f',
  groundTop: '#8a6a42',
  rock: '#5d5a55',
  lava: '#ff5a1f',
  lavaGlow: '#ffb347',
  metal: '#9aa7b5',
  metalDark: '#5d6b7a',
  wood: '#b07a3f',
  woodDark: '#7d5527',
  rubber: '#22262b',
  cargo: '#c98f2e',
  cargoDark: '#8a6118',
  spring: '#e8b13c',
  thruster: '#d94f30',
  accent: '#ffd23f',
  panel: '#101820',
  panelEdge: '#2e4256',
  text: '#f2f0e6',
  muted: '#aab8c4',
  good: '#7ee787',
  bad: '#ff6b5e',
};

/** Keyboard shortcuts, named so the help line can list them. */
export const KEYS = {
  launch: 'Space',
  rebuild: 'KeyR',
  reset: 'KeyT',
  nextLevel: 'KeyN',
  prevLevel: 'KeyP',
};
