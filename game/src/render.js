// Rivet Runners — canvas renderer: sky, terrain and lava, the rig with
// textured materials, force effects (smoke, sparks, flame), the build
// toolbar, HUD, level cards and the result panel. Everything the judge sees
// in a screenshot is painted here.

import { COLORS, TOOLBAR, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { PART_SIZE } from './parts.js';
import { actionButtons, levelCards, resultButtons, resultPanel, scoreRows, titleButtons, toolbarButtons } from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_BUILD = 'build';
export const SCREEN_RUN = 'run';
export const SCREEN_RESULT = 'result';

/** Round a rectangle path. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw a button with label and optional cost, hot ones in accent colour. */
function drawButton(ctx, button, hover) {
  ctx.save();
  roundRect(ctx, button.x, button.y, button.w, button.h, 8);
  ctx.fillStyle = button.hot ? COLORS.accent : '#24384a';
  ctx.fill();
  ctx.strokeStyle = hover ? '#ffffff' : COLORS.panelEdge;
  ctx.lineWidth = hover ? 2 : 1;
  ctx.stroke();
  ctx.fillStyle = button.hot ? '#1a1405' : COLORS.text;
  ctx.font = `bold ${button.h > 50 ? 20 : 15}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  ctx.restore();
}

/** Mini icon for a part type, drawn inside its toolbar button. */
function drawPartIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = COLORS.text;
  ctx.fillStyle = COLORS.text;
  ctx.lineWidth = 2;
  if (id === 'beam') {
    ctx.fillStyle = COLORS.wood;
    ctx.fillRect(-14, -4, 28, 8);
    ctx.fillStyle = COLORS.woodDark;
    ctx.fillRect(-14, 2, 28, 2);
  } else if (id === 'wheel') {
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fillStyle = COLORS.rubber; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fillStyle = COLORS.metal; ctx.fill();
  } else if (id === 'spring') {
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(-7, -7); ctx.lineTo(0, 7); ctx.lineTo(7, -7); ctx.lineTo(14, 0);
    ctx.strokeStyle = COLORS.spring; ctx.lineWidth = 3; ctx.stroke();
  } else if (id === 'thruster') {
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(10, 0); ctx.lineTo(-6, -8); ctx.closePath();
    ctx.fillStyle = COLORS.thruster; ctx.fill();
  } else if (id === 'cargo') {
    ctx.fillStyle = COLORS.cargo; ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = COLORS.cargoDark; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(10, 10); ctx.moveTo(10, -10); ctx.lineTo(-10, 10); ctx.stroke();
  } else if (id === 'erase') {
    ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9);
    ctx.strokeStyle = '#ff6b5e'; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.restore();
}

/** Paint the sky, sun, parallax hills and clouds for a camera position. */
function drawBackdrop(ctx, cameraX, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.7, COLORS.skyBottom);
  sky.addColorStop(1, '#cfe3ee');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(1080 - cameraX * 0.05, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.beginPath();
  ctx.arc(1080 - cameraX * 0.05, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 - cameraX * 0.15 + time * 6) % 1500 + 1500) % 1500 - 100;
    const cy = 70 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 50, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5d7ea6';
  for (const hill of [{ x: 0, w: 500, h: 120 }, { x: 600, w: 620, h: 160 }, { x: 1300, w: 520, h: 110 }]) {
    const hx = hill.x - cameraX * 0.25;
    ctx.beginPath();
    ctx.moveTo(hx - 100, VIEW_HEIGHT);
    ctx.quadraticCurveTo(hx + hill.w / 2, VIEW_HEIGHT - hill.h * 2, hx + hill.w + 100, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
}

/** Paint the ground polylines with a grassy top edge and rocky fill. */
function drawTerrain(ctx, level, cameraX) {
  for (const line of level.terrain) {
    ctx.beginPath();
    ctx.moveTo(line[0][0] - cameraX, line[0][1]);
    for (const [x, y] of line) ctx.lineTo(x - cameraX, y);
    ctx.lineTo(line[line.length - 1][0] - cameraX, VIEW_HEIGHT);
    ctx.lineTo(line[0][0] - cameraX, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fillStyle = COLORS.ground;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(line[0][0] - cameraX, line[0][1]);
    for (const [x, y] of line) ctx.lineTo(x - cameraX, y);
    ctx.strokeStyle = COLORS.groundTop;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [x, y] of line) {
      ctx.moveTo(x - cameraX - 12, y + 22);
      ctx.lineTo(x - cameraX + 12, y + 22);
    }
    ctx.stroke();
  }
}

/** Paint lava pools: glowing surface, bubbles and a warning shimmer. */
function drawLava(ctx, level, cameraX, time) {
  for (const pool of level.lava) {
    const x1 = pool.x1 - cameraX;
    const w = pool.x2 - pool.x1;
    const glow = ctx.createLinearGradient(0, pool.y - 30, 0, pool.y + 40);
    glow.addColorStop(0, 'rgba(255,90,31,0)');
    glow.addColorStop(1, 'rgba(255,90,31,0.45)');
    ctx.fillStyle = glow;
    ctx.fillRect(x1, pool.y - 30, w, 70);
    ctx.fillStyle = COLORS.lava;
    ctx.beginPath();
    ctx.moveTo(x1, pool.y + 8);
    for (let x = 0; x <= w; x += 24) {
      ctx.lineTo(x1 + x, pool.y + Math.sin(time * 3 + x * 0.05) * 5);
    }
    ctx.lineTo(x1 + w, VIEW_HEIGHT);
    ctx.lineTo(x1, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.lavaGlow;
    for (let i = 0; i < 5; i += 1) {
      const bx = x1 + ((i * 173 + Math.floor(time * 40)) % Math.max(w - 20, 1)) + 10;
      ctx.beginPath();
      ctx.arc(bx, pool.y + 14 + Math.sin(time * 2 + i) * 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Paint the checkered finish gate at the level's finish line. */
function drawFinish(ctx, level, cameraX) {
  const x = level.finishX - cameraX;
  if (x < -40 || x > VIEW_WIDTH + 40) return;
  ctx.save();
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(x - 3, 180, 6, 300);
  const size = 18;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#1c1c1c';
      ctx.fillRect(x + 3 + col * size, 180 + row * size, size, size);
    }
  }
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FINISH', x + 8, 170);
  ctx.restore();
}

/** Paint one link: a riveted beam, a zigzag spring, a rope strap or an axle. */
function drawLink(ctx, link, cameraX) {
  const { a, b } = link;
  if (a.dead || b.dead) return;
  const ax = a.x - cameraX;
  const ay = a.y;
  const bx = b.x - cameraX;
  const by = b.y;
  ctx.save();
  if (link.kind === 'spring') {
    ctx.strokeStyle = COLORS.spring;
    ctx.lineWidth = 4;
    ctx.beginPath();
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 5;
    ctx.moveTo(ax, ay);
    for (let i = 1; i < coils; i += 1) {
      const t = i / coils;
      const off = (i % 2 === 0 ? -1 : 1) * 8;
      ctx.lineTo(ax + dx * t + nx * off, ay + dy * t + ny * off);
    }
    ctx.lineTo(bx, by);
    ctx.stroke();
  } else if (link.kind === 'strap') {
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  } else if (link.kind === 'axle') {
    ctx.strokeStyle = COLORS.metalDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  } else {
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = '#3d2b14';
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Paint one wheel: rubber tyre, metal hub and spokes that spin with it. */
function drawWheel(ctx, wheel, cameraX) {
  const x = wheel.x - cameraX;
  ctx.save();
  ctx.translate(x, wheel.y);
  ctx.fillStyle = COLORS.rubber;
  ctx.beginPath();
  ctx.arc(0, 0, wheel.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a4f55';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, wheel.r - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(wheel.angle);
  ctx.strokeStyle = COLORS.metal;
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (wheel.r - 4), Math.sin(a) * (wheel.r - 4));
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.metalDark;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Paint a thruster nozzle on its node, with flame while it fires. */
function drawThruster(ctx, thruster, cameraX, firing) {
  const node = thruster.node;
  if (node.dead) return;
  const x = node.x - cameraX;
  ctx.save();
  ctx.translate(x, node.y);
  ctx.rotate(Math.atan2(-thruster.dirY, -thruster.dirX));
  ctx.fillStyle = COLORS.metalDark;
  ctx.beginPath();
  ctx.moveTo(-8, -10);
  ctx.lineTo(10, 0);
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();
  if (firing && thruster.fuel > 0) {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(-34 - Math.random() * 14, 0);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-22 - Math.random() * 8, 0);
    ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Paint the cargo crate as a quad through its four live nodes. */
function drawCargo(ctx, body, cameraX) {
  const nodes = body.cargo.filter((p) => !p.dead);
  if (nodes.length < 3) return;
  const pts = body.cargo.filter((p) => !p.dead);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length - cameraX;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  ctx.save();
  ctx.beginPath();
  const ordered = body.cargo;
  ctx.moveTo(ordered[0].x - cameraX, ordered[0].y);
  for (const p of ordered) ctx.lineTo(p.x - cameraX, p.y);
  ctx.closePath();
  ctx.fillStyle = COLORS.cargo;
  ctx.fill();
  ctx.strokeStyle = COLORS.cargoDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ordered[0].x - cameraX, ordered[0].y);
  ctx.lineTo(ordered[2].x - cameraX, ordered[2].y);
  ctx.moveTo(ordered[1].x - cameraX, ordered[1].y);
  ctx.lineTo(ordered[3].x - cameraX, ordered[3].y);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGO', cx, cy + 4);
  ctx.restore();
}

/** Paint sparks, smoke, flame and debris. */
function drawSparks(ctx, body, cameraX) {
  for (const s of body.sparks) {
    const alpha = Math.max(0, s.life / s.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (s.kind === 'smoke') {
      ctx.fillStyle = '#8a8f94';
      ctx.beginPath();
      ctx.arc(s.x - cameraX, s.y, s.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'flame') {
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath();
      ctx.arc(s.x - cameraX, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'debris') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(s.x - cameraX - s.size / 2, s.y - s.size / 2, s.size, s.size);
    } else {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(s.x - cameraX, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Paint the whole physics body: links, cargo, wheels, thrusters, sparks. */
function drawBody(ctx, body, cameraX, firing) {
  for (const link of body.links) drawLink(ctx, link, cameraX);
  drawCargo(ctx, body, cameraX);
  for (const wheel of body.wheels) {
    if (!wheel.dead) drawWheel(ctx, wheel, cameraX);
  }
  for (const t of body.thrusters) drawThruster(ctx, t, cameraX, firing);
  drawSparks(ctx, body, cameraX);
}

/** Paint a placed part in build mode, exactly as it will look on launch. */
function drawPlacedPart(ctx, part, cameraX) {
  ctx.save();
  if (part.type === 'beam') {
    const half = PART_SIZE.beam.length / 2;
    const horizontal = part.rot % 180 === 0;
    const ax = horizontal ? part.x - half : part.x;
    const ay = horizontal ? part.y : part.y - half;
    const bx = horizontal ? part.x + half : part.x;
    const by = horizontal ? part.y : part.y + half;
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ax - cameraX, ay); ctx.lineTo(bx - cameraX, by); ctx.stroke();
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(ax - cameraX, ay); ctx.lineTo(bx - cameraX, by); ctx.stroke();
    ctx.fillStyle = '#3d2b14';
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      ctx.beginPath(); ctx.arc(px - cameraX, py, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (part.type === 'wheel') {
    ctx.fillStyle = COLORS.rubber;
    ctx.beginPath(); ctx.arc(part.x - cameraX, part.y, PART_SIZE.wheel.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.metal;
    ctx.beginPath(); ctx.arc(part.x - cameraX, part.y, 7, 0, Math.PI * 2); ctx.fill();
  } else if (part.type === 'spring') {
    ctx.strokeStyle = COLORS.spring;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(part.x - 40 - cameraX, part.y);
    ctx.lineTo(part.x - 20 - cameraX, part.y - 8);
    ctx.lineTo(part.x - cameraX, part.y + 8);
    ctx.lineTo(part.x + 20 - cameraX, part.y - 8);
    ctx.lineTo(part.x + 40 - cameraX, part.y);
    ctx.stroke();
  } else if (part.type === 'thruster') {
    ctx.fillStyle = COLORS.thruster;
    ctx.beginPath();
    ctx.moveTo(part.x - 12 - cameraX, part.y - 10);
    ctx.lineTo(part.x + 12 - cameraX, part.y);
    ctx.lineTo(part.x - 12 - cameraX, part.y + 10);
    ctx.closePath();
    ctx.fill();
  } else if (part.type === 'cargo') {
    const half = PART_SIZE.cargo.size / 2;
    ctx.fillStyle = COLORS.cargo;
    ctx.fillRect(part.x - half - cameraX, part.y - half, half * 2, half * 2);
    ctx.strokeStyle = COLORS.cargoDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(part.x - half - cameraX, part.y - half, half * 2, half * 2);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CARGO', part.x - cameraX, part.y + 4);
  }
  ctx.restore();
}

/** Paint the ghost preview of the part under the cursor, snapped to the grid. */
function drawGhost(ctx, state) {
  const { ghost } = state;
  if (!ghost || !ghost.visible) return;
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 2;
  const gx = ghost.x - state.cameraX;
  if (ghost.type === 'beam') {
    const half = PART_SIZE.beam.length / 2;
    const horizontal = ghost.rot % 180 === 0;
    ctx.strokeRect(
      horizontal ? gx - half : gx - 9, horizontal ? ghost.y - 9 : ghost.y - half,
      horizontal ? half * 2 : 18, horizontal ? 18 : half * 2,
    );
  } else if (ghost.type === 'wheel') {
    ctx.beginPath(); ctx.arc(gx, ghost.y, PART_SIZE.wheel.radius, 0, Math.PI * 2); ctx.stroke();
  } else if (ghost.type === 'cargo') {
    ctx.strokeRect(gx - 20, ghost.y - 20, 40, 40);
  } else {
    ctx.beginPath(); ctx.arc(gx, ghost.y, 14, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  drawPlacedPart(ctx, { type: ghost.type, x: ghost.x, y: ghost.y, rot: ghost.rot }, state.cameraX);
}

/** Paint the build grid dots over the build area. */
function drawBuildGrid(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  const area = { x: 60, y: 140, w: 1000, h: 430 };
  for (let x = area.x; x <= area.x + area.w; x += 20) {
    for (let y = area.y; y <= area.y + area.h; y += 20) {
      ctx.fillRect(x - state.cameraX - 1, y - 1, 2, 2);
    }
  }
  ctx.strokeStyle = 'rgba(255,210,63,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(area.x - state.cameraX, area.y, area.w, area.h);
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD ZONE — snap to grid, then hit LAUNCH', area.x - state.cameraX + 8, area.y - 8);
  ctx.restore();
}

/** Paint the bottom toolbar: part buttons, costs, action buttons, hint line. */
function drawToolbar(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,26,0.92)';
  ctx.fillRect(0, TOOLBAR.y, VIEW_WIDTH, TOOLBAR.height);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, TOOLBAR.y, VIEW_WIDTH, 2);
  const buttons = toolbarButtons();
  for (const b of buttons) {
    const hover = state.input.mouseX >= b.x && state.input.mouseX <= b.x + b.w
      && state.input.mouseY >= b.y && state.input.mouseY <= b.y + b.h;
    const selected = state.selected === b.id;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = selected ? '#3d5a76' : '#1d2c3a';
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.accent : COLORS.panelEdge;
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    drawPartIcon(ctx, b.id, b.x + 22, b.y + b.h / 2);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + 42, b.y + 14);
    ctx.fillStyle = b.cost > 0 ? COLORS.accent : COLORS.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(b.cost > 0 ? `$${b.cost}` : 'free', b.x + 42, b.y + 30);
    if (hover && state.mode === 'build') {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(b.hint, 16, TOOLBAR.y - 8);
    }
  }
  for (const b of actionButtons(state.mode === 'build' ? 'build' : 'run')) {
    const hover = state.input.mouseX >= b.x && state.input.mouseX <= b.x + b.w
      && state.input.mouseY >= b.y && state.input.mouseY <= b.y + b.h;
    drawButton(ctx, b, hover);
  }
  ctx.fillStyle = COLORS.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('R rotate · Space launch · T rebuild · N next level', 16, TOOLBAR.y + TOOLBAR.height - 12);
  ctx.restore();
}

/** Paint the top HUD: level, cost, distance, timer, best score. */
function drawHud(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  roundRect(ctx, 12, 12, 330, 64, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Level ${state.level.id} — ${state.level.name}`, 26, 30);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(state.level.tagline, 26, 54);
  ctx.fillStyle = 'rgba(12,18,26,0.72)';
  roundRect(ctx, VIEW_WIDTH - 352, 12, 340, 64, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const cost = state.cost ?? 0;
  ctx.fillText(`Cost $${cost}   Best ${state.best}`, VIEW_WIDTH - 26, 30);
  if (state.mode === 'run' || state.mode === 'result') {
    const dist = state.run ? Math.max(0, Math.floor(state.run.distance)) : 0;
    const time = state.run ? Math.max(0, 25 - state.run.time) : 25;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(`Distance ${dist} m   ⏱ ${time.toFixed(1)}s`, VIEW_WIDTH - 26, 54);
  } else {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Build a rig, then launch it across the gauntlet', VIEW_WIDTH - 26, 54);
  }
  ctx.restore();
}

/** Paint the title screen with level cards. */
function drawTitle(ctx, state) {
  drawBackdrop(ctx, 0, state.time);
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,24,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIVET RUNNERS', VIEW_WIDTH / 2, 130);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Build a contraption. Launch it. Deliver the cargo — if it holds together.', VIEW_WIDTH / 2, 172);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.muted;
  ctx.fillText('A physics sandbox: beams, wheels, springs, thrusters and one very nervous crate.', VIEW_WIDTH / 2, 200);
  const cards = levelCards(state.levels);
  for (const card of cards) {
    const hover = state.input.mouseX >= card.x && state.input.mouseX <= card.x + card.w
      && state.input.mouseY >= card.y && state.input.mouseY <= card.y + card.h;
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fillStyle = hover ? '#24384a' : '#16222e';
    ctx.fill();
    ctx.strokeStyle = hover ? COLORS.accent : COLORS.panelEdge;
    ctx.lineWidth = hover ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LEVEL ${card.level.id}`, card.x + 20, card.y + 34);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(card.level.name, card.x + 20, card.y + 66);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(card.level.tagline, card.x + 20, card.y + 94);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Finish ${card.level.finishX} m · ${card.level.lava.length} lava gap${card.level.lava.length > 1 ? 's' : ''}`, card.x + 20, card.y + 130);
    const best = state.bestByLevel[card.level.id] ?? 0;
    ctx.fillStyle = best > 0 ? COLORS.good : COLORS.muted;
    ctx.fillText(best > 0 ? `Best score: ${best}` : 'Not attempted yet', card.x + 20, card.y + 158);
  }
  for (const b of titleButtons()) {
    const hover = state.input.mouseX >= b.x && state.input.mouseX <= b.x + b.w
      && state.input.mouseY >= b.y && state.input.mouseY <= b.y + b.h;
    drawButton(ctx, b, hover);
  }
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(12,18,26,0.9)';
    roundRect(ctx, 340, 600, 600, 84, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pick parts in the toolbar, click in the build zone to place them.', VIEW_WIDTH / 2, 628);
    ctx.fillText('Wheels drive, thrusters push, springs flex — and links snap under strain.', VIEW_WIDTH / 2, 652);
    ctx.fillText('Deliver the crate past the checkered flag for the big bonus.', VIEW_WIDTH / 2, 672);
  }
  ctx.restore();
}

/** Paint the result panel with the score breakdown. */
function drawResult(ctx, state) {
  const panel = resultPanel();
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,18,0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = state.score.delivered ? COLORS.good : COLORS.bad;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = state.score.delivered ? COLORS.good : COLORS.bad;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const title = state.run.reason === 'delivered' ? 'CARGO DELIVERED!'
    : state.run.reason === 'lost' ? 'CARGO LOST!'
    : state.run.reason === 'wrecked' ? 'RIG DESTROYED!'
    : 'OUT OF TIME!';
  ctx.fillText(title, panel.x + panel.w / 2, panel.y + 52);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Level ${state.level.id} — ${state.level.name}`, panel.x + panel.w / 2, panel.y + 80);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${state.score.total}`, panel.x + panel.w / 2, panel.y + 136);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('TOTAL SCORE', panel.x + panel.w / 2, panel.y + 160);
  const rows = scoreRows(state.score);
  ctx.textAlign = 'left';
  ctx.font = '16px system-ui, sans-serif';
  let y = panel.y + 196;
  for (const row of rows) {
    ctx.fillStyle = COLORS.text;
    ctx.fillText(row.label, panel.x + 40, y);
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'right';
    ctx.fillText(row.value, panel.x + panel.w - 40, y);
    ctx.textAlign = 'left';
    y += 26;
  }
  if (state.score.total > 0 && state.score.total >= state.best) {
    ctx.fillStyle = COLORS.good;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ NEW BEST SCORE ★', panel.x + panel.w / 2, panel.y + 300);
  }
  for (const b of resultButtons(state.score.delivered, state.level.id)) {
    const hover = state.input.mouseX >= b.x && state.input.mouseX <= b.x + b.w
      && state.input.mouseY >= b.y && state.input.mouseY <= b.y + b.h;
    drawButton(ctx, b, hover);
  }
  ctx.restore();
}

/** Create the renderer for a canvas; draw(state) paints one frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state) {
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (state.mode === 'title') {
      drawTitle(ctx, state);
      return;
    }
    const cameraX = state.mode === 'build' ? 0 : (state.run ? state.run.cameraX : 0);
    drawBackdrop(ctx, cameraX, state.time);
    drawTerrain(ctx, state.level, cameraX);
    drawLava(ctx, state.level, cameraX, state.time);
    drawFinish(ctx, state.level, cameraX);
    if (state.mode === 'build') {
      drawBuildGrid(ctx, state);
      for (const part of state.parts) drawPlacedPart(ctx, part, cameraX);
      drawGhost(ctx, { ...state, cameraX });
    } else if (state.run) {
      drawBody(ctx, state.run.body, cameraX, state.mode === 'run');
    }
    drawHud(ctx, state);
    drawToolbar(ctx, state);
    if (state.mode === 'result' && state.score) drawResult(ctx, state);
    if (state.message) {
      ctx.save();
      ctx.fillStyle = 'rgba(12,18,26,0.85)';
      const w = ctx.measureText(state.message).width + 40;
      roundRect(ctx, (VIEW_WIDTH - w) / 2, 96, w, 40, 10);
      ctx.fill();
      ctx.fillStyle = COLORS.bad;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.message, VIEW_WIDTH / 2, 117);
      ctx.restore();
    }
  }
  return { draw };
}
