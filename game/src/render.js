// render.js — draws the whole scene on one canvas: sky, hills, ground,
// every built part, the challenge markers, and the drag preview. The
// toolbar and HUD are DOM above the canvas, so they stay crisp and are
// part of every screenshot.

import { COLOURS, WORLD } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    grad.addColorStop(0, COLOURS.skyTop);
    grad.addColorStop(1, COLOURS.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Distant hills.
    ctx.fillStyle = COLOURS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(300, 460, 640, 550);
    ctx.quadraticCurveTo(980, 470, 1280, 540);
    ctx.lineTo(1280, WORLD.height);
    ctx.lineTo(0, WORLD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLOURS.hill;
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(420, 560, 840, 610);
    ctx.quadraticCurveTo(1080, 580, 1280, 620);
    ctx.lineTo(1280, WORLD.height);
    ctx.lineTo(0, WORLD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(world) {
    for (const s of world.segments) {
      ctx.strokeStyle = COLOURS.ground;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    // Grass caps on the near-horizontal ground edges.
    ctx.strokeStyle = COLOURS.groundTop;
    ctx.lineWidth = 5;
    for (const s of world.segments) {
      if (Math.abs(s.y1 - s.y2) < 1 && s.y1 <= WORLD.groundY + 1) {
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1 - 5);
        ctx.lineTo(s.x2, s.y2 - 5);
        ctx.stroke();
      }
    }
  }

  function drawBody(body) {
    const ps = body.particles;
    if (body.kind === 'plank') {
      const first = ps[0];
      const last = ps[ps.length - 1];
      ctx.strokeStyle = COLOURS.wood;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.strokeStyle = COLOURS.woodDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      drawJoint(first);
      drawJoint(last);
    } else if (body.kind === 'crate') {
      // Drawn a little larger than the particle quad, so the crate
      // visually touches the ground and its neighbours: the corner
      // particles sit 8 px inside the drawn edge.
      const cx = (ps[0].x + ps[1].x + ps[2].x + ps[3].x) / 4;
      const cy = (ps[0].y + ps[1].y + ps[2].y + ps[3].y) / 4;
      const grow = (p) => {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy) || 1;
        return { x: p.x + (dx / d) * 6, y: p.y + (dy / d) * 6 };
      };
      const q = ps.map(grow);
      ctx.beginPath();
      ctx.moveTo(q[0].x, q[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(q[i].x, q[i].y);
      ctx.closePath();
      ctx.fillStyle = COLOURS.crate;
      ctx.fill();
      ctx.strokeStyle = COLOURS.crateEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Cross brace, so a crate reads as wood at a glance.
      ctx.strokeStyle = COLOURS.crateEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(q[0].x, q[0].y);
      ctx.lineTo(q[2].x, q[2].y);
      ctx.moveTo(q[1].x, q[1].y);
      ctx.lineTo(q[3].x, q[3].y);
      ctx.stroke();
    } else if (body.kind === 'ball') {
      drawBall(ps[0], body.radius, body.colour);
    } else if (body.kind === 'wheel') {
      const hub = ps[0];
      drawBall(hub, body.radius, COLOURS.wheel);
      ctx.strokeStyle = COLOURS.wheelHub;
      ctx.lineWidth = 3;
      for (let i = 1; i < ps.length; i++) {
        ctx.beginPath();
        ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(ps[i].x, ps[i].y);
        ctx.stroke();
      }
      ctx.fillStyle = COLOURS.wheelHub;
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'rope') {
      ctx.strokeStyle = COLOURS.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y);
      for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
      ctx.stroke();
    } else if (body.kind === 'wrecker') {
      // The crane mast the chain hangs from, up from the ground.
      ctx.strokeStyle = '#5c6068';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(body.anchorX, WORLD.groundY);
      ctx.lineTo(body.anchorX, body.anchorY);
      ctx.stroke();
      ctx.strokeStyle = '#5c6068';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(body.anchorX - 26, body.anchorY + 6);
      ctx.lineTo(body.anchorX + 26, body.anchorY + 6);
      ctx.stroke();
      ctx.strokeStyle = COLOURS.chain;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ps[0].x, ps[0].y);
      for (let i = 1; i < ps.length - 1; i++) ctx.lineTo(ps[i].x, ps[i].y);
      ctx.stroke();
      drawBall(body.ball, 26, '#3a3f4a');
      ctx.fillStyle = '#d9dee6';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('16t', body.ball.x, body.ball.y);
      drawJoint(ps[0]);
    } else if (body.kind === 'star') {
      drawStar(ps[0].x, ps[0].y, 22, 10);
    }
  }

  function drawBall(p, radius, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(p.x - radius * 0.3, p.y - radius * 0.35, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawJoint(p) {
    ctx.fillStyle = COLOURS.woodDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStar(cx, cy, outer, inner) {
    ctx.save();
    ctx.shadowColor = COLOURS.star;
    ctx.shadowBlur = 18;
    ctx.fillStyle = COLOURS.star;
    ctx.strokeStyle = COLOURS.starEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawChallengeMarkers(challenge) {
    if (challenge.active === 'tower') {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(60, challenge.towerLineY);
      ctx.lineTo(WORLD.width - 60, challenge.towerLineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('BUILD ABOVE THIS LINE — hold 5 s', 70, challenge.towerLineY - 10);
      ctx.restore();
    }
    if (challenge.active === 'bridge') {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('THE GAP', 640, 600);
      ctx.restore();
    }
  }

  function drawDragPreview(input) {
    if (!input.dragStart || !input.mouse.down) return;
    const s = input.dragStart;
    const m = input.mouse;
    ctx.save();
    if (input.tool === 'plank') {
      ctx.strokeStyle = COLOURS.ghost;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
    } else if (input.tool === 'rope') {
      ctx.strokeStyle = COLOURS.ghost;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(state) {
    drawSky();
    drawGround(state.world);
    for (const body of state.world.bodies) drawBody(body);
    drawChallengeMarkers(state.challenge);
    drawDragPreview(state.input);
  }

  return { draw, drawStar };
}
