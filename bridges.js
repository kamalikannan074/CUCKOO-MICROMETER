'use strict';

/**
 * Bridge Calibration System:
 * Manages adjustable bridge objects connected to MicrometerDial values,
 * checks alignment against level tolerance, and provides narrow collision bounds.
 */
const BridgeManager = {
  bridges: [],

  /**
   * Initialize adjustable bridge objects for the active level.
   * @param {object|null} levelConfig
   */
  reset(levelConfig) {
    const initialTargetMm = this.pickTargetMm(levelConfig);
    MicrometerDial.setTarget(initialTargetMm);

    this.bridges = [
      {
        id: 'main_calibration_bridge',
        x: 320,
        y: 284,
        width: 268,
        height: 14,
        narrowInset: 12, // Strict narrow collision margin on left & right edges
        minY: 244,
        maxY: 324,
        targetMm: initialTargetMm,
        errorMm: 0,
        aligned: false,
        tiltAngle: 0,
      },
    ];

    this.update(0, levelConfig);
  },

  /**
   * Pick a calibration target in mm within safe mechanical range.
   */
  pickTargetMm(levelConfig) {
    const id = levelConfig ? levelConfig.id : 1;
    // Keep targets within 6.0 .. 15.0 mm so bridge sits cleanly between loft and right shelf
    const raw = GameUtils.randomRange(6.5, 14.5);
    return Math.round(raw * 10) / 10 + (id % 2 === 0 ? 0.05 : 0);
  },

  /**
   * Assign a new calibration target for the next round.
   */
  nextRoundTarget(levelConfig) {
    const nextMm = this.pickTargetMm(levelConfig);
    MicrometerDial.setTarget(nextMm);
    for (const b of this.bridges) {
      b.targetMm = nextMm;
    }
  },

  /**
   * Compute target Y coordinate for a bridge's targetMm.
   */
  getTargetY(bridge) {
    const t = GameUtils.inverseLerp(
      MicrometerDial.minMm,
      MicrometerDial.maxMm,
      bridge.targetMm
    );
    return Math.round(GameUtils.lerp(bridge.maxY, bridge.minY, t));
  },

  /**
   * Update bridge positions from MicrometerDial and check alignment tolerance.
   */
  update(dt, levelConfig) {
    void dt;
    const tolerance = levelConfig ? levelConfig.tolerance : 0.5;
    const t = GameUtils.inverseLerp(
      MicrometerDial.minMm,
      MicrometerDial.maxMm,
      MicrometerDial.valueMm
    );

    for (const b of this.bridges) {
      b.y = Math.round(GameUtils.lerp(b.maxY, b.minY, t));
      b.errorMm = Math.abs(MicrometerDial.valueMm - b.targetMm);
      b.aligned = b.errorMm <= tolerance;

      // Visual tilt when misaligned: positive/negative based on sign of error
      const signedDiff = MicrometerDial.valueMm - b.targetMm;
      b.tiltAngle = b.aligned
        ? 0
        : GameUtils.clamp(signedDiff * 0.015, -0.09, 0.09);

      // Sync GameEnvironment.platforms[3] so environment/interactables stay aligned
      if (GameEnvironment.platforms[3]) {
        GameEnvironment.platforms[3].x = b.x;
        GameEnvironment.platforms[3].y = b.y;
        GameEnvironment.platforms[3].width = b.width;
        GameEnvironment.platforms[3].height = b.height;
      }

      const microObj = InputManager.interactables.find((item) => item.id === 'micrometer');
      if (microObj) {
        microObj.y = b.y - microObj.height;
      }
    }
  },

  /**
   * Return narrow collision rectangle for a bridge.
   */
  getNarrowBounds(bridge) {
    return {
      x: bridge.x + bridge.narrowInset,
      y: bridge.y,
      width: bridge.width - bridge.narrowInset * 2,
      height: bridge.height,
    };
  },

  /**
   * Render target alignment guides, tolerance band, and calibration state on the bridge.
   */
  render(ctx, levelConfig) {
    const tolerance = levelConfig ? levelConfig.tolerance : 0.5;

    for (const b of this.bridges) {
      const targetY = this.getTargetY(b);

      ctx.save();

      // 1. Target height guide rails on left and right of the bridge
      ctx.strokeStyle = b.aligned
        ? 'rgba(52, 211, 153, 0.75)'
        : 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(b.x - 18, targetY);
      ctx.lineTo(b.x + b.width + 18, targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left & right alignment chevrons at targetY
      ctx.fillStyle = b.aligned ? '#34d399' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(b.x - 16, targetY - 5);
      ctx.lineTo(b.x - 6, targetY);
      ctx.lineTo(b.x - 16, targetY + 5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(b.x + b.width + 16, targetY - 5);
      ctx.lineTo(b.x + b.width + 6, targetY);
      ctx.lineTo(b.x + b.width + 16, targetY + 5);
      ctx.closePath();
      ctx.fill();

      // 2. Narrow collision zone highlight along the bridge top
      const narrow = this.getNarrowBounds(b);
      ctx.fillStyle = b.aligned
        ? 'rgba(16, 185, 129, 0.32)'
        : 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(narrow.x, narrow.y - 2, narrow.width, 4);

      // Two-node micrometer caliper pins on the bridge ends
      const nodeCount = levelConfig && levelConfig.micrometerNodes ? levelConfig.micrometerNodes : 2;
      const nodePositions =
        nodeCount === 2
          ? [b.x + 28, b.x + b.width - 28]
          : [b.x + 28, b.x + b.width / 2, b.x + b.width - 28];

      nodePositions.forEach((nx, idx) => {
        ctx.beginPath();
        ctx.arc(nx, b.y + b.height / 2, 6, 0, Math.PI * 2);
        ctx.fillStyle = b.aligned ? '#10b981' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#fef3c7';
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 8px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`N${idx + 1}`, nx, b.y + b.height / 2);
      });

      // 3. Target vs Current readout badge above bridge
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = b.aligned ? '#6ee7b7' : '#fcd34d';
      const statusLabel = b.aligned
        ? `TARGET ${b.targetMm.toFixed(2)} mm  [ALIGNED]`
        : `TARGET ${b.targetMm.toFixed(2)} mm  (±${tolerance.toFixed(2)} mm)`;
      ctx.fillText(statusLabel, b.x + b.width / 2, b.y - 58);

      ctx.restore();
    }
  },
};
