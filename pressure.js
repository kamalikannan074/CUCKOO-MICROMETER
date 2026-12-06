'use strict';

/**
 * Central Pressure Gauge System:
 * Tracks clockwork steam/spring pressure (0..100), handles passive & event-driven
 * increases/decreases, warning & critical zones, visual/audio alerts, and redline failure.
 */
const PressureGauge = {
  cx: 480,
  cy: 118,
  radius: 42,

  minPressure: 0,
  maxPressure: 100,
  pressure: 22,
  displayPressure: 22,

  warningThreshold: 60,
  criticalThreshold: 82,

  baseRiseRate: 2.8, // units/sec
  misalignedRiseRate: 3.6, // extra units/sec when bridge is unaligned
  ventRate: 30, // units/sec when venting manually

  zone: 'safe', // 'safe' | 'warning' | 'critical' | 'redline'
  warningBeepTimer: 0,
  surgeTimer: 0,
  pulseTime: 0,
  redlineTriggered: false,

  /**
   * Reset gauge state for a new level or restart.
   */
  reset() {
    this.pressure = 20;
    this.displayPressure = 20;
    this.zone = 'safe';
    this.warningBeepTimer = 0;
    this.surgeTimer = 0;
    this.pulseTime = 0;
    this.redlineTriggered = false;
  },

  /**
   * Adjust pressure immediately by delta (positive = increase, negative = decrease).
   */
  addPressure(delta) {
    if (this.redlineTriggered) return;
    this.pressure = GameUtils.clamp(
      this.pressure + delta,
      this.minPressure,
      this.maxPressure
    );
  },

  /**
   * Determine current pressure zone.
   */
  computeZone(val) {
    if (val >= this.maxPressure) return 'redline';
    if (val >= this.criticalThreshold) return 'critical';
    if (val >= this.warningThreshold) return 'warning';
    return 'safe';
  },

  /**
   * Update pressure increase/decrease, warning audio, and redline failure.
   * @param {number} dt
   * @param {object|null} levelConfig
   * @param {{ onRedline?: Function, onWarningBeep?: Function }} callbacks
   */
  update(dt, levelConfig, callbacks = {}) {
    if (this.redlineTriggered) return;

    this.pulseTime += dt;
    const speedMult = levelConfig ? levelConfig.speedMultiplier : 1.0;

    // 1. Pressure increase (gentler on Level 1 Training Attic; surge waves on Level 5)
    const isTraining = levelConfig && levelConfig.id === 1;
    const isChaosTower = levelConfig && levelConfig.id >= 5;
    let netRate = (isTraining ? 1.4 : this.baseRiseRate) * speedMult;
    const mainBridge = BridgeManager.bridges[0];
    if (mainBridge && !mainBridge.aligned) {
      netRate += isTraining ? 1.6 : this.misalignedRiseRate * (isChaosTower ? 1.35 : 1.0);
    }

    // Periodic steam pressure surges on Level 5 (Cuckoo Chaos Tower)
    if (isChaosTower) {
      this.surgeTimer += dt;
      const surgeInterval = levelConfig.cuckooInterval || 2.2;
      if (this.surgeTimer >= surgeInterval) {
        this.surgeTimer -= surgeInterval;
        this.pressure = GameUtils.clamp(
          this.pressure + 3.5,
          this.minPressure,
          this.maxPressure
        );
      }
    }

    // 2. Manual pressure decrease (hold KeyV or click/hold on the central gauge)
    const ptr = InputManager.pointer;
    const hoveringGauge =
      GameUtils.distance(ptr.x, ptr.y, this.cx, this.cy) <= this.radius + 10;
    const venting =
      InputManager.isKeyHeld('KeyV') || (ptr.down && hoveringGauge);

    if (venting) {
      netRate -= this.ventRate;
    }

    this.pressure = GameUtils.clamp(
      this.pressure + netRate * dt,
      this.minPressure,
      this.maxPressure
    );

    // Smooth needle damping
    this.displayPressure = GameUtils.lerp(
      this.displayPressure,
      this.pressure,
      Math.min(1, dt * 10)
    );

    this.zone = this.computeZone(this.pressure);

    // 3. Audio warning cadence in warning & critical zones
    if (this.zone === 'warning' || this.zone === 'critical') {
      const interval = this.zone === 'critical' ? 0.45 : 1.1;
      this.warningBeepTimer -= dt;
      if (this.warningBeepTimer <= 0) {
        this.warningBeepTimer = interval;
        if (typeof callbacks.onWarningBeep === 'function') {
          callbacks.onWarningBeep(this.zone);
        }
      }
    } else {
      this.warningBeepTimer = 0;
    }

    // 4. Redline failure
    if (this.pressure >= this.maxPressure) {
      this.redlineTriggered = true;
      this.zone = 'redline';
      if (typeof callbacks.onRedline === 'function') {
        callbacks.onRedline();
      }
    }
  },

  /**
   * Render the central pressure gauge, zone arcs, needle, and visual warnings.
   */
  render(ctx) {
    const startAngle = GameUtils.degToRad(140);
    const endAngle = GameUtils.degToRad(400); // 260-degree sweep
    const totalSweep = endAngle - startAngle;

    const warnAngle = startAngle + totalSweep * (this.warningThreshold / 100);
    const critAngle = startAngle + totalSweep * (this.criticalThreshold / 100);
    const needleAngle =
      startAngle + totalSweep * (this.displayPressure / this.maxPressure);

    ctx.save();

    // Critical screen-edge vignette pulse
    if (this.zone === 'critical' || this.zone === 'redline') {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 9);
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.18 + pulse * 0.25).toFixed(2)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 950, 530);
    }

    // Outer brass bezel
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle =
      this.zone === 'critical' || this.zone === 'redline'
        ? '#ef4444'
        : this.zone === 'warning'
          ? '#f59e0b'
          : '#d97706';
    ctx.stroke();

    // Pulsing warning halo
    if (this.zone === 'warning' || this.zone === 'critical') {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * (this.zone === 'critical' ? 10 : 5));
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.radius + 9 + pulse * 4, 0, Math.PI * 2);
      ctx.strokeStyle =
        this.zone === 'critical'
          ? `rgba(239, 68, 68, ${(0.35 + pulse * 0.4).toFixed(2)})`
          : `rgba(245, 158, 11, ${(0.25 + pulse * 0.3).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Safe arc (0 .. 60)
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius - 6, startAngle, warnAngle);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Warning arc (60 .. 82)
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius - 6, warnAngle, critAngle);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Critical redline arc (82 .. 100)
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius - 6, critAngle, endAngle);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Needle with slight jitter in warning/critical
    const jitter =
      this.zone === 'critical'
        ? Math.sin(this.pulseTime * 38) * 0.045
        : this.zone === 'warning'
          ? Math.sin(this.pulseTime * 22) * 0.02
          : 0;
    const finalNeedle = needleAngle + jitter;

    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy);
    ctx.lineTo(
      this.cx + Math.cos(finalNeedle) * (this.radius - 10),
      this.cy + Math.sin(finalNeedle) * (this.radius - 10)
    );
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Center cap
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();

    // Numeric PSI readout & zone label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${Math.round(this.pressure)}%`, this.cx, this.cy + 20);

    if (this.zone === 'warning' || this.zone === 'critical' || this.zone === 'redline') {
      ctx.fillStyle = this.zone === 'warning' ? '#fbbf24' : '#fca5a5';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      const label =
        this.zone === 'warning' ? 'HIGH PRESSURE' : 'CRITICAL! [V]';
      ctx.fillText(label, this.cx, this.cy + this.radius + 16);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9px system-ui, -apple-system, sans-serif';
      ctx.fillText('PRESSURE [V]', this.cx, this.cy + this.radius + 16);
    }

    ctx.restore();
  },
};
