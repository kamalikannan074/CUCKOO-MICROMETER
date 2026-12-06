'use strict';

/**
 * Bridge Calibration System:
 * Manages adjustable bridge objects connected to MicrometerDial values,
 * checks alignment against level tolerance, and provides narrow collision bounds.
 */
const BridgeManager = {
  bridges: [],
  animTime: 0,
  gearWindowOpen: true,
  gearWindowProgress: 0,

  /**
   * Initialize adjustable bridge objects for the active level.
   * @param {object|null} levelConfig
   */
  reset(levelConfig) {
    const initialTargetMm = this.pickTargetMm(levelConfig);
    MicrometerDial.setTarget(initialTargetMm);
    const sections = levelConfig && levelConfig.bridgeSections ? levelConfig.bridgeSections : 1;

    if (sections >= 4) {
      // Level 6: Four-section complex bridge network
      this.bridges = [
        {
          id: 'bridge_n1',
          x: 310,
          y: 284,
          width: 62,
          height: 14,
          narrowInset: 6,
          minY: 244,
          maxY: 324,
          mode: 'direct',
          oscillateAmp: 9,
          oscillateSpeed: 2.3,
          phase: 0,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_n2',
          x: 382,
          y: 284,
          width: 62,
          height: 14,
          narrowInset: 6,
          minY: 244,
          maxY: 324,
          mode: 'oscillate',
          oscillateAmp: 12,
          oscillateSpeed: 2.7,
          phase: 1.2,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_n3',
          x: 454,
          y: 284,
          width: 62,
          height: 14,
          narrowInset: 6,
          minY: 244,
          maxY: 324,
          mode: 'counter',
          oscillateAmp: 12,
          oscillateSpeed: 2.7,
          phase: 2.4,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_n4',
          x: 526,
          y: 284,
          width: 62,
          height: 14,
          narrowInset: 6,
          minY: 244,
          maxY: 324,
          mode: 'direct',
          oscillateAmp: 9,
          oscillateSpeed: 2.3,
          phase: 3.6,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
      ];
    } else if (sections === 3) {
      // Level 4: Three moving bridge sections across the Gearbox Bridge Maze
      this.bridges = [
        {
          id: 'bridge_section_left',
          x: 312,
          y: 284,
          width: 84,
          height: 14,
          narrowInset: 8,
          minY: 244,
          maxY: 324,
          mode: 'direct',
          oscillateAmp: 10,
          oscillateSpeed: 2.2,
          phase: 0,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_section_center',
          x: 410,
          y: 284,
          width: 84,
          height: 14,
          narrowInset: 8,
          minY: 244,
          maxY: 324,
          mode: 'oscillate',
          oscillateAmp: 14,
          oscillateSpeed: 2.6,
          phase: 1.5,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_section_right',
          x: 508,
          y: 284,
          width: 84,
          height: 14,
          narrowInset: 8,
          minY: 244,
          maxY: 324,
          mode: 'counter',
          oscillateAmp: 10,
          oscillateSpeed: 2.2,
          phase: 3.1,
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
      ];
    } else if (sections === 2) {
      // Multi-section counter-balanced calibration bridges
      this.bridges = [
        {
          id: 'bridge_section_left',
          x: 316,
          y: 284,
          width: 124,
          height: 14,
          narrowInset: 10,
          minY: 244,
          maxY: 324,
          mode: 'direct',
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
        {
          id: 'bridge_section_right',
          x: 464,
          y: 284,
          width: 124,
          height: 14,
          narrowInset: 10,
          minY: 244,
          maxY: 324,
          mode: 'counter', // Levels up with left section only at targetMm
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
      ];
    } else {
      this.bridges = [
        {
          id: 'main_calibration_bridge',
          x: 320,
          y: 284,
          width: 268,
          height: 14,
          narrowInset: 12,
          minY: 244,
          maxY: 324,
          mode: 'direct',
          targetMm: initialTargetMm,
          errorMm: 0,
          aligned: false,
        },
      ];
    }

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
    const tolerance = levelConfig ? levelConfig.tolerance : 0.5;
    const t = GameUtils.inverseLerp(
      MicrometerDial.minMm,
      MicrometerDial.maxMm,
      MicrometerDial.valueMm
    );

    this.animTime = (this.animTime || 0) + dt;

    // Level 4: Connect rotating gear state to temporary alignment windows
    const hasGears = Boolean(levelConfig && levelConfig.hasRotatingGears);
    let gearWave = 0;
    if (hasGears) {
      // ~5s cycle: ~65% open alignment window, ~35% gear-shift phase
      const cycle = (this.animTime * 0.2) % 1;
      this.gearWindowOpen = cycle < 0.65;
      this.gearWindowProgress = this.gearWindowOpen
        ? cycle / 0.65
        : (cycle - 0.65) / 0.35;
      gearWave = this.gearWindowOpen
        ? 0
        : Math.sin((cycle - 0.65) / 0.35 * Math.PI) * 24;
    } else {
      this.gearWindowOpen = true;
      this.gearWindowProgress = 0;
    }

    for (const b of this.bridges) {
      b.errorMm = Math.abs(MicrometerDial.valueMm - b.targetMm);
      b.aligned = b.errorMm <= tolerance && this.gearWindowOpen;

      // Moving bridge oscillation: settles smoothly when aligned, driven by gearWave when shifting
      const oscScale = b.aligned ? 0.12 : 1.0;
      const oscOffset =
        (b.oscillateAmp && b.oscillateSpeed
          ? Math.sin(this.animTime * b.oscillateSpeed + (b.phase || 0)) *
            b.oscillateAmp *
            oscScale
          : 0) +
        (b.mode === 'counter' ? -gearWave : gearWave);

      if (b.mode === 'counter') {
        const targetY = this.getTargetY(b);
        const directY = GameUtils.lerp(b.maxY, b.minY, t);
        b.y = Math.round(GameUtils.clamp(2 * targetY - directY + oscOffset, b.minY, b.maxY));
      } else {
        b.y = Math.round(GameUtils.clamp(GameUtils.lerp(b.maxY, b.minY, t) + oscOffset, b.minY, b.maxY));
      }

      // Sync GameEnvironment.platforms[3] with the first bridge section
      if (b === this.bridges[0] && GameEnvironment.platforms[3]) {
        GameEnvironment.platforms[3].x = b.x;
        GameEnvironment.platforms[3].y = b.y;
        GameEnvironment.platforms[3].width = b.width;
        GameEnvironment.platforms[3].height = b.height;
      }

      if (b === this.bridges[0]) {
        const microObj = InputManager.interactables.find((item) => item.id === 'micrometer');
        if (microObj) {
          microObj.y = b.y - microObj.height;
        }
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

    for (let bIdx = 0; bIdx < this.bridges.length; bIdx += 1) {
      const b = this.bridges[bIdx];
      const targetY = this.getTargetY(b);

      ctx.save();

      // Draw wooden plank & brass brackets for additional bridge sections
      if (bIdx > 0) {
        const woodGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.height);
        woodGrad.addColorStop(0, '#6e472b');
        woodGrad.addColorStop(1, '#3b2314');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(b.x, b.y, b.width, b.height);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(b.x, b.y, 8, b.height);
        ctx.fillRect(b.x + b.width - 8, b.y, 8, b.height);
        ctx.strokeStyle = '#24140b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x, b.y, b.width, b.height);
      }

      // Interconnected brass linkage rods between bridge sections on Level 5
      if (
        levelConfig &&
        levelConfig.interconnectedBridges &&
        bIdx < this.bridges.length - 1
      ) {
        const nextB = this.bridges[bIdx + 1];
        const x1 = b.x + b.width;
        const y1 = b.y + b.height / 2;
        const x2 = nextB.x;
        const y2 = nextB.y + nextB.height / 2;

        ctx.strokeStyle = b.aligned ? '#34d399' : '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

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

      // Micrometer caliper pins on the bridge ends (2, 3, or 4 nodes)
      const nodeCount = levelConfig && levelConfig.micrometerNodes ? levelConfig.micrometerNodes : 2;
      if (bIdx === 0) {
        const spanLeft = this.bridges[0].x + 20;
        const spanRight = this.bridges[this.bridges.length - 1].x + this.bridges[this.bridges.length - 1].width - 20;
        const nodePositions = [];
        for (let n = 0; n < nodeCount; n += 1) {
          const frac = nodeCount === 1 ? 0.5 : n / (nodeCount - 1);
          nodePositions.push(GameUtils.lerp(spanLeft, spanRight, frac));
        }

        nodePositions.forEach((nx, idx) => {
          // Find bridge section under this node if multi-section
          const host =
            this.bridges.find((sec) => nx >= sec.x && nx <= sec.x + sec.width) || b;
          const ny = host.y + host.height / 2;

          ctx.beginPath();
          ctx.arc(nx, ny, 6, 0, Math.PI * 2);
          ctx.fillStyle = host.aligned ? '#10b981' : '#f59e0b';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#fef3c7';
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.font = '700 8px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`N${idx + 1}`, nx, ny);
        });
      }

      // 3. Target vs Current readout badge above bridge (centered over span)
      if (bIdx === 0) {
        const spanCenterX = this.bridges.length > 1 ? 452 : b.x + b.width / 2;
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = b.aligned ? '#6ee7b7' : '#fcd34d';
        const statusLabel =
          levelConfig && levelConfig.hasRotatingGears && !this.gearWindowOpen
            ? `GEAR SHIFTING — WINDOW CLOSED`
            : b.aligned
              ? `TARGET ${b.targetMm.toFixed(2)} mm  [ALIGNED]`
              : `TARGET ${b.targetMm.toFixed(2)} mm  (±${tolerance.toFixed(2)} mm)`;
        ctx.fillText(statusLabel, spanCenterX, b.y - 58);
      }

      ctx.restore();
    }
  },
};
