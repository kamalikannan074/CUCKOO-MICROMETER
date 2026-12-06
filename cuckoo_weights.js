'use strict';

/**
 * Cuckoo Weight Mechanics:
 * Manages unsynchronized hanging brass weights with distinct movement cycles,
 * marble collision, bridge obstruction detection, and movement prediction indicators.
 */
const CuckooWeightManager = {
  weights: [],
  active: false,

  defaultConfigs: [
    {
      id: 'weight_left',
      x: 300,
      topY: 62,
      minY: 135,
      maxY: 220,
      speed: 1.43,
      phase: 0.4,
      cycleType: 'sine',
      width: 18,
      height: 32,
    },
    {
      id: 'weight_bridge',
      x: 450,
      topY: 62,
      minY: 180,
      maxY: 298, // Descends low enough to obstruct the center bridge span
      speed: 1.91,
      phase: 2.3,
      cycleType: 'dwell_oscillate',
      width: 18,
      height: 34,
    },
    {
      id: 'weight_right',
      x: 612,
      topY: 62,
      minY: 215,
      maxY: 325,
      speed: 2.27,
      phase: 4.1,
      cycleType: 'sawtooth_drop', // Slow clockwork lift, brisk weighted descent
      width: 18,
      height: 32,
    },
  ],

  /**
   * Initialize cuckoo weights for the active level.
   */
  reset(levelConfig) {
    this.active = Boolean(levelConfig && levelConfig.hasCuckooWeights !== false);
    if (!this.active) {
      this.weights = [];
      return;
    }

    const mult = levelConfig ? levelConfig.speedMultiplier : 1.0;
    const configs = [...this.defaultConfigs];

    // Add a 4th active cuckoo weight in Level 5 (Cuckoo Chaos Tower)
    if (levelConfig && levelConfig.id >= 5) {
      configs.push({
        id: 'weight_tower_aux',
        x: 528,
        topY: 62,
        minY: 165,
        maxY: 288,
        speed: 2.55,
        phase: 1.2,
        cycleType: 'sawtooth_drop',
        width: 16,
        height: 30,
      });
    }

    this.weights = configs.map((cfg) => ({
      ...cfg,
      time: 0,
      y: (cfg.minY + cfg.maxY) / 2,
      vy: 0,
      effectiveSpeed: cfg.speed * mult,
      obstructingBridge: false,
      approachingBridge: false,
    }));
  },

  /**
   * Evaluate normalized position [0, 1] for different movement cycle waveforms.
   */
  evaluateCycle(theta, cycleType) {
    if (cycleType === 'sawtooth_drop') {
      // Normalized phase in [0, 1)
      const p = ((theta / (Math.PI * 2)) % 1 + 1) % 1;
      // 0..0.72: steady winch lift (1 -> 0), 0.72..1.0: brisk weighted drop (0 -> 1)
      if (p < 0.72) {
        return 1 - GameUtils.easeInOutQuad(p / 0.72);
      }
      return GameUtils.easeOutCubic((p - 0.72) / 0.28);
    }

    if (cycleType === 'dwell_oscillate') {
      // Smooth oscillation with brief top/bottom dwell pauses
      const s = Math.sin(theta);
      const shaped = Math.tanh(s * 2.1) / Math.tanh(2.1);
      return 0.5 + 0.5 * shaped;
    }

    // Default smooth harmonic sine
    return 0.5 + 0.5 * Math.sin(theta);
  },

  /**
   * Update unsynchronized weight positions, velocities, and bridge obstruction state.
   */
  update(dt) {
    if (!this.active) return;

    for (const w of this.weights) {
      const prevY = w.y;
      w.time += dt;
      const theta = w.time * w.effectiveSpeed + w.phase;
      const norm = this.evaluateCycle(theta, w.cycleType);
      w.y = GameUtils.lerp(w.minY, w.maxY, norm);
      w.vy = dt > 0 ? (w.y - prevY) / dt : 0;

      // Check bridge obstruction against BridgeManager bridges
      w.obstructingBridge = false;
      w.approachingBridge = false;

      for (const b of BridgeManager.bridges) {
        const horizontallyOverBridge =
          w.x + w.width / 2 >= b.x - 16 &&
          w.x - w.width / 2 <= b.x + b.width + 16;

        if (!horizontallyOverBridge) continue;

        const weightBottom = w.y + w.height;
        const weightTop = w.y;
        // Obstructing if weight body overlaps the marble's rolling corridor above the bridge
        if (weightBottom >= b.y - 26 && weightTop <= b.y + b.height) {
          w.obstructingBridge = true;
        } else if (w.vy > 0 && weightBottom >= b.y - 68 && weightBottom < b.y - 26) {
          w.approachingBridge = true;
        }
      }
    }
  },

  /**
   * Check circle-vs-rect collision between a marble and any active cuckoo weight.
   * Returns { weight, nx, ny, overlap } or null.
   */
  checkMarbleCollision(marble) {
    if (!this.active) return null;

    for (const w of this.weights) {
      const rx = w.x - w.width / 2;
      const ry = w.y;
      const cx = GameUtils.clamp(marble.x, rx, rx + w.width);
      const cy = GameUtils.clamp(marble.y, ry, ry + w.height);

      const dx = marble.x - cx;
      const dy = marble.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < marble.radius) {
        const nx = dist > 0.001 ? dx / dist : marble.x < w.x ? -1 : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        return {
          weight: w,
          nx,
          ny,
          overlap: marble.radius - dist,
        };
      }
    }
    return null;
  },

  /**
   * Render cuckoo weights, chains, bridge obstruction alerts, and movement prediction indicators.
   */
  render(ctx) {
    if (!this.active) return;

    for (const w of this.weights) {
      ctx.save();

      // 1. Movement Prediction Indicator: vertical travel range rail
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(w.x, w.minY);
      ctx.lineTo(w.x, w.maxY + w.height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top & bottom turnaround limit ticks
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w.x - 6, w.minY);
      ctx.lineTo(w.x + 6, w.minY);
      ctx.moveTo(w.x - 6, w.maxY + w.height);
      ctx.lineTo(w.x + 6, w.maxY + w.height);
      ctx.stroke();

      // 2. Suspension chain from attic collar beam
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x, w.topY);
      ctx.lineTo(w.x, w.y);
      ctx.stroke();

      // 3. Brass cuckoo weight body
      const bodyX = w.x - w.width / 2;
      const bodyY = w.y;
      const wGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + w.width, bodyY);
      wGrad.addColorStop(0, '#92400e');
      wGrad.addColorStop(0.5, '#fbbf24');
      wGrad.addColorStop(1, '#78350f');

      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.roundRect(bodyX, bodyY, w.width, w.height, 3);
      ctx.fill();

      ctx.lineWidth = w.obstructingBridge ? 2.2 : 1.2;
      ctx.strokeStyle = w.obstructingBridge
        ? '#ef4444'
        : w.approachingBridge
          ? '#f59e0b'
          : '#fde68a';
      ctx.stroke();

      // 4. Instantaneous direction prediction arrow (▲ rising / ▼ descending)
      const movingDown = w.vy >= 0;
      const arrowY = movingDown ? bodyY + w.height + 9 : bodyY - 9;
      ctx.fillStyle = w.obstructingBridge
        ? '#fca5a5'
        : w.approachingBridge
          ? '#fcd34d'
          : 'rgba(253, 230, 138, 0.75)';
      ctx.beginPath();
      if (movingDown) {
        ctx.moveTo(w.x - 4, arrowY - 4);
        ctx.lineTo(w.x + 4, arrowY - 4);
        ctx.lineTo(w.x, arrowY + 3);
      } else {
        ctx.moveTo(w.x - 4, arrowY + 4);
        ctx.lineTo(w.x + 4, arrowY + 4);
        ctx.lineTo(w.x, arrowY - 3);
      }
      ctx.closePath();
      ctx.fill();

      // 5. Bridge obstruction warning badge
      if (w.obstructingBridge) {
        ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
        ctx.beginPath();
        ctx.roundRect(w.x - 28, bodyY - 22, 56, 15, 4);
        ctx.fill();

        ctx.fillStyle = '#fecaca';
        ctx.font = '700 9px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BLOCKED', w.x, bodyY - 14.5);
      }

      ctx.restore();
    }
  },
};
