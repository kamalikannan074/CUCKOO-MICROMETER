'use strict';

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const SOUND_STORAGE_KEY = 'cuckoo_micrometer_sound';

/**
 * High-level game screen / lifecycle states.
 */
const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  INSTRUCTIONS: 'INSTRUCTIONS',
  LEVEL_SELECT: 'LEVEL_SELECT',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  RESTORATION: 'RESTORATION',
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
  adjustmentsRemaining: null,
  adjustmentsUsed: 0,
  menuTime: 0,
  restorationTimer: 0,
  cuckooChimeTimer: 0,
  struggleTimer: 0,
  transitionAlpha: 0,
  gameOverReason: 'Time Up',

  audio: {
    enabled: true,
    volume: 0.75,
  },

  canvas: null,
  ctx: null,
  dpr: 1,

  ui: {
    overlay: null,
    mainMenuPanel: null,
    instructionsPanel: null,
    levelSelectPanel: null,
    levelGrid: null,
    pauseOverlay: null,
    gameOverOverlay: null,
    gameOverTitle: null,
    gameOverStats: null,
    soundToggleBtn: null,
    soundIcon: null,
    soundLabel: null,
    volumeSlider: null,
  },

  loop: {
    running: false,
    rafId: null,
    lastTimestamp: 0,
    dt: 0,
    fps: 0,
    fpsTimer: 0,
    frameCounter: 0,
  },
};

/**
 * Configure the canvas backing store for crisp HiDPI rendering
 * while keeping drawing coordinates in logical 960x540 space.
 */
function configureCanvas(canvas, ctx) {
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(LOGICAL_WIDTH * dpr);
  const targetH = Math.round(LOGICAL_HEIGHT * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH || gameState.dpr !== dpr) {
    gameState.dpr = dpr;
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/* -------------------------------------------------------------------------- */
/*                               Sound Settings                               */
/* -------------------------------------------------------------------------- */

function loadSoundSettings() {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed.enabled === 'boolean') {
      gameState.audio.enabled = parsed.enabled;
    }
    if (typeof parsed.volume === 'number') {
      gameState.audio.volume = GameUtils.clamp(parsed.volume, 0, 1);
    }
  } catch (err) {
    // Ignore storage errors in restricted contexts.
    void err;
  }
}

function saveSoundSettings() {
  try {
    window.localStorage.setItem(
      SOUND_STORAGE_KEY,
      JSON.stringify({
        enabled: gameState.audio.enabled,
        volume: gameState.audio.volume,
      })
    );
  } catch (err) {
    void err;
  }
}

function syncSoundUI() {
  const { soundToggleBtn, soundIcon, soundLabel, volumeSlider } = gameState.ui;
  SoundEngine.setSettings(gameState.audio.enabled, gameState.audio.volume);
  if (!soundToggleBtn || !soundIcon || !soundLabel || !volumeSlider) return;

  const isOn = gameState.audio.enabled && gameState.audio.volume > 0;
  soundToggleBtn.setAttribute('aria-pressed', String(gameState.audio.enabled));
  soundIcon.textContent = isOn ? '🔊' : '🔇';
  soundLabel.textContent = gameState.audio.enabled ? 'Sound: ON' : 'Sound: OFF';
  volumeSlider.value = String(Math.round(gameState.audio.volume * 100));
}

function playUiTone(frequency = 660, duration = 0.06) {
  SoundEngine.playUiClick(frequency, duration);
}

/* -------------------------------------------------------------------------- */
/*                             State Transitions                              */
/* -------------------------------------------------------------------------- */

function syncMenuOverlay() {
  const {
    overlay,
    mainMenuPanel,
    instructionsPanel,
    levelSelectPanel,
    pauseOverlay,
    gameOverOverlay,
    gameOverTitle,
    gameOverStats,
  } = gameState.ui;
  if (!overlay) return;

  const isMenuScreen =
    gameState.screen === GAME_STATES.MENU ||
    gameState.screen === GAME_STATES.INSTRUCTIONS ||
    gameState.screen === GAME_STATES.LEVEL_SELECT;

  overlay.hidden = !isMenuScreen;
  if (isMenuScreen) {
    mainMenuPanel.hidden = gameState.screen !== GAME_STATES.MENU;
    instructionsPanel.hidden = gameState.screen !== GAME_STATES.INSTRUCTIONS;
    levelSelectPanel.hidden = gameState.screen !== GAME_STATES.LEVEL_SELECT;
  }

  if (pauseOverlay) {
    pauseOverlay.hidden = gameState.screen !== GAME_STATES.PAUSED;
  }

  if (gameOverOverlay) {
    const isGameOver = gameState.screen === GAME_STATES.GAME_OVER;
    gameOverOverlay.hidden = !isGameOver;
    if (isGameOver && gameOverTitle && gameOverStats) {
      const req = gameState.levelConfig ? gameState.levelConfig.requiredRounds : 0;
      gameOverTitle.textContent = gameState.gameOverReason;
      gameOverStats.textContent = `Level ${gameState.currentLevel}  |  Score: ${gameState.score}  |  Calibrated: ${gameState.roundsCompleted}/${req}`;
    }
  }
}

/**
 * Transition to a new game screen state.
 * @param {string} nextScreen
 */
function setScreen(nextScreen) {
  if (gameState.screen !== nextScreen) {
    gameState.transitionAlpha = 0.55;
  }
  gameState.screen = nextScreen;
  syncMenuOverlay();

  if (nextScreen === GAME_STATES.PLAYING) {
    SoundEngine.startMusic();
  } else if (
    nextScreen === GAME_STATES.PAUSED ||
    nextScreen === GAME_STATES.GAME_OVER
  ) {
    SoundEngine.stopMusic();
  }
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
  gameState.adjustmentsRemaining = config.maxAdjustments || null;
  gameState.adjustmentsUsed = 0;
  gameState.restorationTimer = 0;
  gameState.cuckooChimeTimer = 0;
  gameState.struggleTimer = 0;
  gameState.gameOverReason = 'Time Up';
  MicrometerDial.reset(10.0);
  MicrometerDial.onAdjustmentAttempt = () => {
    gameState.adjustmentsUsed += 1;
    if (gameState.adjustmentsRemaining === null) return;
    gameState.adjustmentsRemaining = Math.max(0, gameState.adjustmentsRemaining - 1);
    if (gameState.adjustmentsRemaining <= 0) {
      const aligned = BridgeManager.bridges.every((b) => b.aligned);
      if (!aligned) {
        gameState.gameOverReason = 'Out of Calibration Attempts!';
        playUiTone(160, 0.3);
        setScreen(GAME_STATES.GAME_OVER);
      }
    }
  };
  BridgeManager.reset(config);
  PendulumManager.reset(config);
  CuckooWeightManager.reset(config);
  MarbleManager.reset(config);
  PressureGauge.reset();
}

/**
 * Start a fresh game from the selected level (defaults to Level 1).
 * @param {number} [levelNumber=1]
 */
function startGame(levelNumber = 1) {
  gameState.score = 0;
  gameState.lives = 3;
  gameState.streak = 0;
  gameState.elapsedTime = 0;
  loadLevel(levelNumber);
  setScreen(GAME_STATES.PLAYING);
}

/**
 * Toggle between PLAYING and PAUSED states with debounce protection.
 */
function togglePause() {
  if (!InputManager.canTriggerAction('pause', 200)) return;

  if (gameState.screen === GAME_STATES.PLAYING) {
    playUiTone(480, 0.05);
    setScreen(GAME_STATES.PAUSED);
  } else if (gameState.screen === GAME_STATES.PAUSED) {
    playUiTone(620, 0.05);
    setScreen(GAME_STATES.PLAYING);
  }
}

/**
 * Restart the current level cleanly with debounce protection.
 */
function restartCurrentLevel() {
  if (!InputManager.canTriggerAction('restart', 350)) return;
  playUiTone(700, 0.07);
  startGame(gameState.currentLevel);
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

function updatePlaying(dt) {
  gameState.elapsedTime += dt;
  gameState.levelTimeRemaining = Math.max(0, gameState.levelTimeRemaining - dt);
  gameState.struggleTimer += dt;

  MicrometerDial.update(dt);
  BridgeManager.update(dt, gameState.levelConfig);
  PendulumManager.update(dt);
  CuckooWeightManager.update(dt);

  // Periodic cuckoo clock chime & gear rotation audio cues
  if (gameState.levelConfig) {
    if (gameState.levelConfig.hasCuckooWeights) {
      gameState.cuckooChimeTimer += dt;
      if (gameState.cuckooChimeTimer >= (gameState.levelConfig.cuckooInterval || 3.5)) {
        gameState.cuckooChimeTimer = 0;
        SoundEngine.playCuckooCall();
      }
    }
    if (gameState.levelConfig.hasRotatingGears && !BridgeManager.gearWindowOpen) {
      SoundEngine.playGearTick();
    }
  }
  MarbleManager.update(dt, gameState.levelConfig, {
    onGoal: () => {
      gameState.streak += 1;
      gameState.roundsCompleted += 1;
      gameState.struggleTimer = 0;
      gameState.score += 150 + (gameState.streak - 1) * 25;
      if (gameState.adjustmentsRemaining !== null) {
        gameState.adjustmentsRemaining += 2;
      }
      PressureGauge.addPressure(-28);
      playUiTone(880, 0.12);

      const routes = gameState.levelConfig ? gameState.levelConfig.marbleRoutes || 1 : 1;
      const obj = (gameState.levelConfig && gameState.levelConfig.routeObjectives) || {
        A: 1,
        B: 1,
      };
      const bothRoutesDone =
        routes < 2 ||
        (MarbleManager.routeCompletions.A >= (obj.A || 1) &&
          MarbleManager.routeCompletions.B >= (obj.B || 1));

      if (
        gameState.levelConfig &&
        gameState.roundsCompleted >= gameState.levelConfig.requiredRounds &&
        bothRoutesDone
      ) {
        LevelProgressManager.markCompleted(gameState.currentLevel, gameState.score);
        populateLevelGrid();

        if (gameState.currentLevel >= LEVEL_CONFIGS.length) {
          // Trigger Master Clock Restoration Sequence before final Victory
          gameState.restorationTimer = 3.6;
          PressureGauge.pressure = 0;
          MarbleManager.spawnParticles(480, 200, '#fbbf24', 36);
          SoundEngine.playVictoryFanfare();
          setScreen(GAME_STATES.RESTORATION);
        } else {
          SoundEngine.playVictoryFanfare();
          setScreen(GAME_STATES.LEVEL_COMPLETE);
        }
      } else {
        BridgeManager.nextRoundTarget(gameState.levelConfig);
      }
    },
    onFall: () => {
      gameState.streak = 0;
      gameState.struggleTimer += 2.5;
      PressureGauge.addPressure(4);
      playUiTone(220, 0.14);
    },
    onMisaligned: () => {
      gameState.streak = 0;
      gameState.struggleTimer += 2.0;
      PressureGauge.addPressure(3);
      playUiTone(290, 0.08);
    },
    onPendulumHit: () => {
      PressureGauge.addPressure(2);
      playUiTone(420, 0.05);
    },
  });

  PressureGauge.update(dt, gameState.levelConfig, {
    onWarningBeep: (zone) => {
      SoundEngine.playPressureWarning(zone);
    },
    onRedline: () => {
      gameState.gameOverReason = 'Pressure Redline Failure!';
      SoundEngine.playFailureSound();
      setScreen(GAME_STATES.GAME_OVER);
    },
  });

  const selected = InputManager.processSelection();
  if (selected) {
    playUiTone(740, 0.04);
  }

  if (gameState.levelTimeRemaining <= 0) {
    gameState.gameOverReason = 'Time Up';
    SoundEngine.playFailureSound();
    setScreen(GAME_STATES.GAME_OVER);
  }
}

function updateRestoration(dt) {
  gameState.elapsedTime += dt;
  gameState.restorationTimer = Math.max(0, gameState.restorationTimer - dt);
  PressureGauge.displayPressure = GameUtils.lerp(
    PressureGauge.displayPressure,
    0,
    Math.min(1, dt * 4)
  );
  MarbleManager.update(dt, gameState.levelConfig, {});

  if (gameState.restorationTimer <= 0) {
    setScreen(GAME_STATES.VICTORY);
  }
}

/**
 * Master update step called once per animation frame.
 * @param {number} dt - Elapsed seconds since previous frame.
 */
function update(dt) {
  updateLoopMetrics(dt);

  if (gameState.transitionAlpha > 0) {
    gameState.transitionAlpha = Math.max(0, gameState.transitionAlpha - dt * 2.2);
  }

  switch (gameState.screen) {
    case GAME_STATES.MENU:
    case GAME_STATES.INSTRUCTIONS:
    case GAME_STATES.LEVEL_SELECT:
      gameState.menuTime += dt;
      break;
    case GAME_STATES.PLAYING:
      updatePlaying(dt);
      break;
    case GAME_STATES.RESTORATION:
      updateRestoration(dt);
      break;
    case GAME_STATES.PAUSED:
    case GAME_STATES.LEVEL_COMPLETE:
    case GAME_STATES.GAME_OVER:
    case GAME_STATES.VICTORY:
    default:
      break;
  }

  InputManager.endFrame();
}

/* -------------------------------------------------------------------------- */
/*                                Render Phase                                */
/* -------------------------------------------------------------------------- */

/**
 * Draw a stylized horological gear.
 */
function drawGear(ctx, cx, cy, outerRadius, teeth, angle, fillStyle, strokeStyle) {
  const innerRadius = outerRadius * 0.82;
  const holeRadius = outerRadius * 0.28;
  const step = (Math.PI * 2) / teeth;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.beginPath();
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;

    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    } else {
      ctx.lineTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    }
    ctx.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
    ctx.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    ctx.lineTo(Math.cos(a3) * innerRadius, Math.sin(a3) * innerRadius);
  }
  ctx.closePath();

  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();

  // Inner cutout & spokes
  ctx.beginPath();
  ctx.arc(0, 0, holeRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#141822';
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Render the animated clockwork background for the main menu screens.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderAnimatedClockBackground(ctx) {
  const t = gameState.menuTime;

  // Deep radial workshop backdrop
  const grad = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.45,
    40,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    560
  );
  grad.addColorStop(0, '#222838');
  grad.addColorStop(1, '#10131a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Interlocking background gears
  drawGear(
    ctx,
    185,
    150,
    118,
    16,
    t * 0.28,
    'rgba(245, 158, 11, 0.08)',
    'rgba(245, 158, 11, 0.22)'
  );
  drawGear(
    ctx,
    318,
    255,
    74,
    12,
    -t * 0.37 + 0.2,
    'rgba(56, 189, 248, 0.07)',
    'rgba(56, 189, 248, 0.2)'
  );
  drawGear(
    ctx,
    775,
    390,
    130,
    18,
    -t * 0.22,
    'rgba(245, 158, 11, 0.08)',
    'rgba(245, 158, 11, 0.22)'
  );
  drawGear(
    ctx,
    650,
    135,
    68,
    10,
    t * 0.45,
    'rgba(148, 163, 184, 0.07)',
    'rgba(148, 163, 184, 0.2)'
  );

  // Swinging pendulum behind main clock face
  const pivotX = LOGICAL_WIDTH * 0.5;
  const pivotY = 250;
  const swingAngle = Math.sin(t * 2.1) * 0.22;
  const rodLength = 230;

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(swingAngle);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, rodLength);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, rodLength, 24, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.stroke();
  ctx.restore();

  // Central animated clock dial
  const dialX = LOGICAL_WIDTH * 0.5;
  const dialY = LOGICAL_HEIGHT * 0.48;
  const dialRadius = 210;

  ctx.save();
  ctx.translate(dialX, dialY);

  // Outer brass ring
  ctx.beginPath();
  ctx.arc(0, 0, dialRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner micrometer vernier ring
  ctx.beginPath();
  ctx.arc(0, 0, dialRadius - 18, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 60 minute / micrometer ticks + 12 major hour ticks
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 5 === 0;
    const rStart = isMajor ? dialRadius - 32 : dialRadius - 24;
    const rEnd = dialRadius - 12;

    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * rStart, Math.sin(angle) * rStart);
    ctx.lineTo(Math.cos(angle) * rEnd, Math.sin(angle) * rEnd);
    ctx.strokeStyle = isMajor
      ? 'rgba(251, 191, 36, 0.42)'
      : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = isMajor ? 2.5 : 1;
    ctx.stroke();
  }

  // Hour hand
  const hourAngle = t * 0.08 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hourAngle) * 105, Math.sin(hourAngle) * 105);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Minute hand
  const minuteAngle = t * 0.45 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(minuteAngle) * 150, Math.sin(minuteAngle) * 150);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Second hand (smooth sweep)
  const secondAngle = t * 1.8 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(-Math.cos(secondAngle) * 28, -Math.sin(secondAngle) * 28);
  ctx.lineTo(Math.cos(secondAngle) * 172, Math.sin(secondAngle) * 172);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center pin
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();

  ctx.restore();
}

/**
 * Render interactive clockwork stations on the wooden platforms with hover/selection feedback.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderInteractables(ctx) {
  for (const item of InputManager.interactables) {
    const isSelected = InputManager.selectedId === item.id;
    const isHovered = InputManager.hoveredId === item.id;

    ctx.save();
    ctx.fillStyle = isSelected
      ? 'rgba(245, 158, 11, 0.22)'
      : isHovered
        ? 'rgba(56, 189, 248, 0.16)'
        : 'rgba(15, 23, 42, 0.62)';
    ctx.strokeStyle = isSelected
      ? '#fbbf24'
      : isHovered
        ? '#38bdf8'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isSelected ? 2.5 : 1.5;

    ctx.beginPath();
    ctx.roundRect(item.x, item.y, item.width, item.height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSelected ? '#fef3c7' : '#e2e8f0';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, item.x + item.width / 2, item.y + item.height / 2);
    ctx.restore();
  }

  // Subtle controls legend on workbench floor
  ctx.save();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.font = '500 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Drag Dial / Wheel / Arrows: Calibrate   |   Click or Tab: Select   |   P: Pause   |   R: Restart',
    LOGICAL_WIDTH / 2,
    516
  );
  ctx.restore();
}

/**
 * Render clear level-specific instructions, stage progress, and struggle hints.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderLevelInstructions(ctx) {
  const cfg = gameState.levelConfig;
  if (!cfg) return;

  const bridge = BridgeManager.bridges[0];
  const isAligned = Boolean(bridge && bridge.aligned);

  let line1 = `Level ${cfg.id}: ${cfg.name}`;
  let line2 = cfg.hint || 'Match the Micrometer Dial to TARGET.';

  if (cfg.stages && cfg.stages.length > 0) {
    const activeStage =
      cfg.stages.find((s) => gameState.roundsCompleted < s.targetRounds) ||
      cfg.stages[cfg.stages.length - 1];
    line1 = `${activeStage.name} (${gameState.roundsCompleted}/${cfg.requiredRounds})`;
  } else if (isAligned) {
    line1 = 'Bridge Aligned!';
    line2 =
      cfg.hasRotatingGears && !BridgeManager.gearWindowOpen
        ? 'Wait for the green SAFE WINDOW bar...'
        : 'Marble is clear to roll into GOAL!';
  } else if (gameState.struggleTimer > 7.0) {
    if (PressureGauge.zone === 'warning' || PressureGauge.zone === 'critical') {
      line1 = 'Helpful Hint — Pressure High!';
      line2 = 'Hold [V] or click the Pressure Gauge to vent steam.';
    } else if (MicrometerDial.valueMm < MicrometerDial.targetMm) {
      line1 = 'Helpful Hint — Too Low';
      line2 = `Turn Dial Clockwise (Right/Up/D) toward ${MicrometerDial.targetMm.toFixed(1)} mm.`;
    } else {
      line1 = 'Helpful Hint — Too High';
      line2 = `Turn Dial Counter-Clockwise (Left/Down/A) toward ${MicrometerDial.targetMm.toFixed(1)} mm.`;
    }
  }

  ctx.save();
  ctx.fillStyle = isAligned
    ? 'rgba(6, 78, 59, 0.88)'
    : 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = isAligned ? '#34d399' : cfg.theme.accent;
  ctx.lineWidth = 1.5;

  const boxX = 18;
  const boxY = 56;
  const boxW = 310;
  const boxH = 44;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 7);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isAligned ? '#6ee7b7' : '#fcd34d';
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(line1, boxX + 12, boxY + 14);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 10.5px system-ui, -apple-system, sans-serif';
  ctx.fillText(line2, boxX + 12, boxY + 31);
  ctx.restore();
}

function renderBackground(ctx) {
  GameEnvironment.render(
    ctx,
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    gameState.elapsedTime,
    gameState.levelConfig
  );
}

function renderHUD(ctx) {
  const config = gameState.levelConfig;
  const accent = config ? config.theme.accent : '#38bdf8';
  const required = config ? config.requiredRounds : 5;
  const bridge = BridgeManager.bridges[0];
  const isAligned = Boolean(bridge && bridge.aligned);

  ctx.save();
  ctx.fillStyle = 'rgba(10, 13, 20, 0.84)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, 48);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(LOGICAL_WIDTH, 48);
  ctx.stroke();

  ctx.textBaseline = 'middle';

  // 1. Level Indicator Pill
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(12, 10, 212, 28, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LVL ${gameState.currentLevel}`, 20, 24);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(config ? config.name : '', 62, 24);

  // 2. Objective Progress Pips + Score
  const pipStartX = 240;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px system-ui, -apple-system, sans-serif';
  ctx.fillText('OBJECTIVE', pipStartX, 14);

  for (let i = 0; i < required; i += 1) {
    const px = pipStartX + i * 16;
    const filled = i < gameState.roundsCompleted;
    ctx.fillStyle = filled ? '#10b981' : 'rgba(148, 163, 184, 0.25)';
    ctx.strokeStyle = filled ? '#6ee7b7' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px, 23, 12, 12, 3);
    ctx.fill();
    ctx.stroke();
  }

  const scoreX = pipStartX + required * 16 + 14;
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${gameState.score} PTS`, scoreX, 24);

  // 3. Calibration Display & Adjustment Attempt Counter
  const calX = 468;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px system-ui, -apple-system, sans-serif';
  const calHeader =
    gameState.adjustmentsRemaining !== null
      ? `CALIBRATION  |  TRIES ${gameState.adjustmentsRemaining}`
      : `CALIBRATION  |  ADJ ${gameState.adjustmentsUsed}`;
  ctx.fillText(calHeader, calX, 14);

  ctx.fillStyle = isAligned ? '#6ee7b7' : '#fcd34d';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `${MicrometerDial.valueMm.toFixed(2)} / ${MicrometerDial.targetMm.toFixed(2)} mm`,
    calX,
    31
  );

  // 4. Compact HUD Pressure Gauge Bar
  const presX = 642;
  const presW = 110;
  const presPct = GameUtils.clamp(PressureGauge.pressure / 100, 0, 1);
  const presColor =
    PressureGauge.zone === 'critical' || PressureGauge.zone === 'redline'
      ? '#ef4444'
      : PressureGauge.zone === 'warning'
        ? '#f59e0b'
        : '#10b981';

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px system-ui, -apple-system, sans-serif';
  ctx.fillText(`PRESSURE ${Math.round(PressureGauge.pressure)}%`, presX, 14);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.beginPath();
  ctx.roundRect(presX, 23, presW, 10, 4);
  ctx.fill();

  ctx.fillStyle = presColor;
  ctx.beginPath();
  ctx.roundRect(presX, 23, Math.max(4, presW * presPct), 10, 4);
  ctx.fill();

  // 5. Timer & FPS
  ctx.fillStyle = gameState.levelTimeRemaining <= 10 ? '#fca5a5' : '#e2e8f0';
  ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    GameUtils.formatTime(gameState.levelTimeRemaining),
    LOGICAL_WIDTH - 68,
    24
  );

  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${gameState.loop.fps} FPS`, LOGICAL_WIDTH - 14, 24);
  ctx.restore();
}

function renderCenteredPrompt(ctx, title, subtitle) {
  ctx.save();
  const cardW = 460;
  const cardH = 112;
  const cardX = (LOGICAL_WIDTH - cardW) / 2;
  const cardY = (LOGICAL_HEIGHT - cardH) / 2;

  ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 16);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 20);
  ctx.restore();
}

/**
 * Master render step called once per animation frame.
 * @param {CanvasRenderingContext2D} ctx
 */
function render(ctx) {
  switch (gameState.screen) {
    case GAME_STATES.MENU:
    case GAME_STATES.INSTRUCTIONS:
    case GAME_STATES.LEVEL_SELECT:
      renderAnimatedClockBackground(ctx);
      break;
    case GAME_STATES.PLAYING:
      renderBackground(ctx);
      PendulumManager.render(ctx);
      BridgeManager.render(ctx, gameState.levelConfig);
      CuckooWeightManager.render(ctx);
      MicrometerDial.render(ctx, gameState.levelConfig);
      PressureGauge.render(ctx);
      renderInteractables(ctx);
      MarbleManager.render(ctx, gameState.levelConfig);
      renderHUD(ctx);
      renderLevelInstructions(ctx);
      break;
    case GAME_STATES.PAUSED:
      renderBackground(ctx);
      PendulumManager.render(ctx);
      BridgeManager.render(ctx, gameState.levelConfig);
      CuckooWeightManager.render(ctx);
      MicrometerDial.render(ctx, gameState.levelConfig);
      PressureGauge.render(ctx);
      renderInteractables(ctx);
      MarbleManager.render(ctx, gameState.levelConfig);
      renderHUD(ctx);
      break;
    case GAME_STATES.LEVEL_COMPLETE:
      renderBackground(ctx);
      BridgeManager.render(ctx, gameState.levelConfig);
      MarbleManager.render(ctx, gameState.levelConfig);
      renderHUD(ctx);
      renderCenteredPrompt(
        ctx,
        `Level ${gameState.currentLevel} Complete!`,
        `Score: ${gameState.score}  |  Press Enter or Space for Next Level`
      );
      break;
    case GAME_STATES.GAME_OVER:
      renderBackground(ctx);
      PressureGauge.render(ctx);
      renderHUD(ctx);
      break;
    case GAME_STATES.RESTORATION: {
      renderBackground(ctx);
      PendulumManager.render(ctx);
      BridgeManager.render(ctx, gameState.levelConfig);
      CuckooWeightManager.render(ctx);
      MicrometerDial.render(ctx, gameState.levelConfig);
      PressureGauge.render(ctx);
      MarbleManager.render(ctx, gameState.levelConfig);
      renderHUD(ctx);

      const progress = 1 - gameState.restorationTimer / 3.6;
      const pulseR = 60 + progress * 380;
      ctx.save();
      const burst = ctx.createRadialGradient(480, 200, 10, 480, 200, pulseR);
      burst.addColorStop(0, `rgba(253, 224, 71, ${(0.65 * (1 - progress * 0.45)).toFixed(2)})`);
      burst.addColorStop(0.6, `rgba(251, 191, 36, ${(0.25 * (1 - progress * 0.5)).toFixed(2)})`);
      burst.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = burst;
      ctx.beginPath();
      ctx.arc(480, 200, pulseR, 0, Math.PI * 2);
      ctx.fill();

      // Master Clock hands locking upright to 12:00
      const lockAngle = GameUtils.lerp(-Math.PI * 0.35, -Math.PI / 2, GameUtils.easeOutCubic(progress));
      ctx.strokeStyle = '#fde68a';
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(480, 200);
      ctx.lineTo(480 + Math.cos(lockAngle) * 85, 200 + Math.sin(lockAngle) * 85);
      ctx.stroke();
      ctx.restore();

      renderCenteredPrompt(
        ctx,
        'Master Clock Restoring...',
        'All 5 Chambers Synchronized — Pressure Normalized'
      );
      break;
    }
    case GAME_STATES.VICTORY:
      renderBackground(ctx);
      BridgeManager.render(ctx, gameState.levelConfig);
      MarbleManager.render(ctx, gameState.levelConfig);
      renderHUD(ctx);
      renderCenteredPrompt(
        ctx,
        'Master Clock Restored!',
        `Final Score: ${gameState.score}  |  Enter: Play Again  |  M: Menu`
      );
      break;
    default:
      renderBackground(ctx);
      break;
  }

  // Smooth fade transition overlay on screen changes
  if (gameState.transitionAlpha > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(10, 12, 18, ${gameState.transitionAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.restore();
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Game Loop                                  */
/* -------------------------------------------------------------------------- */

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

function startLoop() {
  if (gameState.loop.running) return;
  gameState.loop.running = true;
  gameState.loop.lastTimestamp = 0;
  gameState.loop.rafId = window.requestAnimationFrame(gameLoop);
}

function stopLoop() {
  gameState.loop.running = false;
  if (gameState.loop.rafId !== null) {
    window.cancelAnimationFrame(gameState.loop.rafId);
    gameState.loop.rafId = null;
  }
}

/* -------------------------------------------------------------------------- */
/*                               UI & Input                                   */
/* -------------------------------------------------------------------------- */

function populateLevelGrid() {
  const { levelGrid } = gameState.ui;
  if (!levelGrid) return;

  levelGrid.innerHTML = '';
  LEVEL_CONFIGS.forEach((level) => {
    const unlocked = LevelProgressManager.isUnlocked(level.id);
    const completed = LevelProgressManager.isCompleted(level.id);
    const bestScore = LevelProgressManager.getBestScore(level.id);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'level-card';
    card.disabled = !unlocked;

    const header = document.createElement('div');
    header.className = 'level-card-header';

    const title = document.createElement('span');
    title.textContent = `L${level.id}: ${level.name}`;

    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = `±${level.tolerance} mm`;

    header.appendChild(title);
    header.appendChild(badge);

    const desc = document.createElement('p');
    desc.className = 'level-card-desc';
    desc.textContent = level.description;

    const meta = document.createElement('div');
    meta.className = 'level-card-meta';

    const statusSpan = document.createElement('span');
    if (!unlocked) {
      statusSpan.className = 'level-status-locked';
      statusSpan.textContent = '🔒 Locked';
    } else if (completed) {
      statusSpan.className = 'level-status-done';
      statusSpan.textContent = '✓ Completed (Replay)';
    } else {
      statusSpan.textContent = 'Unlocked';
    }

    const scoreSpan = document.createElement('span');
    scoreSpan.textContent = bestScore > 0 ? `Best: ${bestScore}` : '';

    meta.appendChild(statusSpan);
    meta.appendChild(scoreSpan);

    card.appendChild(header);
    card.appendChild(desc);
    card.appendChild(meta);

    if (unlocked) {
      card.addEventListener('click', () => {
        playUiTone(780, 0.07);
        startGame(level.id);
      });
    }

    levelGrid.appendChild(card);
  });
}

function bindMenuEvents() {
  const playBtn = document.getElementById('playBtn');
  const levelSelectBtn = document.getElementById('levelSelectBtn');
  const instructionsBtn = document.getElementById('instructionsBtn');
  const instructionsBackBtn = document.getElementById('instructionsBackBtn');
  const levelSelectBackBtn = document.getElementById('levelSelectBackBtn');
  const resetProgressBtn = document.getElementById('resetProgressBtn');

  playBtn.addEventListener('click', () => {
    playUiTone(780, 0.08);
    startGame(1);
  });

  levelSelectBtn.addEventListener('click', () => {
    playUiTone(620, 0.05);
    setScreen(GAME_STATES.LEVEL_SELECT);
  });

  instructionsBtn.addEventListener('click', () => {
    playUiTone(620, 0.05);
    setScreen(GAME_STATES.INSTRUCTIONS);
  });

  instructionsBackBtn.addEventListener('click', () => {
    playUiTone(520, 0.05);
    setScreen(GAME_STATES.MENU);
  });

  levelSelectBackBtn.addEventListener('click', () => {
    playUiTone(520, 0.05);
    setScreen(GAME_STATES.MENU);
  });

  if (resetProgressBtn) {
    resetProgressBtn.addEventListener('click', () => {
      LevelProgressManager.resetProgress();
      populateLevelGrid();
      playUiTone(420, 0.06);
    });
  }

  document.getElementById('resumeBtn').addEventListener('click', () => {
    togglePause();
  });
  document.getElementById('pauseRestartBtn').addEventListener('click', () => {
    restartCurrentLevel();
  });
  document.getElementById('pauseMenuBtn').addEventListener('click', () => {
    playUiTone(520, 0.05);
    resetGame();
  });
  document.getElementById('retryBtn').addEventListener('click', () => {
    restartCurrentLevel();
  });
  document.getElementById('gameOverMenuBtn').addEventListener('click', () => {
    playUiTone(520, 0.05);
    resetGame();
  });

  gameState.ui.soundToggleBtn.addEventListener('click', () => {
    gameState.audio.enabled = !gameState.audio.enabled;
    saveSoundSettings();
    syncSoundUI();
    if (gameState.audio.enabled) {
      playUiTone(700, 0.06);
    }
  });

  gameState.ui.volumeSlider.addEventListener('input', (event) => {
    const value = Number(event.target.value);
    gameState.audio.volume = GameUtils.clamp(value / 100, 0, 1);
    if (gameState.audio.volume > 0 && !gameState.audio.enabled) {
      gameState.audio.enabled = true;
    }
    saveSoundSettings();
    syncSoundUI();
  });
}

function handleActionKey(code) {
  if (code === 'Enter' || code === 'Space') {
    if (!InputManager.canTriggerAction('confirm', 200)) return;

    if (gameState.screen === GAME_STATES.GAME_OVER) {
      startGame(gameState.currentLevel);
    } else if (gameState.screen === GAME_STATES.VICTORY) {
      startGame(1);
    } else if (gameState.screen === GAME_STATES.LEVEL_COMPLETE) {
      const nextLevel = gameState.currentLevel + 1;
      if (nextLevel <= LEVEL_CONFIGS.length) {
        loadLevel(nextLevel);
        setScreen(GAME_STATES.PLAYING);
      } else {
        setScreen(GAME_STATES.VICTORY);
      }
    }
  } else if (code === 'KeyP' || code === 'Escape') {
    if (
      gameState.screen === GAME_STATES.INSTRUCTIONS ||
      gameState.screen === GAME_STATES.LEVEL_SELECT
    ) {
      setScreen(GAME_STATES.MENU);
    } else {
      togglePause();
    }
  } else if (code === 'KeyR') {
    if (
      gameState.screen === GAME_STATES.PLAYING ||
      gameState.screen === GAME_STATES.PAUSED ||
      gameState.screen === GAME_STATES.LEVEL_COMPLETE ||
      gameState.screen === GAME_STATES.GAME_OVER ||
      gameState.screen === GAME_STATES.VICTORY
    ) {
      restartCurrentLevel();
    }
  } else if (code === 'KeyM') {
    if (
      gameState.screen === GAME_STATES.PLAYING ||
      gameState.screen === GAME_STATES.PAUSED ||
      gameState.screen === GAME_STATES.GAME_OVER ||
      gameState.screen === GAME_STATES.VICTORY
    ) {
      resetGame();
    }
  }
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

  gameState.ui.overlay = document.getElementById('menuOverlay');
  gameState.ui.mainMenuPanel = document.getElementById('mainMenuPanel');
  gameState.ui.instructionsPanel = document.getElementById('instructionsPanel');
  gameState.ui.levelSelectPanel = document.getElementById('levelSelectPanel');
  gameState.ui.levelGrid = document.getElementById('levelGrid');
  gameState.ui.pauseOverlay = document.getElementById('pauseOverlay');
  gameState.ui.gameOverOverlay = document.getElementById('gameOverOverlay');
  gameState.ui.gameOverTitle = document.getElementById('gameOverTitle');
  gameState.ui.gameOverStats = document.getElementById('gameOverStats');
  gameState.ui.soundToggleBtn = document.getElementById('soundToggleBtn');
  gameState.ui.soundIcon = document.getElementById('soundIcon');
  gameState.ui.soundLabel = document.getElementById('soundLabel');
  gameState.ui.volumeSlider = document.getElementById('volumeSlider');

  configureCanvas(canvas, ctx);
  window.addEventListener('resize', () => configureCanvas(canvas, ctx));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameState.screen === GAME_STATES.PLAYING) {
      setScreen(GAME_STATES.PAUSED);
    }
  });
  InputManager.init(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT, handleActionKey);

  loadSoundSettings();
  syncSoundUI();
  LevelProgressManager.load();
  populateLevelGrid();
  bindMenuEvents();

  loadLevel(1);
  setScreen(GAME_STATES.MENU);
  startLoop();
}

document.addEventListener('DOMContentLoaded', init);
