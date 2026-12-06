'use strict';

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

/**
 * High-level game screen / lifecycle states.
 */
const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

/**
 * Main centralized game state.
 */
const gameState = {
  screen: GAME_STATES.MENU,
  currentLevel: 1,
  levelConfig: null,

  score: 0,
  lives: 3,
  streak: 0,
  roundsCompleted: 0,
  elapsedTime: 0,
  levelTimeRemaining: 0,

  canvas: null,
  ctx: null,
  dpr: 1,

  loop: {
    running: false,
    rafId: null,
    lastTimestamp: 0,
    dt: 0,
    fps: 0,
    fpsTimer: 0,
    frameCounter: 0,
  },

  input: {
    keys: Object.create(null),
    pointer: {
      x: 0,
      y: 0,
      down: false,
    },
  },
};

/**
 * Configure the canvas backing store for crisp HiDPI rendering
 * while keeping drawing coordinates in logical 960x540 space.
 */
function configureCanvas(canvas, ctx) {
  const dpr = window.devicePixelRatio || 1;
  gameState.dpr = dpr;
  canvas.width = LOGICAL_WIDTH * dpr;
  canvas.height = LOGICAL_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * Transition to a new game screen state.
 * @param {string} nextScreen
 */
function setScreen(nextScreen) {
  gameState.screen = nextScreen;
}

/**
 * Load a level configuration by 1-based level number and reset level timers.
 * @param {number} levelNumber
 */
function loadLevel(levelNumber) {
  const config = getLevelConfig(levelNumber);
  gameState.currentLevel = config.id;
  gameState.levelConfig = config;
  gameState.roundsCompleted = 0;
  gameState.levelTimeRemaining = config.timeLimit;
}

/**
 * Start a fresh game from Level 1.
 */
function startGame() {
  gameState.score = 0;
  gameState.lives = 3;
  gameState.streak = 0;
  gameState.elapsedTime = 0;
  loadLevel(1);
  setScreen(GAME_STATES.PLAYING);
}

/**
 * Toggle between PLAYING and PAUSED states.
 */
function togglePause() {
  if (gameState.screen === GAME_STATES.PLAYING) {
    setScreen(GAME_STATES.PAUSED);
  } else if (gameState.screen === GAME_STATES.PAUSED) {
    setScreen(GAME_STATES.PLAYING);
  }
}

/**
 * Reset back to the main menu.
 */
function resetGame() {
  loadLevel(1);
  gameState.score = 0;
  gameState.lives = 3;
  gameState.streak = 0;
  gameState.elapsedTime = 0;
  setScreen(GAME_STATES.MENU);
}

/* -------------------------------------------------------------------------- */
/*                                Update Phase                                */
/* -------------------------------------------------------------------------- */

/**
 * Update FPS diagnostics.
 * @param {number} dt
 */
function updateLoopMetrics(dt) {
  const loop = gameState.loop;
  loop.dt = dt;
  loop.frameCounter += 1;
  loop.fpsTimer += dt;

  if (loop.fpsTimer >= 0.5) {
    loop.fps = Math.round(loop.frameCounter / loop.fpsTimer);
    loop.frameCounter = 0;
    loop.fpsTimer = 0;
  }
}

/**
 * Update active gameplay state.
 * @param {number} dt
 */
function updatePlaying(dt) {
  gameState.elapsedTime += dt;
  gameState.levelTimeRemaining = Math.max(0, gameState.levelTimeRemaining - dt);

  if (gameState.levelTimeRemaining <= 0) {
    setScreen(GAME_STATES.GAME_OVER);
  }
}

/**
 * Master update step called once per animation frame.
 * @param {number} dt - Elapsed seconds since previous frame.
 */
function update(dt) {
  updateLoopMetrics(dt);

  switch (gameState.screen) {
    case GAME_STATES.PLAYING:
      updatePlaying(dt);
      break;
    case GAME_STATES.MENU:
    case GAME_STATES.PAUSED:
    case GAME_STATES.LEVEL_COMPLETE:
    case GAME_STATES.GAME_OVER:
    case GAME_STATES.VICTORY:
    default:
      break;
  }
}

/* -------------------------------------------------------------------------- */
/*                                Render Phase                                */
/* -------------------------------------------------------------------------- */

/**
 * Draw the background using the active level theme.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderBackground(ctx) {
  const theme = gameState.levelConfig ? gameState.levelConfig.theme : null;
  ctx.fillStyle = theme ? theme.background : '#181c24';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
}

/**
 * Draw top HUD bar during gameplay.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderHUD(ctx) {
  const config = gameState.levelConfig;
  const accent = config ? config.theme.accent : '#38bdf8';

  ctx.save();
  ctx.fillStyle = 'rgba(12, 14, 20, 0.72)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, 48);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(LOGICAL_WIDTH, 48);
  ctx.stroke();

  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.fillText(
    `LVL ${gameState.currentLevel}: ${config ? config.name : ''}`,
    20,
    24
  );

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(
    `SCORE ${gameState.score}   |   TIME ${GameUtils.formatTime(gameState.levelTimeRemaining)}`,
    LOGICAL_WIDTH / 2,
    24
  );

  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(`FPS ${gameState.loop.fps}`, LOGICAL_WIDTH - 20, 24);
  ctx.restore();
}

/**
 * Draw centered title/subtitle prompt for non-active screens.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} title
 * @param {string} subtitle
 */
function renderCenteredPrompt(ctx, title, subtitle) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 18);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 20);
  ctx.restore();
}

/**
 * Master render step called once per animation frame.
 * @param {CanvasRenderingContext2D} ctx
 */
function render(ctx) {
  renderBackground(ctx);

  switch (gameState.screen) {
    case GAME_STATES.MENU:
      renderCenteredPrompt(
        ctx,
        'Cuckoo Micrometer',
        'Press Enter or Space to Start'
      );
      break;
    case GAME_STATES.PLAYING:
      renderHUD(ctx);
      renderCenteredPrompt(
        ctx,
        gameState.levelConfig.name,
        `Tolerance: ±${gameState.levelConfig.tolerance} mm  |  Press P to Pause`
      );
      break;
    case GAME_STATES.PAUSED:
      renderHUD(ctx);
      renderCenteredPrompt(ctx, 'Paused', 'Press P or Escape to Resume');
      break;
    case GAME_STATES.LEVEL_COMPLETE:
      renderHUD(ctx);
      renderCenteredPrompt(ctx, 'Level Complete', 'Press Enter to Continue');
      break;
    case GAME_STATES.GAME_OVER:
      renderHUD(ctx);
      renderCenteredPrompt(ctx, 'Time Up', 'Press Enter or Space to Retry');
      break;
    case GAME_STATES.VICTORY:
      renderHUD(ctx);
      renderCenteredPrompt(ctx, 'Master Horologist!', 'Press Enter to Play Again');
      break;
    default:
      break;
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Game Loop                                  */
/* -------------------------------------------------------------------------- */

/**
 * Main animation loop driven by requestAnimationFrame.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!gameState.loop.running) return;

  if (!gameState.loop.lastTimestamp) {
    gameState.loop.lastTimestamp = timestamp;
  }

  const rawDt = (timestamp - gameState.loop.lastTimestamp) / 1000;
  const dt = GameUtils.clamp(rawDt, 0, 0.1);
  gameState.loop.lastTimestamp = timestamp;

  update(dt);
  render(gameState.ctx);

  gameState.loop.rafId = window.requestAnimationFrame(gameLoop);
}

/**
 * Start the requestAnimationFrame loop.
 */
function startLoop() {
  if (gameState.loop.running) return;
  gameState.loop.running = true;
  gameState.loop.lastTimestamp = 0;
  gameState.loop.rafId = window.requestAnimationFrame(gameLoop);
}

/**
 * Stop the requestAnimationFrame loop.
 */
function stopLoop() {
  gameState.loop.running = false;
  if (gameState.loop.rafId !== null) {
    window.cancelAnimationFrame(gameState.loop.rafId);
    gameState.loop.rafId = null;
  }
}

/* -------------------------------------------------------------------------- */
/*                               Input & Init                                 */
/* -------------------------------------------------------------------------- */

function handleKeyDown(event) {
  gameState.input.keys[event.code] = true;

  if (event.code === 'Enter' || event.code === 'Space') {
    if (
      gameState.screen === GAME_STATES.MENU ||
      gameState.screen === GAME_STATES.GAME_OVER ||
      gameState.screen === GAME_STATES.VICTORY
    ) {
      startGame();
    } else if (gameState.screen === GAME_STATES.LEVEL_COMPLETE) {
      const nextLevel = gameState.currentLevel + 1;
      if (nextLevel <= LEVEL_CONFIGS.length) {
        loadLevel(nextLevel);
        setScreen(GAME_STATES.PLAYING);
      } else {
        setScreen(GAME_STATES.VICTORY);
      }
    }
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    togglePause();
  }
}

function handleKeyUp(event) {
  gameState.input.keys[event.code] = false;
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

  gameState.canvas = canvas;
  gameState.ctx = ctx;

  configureCanvas(canvas, ctx);
  window.addEventListener('resize', () => configureCanvas(canvas, ctx));
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  loadLevel(1);
  setScreen(GAME_STATES.MENU);
  startLoop();
}

document.addEventListener('DOMContentLoaded', init);
