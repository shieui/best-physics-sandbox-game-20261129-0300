// parts.js — every thing the player can build, made from the physics
// engine's particles and constraints. A plank is two particles joined by
// one rigid link; a crate is four particles with six links (four edges
// plus both diagonals, so it holds its square shape); a wheel is a hub
// with rim particles; a rope is a chain of short links; a wrecking ball
// is a heavy ball on a chain from a fixed crane anchor.

import { WORLD } from './config.js';

function particle(world, x, y, r, mass, extra) {
  return world.addParticle({ x, y, r, mass, ...(extra || {}) });
}

function link(world, a, b, stiff) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return world.addConstraint(a, b, rest, stiff ?? 1);
}

// A wooden beam from (x1, y1) to (x2, y2). Short beams are light, long
// beams are heavier, so a long span sags and breaks more easily. A long
// beam also gets a middle joint, so it can rest on a support halfway
// along instead of passing straight through it.
export function makePlank(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const mass = 0.6 + len / 160;
  const a = particle(world, x1, y1, 3, mass, { friction: 0.35 });
  const b = particle(world, x2, y2, 3, mass, { friction: 0.35 });
  if (len > 60) {
    const mid = particle(world, (x1 + x2) / 2, (y1 + y2) / 2, 3, mass, { friction: 0.35 });
    link(world, a, mid, 1);
    link(world, mid, b, 1);
    // The end-to-end link is what makes it a rigid plank instead of a
    // hinge: without it a long plank folds at its middle particle and
    // any bridge built from it collapses under its own weight.
    link(world, a, b, 1);
    return world.addBody('plank', [a, mid, b], { x1, y1, x2, y2, len });
  }
  link(world, a, b, 1);
  return world.addBody('plank', [a, b], { x1, y1, x2, y2, len });
}

// A square wooden crate, 46 px a side, that stacks and topples. Its
// corner particles are small (r=3) so crates placed side by side with a
// few pixels between them do not shove each other apart at spawn.
export function makeCrate(world, cx, cy, size) {
  const s = (size || 46) / 2;
  const tl = particle(world, cx - s, cy - s, 8, 1, { friction: 0.4 });
  const tr = particle(world, cx + s, cy - s, 8, 1, { friction: 0.4 });
  const br = particle(world, cx + s, cy + s, 8, 1, { friction: 0.4 });
  const bl = particle(world, cx - s, cy + s, 8, 1, { friction: 0.4 });
  link(world, tl, tr);
  link(world, tr, br);
  link(world, br, bl);
  link(world, bl, tl);
  link(world, tl, br);
  link(world, tr, bl);
  return world.addBody('crate', [tl, tr, br, bl], { size: size || 46 });
}

// A bouncy ball. Heavier balls hit harder.
export function makeBall(world, x, y, radius, colour) {
  const r = radius || 16;
  const p = particle(world, x, y, r, 0.8 + r / 24, { rest: 0.55, friction: 0.02 });
  return world.addBody('ball', [p], { radius: r, colour: colour || '#e94f4f' });
}

// A wheel that rolls: a hub particle joined to six rim particles.
export function makeWheel(world, x, y, radius) {
  const r = radius || 26;
  const hub = particle(world, x, y, 6, 1.4, { rest: 0.3, friction: 0.05 });
  const rim = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rim.push(particle(world, x + Math.cos(a) * r, y + Math.sin(a) * r, 6, 0.7, { rest: 0.3, friction: 0.05 }));
  }
  for (let i = 0; i < 6; i++) {
    link(world, hub, rim[i], 1);
    link(world, rim[i], rim[(i + 1) % 6], 1);
  }
  return world.addBody('wheel', [hub, ...rim], { radius: r });
}

// A rope hanging from a fixed anchor, in short linked segments.
export function makeRope(world, ax, ay, length, segments) {
  const n = segments || 6;
  const step = length / n;
  const anchor = particle(world, ax, ay, 3, 1, { fixed: true, friction: 0.1 });
  const pts = [anchor];
  for (let i = 1; i <= n; i++) {
    pts.push(particle(world, ax, ay + step * i, 4, 0.35, { rest: 0.1, friction: 0.1 }));
  }
  for (let i = 0; i < n; i++) link(world, pts[i], pts[i + 1], 1);
  return world.addBody('rope', pts, { anchorX: ax, anchorY: ay, length });
}

// A wrecking ball: a chain from a fixed crane anchor to a heavy ball.
export function makeWrecker(world, ax, ay, chainLength) {
  const n = 7;
  const step = chainLength / n;
  const anchor = particle(world, ax, ay, 3, 1, { fixed: true, friction: 0.1 });
  const pts = [anchor];
  for (let i = 1; i < n; i++) {
    pts.push(particle(world, ax, ay + step * i, 4, 0.4, { rest: 0.1, friction: 0.1 }));
  }
  const ball = particle(world, ax, ay + chainLength, 26, 9, { rest: 0.25, friction: 0.05 });
  pts.push(ball);
  for (let i = 0; i < n; i++) link(world, pts[i], pts[i + 1], 1);
  return world.addBody('wrecker', pts, {
    anchorX: ax,
    anchorY: ay,
    chainLength,
    ball,
  });
}

// The golden star the first challenge is about: a single heavy-ish
// particle the renderer draws as a five-pointed star.
export function makeStar(world, x, y) {
  const p = particle(world, x, y, 20, 1.2, { rest: 0.3, friction: 0.3 });
  return world.addBody('star', [p], { radius: 20 });
}

// A pyramid stack of crates, topped by a star: each level has one
// crate fewer than the one below, centred on it, so every upper crate
// straddles two crates underneath and its corners rest on the flat
// middle of their top edges — never on a corner, where the contact
// normal would tilt and shove the stack sideways.
export function buildTower(world, baseX, baseY, levels) {
  const bodies = [];
  let y = baseY;
  for (let level = 0; level < levels; level++) {
    const count = levels - level;
    for (let i = 0; i < count; i++) {
      const cx = baseX + (i - (count - 1) / 2) * 62;
      // Centre 31 px above the level's floor: 23 of half-height plus 8
      // of corner radius, so the crate is born resting, not dropping.
      bodies.push(makeCrate(world, cx, y - 31, 46));
    }
    y -= 54;
  }
  const star = makeStar(world, baseX, y - 20);
  bodies.push(star);
  return { bodies, star, topY: y };
}

// A flat stretch of ground, optionally with a pit between gapStart and
// gapEnd where the ground drops away.
export function buildGround(world, gapStart, gapEnd) {
  const g = WORLD.groundY;
  const h = WORLD.height;
  if (gapStart === undefined) {
    world.addSegment(0, g, WORLD.width, g);
    return;
  }
  world.addSegment(0, g, gapStart, g);
  world.addSegment(gapEnd, g, WORLD.width, g);
  world.addSegment(gapStart, g, gapStart, h);
  world.addSegment(gapEnd, h, gapEnd, g);
  world.addSegment(gapStart, h, gapEnd, h);
}

// A raised ledge on each side of a gap, for the bridge challenge.
export function buildLedges(world, gapStart, gapEnd, ledgeY) {
  world.addSegment(0, ledgeY, gapStart, ledgeY);
  world.addSegment(gapEnd, ledgeY, WORLD.width, ledgeY);
  world.addSegment(gapStart, ledgeY, gapStart, WORLD.height);
  world.addSegment(gapEnd, WORLD.height, gapEnd, ledgeY);
  world.addSegment(gapStart, WORLD.height, gapEnd, WORLD.height);
}
