'use strict';

/**
 * Circular Micrometer Dial Mechanics:
 * Handles clockwise/anticlockwise rotation via pointer drag, mouse wheel, and keyboard,
 * enforces adjustment limits, tracks calibration values in mm, and drives bridge positioning.
 */
const MicrometerDial = {
  cx: 480,
  cy: 422,
  radius: 50,

  minMm: 0.0,
  maxMm: 20.0,
  valueMm: 10.0,
  targetMm: 10.0,

  // 1 full revolution (2*PI rad) = 5.0 mm of travel (4 full turns across 0..20 mm)
  mmPerRadian: 5.0 / (Math.PI * 2),
  angle: 0,

  isDragging: false,
  lastDragAngle: 0,
  atLimit: null, // 'min' | 'max' | null
  lastAttemptTime: 0,
  onAdjustmentAttempt: null,

  // Bridge baseline geometry (matches GameEnvironment.platforms[3])
  bridgeBaseY: 306,
  bridgeMinY: 246,
  bridgeMaxY: 346,

  /**
   * Reset dial to neutral midpoint (10.00 mm) and sync bridge position.
   */
  reset(initialMm = 10.0) {
    this.valueMm = GameUtils.clamp(initialMm, this.minMm, this.maxMm);
    this.angle = (this.valueMm - 10.0) / this.mmPerRadian;
    this.isDragging = false;
    this.atLimit = null;
    this.syncBridgePosition();
  },

  /**
   * Set a new calibration target (for upcoming measurement rounds).
   */
  setTarget(targetMm) {
    this.targetMm = GameUtils.clamp(targetMm, this.minMm, this.maxMm);
  },

  /**
   * Wrap an angular difference into [-PI, PI] for smooth drag rotation.
   */
  wrapAngleDelta(delta) {
    let d = delta;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  },

  /**
   * Apply a millimeter delta with hard-stop adjustment limits.
   * @param {number} deltaMm - Positive = clockwise, negative = anticlockwise.
   */
  adjustByMm(deltaMm) {
    if (deltaMm === 0) return;

    const next = this.valueMm + deltaMm;
    if (next <= this.minMm) {
      this.valueMm = this.minMm;
      this.atLimit = 'min';
    } else if (next >= this.maxMm) {
      this.valueMm = this.maxMm;
      this.atLimit = 'max';
    } else {
      this.valueMm = next;
      this.atLimit = null;
    }

    if (typeof SoundEngine !== 'undefined') {
      SoundEngine.playMicrometerClick();
    }

    this.angle = (this.valueMm - 10.0) / this.mmPerRadian;
    this.syncBridgePosition();
  },

  /**
   * Connect dial calibration value to the center clockwork bridge vertical position.
   */
  syncBridgePosition() {
    const bridge = GameEnvironment.platforms[3];
    if (!bridge) return;

    const t = GameUtils.inverseLerp(this.minMm, this.maxMm, this.valueMm);
    // Higher mm = higher bridge (smaller y), lower mm = lower bridge (larger y)
    bridge.y = Math.round(GameUtils.lerp(this.bridgeMaxY, this.bridgeMinY, t));

    // Keep the micrometer interactable anchored on top of the bridge
    const microObj = InputManager.interactables.find((item) => item.id === 'micrometer');
    if (microObj) {
      microObj.y = bridge.y - microObj.height;
    }
  },

  recordAttempt() {
    const now = performance.now();
    if (now - this.lastAttemptTime >= 280) {
      this.lastAttemptTime = now;
      if (typeof this.onAdjustmentAttempt === 'function') {
        this.onAdjustmentAttempt();
      }
    }
  },

  /**
   * Update circular dial from pointer drag, mouse wheel, and keyboard input.
   * @param {number} dt
   */
  update(dt) {
    const ptr = InputManager.pointer;
    const distToDial = GameUtils.distance(ptr.x, ptr.y, this.cx, this.cy);

    // 1. Pointer drag rotation (clockwise / anticlockwise)
    if (ptr.down) {
      const pointerAngle = Math.atan2(ptr.y - this.cy, ptr.x - this.cx);
      if (!this.isDragging && distToDial <= this.radius + 14) {
        this.isDragging = true;
        this.lastDragAngle = pointerAngle;
        this.recordAttempt();
      } else if (this.isDragging) {
        const deltaAngle = this.wrapAngleDelta(pointerAngle - this.lastDragAngle);
        this.lastDragAngle = pointerAngle;
        this.adjustByMm(deltaAngle * this.mmPerRadian);
      }
    } else {
      this.isDragging = false;
    }

    // 2. Mouse wheel rotation
    if (ptr.wheelDelta !== 0) {
      // Scroll up (-1) -> clockwise (+), scroll down (+1) -> anticlockwise (-)
      const step = InputManager.isKeyHeld('ShiftLeft') || InputManager.isKeyHeld('ShiftRight')
        ? 0.05
        : 0.25;
      this.adjustByMm(-ptr.wheelDelta * step);
      this.recordAttempt();
    }

    // 3. Keyboard clockwise / anticlockwise rotation
    let dir = 0;
    if (
      InputManager.isKeyHeld('ArrowRight') ||
      InputManager.isKeyHeld('KeyD') ||
      InputManager.isKeyHeld('ArrowUp') ||
      InputManager.isKeyHeld('KeyW')
    ) {
      dir += 1;
    }
    if (
      InputManager.isKeyHeld('ArrowLeft') ||
      InputManager.isKeyHeld('KeyA') ||
      InputManager.isKeyHeld('ArrowDown') ||
      InputManager.isKeyHeld('KeyS')
    ) {
      dir -= 1;
    }

    if (dir !== 0) {
      const fine = InputManager.isKeyHeld('ShiftLeft') || InputManager.isKeyHeld('ShiftRight');
      const speedMmPerSec = fine ? 1.4 : 6.2;
      this.adjustByMm(dir * speedMmPerSec * dt);
      this.recordAttempt();
    }
  },

  /**
   * Render the brass lead screw connecting the dial to the bridge,
   * the circular micrometer dial, and the calibration readout.
   */
  render(ctx, levelConfig) {
    const bridge = GameEnvironment.platforms[3];
    const accent = levelConfig ? levelConfig.theme.accent : '#f59e0b';

    ctx.save();

    // 1. Lead screw shaft linking dial center to the center bridge underside
    if (bridge) {
      const screwTop = bridge.y + bridge.height;
      const screwBottom = this.cy;

      ctx.fillStyle = '#475569';
      ctx.fillRect(this.cx - 5, screwTop, 10, screwBottom - screwTop);

      // Screw threads
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1.5;
      for (let ty = screwTop + 6; ty < screwBottom - 6; ty += 7) {
        ctx.beginPath();
        ctx.moveTo(this.cx - 5, ty);
        ctx.lineTo(this.cx + 5, ty + 3);
        ctx.stroke();
      }
    }

    // 2. Outer dial housing & limit arc
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius + 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.atLimit ? '#ef4444' : 'rgba(245, 158, 11, 0.55)';
    ctx.stroke();

    // Visual target position marker on the dial housing
    const targetAngle = (this.targetMm - 10.0) / this.mmPerRadian - Math.PI / 2;
    const markerR = this.radius + 7;
    const mx = this.cx + Math.cos(targetAngle) * markerR;
    const my = this.cy + Math.sin(targetAngle) * markerR;
    const tolerance = levelConfig ? levelConfig.tolerance : 0.5;
    const isNearTarget = Math.abs(this.valueMm - this.targetMm) <= tolerance;

    ctx.beginPath();
    ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = isNearTarget ? '#34d399' : '#fbbf24';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // 3. Rotating brass micrometer thimble
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.rotate(this.angle);

    const dialGrad = ctx.createRadialGradient(-10, -10, 6, 0, 0, this.radius);
    dialGrad.addColorStop(0, '#fcd34d');
    dialGrad.addColorStop(0.55, '#b45309');
    dialGrad.addColorStop(1, '#451a03');

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = dialGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fde68a';
    ctx.stroke();

    // Knurled calibration ticks around circumference (20 divisions)
    for (let i = 0; i < 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      const isMajor = i % 5 === 0;
      const rIn = isMajor ? this.radius - 13 : this.radius - 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * (this.radius - 2), Math.sin(a) * (this.radius - 2));
      ctx.strokeStyle = isMajor ? '#fef3c7' : 'rgba(254, 243, 199, 0.55)';
      ctx.lineWidth = isMajor ? 2.2 : 1.2;
      ctx.stroke();
    }

    // Primary index pointer on the rotating thimble
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -this.radius + 6);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Center cap
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 4. Calibration readout pill to the right of the dial
    const boxX = this.cx + this.radius + 22;
    const boxY = this.cy - 28;
    const boxW = 148;
    const boxH = 56;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = this.atLimit ? '#ef4444' : accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    ctx.fillText('MICROMETER CALIBRATION', boxX + 10, boxY + 14);

    ctx.fillStyle = this.atLimit ? '#fca5a5' : '#f8fafc';
    ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${this.valueMm.toFixed(2)} mm`, boxX + 10, boxY + 36);

    if (this.atLimit) {
      ctx.fillStyle = '#ef4444';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(this.atLimit === 'min' ? 'MIN' : 'MAX', boxX + boxW - 8, boxY + 14);
    }

    ctx.restore();
  },
};
