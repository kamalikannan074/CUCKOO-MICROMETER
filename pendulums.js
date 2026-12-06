'use strict';

/**
 * Pendulum Physics & Collision Boundaries:
 * Manages swinging horological pendulums with harmonic angular movement,
 * configurable speeds, polished animation, and circle/rect collision boundaries.
 */
const PendulumManager = {
  pendulums: [],
  speedMultiplier: 1.0,
  stationary: false,
  showBounds: false,

  /**
   * Default pendulum definitions positioned in the attic workshop.
   */
  defaultConfigs: [
    {
      id: 'left_pendulum',
      pivotX: 225,
      pivotY: 62,
      length: 210,
      maxAngle: 0.56,
      baseSpeed: 2.0,
      phase: 0,
      bobRadius: 18,
    },
    {
      id: 'right_pendulum',
      pivotX: 735,
      pivotY: 62,
      length: 210,
      maxAngle: 0.56,
      baseSpeed: 2.35,
      phase: Math.PI * 0.65,
      bobRadius: 18,
    },
  ],

  /**
   * Initialize pendulums for the active level configuration.
   * @param {object|null} levelConfig
   */
  reset(levelConfig) {
    this.speedMultiplier = levelConfig ? levelConfig.speedMultiplier : 1.0;
    this.stationary = Boolean(levelConfig && levelConfig.stationaryPendulums);

    this.pendulums = this.defaultConfigs.map((cfg, idx) => {
      const startAngle = this.stationary
        ? 0
        : Math.sin(cfg.phase) * cfg.maxAngle;
      // On Level 3+, give twin pendulums clearly independent speeds for sync challenges
      const levelSpeed =
        levelConfig && levelConfig.id >= 3
          ? idx === 0
            ? 1.72
            : 2.68
          : cfg.baseSpeed;
      return {
        ...cfg,
        baseSpeed: levelSpeed,
        maxAngle: this.stationary ? 0 : cfg.maxAngle,
        time: 0,
        angle: startAngle,
        angularVelocity: 0,
        bobX: cfg.pivotX + Math.sin(startAngle) * cfg.length,
        bobY: cfg.pivotY + Math.cos(startAngle) * cfg.length,
        trail: [],
      };
    });

    // Add a 3rd distinct center-upper escapement pendulum on Level 5 (or Level 4+)
    if (levelConfig && levelConfig.id >= 4) {
      const isChaosTower = levelConfig.id >= 5;
      const centerCfg = {
        id: 'center_pendulum',
        pivotX: 480,
        pivotY: 62,
        length: isChaosTower ? 136 : 126,
        maxAngle: isChaosTower ? 0.5 : 0.44,
        baseSpeed: isChaosTower ? 3.25 : 2.9,
        phase: 1.1,
        bobRadius: isChaosTower ? 15 : 14,
      };
      const initAngle = Math.sin(centerCfg.phase) * centerCfg.maxAngle;
      this.pendulums.push({
        ...centerCfg,
        time: 0,
        angle: initAngle,
        angularVelocity: 0,
        bobX: centerCfg.pivotX + Math.sin(initAngle) * centerCfg.length,
        bobY: centerCfg.pivotY + Math.cos(initAngle) * centerCfg.length,
        trail: [],
      });
    }
  },

  /**
   * Dynamically adjust global pendulum speed multiplier.
   * @param {number} multiplier
   */
  setSpeedMultiplier(multiplier) {
    this.speedMultiplier = Math.max(0.1, multiplier);
  },

  /**
   * Update angular movement and bob positions for all pendulums.
   * @param {number} dt
   */
  update(dt) {
    if (this.stationary) return;

    for (let idx = 0; idx < this.pendulums.length; idx += 1) {
      const p = this.pendulums[idx];
      const prevAngle = p.angle;
      p.time += dt;
      const omega = p.baseSpeed * this.speedMultiplier;
      const theta = omega * p.time + p.phase;

      p.angle = Math.sin(theta) * p.maxAngle;
      p.angularVelocity = Math.cos(theta) * p.maxAngle * omega;

      // Play horological escapement tick/tock when primary pendulum crosses center
      if (idx === 0 && prevAngle * p.angle < 0 && typeof SoundEngine !== 'undefined') {
        SoundEngine.playPendulumTick(p.angle > 0);
      }

      p.bobX = p.pivotX + Math.sin(p.angle) * p.length;
      p.bobY = p.pivotY + Math.cos(p.angle) * p.length;

      // Record short motion trail for smooth swing animation
      p.trail.push({ x: p.bobX, y: p.bobY });
      if (p.trail.length > 8) {
        p.trail.shift();
      }
    }
  },

  /**
   * Return the circular collision boundary for a pendulum's bob.
   */
  getBobCircle(pendulum) {
    return {
      x: pendulum.bobX,
      y: pendulum.bobY,
      radius: pendulum.bobRadius,
    };
  },

  /**
   * Return the line-segment boundary for a pendulum's rod.
   */
  getRodSegment(pendulum) {
    return {
      x1: pendulum.pivotX,
      y1: pendulum.pivotY,
      x2: pendulum.bobX,
      y2: pendulum.bobY,
    };
  },

  /**
   * Check whether a circular entity { x, y, radius } collides with any pendulum bob.
   * Returns the colliding pendulum or null.
   */
  checkCircleCollision(circle) {
    for (const p of this.pendulums) {
      const d = GameUtils.distance(circle.x, circle.y, p.bobX, p.bobY);
      if (d < circle.radius + p.bobRadius) {
        return p;
      }
    }
    return null;
  },

  /**
   * Check whether a rectangular entity { x, y, width, height } collides with any pendulum bob.
   * Returns the colliding pendulum or null.
   */
  checkRectCollision(rect) {
    for (const p of this.pendulums) {
      const closestX = GameUtils.clamp(p.bobX, rect.x, rect.x + rect.width);
      const closestY = GameUtils.clamp(p.bobY, rect.y, rect.y + rect.height);
      const dist = GameUtils.distance(p.bobX, p.bobY, closestX, closestY);
      if (dist <= p.bobRadius) {
        return p;
      }
    }
    return null;
  },

  /**
   * Render all swinging pendulums, motion trails, and optional collision bounds.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    for (const p of this.pendulums) {
      ctx.save();

      // Subtle swing arc guide
      ctx.beginPath();
      ctx.arc(
        p.pivotX,
        p.pivotY,
        p.length,
        Math.PI / 2 - p.maxAngle,
        Math.PI / 2 + p.maxAngle
      );
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Motion trail behind the bob
      for (let i = 0; i < p.trail.length - 1; i += 1) {
        const pt = p.trail[i];
        const alpha = ((i + 1) / p.trail.length) * 0.16;
        const r = p.bobRadius * (0.45 + ((i + 1) / p.trail.length) * 0.45);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Pendulum rod
      ctx.beginPath();
      ctx.moveTo(p.pivotX, p.pivotY);
      ctx.lineTo(p.bobX, p.bobY);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Pivot bracket bolted to collar beam
      ctx.beginPath();
      ctx.arc(p.pivotX, p.pivotY, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#92400e';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();

      // Ornate brass pendulum bob
      const bobGrad = ctx.createRadialGradient(
        p.bobX - p.bobRadius * 0.3,
        p.bobY - p.bobRadius * 0.3,
        2,
        p.bobX,
        p.bobY,
        p.bobRadius
      );
      bobGrad.addColorStop(0, '#fef08a');
      bobGrad.addColorStop(0.5, '#d97706');
      bobGrad.addColorStop(1, '#78350f');

      ctx.beginPath();
      ctx.arc(p.bobX, p.bobY, p.bobRadius, 0, Math.PI * 2);
      ctx.fillStyle = bobGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fde68a';
      ctx.stroke();

      // Inner engraved ring on bob
      ctx.beginPath();
      ctx.arc(p.bobX, p.bobY, p.bobRadius * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Optional collision boundary overlay
      if (this.showBounds) {
        ctx.beginPath();
        ctx.arc(p.bobX, p.bobY, p.bobRadius, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.restore();
    }
  },
};
