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
    // Upper-right attic loft (extended inward to x=622 for Route B)
    { x: 622, y: 214, width: 228, height: 20, style: 'shelf' },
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
   * Extra interlocking maze gears for Level 4 Gearbox Bridge Maze.
   */
  mazeGears: [
    { x: 295, y: 340, radius: 44, teeth: 12, speed: 0.72 },
    { x: 665, y: 340, radius: 44, teeth: 12, speed: -0.72 },
    { x: 480, y: 356, radius: 36, teeth: 10, speed: 0.95 },
    { x: 170, y: 442, radius: 38, teeth: 12, speed: -0.6 },
    { x: 790, y: 442, radius: 38, teeth: 12, speed: 0.6 },
  ],

  /**
   * Additional gear clusters for Level 6 Master Clock Restoration.
   */
  masterGearSystems: [
    { x: 96, y: 295, radius: 34, teeth: 12, speed: 0.85 },
    { x: 864, y: 295, radius: 34, teeth: 12, speed: -0.85 },
    { x: 356, y: 150, radius: 28, teeth: 10, speed: -1.1 },
    { x: 604, y: 150, radius: 28, teeth: 10, speed: 1.1 },
  ],

  /**
   * Check whether a circular entity { x, y, radius } collides with any active maze gear (Level 4+).
   */
  checkGearCollision(circle, levelConfig) {
    if (!levelConfig || !levelConfig.hasRotatingGears) return null;
    for (const gear of this.mazeGears) {
      const dist = GameUtils.distance(circle.x, circle.y, gear.x, gear.y);
      if (dist < circle.radius + gear.radius) {
        return gear;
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

    // Warm dark attic gradient (Lab L3, Gearbox Maze L4, Chaos Tower L5, Master Clock L6)
    const isLab = levelConfig && levelConfig.id === 3;
    const isMaze = levelConfig && levelConfig.id === 4;
    const isTower = levelConfig && levelConfig.id === 5;
    const isMaster = levelConfig && levelConfig.id >= 6;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (isMaster) {
      bgGrad.addColorStop(0, '#0c0d18');
      bgGrad.addColorStop(0.5, '#191729');
      bgGrad.addColorStop(1, '#100e17');
    } else if (isTower) {
      bgGrad.addColorStop(0, '#140c16');
      bgGrad.addColorStop(0.5, '#24141d');
      bgGrad.addColorStop(1, '#120b12');
    } else if (isMaze) {
      bgGrad.addColorStop(0, '#160f19');
      bgGrad.addColorStop(0.55, '#211624');
      bgGrad.addColorStop(1, '#120d15');
    } else if (isLab) {
      bgGrad.addColorStop(0, '#0f1324');
      bgGrad.addColorStop(0.55, '#171c33');
      bgGrad.addColorStop(1, '#111424');
    } else {
      bgGrad.addColorStop(0, '#12151f');
      bgGrad.addColorStop(0.55, '#1b1e29');
      bgGrad.addColorStop(1, '#14131a');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Laboratory blueprint calibration grid (Level 3+) or timber wall planks
    ctx.save();
    if (isLab) {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 32; x < width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 64; y < height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.04)';
      ctx.lineWidth = 1;
      for (let x = 48; x < width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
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
      ctx.strokeStyle =
        levelConfig.id >= 3
          ? 'rgba(167, 139, 250, 0.35)'
          : 'rgba(217, 119, 6, 0.38)';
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

    // Laboratory bell-jar & vernier bench silhouettes on Level 3+
    if (isLab) {
      ctx.save();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.25)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 2;
      // Left bench bell jar
      ctx.beginPath();
      ctx.roundRect(172, 336, 36, 46, [18, 18, 2, 2]);
      ctx.fill();
      ctx.stroke();
      // Right bench bell jar
      ctx.beginPath();
      ctx.roundRect(752, 336, 36, 46, [18, 18, 2, 2]);
      ctx.fill();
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

    // Mechanical maze structural steel plates & guide baffles on Level 4+
    if (isMaze || isTower || isMaster) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.22)';
      ctx.fillStyle = 'rgba(30, 20, 34, 0.55)';
      ctx.lineWidth = 2;

      // Left & right vertical maze frame pillars
      ctx.fillRect(54, 234, 14, 148);
      ctx.strokeRect(54, 234, 14, 148);
      ctx.fillRect(892, 234, 14, 148);
      ctx.strokeRect(892, 234, 14, 148);

      // Diagonal mechanical maze guide rails under lofts
      ctx.beginPath();
      ctx.moveTo(68, 250);
      ctx.lineTo(145, 310);
      ctx.moveTo(892, 250);
      ctx.lineTo(815, 310);
      ctx.stroke();
      ctx.restore();
    }

    // Advanced Clock Tower Visuals on Level 5 (giant illuminated tower dial & twin belfry gables)
    if (isTower) {
      ctx.save();
      const towerDialX = width * 0.5;
      const towerDialY = 175;
      const towerR = 136;

      // Glowing amber tower clock ring
      ctx.beginPath();
      ctx.arc(towerDialX, towerDialY, towerR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 12 tower hour ticks
      for (let h = 0; h < 12; h += 1) {
        const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(
          towerDialX + Math.cos(a) * (towerR - 14),
          towerDialY + Math.sin(a) * (towerR - 14)
        );
        ctx.lineTo(
          towerDialX + Math.cos(a) * (towerR - 3),
          towerDialY + Math.sin(a) * (towerR - 3)
        );
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Sweeping tower clock hand
      const handAngle = time * 0.65 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(towerDialX, towerDialY);
      ctx.lineTo(
        towerDialX + Math.cos(handAngle) * (towerR - 18),
        towerDialY + Math.sin(handAngle) * (towerR - 18)
      );
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.42)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Twin Cuckoo Belfry Gables (left & right)
      const drawBelfry = (bx) => {
        ctx.fillStyle = 'rgba(38, 22, 24, 0.72)';
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 28, 128);
        ctx.lineTo(bx, 86);
        ctx.lineTo(bx + 28, 128);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawBelfry(182);
      drawBelfry(778);
      ctx.restore();
    }

    // Central Master Clock centerpiece on Level 6
    if (isMaster) {
      ctx.save();
      const mcX = width * 0.5;
      const mcY = 200;
      const mcR = 152;

      // Golden Master Clock halo
      const mcGlow = ctx.createRadialGradient(mcX, mcY, 30, mcX, mcY, mcR + 30);
      mcGlow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
      mcGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mcGlow;
      ctx.beginPath();
      ctx.arc(mcX, mcY, mcR + 30, 0, Math.PI * 2);
      ctx.fill();

      // Double gold bezel rings
      ctx.beginPath();
      ctx.arc(mcX, mcY, mcR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(mcX, mcY, mcR - 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 60 precision ticks
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        const rIn = major ? mcR - 22 : mcR - 14;
        ctx.beginPath();
        ctx.moveTo(mcX + Math.cos(a) * rIn, mcY + Math.sin(a) * rIn);
        ctx.lineTo(mcX + Math.cos(a) * (mcR - 4), mcY + Math.sin(a) * (mcR - 4));
        ctx.strokeStyle = major ? 'rgba(251, 191, 36, 0.55)' : 'rgba(226, 232, 240, 0.18)';
        ctx.lineWidth = major ? 2.5 : 1;
        ctx.stroke();
      }

      // Master Clock Hour & Minute Hands
      const hA = time * 0.12 - Math.PI / 2;
      const mA = time * 0.78 - Math.PI / 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mcX, mcY);
      ctx.lineTo(mcX + Math.cos(hA) * 76, mcY + Math.sin(hA) * 76);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(mcX, mcY);
      ctx.lineTo(mcX + Math.cos(mA) * 116, mcY + Math.sin(mA) * 116);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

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

    // Decorative brass gears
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

    // Active Gearbox Maze gears on Level 4+
    if (levelConfig && levelConfig.hasRotatingGears) {
      for (const gear of this.mazeGears) {
        drawGear(
          ctx,
          gear.x,
          gear.y,
          gear.radius,
          gear.teeth,
          time * gear.speed,
          'rgba(251, 113, 133, 0.18)',
          'rgba(251, 113, 133, 0.55)'
        );
      }
    }

    // Master Clock multiple gear systems on Level 6+
    if (levelConfig && levelConfig.hasMasterClock) {
      for (const gear of this.masterGearSystems) {
        drawGear(
          ctx,
          gear.x,
          gear.y,
          gear.radius,
          gear.teeth,
          time * gear.speed,
          'rgba(251, 191, 36, 0.2)',
          'rgba(253, 224, 71, 0.6)'
        );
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
