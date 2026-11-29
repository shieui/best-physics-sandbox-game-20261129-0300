// main.js — wires the game together: the world, the challenges, the
// input, the renderer and the toolbar. The loop runs the physics at a
// fixed 60 steps per second and draws every frame. With ?shot=<name>
// in the URL it instead builds one screenshot scene, steps it forward
// a fixed number of times, and stops — that is how the screenshots
// were taken, from this same code, in a headless browser.

import { CHALLENGES, TOOLS, WORLD } from './config.js';
import { createWorld, shakeWorld } from './physics.js';
import { createChallengeManager } from './challenges.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { runShotScene } from './shots.js';
import { mulberry32 } from './random.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__errors.push(`unhandled rejection: ${String(event.reason)}`);
});

const canvas = document.getElementById('game');
const world = createWorld(WORLD.width, WORLD.height);
const challenge = createChallengeManager(world);
const renderer = createRenderer(canvas);
const audio = createAudio();
const state = { world, challenge, input: null, paused: false, score: 0 };

const input = createInput(canvas, world, {
  onBuild(kind) {
    audio.unlock();
    audio.place();
  },
  onErase() {
    audio.unlock();
  },
  onTool(tool) {
    syncToolbar();
  },
  onPause() {
    togglePause();
  },
  onClear() {
    clearWorld();
  },
  onReset() {
    resetScene();
  },
  onShake() {
    shake();
  },
  onTestBall() {
    challenge.rollTestBall();
    syncHud();
  },
  onHelp() {
    document.getElementById('help').classList.toggle('hidden');
  },
});
state.input = input;

function syncToolbar() {
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.classList.toggle('active', button.dataset.tool === input.tool);
  }
  const tool = TOOLS.find((t) => t.id === input.tool);
  document.getElementById('tool-hint').textContent = tool
    ? `${tool.label} — ${tool.hint}`
    : '';
}

function syncHud() {
  document.getElementById('score').textContent = `Score: ${challenge.score}`;
  document.getElementById('message').textContent = challenge.message;
  for (const button of document.querySelectorAll('[data-challenge]')) {
    button.classList.toggle('active', button.dataset.challenge === challenge.active);
  }
  document.getElementById('pause-btn').textContent = state.paused ? '▶ Play' : '⏸ Pause';
}

function togglePause() {
  state.paused = !state.paused;
  syncHud();
}

function clearWorld() {
  world.clear();
  challenge.active = null;
  challenge.state = 'idle';
  challenge.message = 'Cleared. Build something new, or pick a challenge.';
  syncHud();
}

function resetScene() {
  if (challenge.active) challenge.start(challenge.active);
  else challenge.freePlay();
  syncHud();
}

function shake() {
  shakeWorld(world, 7, mulberry32((Date.now() % 100000) + 1));
  challenge.message = 'Earthquake! Did your structure hold?';
  syncHud();
}

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.dataset.tool = tool.id;
    button.textContent = `${tool.label} (${tool.key})`;
    button.addEventListener('click', () => {
      input.tool = tool.id;
      audio.unlock();
      syncToolbar();
    });
    bar.appendChild(button);
  }
  const sep = document.createElement('span');
  sep.className = 'sep';
  bar.appendChild(sep);
  for (const label of ['Pause', 'Clear', 'Shake', 'Help']) {
    const button = document.createElement('button');
    button.id = `${label.toLowerCase()}-btn`;
    button.textContent = label === 'Pause' ? '⏸ Pause' : label;
    button.addEventListener('click', () => {
      if (label === 'Pause') togglePause();
      else if (label === 'Clear') clearWorld();
      else if (label === 'Shake') shake();
      else document.getElementById('help').classList.toggle('hidden');
    });
    bar.appendChild(button);
  }
}

function buildChallenges() {
  const bar = document.getElementById('challenges');
  for (const c of CHALLENGES) {
    const button = document.createElement('button');
    button.dataset.challenge = c.id;
    button.textContent = c.label;
    button.title = c.goal;
    button.addEventListener('click', () => {
      audio.unlock();
      challenge.start(c.id);
      syncHud();
    });
    bar.appendChild(button);
  }
  const free = document.createElement('button');
  free.textContent = 'Free Play';
  free.addEventListener('click', () => {
    challenge.freePlay();
    syncHud();
  });
  bar.appendChild(free);
}

buildToolbar();
buildChallenges();
syncToolbar();

let lastWon = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (state.paused) {
    renderer.draw(state);
    return;
  }
  const dt = WORLD.stepSeconds;
  world.step(dt);
  challenge.update(dt);
  if (challenge.state === 'won' && !lastWon) {
    audio.win();
    lastWon = true;
  }
  if (challenge.state !== 'won') lastWon = false;
  renderer.draw(state);
  syncHud();
}

if (shotName) {
  // Screenshot mode: build the scene, step it, stop. No animation loop.
  challenge.freePlay();
  runShotScene(shotName, world, challenge);
  renderer.draw(state);
  syncHud();
  const diag = document.getElementById('diag');
  diag.textContent = JSON.stringify({
    shot: shotName,
    errors: window.__errors,
    resources: performance
      .getEntriesByType('resource')
      .map((r) => r.name)
      .filter((n) => !n.startsWith('http://localhost') && !n.startsWith('http://127.0.0.1')),
    bodies: world.bodies.length,
    particles: world.particles.length,
  });
  window.__shotReady = true;
} else {
  challenge.freePlay();
  syncHud();
  requestAnimationFrame(frame);
  // After a few seconds of play, record any errors and any resource the
  // page loaded from outside itself, for the headless check.
  setTimeout(() => {
    const diag = document.getElementById('diag');
    diag.textContent = JSON.stringify({
      errors: window.__errors,
      resources: performance
        .getEntriesByType('resource')
        .map((r) => r.name)
        .filter((n) => !n.startsWith('http://localhost') && !n.startsWith('http://127.0.0.1')),
      bodies: world.bodies.length,
      particles: world.particles.length,
    });
    window.__shotReady = true;
  }, 3000);
}
