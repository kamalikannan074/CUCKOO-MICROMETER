'use strict';

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

const state = {
  canvas: null,
  ctx: null,
  lastTimestamp: 0,
  running: false,
};

/**
 * Configure the canvas backing store for crisp HiDPI rendering
 * while keeping drawing coordinates in logical 960x540 space.
 */
function configureCanvas(canvas, ctx) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = LOGICAL_WIDTH * dpr;
  canvas.height = LOGICAL_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * Update game state for the current frame.
 * @param {number} dt - Elapsed time in seconds since the previous frame.
 */
function update(dt) {
  // Phase 01 placeholder: game systems will hook in here.
  void dt;
}

/**
 * Render the current frame to the 2D canvas context.
 * @param {CanvasRenderingContext2D} ctx
 */
function render(ctx) {
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Cuckoo Micrometer', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 14);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Canvas & entry point initialized', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 16);
}

/**
 * Main animation loop driven by requestAnimationFrame.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!state.running) return;

  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.1);
  state.lastTimestamp = timestamp;

  update(dt);
  render(state.ctx);

  window.requestAnimationFrame(gameLoop);
}

/**
 * JavaScript entry point.
 */
function init() {
  const canvas = document.getElementById('gameCanvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    console.error('Could not find #gameCanvas element.');
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Could not acquire 2D rendering context.');
    return;
  }

  state.canvas = canvas;
  state.ctx = ctx;

  configureCanvas(canvas, ctx);
  window.addEventListener('resize', () => configureCanvas(canvas, ctx));

  state.running = true;
  window.requestAnimationFrame(gameLoop);
}

document.addEventListener('DOMContentLoaded', init);
