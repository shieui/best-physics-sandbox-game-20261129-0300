// physics.js — a small Verlet particle engine: gravity, distance
// constraints, and collisions against static segments, walls and other
// particles. Structures are built from particles joined by constraints,
// so a tower made of crates and planks can genuinely collapse.
//
// A particle is { x, y, ox, oy, r, inv, fixed, rest, body }:
// (x, y) is where it is now, (ox, oy) where it was last step, so the
// velocity is simply the difference. `inv` is 1 / mass (0 for fixed).
// A constraint is { a, b, rest, stiff }: the two particles it joins,
// the distance it wants to hold, and how rigidly (1 = perfectly rigid).
// A segment is { x1, y1, x2, y2 }: a static edge such as the ground.

export function createWorld(width, height) {
  return {
    width,
    height,
    gravity: 1400,
    damping: 0.999,
    iterations: 12,
    particles: [],
    constraints: [],
    segments: [],
    bodies: [],
    nextBodyId: 1,

    addParticle(p) {
      p.ox = p.x;
      p.oy = p.y;
      p.inv = p.fixed ? 0 : 1 / (p.mass || 1);
      p.rest = p.rest ?? 0.2;
      p.friction = p.friction ?? 0.2;
      this.particles.push(p);
      return p;
    },

    addConstraint(a, b, rest, stiff) {
      const c = { a, b, rest, stiff: stiff ?? 1 };
      this.constraints.push(c);
      return c;
    },

    addSegment(x1, y1, x2, y2) {
      const s = { x1, y1, x2, y2 };
      this.segments.push(s);
      return s;
    },

    addBody(kind, particles, extra) {
      const body = { id: this.nextBodyId++, kind, particles, ...(extra || {}) };
      for (const p of particles) p.body = body;
      this.bodies.push(body);
      return body;
    },

    removeBody(body) {
      const dead = new Set(body.particles);
      this.particles = this.particles.filter((p) => !dead.has(p));
      this.constraints = this.constraints.filter(
        (c) => !dead.has(c.a) && !dead.has(c.b),
      );
      this.bodies = this.bodies.filter((b) => b !== body);
    },

    clear() {
      this.particles = [];
      this.constraints = [];
      this.segments = [];
      this.bodies = [];
    },

    // One fixed step of dt seconds.
    step(dt) {
      const g = this.gravity * dt * dt;
      for (const p of this.particles) {
        if (p.fixed) continue;
        const vx = (p.x - p.ox) * this.damping;
        const vy = (p.y - p.oy) * this.damping;
        p.ox = p.x;
        p.oy = p.y;
        p.x += vx;
        p.y += vy + g;
      }
      dampBodyRotation(this);
      for (let i = 0; i < this.iterations; i++) {
        for (const c of this.constraints) satisfyConstraint(c);
      }
      for (const p of this.particles) {
        if (p.fixed) continue;
        collideWithWalls(this, p);
        for (const s of this.segments) collideWithSegment(p, s);
      }
      // Dynamic edges: a crate's four sides and a plank's length are
      // solid edges too, so a crate can rest flat on the crate below it
      // instead of balancing corner-on-corner like a ball on a ball.
      // The push is two-way: the particle is pushed out and the edge's
      // endpoints are pushed back, weighted by mass, so a heavy wrecking
      // ball can knock a tower over.
      for (const body of this.bodies) {
        const edges = bodyEdges(body);
        if (!edges) continue;
        for (const p of this.particles) {
          if (p.fixed || p.body === body) continue;
          for (const [a, b] of edges) collideWithEdge(p, a, b);
        }
      }
      collideParticles(this.particles);
    },
  };
}

// The solid edges of a body, from its particles' current positions:
// a crate's four sides, a plank's length. Balls, wheels, ropes and
// stars are circles or chains and have no edges.
function bodyEdges(body) {
  const ps = body.particles;
  if (body.kind === 'crate' && ps.length === 4) {
    return [
      [ps[0], ps[1]],
      [ps[1], ps[2]],
      [ps[2], ps[3]],
      [ps[3], ps[0]],
    ];
  }
  if (body.kind === 'plank' && ps.length >= 2) {
    return [[ps[0], ps[ps.length - 1]]];
  }
  return null;
}

// Push a particle out of a body's edge (the line between two of its
// particles) and push the edge back, weighted by mass. The edge is the
// body's drawn surface, so the particle rests one radius from the line;
// near an endpoint the closest point clamps to the endpoint, which
// makes the edge behave like a capsule with a round cap.
function collideWithEdge(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  const segLen = Math.sqrt(len2);
  const ux = -dy / segLen;
  const uy = dx / segLen;
  const dPrev = (p.ox - a.x) * ux + (p.oy - a.y) * uy;
  const dNow = (p.x - a.x) * ux + (p.y - a.y) * uy;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const dist = Math.hypot(p.x - cx, p.y - cy);
  if (dist >= p.r || dist === 0) {
    // A fast particle that jumped clean past the line this step.
    if (dPrev !== 0 && dNow !== 0 && dPrev * dNow < 0) {
      const alpha = dPrev / (dPrev - dNow);
      const crossX = p.ox + (p.x - p.ox) * alpha;
      const crossY = p.oy + (p.y - p.oy) * alpha;
      const ct = ((crossX - a.x) * dx + (crossY - a.y) * dy) / len2;
      if (ct >= 0 && ct <= 1) {
        const side = dPrev > 0 ? 1 : -1;
        pushEdgeApart(p, a, b, a.x + dx * ct, a.y + dy * ct, ux * side, uy * side, ct);
      }
    }
    return;
  }
  if (t > 0 && t < 1 && dNow !== 0) {
    const side =
      dPrev === 0 || Math.sign(dPrev) !== Math.sign(dNow)
        ? -Math.sign(dNow)
        : Math.sign(dNow);
    pushEdgeApart(p, a, b, cx, cy, ux * side, uy * side, t);
  } else {
    pushEdgeApart(p, a, b, cx, cy, (p.x - cx) / dist, (p.y - cy) / dist, t);
  }
}

// The shared push for collideWithEdge: move the particle out along the
// normal and the edge's endpoints back, split by inverse mass and by
// where along the edge the contact sits, then bounce and grip the
// particle the way the static-segment push does.
function pushEdgeApart(p, a, b, cx, cy, nx, ny, t) {
  // A slop of half a pixel: a contact shallower than this is left
  // alone, so a resting stack stops shivering from micro-corrections.
  const overlap = p.r - Math.hypot(p.x - cx, p.y - cy) - 0.5;
  if (overlap <= 0) return;
  const w = p.inv + a.inv * (1 - t) + b.inv * t;
  if (w === 0) return;
  const wp = p.inv / w;
  const wa = (a.inv * (1 - t)) / w;
  const wb = (b.inv * t) / w;
  p.x += nx * overlap * wp;
  p.y += ny * overlap * wp;
  a.x -= nx * overlap * wa;
  a.y -= ny * overlap * wa;
  b.x -= nx * overlap * wb;
  b.y -= ny * overlap * wb;
  let vx = p.x - p.ox;
  let vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const j = -(1 + p.rest) * vn;
    vx += j * nx;
    vy += j * ny;
  }
  const tx = -ny;
  const ty = nx;
  const vt = vx * tx + vy * ty;
  const f = p.friction ?? 0.2;
  vx -= vt * f * tx;
  vy -= vt * f * ty;
  p.ox = p.x - vx;
  p.oy = p.y - vy;
}

function satisfyConstraint(c) {
  const { a, b } = c;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = (dist - c.rest) / dist;
  const w = a.inv + b.inv;
  if (w === 0) return;
  const corr = diff * c.stiff;
  const wa = a.inv / w;
  const wb = b.inv / w;
  a.x += dx * corr * wa;
  a.y += dy * corr * wa;
  b.x -= dx * corr * wb;
  b.y -= dy * corr * wb;
}

// Push a particle out of a static segment and bounce it off with its
// restitution, by rewriting its previous position (Verlet velocity).
// The segment is one-sided: which side the particle belongs on is
// decided by where it was last step, not where it is now. A particle
// that just crossed the line — or was spawned exactly on it and then
// pulled a hair past it by gravity — is pushed back to the side it
// came from. Without that, a particle a fraction below the ground gets
// pushed further down by the plain distance test, and a whole stack
// sinks through the floor.
function collideWithSegment(p, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 0.0001;
  const segLen = Math.sqrt(len2);
  // Unit normal of the segment's line.
  const ux = -dy / segLen;
  const uy = dx / segLen;
  // Signed distance of the particle to the line, before and after.
  const dPrev = (p.ox - s.x1) * ux + (p.oy - s.y1) * uy;
  const dNow = (p.x - s.x1) * ux + (p.y - s.y1) * uy;
  // Closest point on the segment itself.
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  const dist = Math.hypot(p.x - cx, p.y - cy);
  if (dist < p.r) {
    if (dist === 0) return;
    if (t > 0 && t < 1 && dNow !== 0) {
      // Interior of the segment: push back to the side it came from.
      const side =
        dPrev === 0 || Math.sign(dPrev) !== Math.sign(dNow)
          ? -Math.sign(dNow)
          : Math.sign(dNow);
      pushOutOfSegment(p, cx, cy, ux * side, uy * side);
    } else {
      pushOutOfSegment(p, cx, cy, (p.x - cx) / dist, (p.y - cy) / dist);
    }
    return;
  }
  // Swept test: a fast particle that jumped clean past the line this
  // step, too far now for the distance test to see it.
  if (dPrev !== 0 && dNow !== 0 && dPrev * dNow < 0) {
    const alpha = dPrev / (dPrev - dNow);
    const crossX = p.ox + (p.x - p.ox) * alpha;
    const crossY = p.oy + (p.y - p.oy) * alpha;
    const ct = ((crossX - s.x1) * dx + (crossY - s.y1) * dy) / len2;
    if (ct >= 0 && ct <= 1) {
      const side = dPrev > 0 ? 1 : -1;
      pushOutOfSegment(p, s.x1 + dx * ct, s.y1 + dy * ct, ux * side, uy * side);
    }
  }
}

function pushOutOfSegment(p, cx, cy, nx, ny) {
  p.x = cx + nx * p.r;
  p.y = cy + ny * p.r;
  let vx = p.x - p.ox;
  let vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const j = -(1 + p.rest) * vn;
    vx += j * nx;
    vy += j * ny;
  }
  // Friction: while touching, the sliding (tangential) velocity is damped
  // by the particle's own grip. Crates grip hard so stacks stand; balls
  // barely grip at all, so they keep rolling.
  const tx = -ny;
  const ty = nx;
  const vt = vx * tx + vy * ty;
  const f = p.friction ?? 0.2;
  vx -= vt * f * tx;
  vy -= vt * f * ty;
  p.ox = p.x - vx;
  p.oy = p.y - vy;
}

function collideWithWalls(world, p) {
  if (p.x < p.r) {
    p.x = p.r;
    bounceAxis(p, 'x', p.rest);
  } else if (p.x > world.width - p.r) {
    p.x = world.width - p.r;
    bounceAxis(p, 'x', p.rest);
  }
  if (p.y < p.r) {
    p.y = p.r;
    bounceAxis(p, 'y', p.rest);
  }
  // The floor is a segment in normal play; the bottom edge is a safety net.
  if (p.y > world.height - p.r) {
    p.y = world.height - p.r;
    bounceAxis(p, 'y', p.rest);
  }
}

function bounceAxis(p, axis, rest) {
  const o = axis === 'x' ? 'ox' : 'oy';
  const v = p[axis] - p[o];
  if (v !== 0) p[o] = p[axis] + v * rest;
  // Friction against the wall damps the sliding velocity.
  const t = axis === 'x' ? 'y' : 'x';
  const to = axis === 'x' ? 'oy' : 'ox';
  const f = p.friction ?? 0.2;
  const vt = p[t] - p[to];
  p[to] = p[t] - vt * (1 - f);
}

// Every pair of particles pushes apart like two circles, weighted by mass.
// Particles of a crate or a plank are skipped here: their body's edges
// already handle their contacts (two-way), and counting both would push
// the same contact twice and pump energy into the stack.
function collideParticles(particles) {
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    if (a.body && (a.body.kind === 'crate' || a.body.kind === 'plank')) continue;
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j];
      if (b.body && (b.body.kind === 'crate' || b.body.kind === 'plank')) continue;
      if (a.fixed && b.fixed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      // Two particles exactly on top of each other have no direction
      // between them; without a fallback they fall straight through each
      // other. Separate them straight up — the usual case is one thing
      // landing exactly on another.
      let dist;
      let nx;
      let ny;
      if (d2 === 0) {
        dist = 0;
        nx = 0;
        ny = -1;
      } else {
        dist = Math.sqrt(d2);
        nx = dx / dist;
        ny = dy / dist;
      }
      const overlap = min - dist - 0.5;
      if (overlap <= 0) continue;
      const w = a.inv + b.inv;
      if (w === 0) continue;
      const wa = a.inv / w;
      const wb = b.inv / w;
      a.x -= nx * overlap * wa;
      a.y -= ny * overlap * wa;
      b.x += nx * overlap * wb;
      b.y += ny * overlap * wb;
      // Friction between the two particles damps their relative sliding
      // velocity, weighted by mass and by how much each one grips.
      const tx = -ny;
      const ty = nx;
      const rvx = (a.x - a.ox) - (b.x - b.ox);
      const rvy = (a.y - a.oy) - (b.y - b.oy);
      const vt = rvx * tx + rvy * ty;
      const f = Math.min(0.4, ((a.friction ?? 0.2) + (b.friction ?? 0.2)) / 2);
      if (f > 0 && vt !== 0) {
        const imp = vt * f;
        a.ox += imp * tx * wb;
        a.oy += imp * ty * wb;
        b.ox -= imp * tx * wa;
        b.oy -= imp * ty * wa;
      }
    }
  }
}

// A sharp horizontal shove to every free particle, for the earthquake.
export function shakeWorld(world, strength, random) {
  for (const p of world.particles) {
    if (p.fixed) continue;
    const push = (random() - 0.5) * 2 * strength;
    p.ox -= push;
    p.oy -= (random() - 0.5) * strength * 0.4;
  }
}

// Rotational damping for crates and planks: a stack of squares rests on
// point contacts, so an off-centre load can start a slow tip that no
// contact ever corrects. Removing a tenth of each body's spin every
// step kills that creep — a real knock still topples the tower, because
// an impact spins far faster than the damping removes.
function dampBodyRotation(world) {
  for (const body of world.bodies) {
    if (body.kind !== 'crate' && body.kind !== 'plank') continue;
    const ps = body.particles;
    let cx = 0;
    let cy = 0;
    let cvx = 0;
    let cvy = 0;
    for (const p of ps) {
      cx += p.x;
      cy += p.y;
      cvx += p.x - p.ox;
      cvy += p.y - p.oy;
    }
    const n = ps.length;
    cx /= n;
    cy /= n;
    cvx /= n;
    cvy /= n;
    for (const p of ps) {
      const rx = p.x - cx;
      const ry = p.y - cy;
      const r2 = rx * rx + ry * ry || 1;
      const vx = p.x - p.ox - cvx;
      const vy = p.y - p.oy - cvy;
      const omega = (rx * vy - ry * vx) / r2;
      const dvx = 0.1 * omega * ry;
      const dvy = -0.1 * omega * rx;
      p.ox -= dvx;
      p.oy -= dvy;
    }
  }
}
