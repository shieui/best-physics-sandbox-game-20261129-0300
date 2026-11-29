// challenges.js — the goals beyond free play. Each challenge sets up
// its own scene and is won by a physical fact the engine can measure:
// the star touching the ground, a test ball rolling across the gap, or
// the top of a player-built tower staying above a line for five seconds.

import { WORLD } from './config.js';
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

export function createChallengeManager(world) {
  return {
    world,
    active: null, // challenge id, or null for free play
    state: 'idle', // idle | playing | won
    message: '',
    score: 0,
    holdSeconds: 0,
    ball: null,
    ballTries: 0,
    star: null,
    towerLineY: 460,

    setScore(score) {
      this.score = score;
    },

    start(id) {
      this.world.clear();
      this.active = id;
      this.state = 'playing';
      this.holdSeconds = 0;
      this.ball = null;
      this.ballTries = 0;
      this.star = null;
      if (id === 'star') {
        buildGround(this.world);
        const tower = buildTower(this.world, 820, WORLD.groundY, 3);
        this.star = tower.star;
        makeWrecker(this.world, 620, 300, 300);
        makeBall(this.world, 120, WORLD.groundY - 16, 16, '#4f8fe9');
        makeBall(this.world, 200, WORLD.groundY - 16, 16, '#f2b234');
        this.message = 'Knock the star down! Swing the wrecking ball or throw balls at the tower.';
      } else if (id === 'bridge') {
        buildLedges(this.world, 520, 760, 560);
        makeCrate(this.world, 120, 560 - 31, 46);
        makePlank(this.world, 60, 560, 260, 560);
        this.message = 'Build a bridge across the gap, then press B to roll the test ball.';
      } else if (id === 'tower') {
        buildGround(this.world);
        makeCrate(this.world, 578, WORLD.groundY - 31, 46);
        makeCrate(this.world, 640, WORLD.groundY - 31, 46);
        makeCrate(this.world, 702, WORLD.groundY - 31, 46);
        this.message = 'Build upward! Keep your top above the dashed line for 3 seconds.';
      }
    },

    freePlay() {
      this.world.clear();
      this.active = null;
      this.state = 'idle';
      buildGround(this.world);
      const tower = buildTower(this.world, 820, WORLD.groundY, 3);
      this.star = tower.star;
      makeWrecker(this.world, 620, 300, 300);
      makeBall(this.world, 120, WORLD.groundY - 16, 16, '#4f8fe9');
      makeBall(this.world, 200, WORLD.groundY - 16, 16, '#f2b234');
      makeBall(this.world, 420, WORLD.groundY - 16, 16, '#e94f4f');
      makeCrate(this.world, 620, WORLD.groundY - 31, 46);
      makePlank(this.world, 540, WORLD.groundY - 100, 700, WORLD.groundY - 100);
      this.message = 'Free play — build anything, then smash it. Pick a challenge above for a goal.';
    },

    rollTestBall() {
      if (this.active !== 'bridge' || this.state !== 'playing') return;
      if (this.ball) {
        this.world.removeBody(this.ball);
        this.ball = null;
      }
      this.ballTries++;
      this.ball = makeBall(this.world, 300, 560 - 17, 17, '#4f8fe9');
      const p = this.ball.particles[0];
      p.ox = p.x - 10; // give it a rightward shove: about 600 px/s, enough to climb a plank end and ride out a rocking plank
      this.message = `Test ball ${this.ballTries} rolling…`;
    },

    win(reason) {
      if (this.state !== 'playing') return;
      this.state = 'won';
      this.score += 100;
      this.message = `${reason} +100 points! Pick another challenge or keep building.`;
    },

    // Called once per physics step; dt is in seconds.
    update(dt) {
      if (this.state !== 'playing' || !this.active) return;
      if (this.active === 'star' && this.star) {
        const p = this.star.particles[0];
        if (p.y > WORLD.groundY - 22) {
          this.win('The star hit the ground!');
        }
      } else if (this.active === 'bridge' && this.ball) {
        const p = this.ball.particles[0];
        if (p.x > 780 && p.y < 600) {
          this.win('The test ball crossed the bridge!');
        } else if (p.y > WORLD.height - 30 && p.x > 520 && p.x < 760) {
          this.world.removeBody(this.ball);
          this.ball = null;
          this.message = 'The ball fell in the gap. Strengthen the bridge and press B again.';
        }
      } else if (this.active === 'tower') {
        let topY = Infinity;
        for (const body of this.world.bodies) {
          if (body.kind === 'star') continue;
          for (const p of body.particles) {
            if (!p.fixed && p.y < topY) topY = p.y;
          }
        }
        if (topY < this.towerLineY) {
          this.holdSeconds += dt;
          if (this.holdSeconds >= 3) {
            this.win('Your tower held above the line for 3 seconds!');
          }
        } else {
          this.holdSeconds = 0;
        }
      }
    },
  };
}

// The star used by the free-play scene (kept for the screenshot scenes).
export { makeStar };
