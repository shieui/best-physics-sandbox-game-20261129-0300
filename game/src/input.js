// input.js — mouse and keyboard play. The mouse drags planks and ropes
// into shape, clicks to spawn crates, balls and wheels, grabs parts to
// move them, and erases parts; the keyboard picks tools and runs the
// common commands (pause, clear, reset, shake, test ball, help).

import { WORLD } from './config.js';
import { makeBall, makeCrate, makePlank, makeRope, makeWheel, makeWrecker } from './parts.js';

export function createInput(canvas, world, hooks) {
  const input = {
    tool: 'grab',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,
    grabbed: null,
    hoverBody: null,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of world.particles) {
      if (p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function bodyAt(x, y) {
    const p = nearestParticle(x, y, 40);
    return p ? p.body : null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toWorld(event);
    input.mouse = { ...pos, down: true };
    canvas.setPointerCapture(event.pointerId);
    if (input.tool === 'grab') {
      input.grabbed = nearestParticle(pos.x, pos.y, 45);
    } else if (input.tool === 'plank' || input.tool === 'rope') {
      input.dragStart = pos;
    } else if (input.tool === 'crate') {
      makeCrate(world, pos.x, pos.y, 46);
      hooks.onBuild('crate');
    } else if (input.tool === 'ball') {
      makeBall(world, pos.x, pos.y, 16, pickBallColour());
      hooks.onBuild('ball');
    } else if (input.tool === 'wheel') {
      makeWheel(world, pos.x, pos.y, 26);
      hooks.onBuild('wheel');
    } else if (input.tool === 'wrecker') {
      makeWrecker(world, pos.x, Math.max(60, pos.y - 260), 260);
      hooks.onBuild('wrecker');
    } else if (input.tool === 'erase') {
      const body = bodyAt(pos.x, pos.y);
      if (body) {
        world.removeBody(body);
        hooks.onErase();
      }
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toWorld(event);
    input.mouse = { ...pos, down: input.mouse.down };
    if (input.grabbed) {
      const p = input.grabbed;
      p.x = pos.x;
      p.y = pos.y;
      p.ox = pos.x;
      p.oy = pos.y;
    }
    input.hoverBody = bodyAt(pos.x, pos.y);
  });

  canvas.addEventListener('pointerup', (event) => {
    const pos = toWorld(event);
    input.mouse.down = false;
    if (input.grabbed) {
      input.grabbed = null;
    } else if (input.dragStart) {
      const s = input.dragStart;
      if (input.tool === 'plank') {
        const len = Math.hypot(pos.x - s.x, pos.y - s.y);
        if (len >= 30) {
          makePlank(world, s.x, s.y, pos.x, pos.y);
          hooks.onBuild('plank');
        }
      } else if (input.tool === 'rope') {
        const len = Math.hypot(pos.x - s.x, pos.y - s.y);
        if (len >= 30) {
          makeRope(world, s.x, s.y, len, Math.max(3, Math.round(len / 16)));
          hooks.onBuild('rope');
        }
      }
      input.dragStart = null;
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const byKey = { 1: 'grab', 2: 'plank', 3: 'crate', 4: 'ball', 5: 'wheel', 6: 'rope', 7: 'wrecker', 8: 'erase' };
    const tool = byKey[event.key];
    if (tool) {
      input.tool = tool;
      hooks.onTool(tool);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      hooks.onPause();
    } else if (event.key === 'c' || event.key === 'C') {
      hooks.onClear();
    } else if (event.key === 'r' || event.key === 'R') {
      hooks.onReset();
    } else if (event.key === 's' || event.key === 'S') {
      hooks.onShake();
    } else if (event.key === 'b' || event.key === 'B') {
      hooks.onTestBall();
    } else if (event.key === 'h' || event.key === 'H') {
      hooks.onHelp();
    }
  });

  return input;
}

const BALL_COLOURS = ['#e94f4f', '#4f8fe9', '#f2b234', '#7bc96f', '#b678e8'];
let colourIndex = 0;
function pickBallColour() {
  const c = BALL_COLOURS[colourIndex % BALL_COLOURS.length];
  colourIndex++;
  return c;
}
