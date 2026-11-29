// Rivet Runners — toolbar, buttons and panels: where every clickable control
// sits on the canvas and what label, cost and help text it carries.

import { PART_ORDER, PART_TYPES, TOOLBAR, VIEW_WIDTH } from './config.js';

/** Toolbar part buttons, laid out left to right across the bottom strip. */
export function toolbarButtons() {
  const buttons = [];
  let x = 16;
  for (const id of PART_ORDER) {
    const part = PART_TYPES[id];
    buttons.push({
      id, label: part.label, cost: part.cost, hint: part.hint,
      x, y: TOOLBAR.y + 10, w: 118, h: 40,
    });
    x += 126;
  }
  return buttons;
}

/** The big action buttons on the right of the toolbar. */
export function actionButtons(mode) {
  const y = TOOLBAR.y + 10;
  if (mode === 'build') {
    return [
      { id: 'launch', label: 'LAUNCH!', x: VIEW_WIDTH - 330, y, w: 150, h: 40, hot: true },
      { id: 'clear', label: 'Clear', x: VIEW_WIDTH - 168, y, w: 76, h: 40, hot: false },
      { id: 'demo', label: 'Demo rig', x: VIEW_WIDTH - 84, y, w: 68, h: 40, hot: false },
    ];
  }
  return [
    { id: 'rebuild', label: 'Rebuild', x: VIEW_WIDTH - 330, y, w: 150, h: 40, hot: true },
    { id: 'retry', label: 'Retry', x: VIEW_WIDTH - 168, y, w: 76, h: 40, hot: false },
    { id: 'levels', label: 'Levels', x: VIEW_WIDTH - 84, y, w: 68, h: 40, hot: false },
  ];
}

/** Level picker cards shown on the title / levels screen. */
export function levelCards(levels) {
  return levels.map((level, i) => ({
    level,
    x: 140 + i * 360,
    y: 250,
    w: 320,
    h: 190,
  }));
}

/** Result panel geometry, centred on the canvas. */
export function resultPanel() {
  return { x: 340, y: 130, w: 600, h: 400 };
}

/** Buttons inside the result panel. */
export function resultButtons(delivered, levelId) {
  const panel = resultPanel();
  const buttons = [
    { id: 'rebuild', label: 'Rebuild rig', x: panel.x + 30, y: panel.y + 320, w: 170, h: 44, hot: true },
    { id: 'retry', label: 'Run it again', x: panel.x + 215, y: panel.y + 320, w: 170, h: 44, hot: false },
  ];
  if (delivered && levelId < 3) {
    buttons.push({ id: 'next', label: 'Next level →', x: panel.x + 400, y: panel.y + 320, w: 170, h: 44, hot: false });
  }
  return buttons;
}

/** Title-screen buttons. */
export function titleButtons() {
  return [
    { id: 'play', label: 'START BUILDING', x: 490, y: 470, w: 300, h: 56, hot: true },
    { id: 'how', label: 'How to play', x: 490, y: 540, w: 300, h: 44, hot: false },
  ];
}

/** One-line score breakdown rows for the result panel. */
export function scoreRows(score) {
  return [
    { label: 'Distance driven', value: `${score.distance} m` },
    { label: 'Cargo delivered', value: score.cargoBonus > 0 ? `+${score.cargoBonus}` : '—' },
    { label: 'Parts survived', value: `+${score.partsBonus}` },
    { label: 'Time bonus', value: score.timeBonus > 0 ? `+${score.timeBonus}` : '—' },
    { label: 'Material cost', value: `−${score.cost}` },
  ];
}
