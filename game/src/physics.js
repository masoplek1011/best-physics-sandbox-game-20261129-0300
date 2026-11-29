// Rivet Runners — hand-written 2D rigid-body engine on Verlet integration.
// Bodies are point masses joined by distance constraints: rigid links for
// beams and axles, soft links for springs. Wheels are round particles with
// motor drive, thrusters push a node, and links snap when overstrained so a
// rig can genuinely shake itself apart.

import { GRAVITY, STEP } from './config.js';

/** How many relaxation passes the constraint solver runs per substep. */
const SOLVER_PASSES = 8;
/** Substeps per fixed step, for stable collisions at speed. */
const SUBSTEPS = 2;
/** Air drag kept on every particle so fast parts settle instead of jittering. */
const AIR_DAMPING = 0.9995;

/** A point mass: x/y now, px/py last step, r collision radius, inv inverse mass. */
export function createParticle(x, y, radius, mass, options = {}) {
  return {
    x, y, px: x, py: y, r: radius,
    inv: mass > 0 ? 1 / mass : 0,
    fixed: options.fixed === true,
    dead: false,
    wheel: options.wheel === true,
    motor: options.motor === true,
    cargo: options.cargo === true,
    hot: 0,
    grounded: false,
    groundX: 0, groundY: -1,
    angle: options.angle ?? 0,
    spin: 0,
    id: options.id ?? 0,
  };
}

/** A distance constraint between two particles. kind: beam | axle | spring | strap. */
export function createLink(a, b, kind, breakStrain) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // A zero-length link has no rest length to strain against; floor it so a
  // coincident joint can never report infinite strain and snap at once.
  const rest = Math.max(Math.hypot(dx, dy), 1);
  return {
    a, b, rest,
    kind,
    stiff: kind === 'spring' ? 0.22 : kind === 'strap' ? 0.9 : 1,
    breakStrain: breakStrain ?? (kind === 'spring' ? 1.1 : kind === 'strap' ? 0.6 : 0.32),
    broken: false,
    strain: 0,
  };
}

/** An empty vehicle body: particles, links, wheels, thrusters and cargo nodes. */
export function createBody() {
  return { particles: [], links: [], wheels: [], thrusters: [], cargo: [], sparks: [] };
}

/** Push a spark / smoke / debris particle into the body's effect list. */
export function spawnSpark(body, x, y, vx, vy, life, kind, size) {
  body.sparks.push({ x, y, vx, vy, life, maxLife: life, kind, size: size ?? 3 });
}

/** Break a link with a burst of sparks at its midpoint. */
export function snapLink(body, link) {
  if (link.broken) return;
  link.broken = true;
  const mx = (link.a.x + link.b.x) / 2;
  const my = (link.a.y + link.b.y) / 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    spawnSpark(body, mx, my, Math.cos(a) * 160, Math.sin(a) * 160 - 60, 0.5, 'spark', 3);
  }
  spawnSpark(body, mx, my, 0, -30, 0.3, 'smoke', 8);
}

/** Destroy a particle (lava, crushing impact): its links snap and it pops. */
export function destroyParticle(body, p) {
  if (p.dead) return;
  p.dead = true;
  for (const link of body.links) {
    if (!link.broken && (link.a === p || link.b === p)) snapLink(body, link);
  }
  for (let i = 0; i < 10; i += 1) {
    spawnSpark(body, p.x, p.y, (Math.random() - 0.5) * 260, -Math.random() * 220, 0.6, 'debris', 4);
  }
}

/** Verlet integrate every live particle under gravity and its own velocity. */
export function integrateParticles(body, dt) {
  for (const p of body.particles) {
    if (p.dead || p.fixed) continue;
    const vx = (p.x - p.px) * AIR_DAMPING;
    const vy = (p.y - p.py) * AIR_DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY * dt * dt;
  }
}

/** Motor wheels that touch the ground drive forward, up to a top speed. */
export function applyMotorDrive(body, dt) {
  const topSpeed = 380 * dt;
  for (const wheel of body.wheels) {
    if (wheel.dead) continue;
    wheel.spin += ((wheel.x - wheel.px) / Math.max(wheel.r, 1)) * 0.9;
    wheel.angle += wheel.spin * dt * 2;
    if (!wheel.motor || !wheel.grounded) continue;
    const vx = wheel.x - wheel.px;
    if (vx < topSpeed) {
      // Accelerate toward the top speed: a * dt^2 per substep, never past it.
      // Strong enough to haul the whole frame up a ramp, so the axle, not
      // the motor, is what limits a climb.
      wheel.x += Math.min(3500 * dt * dt, topSpeed - vx);
    }
  }
}

/** Thrusters push their node while they still have fuel, trailing smoke. */
export function applyThrusterForce(body, dt, running) {
  for (const t of body.thrusters) {
    const node = t.node;
    if (node.dead || !running || t.fuel <= 0) continue;
    t.fuel -= dt;
    const push = 1500 * dt * dt;
    node.x += t.dirX * push;
    node.y += t.dirY * push;
    const bx = node.x - t.dirX * 14;
    const by = node.y - t.dirY * 14;
    spawnSpark(body, bx, by, -t.dirX * 90 + (Math.random() - 0.5) * 40, -t.dirY * 90 + 60, 0.45, 'smoke', 7);
    if (Math.random() < 0.5) spawnSpark(body, bx, by, -t.dirX * 140, -t.dirY * 140, 0.25, 'flame', 4);
  }
}

/** One relaxation pass over every unbroken link. Springs stay soft, beams stay rigid. */
export function solveDistanceConstraints(body) {
  for (const link of body.links) {
    if (link.broken) continue;
    const { a, b } = link;
    if (a.dead || b.dead) { link.broken = true; continue; }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - link.rest) / dist;
    link.strain = Math.abs(dist - link.rest) / link.rest;
    const w = a.inv + b.inv;
    if (w === 0) continue;
    const k = link.stiff * 0.5;
    const ox = dx * diff * k;
    const oy = dy * diff * k;
    const wa = a.inv / w;
    const wb = b.inv / w;
    if (!a.fixed) { a.x += ox * wa * 2 * 0.5 * 2; a.y += oy * wa * 2 * 0.5 * 2; }
    if (!b.fixed) { b.x -= ox * wb * 2 * 0.5 * 2; b.y -= oy * wb * 2 * 0.5 * 2; }
  }
}

/** Snap every link whose strain passed its breaking point. */
export function breakOverstrainedLinks(body) {
  for (const link of body.links) {
    if (!link.broken && link.strain > link.breakStrain) snapLink(body, link);
  }
}

/** Push a particle out of a ground segment; returns true when it touched. */
export function collideParticleWithSegment(p, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  let nx = p.x - cx;
  let ny = p.y - cy;
  let dist = Math.hypot(nx, ny);
  if (dist >= p.r) return false;
  if (dist < 0.0001) { nx = 0; ny = -1; dist = 1; }
  nx /= dist; ny /= dist;
  const push = p.r - dist;
  p.x += nx * push;
  p.y += ny * push;
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    // Inelastic hit: kill the velocity into the surface, no bounce, so a
    // wheel rolling into a ramp climbs it instead of jumping off it.
    p.px = p.x - (vx - vn * nx);
    p.py = p.y - (vy - vn * ny);
  }
  // Ground friction: scrub tangential speed a little on every contact.
  // Wheels roll almost freely; beams and crates drag.
  const tx = -ny;
  const ty = nx;
  const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
  const drag = p.wheel ? 0.002 : 0.06;
  p.px += tx * vt * drag;
  p.py += ty * vt * drag;
  if (ny < -0.5) {
    p.grounded = true;
    p.groundX = nx;
    p.groundY = ny;
  }
  return true;
}

/** Collide every live particle with every ground segment of the level. */
export function collideWithTerrain(body, segments) {
  for (const p of body.particles) {
    if (p.dead) continue;
    p.grounded = false;
    for (const seg of segments) {
      // Cheap broad-phase: skip segments far from the particle.
      if (p.x < Math.min(seg.x1, seg.x2) - p.r - 2 || p.x > Math.max(seg.x1, seg.x2) + p.r + 2) continue;
      if (p.y < Math.min(seg.y1, seg.y2) - p.r - 2 || p.y > Math.max(seg.y1, seg.y2) + p.r + 2) continue;
      collideParticleWithSegment(p, seg);
    }
  }
}

/** Lava eats any particle that dips into it. Returns how many it claimed. */
export function burnInLava(body, lavaPools) {
  let claimed = 0;
  for (const p of body.particles) {
    if (p.dead) continue;
    for (const pool of lavaPools) {
      if (p.x > pool.x1 && p.x < pool.x2 && p.y + p.r * 0.5 > pool.y) {
        spawnSpark(body, p.x, pool.y, 0, -160, 0.5, 'flame', 6);
        spawnSpark(body, p.x, pool.y, 0, -90, 0.7, 'smoke', 9);
        destroyParticle(body, p);
        claimed += 1;
        break;
      }
    }
  }
  return claimed;
}

/** Age and move the spark / smoke / debris effects. */
export function stepSparks(body, dt) {
  for (const s of body.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += (s.kind === 'smoke' ? -140 : 500) * dt;
    s.vx *= 0.98;
  }
  body.sparks = body.sparks.filter((s) => s.life > 0);
}

/** Ground fill: a particle below a polyline's surface at its x is inside the
 * ground and gets pushed back up to the surface. This catches anything the
 * line test misses (a wheel that starts buried in a ramp face, a hard landing
 * that tunnels a step), so the rig can never sink through the world. */
export function collideWithGroundFill(body, polylines) {
  for (const p of body.particles) {
    if (p.dead) continue;
    for (const line of polylines) {
      for (let i = 0; i < line.length - 1; i += 1) {
        const [x1, y1] = line[i];
        const [x2, y2] = line[i + 1];
        if (p.x < Math.min(x1, x2) || p.x > Math.max(x1, x2)) continue;
        const t = x2 === x1 ? 0 : (p.x - x1) / (x2 - x1);
        const surfaceY = y1 + (y2 - y1) * t;
        const penetration = p.y + p.r - surfaceY;
        if (penetration > 0) {
          // Springy landing: take out half the penetration per substep and
          // keep some downward speed, so a hard touchdown settles over a
          // few substeps instead of shattering the frame in one.
          p.y -= penetration * 0.5;
          const vy = p.y - p.py;
          if (vy > 0) p.py = p.y - vy * 0.4;
          const slope = Math.abs(y2 - y1) / Math.max(Math.abs(x2 - x1), 1);
          if (slope < 1.2) p.grounded = true;
        }
        break;
      }
    }
  }
}

/** Advance the whole body one fixed step: integrate, drive, collide, solve, break. */
export function stepPhysics(body, segments, polylines, lavaPools, running) {
  const dt = STEP / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s += 1) {
    integrateParticles(body, dt);
    applyMotorDrive(body, dt);
    applyThrusterForce(body, dt, running);
    collideWithTerrain(body, segments);
    collideWithGroundFill(body, polylines);
    for (let i = 0; i < SOLVER_PASSES; i += 1) solveDistanceConstraints(body);
    burnInLava(body, lavaPools);
    breakOverstrainedLinks(body);
  }
  stepSparks(body, STEP);
}
