'use strict';

/**
 * Clockmaker Attic Environment:
 * Defines wooden platforms, brass mechanical decorations, and layered background rendering.
 */
const GameEnvironment = {
  /**
   * Solid wooden platforms in logical 960x540 space.
   * Structured for both rendering and future collision detection.
   */
  platforms: [
    // Main workbench floor
    { x: 0, y: 492, width: 960, height: 48, style: 'bench' },
    // Lower-left shelf
    { x: 64, y: 382, width: 210, height: 22, style: 'shelf' },
    // Lower-right shelf
    { x: 636, y: 382, width: 260, height: 22, style: 'shelf' },
    // Center clockwork bridge
    { x: 320, y: 284, width: 268, height: 14, style: 'shelf' },
    // Upper-left attic loft
    { x: 110, y: 214, width: 175, height: 20, style: 'shelf' },
    // Upper-right attic loft
    { x: 675, y: 214, width: 175, height: 20, style: 'shelf' },
  ],

  /**
   * Decorative brass gears mounted in the attic background.
   */
  brassGears: [
    { x: 135, y: 145, radius: 52, teeth: 14, speed: 0.25 },
    { x: 208, y: 185, radius: 32, teeth: 10, speed: -0.41 },
    { x: 825, y: 150, radius: 56, teeth: 16, speed: -0.22 },
    { x: 750, y: 195, radius: 30, teeth: 10, speed: 0.41 },
    { x: 480, y: 210, radius: 74, teeth: 18, speed: 0.14 },
  ],

  /**
   * Active bobbing cuckoo weight objects (enabled on Level 2+).
   */
  cuckooWeights: [
    {
      id: 'weight_left',
      x: 300,
      topY: 62,
      baseLen: 112,
      amplitude: 34,
      speed: 1.8,
      phase: 0,
      width: 16,
      height: 30,
      y: 174,
    },
    {
      id: 'weight_right',
      x: 612,
      topY: 62,
      baseLen: 196,
      amplitude: 38,
      speed: 2.1,
      phase: Math.PI * 0.7,
      width: 16,
      height: 30,
      y: 258,
    },
  ],

  /**
   * Update active cuckoo weight vertical bobbing motion.
   */
  updateCuckooWeights(time, levelConfig) {
    if (!levelConfig || levelConfig.hasCuckooWeights === false) return;
    const mult = levelConfig.speedMultiplier || 1.0;
    for (const w of this.cuckooWeights) {
      w.y = w.topY + w.baseLen + Math.sin(time * w.speed * mult + w.phase) * w.amplitude;
    }
  },

  /**
   * Check whether a circular entity { x, y, radius } collides with any active cuckoo weight.
   */
  checkCuckooWeightCollision(circle, levelConfig) {
    if (!levelConfig || levelConfig.hasCuckooWeights === false) return null;
    for (const w of this.cuckooWeights) {
      const rx = w.x - w.width / 2;
      const ry = w.y;
      const cx = GameUtils.clamp(circle.x, rx, rx + w.width);
      const cy = GameUtils.clamp(circle.y, ry, ry + w.height);
      if (GameUtils.distance(circle.x, circle.y, cx, cy) <= circle.radius) {
        return w;
      }
    }
    return null;
  },

  /**
   * Subtle floating dust motes in the attic light.
   */
  dustMotes: Array.from({ length: 24 }, (_, idx) => ({
    x: ((idx * 137) % 880) + 40,
    y: ((idx * 89) % 400) + 60,
    radius: 1 + (idx % 3) * 0.6,
    speedY: 4 + (idx % 5) * 2,
    phase: idx * 0.7,
  })),

  /**
   * Draw the attic wall planks, sloped rafters, and arched workshop window.
   */
  renderAtticBackdrop(ctx, width, height, time, levelConfig) {
    const accent = levelConfig ? levelConfig.theme.accent : '#f59e0b';

    // Warm dark attic gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#12151f');
    bgGrad.addColorStop(0.55, '#1b1e29');
    bgGrad.addColorStop(1, '#14131a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle vertical timber wall planks
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 48; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    ctx.restore();

    // Central circular attic rose window with soft moonlight / lantern contrast
    const winX = width * 0.5;
    const winY = 175;
    const winR = 88;

    ctx.save();
    const glow = ctx.createRadialGradient(winX, winY, 12, winX, winY, winR * 2.1);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.06)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(winX, winY, winR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Window pane
    ctx.beginPath();
    ctx.arc(winX, winY, winR, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#3b281c';
    ctx.stroke();

    // Window mullions (cross + inner ring)
    ctx.strokeStyle = '#4c3526';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(winX - winR, winY);
    ctx.lineTo(winX + winR, winY);
    ctx.moveTo(winX, winY - winR);
    ctx.lineTo(winX, winY + winR);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(winX, winY, winR * 0.52, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // High-Pressure Chamber copper boiler pipes on Level 2+
    if (levelConfig && levelConfig.id >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.38)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(270, 62);
      ctx.lineTo(270, 140);
      ctx.lineTo(436, 140);
      ctx.moveTo(690, 62);
      ctx.lineTo(690, 140);
      ctx.lineTo(524, 140);
      ctx.stroke();
      ctx.restore();
    }

    // Sloped attic roof rafters (left & right)
    ctx.save();
    ctx.fillStyle = '#2a1c14';
    ctx.strokeStyle = '#4a3222';
    ctx.lineWidth = 2;

    // Left rafter
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(250, 0);
    ctx.lineTo(0, 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right rafter
    ctx.beginPath();
    ctx.moveTo(width, 0);
    ctx.lineTo(width - 250, 0);
    ctx.lineTo(width, 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal attic collar beam
    ctx.fillStyle = '#312117';
    ctx.fillRect(0, 48, width, 14);
    ctx.strokeRect(0, 48, width, 14);
    ctx.restore();

    // Drifting attic dust motes
    ctx.save();
    for (const mote of this.dustMotes) {
      const y = ((mote.y + time * mote.speedY) % 430) + 55;
      const x = mote.x + Math.sin(time * 0.8 + mote.phase) * 8;
      const alpha = 0.14 + 0.1 * Math.sin(time * 1.4 + mote.phase);
      ctx.fillStyle = accent === '#38bdf8'
        ? `rgba(253, 230, 138, ${alpha.toFixed(2)})`
        : `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * Draw brass mechanical decorations: gears, pipes, and optional cuckoo weights.
   */
  renderBrassDecorations(ctx, width, time, levelConfig) {
    // Wall-mounted brass conduit pipes
    ctx.save();
    ctx.strokeStyle = '#926c2d';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';

    // Left vertical pipe + elbow
    ctx.beginPath();
    ctx.moveTo(42, 62);
    ctx.lineTo(42, 340);
    ctx.lineTo(74, 340);
    ctx.stroke();

    // Right vertical pipe + elbow
    ctx.beginPath();
    ctx.moveTo(width - 42, 62);
    ctx.lineTo(width - 42, 340);
    ctx.lineTo(width - 74, 340);
    ctx.stroke();

    // Pipe highlight
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 64);
    ctx.lineTo(40, 338);
    ctx.moveTo(width - 44, 64);
    ctx.lineTo(width - 44, 338);
    ctx.stroke();
    ctx.restore();

    // Rotating brass gears
    for (const gear of this.brassGears) {
      drawGear(
        ctx,
        gear.x,
        gear.y,
        gear.radius,
        gear.teeth,
        time * gear.speed,
        'rgba(180, 130, 46, 0.24)',
        'rgba(245, 158, 11, 0.5)'
      );
    }

    // Hanging brass cuckoo weights (disabled on Level 1 Training Attic)
    const showWeights = !levelConfig || levelConfig.hasCuckooWeights !== false;
    if (showWeights) {
      for (const w of this.cuckooWeights) {
        ctx.save();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w.x, w.topY);
        ctx.lineTo(w.x, w.y);
        ctx.stroke();

        const bodyX = w.x - w.width / 2;
        const bodyY = w.y;
        const wGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + w.width, bodyY);
        wGrad.addColorStop(0, '#926018');
        wGrad.addColorStop(0.5, '#fbbf24');
        wGrad.addColorStop(1, '#784e12');
        ctx.fillStyle = wGrad;
        ctx.fillRect(bodyX, bodyY, w.width, w.height);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bodyX, bodyY, w.width, w.height);
        ctx.restore();
      }
    }
  },

  /**
   * Draw all wooden platforms with wood grain, bevels, and brass corner brackets.
   */
  renderWoodenPlatforms(ctx) {
    for (const p of this.platforms) {
      ctx.save();

      // Main plank body
      const woodGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.height);
      woodGrad.addColorStop(0, '#6e472b');
      woodGrad.addColorStop(0.25, '#593720');
      woodGrad.addColorStop(1, '#3b2314');

      ctx.fillStyle = woodGrad;
      ctx.fillRect(p.x, p.y, p.width, p.height);

      // Top highlight bevel
      ctx.fillStyle = 'rgba(253, 224, 171, 0.22)';
      ctx.fillRect(p.x, p.y, p.width, 3);

      // Bottom shadow edge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(p.x, p.y + p.height - 3, p.width, 3);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(28, 15, 8, 0.35)';
      ctx.lineWidth = 1;
      for (let gx = p.x + 18; gx < p.x + p.width - 14; gx += 46) {
        ctx.beginPath();
        ctx.moveTo(gx, p.y + 6);
        ctx.lineTo(gx + 24, p.y + 6);
        ctx.stroke();

        if (p.height > 24) {
          ctx.beginPath();
          ctx.moveTo(gx + 10, p.y + 18);
          ctx.lineTo(gx + 36, p.y + 18);
          ctx.stroke();
        }
      }

      // Brass corner brackets & rivets on floating shelves
      if (p.style === 'shelf') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(p.x, p.y, 10, p.height);
        ctx.fillRect(p.x + p.width - 10, p.y, 10, p.height);

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(p.x + 5, p.y + p.height / 2, 2, 0, Math.PI * 2);
        ctx.arc(p.x + p.width - 5, p.y + p.height / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer border
      ctx.strokeStyle = '#24140b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.width, p.height);

      ctx.restore();
    }
  },

  /**
   * Render the complete clockmaker attic environment.
   */
  render(ctx, width, height, time, levelConfig) {
    this.renderAtticBackdrop(ctx, width, height, time, levelConfig);
    this.renderBrassDecorations(ctx, width, time, levelConfig);
    this.renderWoodenPlatforms(ctx);
  },
};
