// shots.js — the four screenshot scenes. Each one builds a real scene
// from the game's own parts, runs the physics forward a fixed number of
// steps with a fixed seed, and leaves the game paused on a frame that
// shows the sandbox at its best. The cover shows a tower mid-collapse
// with the wrecking ball swinging through it; the others show a bridge
// failing, a tall tower standing, and a challenge just won.

import { WORLD } from './config.js';
import { mulberry32 } from './random.js';
import {
  buildGround,
  buildLedges,
  buildTower,
  makeBall,
  makeCrate,
  makePlank,
  makeStar,
  makeWrecker,
} from './parts.js';

function swingWreckerIntoTower(world) {
  // A wrecking ball already swinging: start the chain pulled back and
  // spin the whole chain as one rigid pendulum — every particle gets a
  // velocity tangent to the chain (a shove along the chain would just
  // go slack and waste the energy). The crane stands at (620, 300) with
  // a 300 px chain: the ball clears the ground and its arc passes
  // through the tower's top at x=820, right where the star sits.
  const wrecker = makeWrecker(world, 620, 300, 300);
  const omega = 0.035; // radians per step; the ball then moves ~10 px/step
  const spin = (p) => {
    const dx = p.x - 620;
    const dy = p.y - 300;
    p.ox = p.x - omega * dy;
    p.oy = p.y + omega * dx;
  };
  const ball = wrecker.ball;
  ball.x = 390;
  ball.y = 493;
  spin(ball);
  for (let i = 1; i < wrecker.particles.length - 1; i++) {
    const p = wrecker.particles[i];
    const t = i / (wrecker.particles.length - 1);
    p.x = 620 - (620 - 390) * t;
    p.y = 300 + (493 - 300) * t;
    spin(p);
  }
  return wrecker;
}

function stepWorld(world, steps) {
  const dt = WORLD.stepSeconds;
  for (let i = 0; i < steps; i++) world.step(dt);
}

export const SHOT_SCENES = {
  // Cover: tower mid-collapse, wrecking ball through it, debris in the
  // air, balls rolling, toolbar above — the game at its most alive.
  cover(world, challenge) {
    world.clear();
    buildGround(world);
    const tower = buildTower(world, 900, WORLD.groundY, 4);
    challenge.star = tower.star;
    swingWreckerIntoTower(world);
    makeBall(world, 120, WORLD.groundY - 16, 16, '#4f8fe9');
    makeBall(world, 200, WORLD.groundY - 16, 16, '#f2b234');
    makeBall(world, 420, WORLD.groundY - 16, 16, '#e94f4f');
    makeCrate(world, 620, WORLD.groundY - 31, 46);
    makePlank(world, 540, WORLD.groundY - 100, 700, WORLD.groundY - 100);
    // The ball first strikes around step 60; the tower holds for a
    // while, then gives way — at 240 steps the star is falling and the
    // crates are mid-collapse, which is the shot.
    stepWorld(world, 240);
    challenge.message = 'Free play — build anything, then smash it.';
  },

  // A bridge across the gap failing under the test ball.
  collapse(world, challenge) {
    world.clear();
    challenge.active = 'bridge';
    buildLedges(world, 520, 760, 560);
    makePlank(world, 500, 560, 640, 560);
    makePlank(world, 640, 560, 780, 560);
    makeCrate(world, 640, 560 - 46, 46);
    makeCrate(world, 700, 560 - 46, 46);
    const ball = makeBall(world, 120, 560 - 17, 17, '#4f8fe9');
    const p = ball.particles[0];
    p.ox = p.x - 4.5;
    challenge.ball = ball;
    stepWorld(world, 110);
    challenge.message = 'The bridge gave way under the test ball…';
  },

  // A tall tower standing proud, with a wheel and balls at its foot.
  build(world, challenge) {
    world.clear();
    buildGround(world);
    const tower = buildTower(world, 640, WORLD.groundY, 4);
    challenge.star = tower.star;
    makePlank(world, 480, WORLD.groundY - 200, 800, WORLD.groundY - 200);
    makeCrate(world, 560, WORLD.groundY - 200 - 23, 46);
    makeCrate(world, 720, WORLD.groundY - 200 - 23, 46);
    makeBall(world, 200, WORLD.groundY - 26, 26, '#7bc96f');
    makeBall(world, 1080, WORLD.groundY - 16, 16, '#4f8fe9');
    makeBall(world, 1140, WORLD.groundY - 16, 16, '#f2b234');
    stepWorld(world, 60);
    challenge.message = 'A tower four crates high, holding steady.';
  },

  // The star knocked down and the win banner showing.
  goal(world, challenge) {
    world.clear();
    challenge.active = 'star';
    challenge.state = 'won';
    challenge.score = 100;
    buildGround(world);
    makeCrate(world, 868, WORLD.groundY - 31, 46);
    makeCrate(world, 930, WORLD.groundY - 31, 46);
    makeCrate(world, 899, WORLD.groundY - 85, 46);
    const star = makeStar(world, 640, WORLD.groundY - 20);
    challenge.star = star;
    const rng = mulberry32(7);
    for (let i = 0; i < 5; i++) {
      const b = makeBall(world, 500 + rng() * 500, 200 + rng() * 150, 14, ['#e94f4f', '#4f8fe9', '#f2b234'][i % 3]);
      const p = b.particles[0];
      p.ox = p.x - (rng() - 0.5) * 6;
    }
    stepWorld(world, 45);
    challenge.message = 'The star hit the ground! +100 points!';
  },
};

export function runShotScene(name, world, challenge) {
  const scene = SHOT_SCENES[name] || SHOT_SCENES.cover;
  scene(world, challenge);
}
