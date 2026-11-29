// Rivet Runners — buildable parts: what the player places in build mode and
// how those placements become a physics body (nodes, links, wheels, thrusters)
// when the run starts. Costs come from the catalogue in config.js.

import { PART_TYPES } from './config.js';
import { createBody, createLink, createParticle } from './physics.js';

/** Sizes in pixels for each part type, in build coordinates. */
export const PART_SIZE = {
  beam: { length: 110, width: 18 },
  wheel: { radius: 20 },
  cargo: { size: 40 },
  thruster: { radius: 14 },
  spring: { radius: 8 },
};

let nextPartId = 1;

/** Make one placed part: { id, type, x, y, rot, ax, ay, bx, by } (spring endpoints). */
export function createPart(type, x, y, rot = 0) {
  return { id: nextPartId, type, x, y, rot, ax: 0, ay: 0, bx: 0, by: 0 };
}
nextPartId += 1;

/** Total material cost of a list of placed parts. */
export function partsCost(parts) {
  return parts.reduce((sum, p) => sum + (PART_TYPES[p.type]?.cost ?? 0), 0);
}

/** How many cargo crates are placed (exactly one is needed to launch). */
export function countCargo(parts) {
  return parts.filter((p) => p.type === 'cargo').length;
}

/** The demo rig every level starts with: a three-wheeled rocket cart with cargo. */
export function presetRig(startX, groundY) {
  const parts = [];
  const cx = startX + 330;
  const top = groundY - 96;
  // Bottom deck: two beams meeting at the middle node.
  parts.push(createPart('beam', cx - 55, top, 0));
  parts.push(createPart('beam', cx + 55, top, 0));
  // Three posts rising from the deck nodes.
  parts.push(createPart('beam', cx - 110, top - 55, 90));
  parts.push(createPart('beam', cx, top - 55, 90));
  parts.push(createPart('beam', cx + 110, top - 55, 90));
  // Roof deck joining the post tops.
  parts.push(createPart('beam', cx - 55, top - 110, 0));
  parts.push(createPart('beam', cx + 55, top - 110, 0));
  parts.push(createPart('wheel', cx - 108, groundY - 18));
  parts.push(createPart('wheel', cx + 108, groundY - 18));
  parts.push(createPart('wheel', cx, groundY - 18));
  parts.push(createPart('spring', cx - 30, top + 8));
  parts.push(createPart('thruster', cx - 108, top - 8));
  parts.push(createPart('cargo', cx - 55, top - 40));
  return parts;
}

/** Nearest live beam node to a point, within `maxDist`, or null. */
function nearestBeamNode(nodes, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** Find the beam node at (x, y) or create it: nodes within 2 px are the same joint. */
function getOrCreateBeamNode(body, beamNodes, x, y, id) {
  for (const n of beamNodes) {
    if (Math.hypot(n.x - x, n.y - y) < 2) return { node: n, fresh: false };
  }
  const node = createParticle(x, y, 7, 2, { id });
  body.particles.push(node);
  beamNodes.push(node);
  return { node, fresh: true };
}

/**
 * Turn placed parts into a physics body. Beams become two-node bars welded
 * where their ends meet; wheels bolt onto the nearest beam node with an axle
 * link; springs join the two nearest beam nodes; thrusters push one node;
 * the crate hangs from the two nearest beam nodes on straps.
 */
export function buildVehicle(parts, options = {}) {
  const body = createBody();
  const weakAxles = options.weakAxles === true;
  const beamNodes = [];
  let idCounter = 1;

  for (const part of parts) {
    if (part.type === 'beam') {
      const half = PART_SIZE.beam.length / 2;
      const horizontal = part.rot % 180 === 0;
      const ax = horizontal ? part.x - half : part.x;
      const ay = horizontal ? part.y : part.y - half;
      const bx = horizontal ? part.x + half : part.x;
      const by = horizontal ? part.y : part.y + half;
      // Beam ends that land on an existing node share that node, so a frame
      // of beams is one rigid truss instead of loose bars.
      const a = getOrCreateBeamNode(body, beamNodes, ax, ay, idCounter);
      idCounter = a.fresh ? idCounter + 1 : idCounter;
      const b = getOrCreateBeamNode(body, beamNodes, bx, by, idCounter);
      idCounter = b.fresh ? idCounter + 1 : idCounter;
      body.links.push(createLink(a.node, b.node, 'beam', 0.8));
      part.nodeA = a.node;
      part.nodeB = b.node;
    }
  }
  // Weld beam ends that touch, so a frame of beams holds together as one rig.
  for (let i = 0; i < beamNodes.length; i += 1) {
    for (let j = i + 1; j < beamNodes.length; j += 1) {
      const a = beamNodes[i];
      const b = beamNodes[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 26) {
        body.links.push(createLink(a, b, 'beam', 0.8));
      }
    }
  }

  for (const part of parts) {
    if (part.type === 'wheel') {
      const wheel = createParticle(part.x, part.y, PART_SIZE.wheel.radius, 3, {
        wheel: true, motor: true, id: idCounter,
      });
      idCounter += 1;
      body.particles.push(wheel);
      body.wheels.push(wheel);
      const hub = nearestBeamNode(beamNodes, part.x, part.y, 130);
      if (hub) body.links.push(createLink(wheel, hub, 'axle', weakAxles ? 0.05 : 0.45));
      part.wheelNode = wheel;
    }
  }

  for (const part of parts) {
    if (part.type === 'spring') {
      const a = nearestBeamNode(beamNodes, part.x - 40, part.y, 150);
      const b = nearestBeamNode(beamNodes, part.x + 40, part.y, 150);
      if (a && b && a !== b) body.links.push(createLink(a, b, 'spring', 1.1));
      part.springA = a;
      part.springB = b;
    }
  }

  for (const part of parts) {
    if (part.type === 'thruster') {
      const node = nearestBeamNode(beamNodes, part.x, part.y, 120);
      if (node) body.thrusters.push({ node, dirX: 0.99, dirY: -0.12, fuel: 6 });
      part.thrusterNode = node;
    }
  }

  for (const part of parts) {
    if (part.type === 'cargo') {
      const half = PART_SIZE.cargo.size / 2;
      const corners = [
        createParticle(part.x - half, part.y - half, 6, 4, { cargo: true, id: idCounter }),
        createParticle(part.x + half, part.y - half, 6, 4, { cargo: true, id: idCounter + 1 }),
        createParticle(part.x + half, part.y + half, 6, 4, { cargo: true, id: idCounter + 2 }),
        createParticle(part.x - half, part.y + half, 6, 4, { cargo: true, id: idCounter + 3 }),
      ];
      idCounter += 4;
      body.particles.push(...corners);
      body.cargo.push(...corners);
      const frame = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
      for (const [i, j] of frame) body.links.push(createLink(corners[i], corners[j], 'beam', 0.8));
      const topLeft = nearestBeamNode(beamNodes, part.x - half, part.y + half, 170);
      const topRight = nearestBeamNode(beamNodes, part.x + half, part.y + half, 170);
      if (topLeft) body.links.push(createLink(corners[3], topLeft, 'strap', 0.9));
      if (topRight) body.links.push(createLink(corners[2], topRight, 'strap', 0.9));
      part.cargoNodes = corners;
    }
  }
  return body;
}

/** Centre of the live particles, for the camera to follow. */
export function bodyCentre(body) {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const p of body.particles) {
    if (p.dead) continue;
    sx += p.x; sy += p.y; n += 1;
  }
  if (n === 0) return { x: 0, y: 0 };
  return { x: sx / n, y: sy / n };
}

/** How many of the body's links are still whole. */
export function survivingLinks(body) {
  return body.links.filter((l) => !l.broken).length;
}

/** Is any cargo node still alive? */
export function cargoAlive(body) {
  return body.cargo.some((p) => !p.dead);
}

/** Furthest x any live cargo node has reached (0 when the crate is gone). */
export function cargoReach(body) {
  let best = 0;
  for (const p of body.cargo) {
    if (!p.dead && p.x > best) best = p.x;
  }
  return best;
}
