'use strict';

/**
 * Marble Physics System:
 * Manages clockwork marble spawning, gravity, rolling rotation,
 * wooden platform collisions, pendulum deflection, falling detection,
 * and destination goal detection.
 */
const MarbleManager = {
  GRAVITY: 680, // px/s^2
  BASE_ROLL_SPEED: 160, // px/s
  RESTITUTION: 0.28,

  marbles: [],
  spawnPoint: { x: 132, y: 184 },
  spawnPointRight: { x: 816, y: 184 },
  nextRouteIndex: 0,
  secondarySpawnTimer: 0,
  routeCompletions: { A: 0, B: 0 },

  /**
   * Brass cuckoo receiver cup on the lower-right shelf (Route A).
   */
  destination: {
    x: 820,
    y: 336,
    width: 56,
    height: 46,
  },

  /**
   * Secondary receiver cup on the lower-left shelf (Route B, Level 3+).
   */
  destinationLeft: {
    x: 78,
    y: 336,
    width: 56,
    height: 46,
  },

  respawnTimer: 0,
  lastEventText: '',
  lastEventTimer: 0,
  particles: [],

  /**
   * Reset marbles and spawn the initial marble for the level.
   */
  reset(levelConfig) {
    this.marbles = [];
    this.particles = [];
    this.respawnTimer = 0;
    this.nextRouteIndex = 0;
    this.routeCompletions = { A: 0, B: 0 };
    this.lastEventText = '';
    this.lastEventTimer = 0;
    this.spawnMarble(levelConfig, 0);

    // On dual-route levels (Level 3+), stagger a second marble on Route B
    const routes = levelConfig && levelConfig.marbleRoutes ? levelConfig.marbleRoutes : 1;
    this.secondarySpawnTimer = routes >= 2 ? 1.5 : 0;
  },

  /**
   * Spawn celebratory or impact spark particles at (x, y).
   */
  spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + GameUtils.randomRange(-0.2, 0.2);
      const speed = GameUtils.randomRange(55, 165);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: GameUtils.randomRange(0.35, 0.75),
        maxLife: 0.75,
        radius: GameUtils.randomRange(2, 4),
        color,
      });
    }
  },

  /**
   * Create and add a new marble at the upper-left loft.
   */
  spawnMarble(levelConfig, forcedRoute = null) {
    const speedMult = levelConfig ? levelConfig.speedMultiplier : 1.0;
    const routes = levelConfig && levelConfig.marbleRoutes ? levelConfig.marbleRoutes : 1;

    let routeIdx = 0;
    if (routes >= 2) {
      if (forcedRoute !== null) {
        routeIdx = forcedRoute;
      } else {
        // Prioritize whichever route still needs completion if one is at 0
        if (this.routeCompletions.A === 0 && this.routeCompletions.B > 0) {
          routeIdx = 0;
        } else if (this.routeCompletions.B === 0 && this.routeCompletions.A > 0) {
          routeIdx = 1;
        } else {
          routeIdx = this.nextRouteIndex % 2;
        }
        this.nextRouteIndex += 1;
      }
    }

    const useRightRoute = routeIdx === 1;
    const dir = useRightRoute ? -1 : 1;
    const spawn = useRightRoute ? this.spawnPointRight : this.spawnPoint;

    this.marbles.push({
      x: spawn.x,
      y: spawn.y,
      vx: this.BASE_ROLL_SPEED * speedMult * 0.5 * dir,
      vy: 0,
      direction: dir,
      route: useRightRoute ? 'B' : 'A',
      radius: 12,
      rotation: 0,
      grounded: false,
      state: 'active', // 'active' | 'goal' | 'fallen'
      speedMultiplier: speedMult,
      trail: [],
    });
  },

  /**
   * Prevent two active marbles from overlapping or tunneling through each other.
   */
  resolveMarbleCollisions() {
    for (let i = 0; i < this.marbles.length; i += 1) {
      const a = this.marbles[i];
      if (a.state !== 'active') continue;
      for (let j = i + 1; j < this.marbles.length; j += 1) {
        const b = this.marbles[j];
        if (b.state !== 'active') continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.radius + b.radius + 1;

        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Gentle elastic separation impulse
          const relVx = b.vx - a.vx;
          const sep = relVx * nx;
          if (sep < 0) {
            const impulse = -sep * 0.65;
            a.vx -= nx * impulse;
            b.vx += nx * impulse;
          }
        }
      }
    }
  },

  /**
   * Update all active marbles, handle collisions, falling, and destination detection.
   * @param {number} dt
   * @param {object|null} levelConfig
   * @param {{ onGoal?: Function, onFall?: Function, onPendulumHit?: Function }} callbacks
   */
  update(dt, levelConfig, callbacks = {}) {
    if (this.lastEventTimer > 0) {
      this.lastEventTimer = Math.max(0, this.lastEventTimer - dt);
    }

    // Update celebration/impact particles
    for (const pt of this.particles) {
      pt.vy += 260 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    if (this.respawnTimer > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.spawnMarble(levelConfig);
      }
    }

    if (this.secondarySpawnTimer > 0) {
      this.secondarySpawnTimer -= dt;
      if (this.secondarySpawnTimer <= 0) {
        this.spawnMarble(levelConfig, 1);
      }
    }

    for (const m of this.marbles) {
      if (m.state !== 'active') continue;

      const prevX = m.x;
      const prevY = m.y;

      // Gravity
      m.vy += this.GRAVITY * dt;

      // Gentle rolling drive when grounded (respects route direction)
      if (m.grounded) {
        const targetVx = this.BASE_ROLL_SPEED * m.speedMultiplier * (m.direction || 1);
        m.vx = GameUtils.lerp(m.vx, targetVx, Math.min(1, dt * 4.5));
        if (Math.abs(m.vx) > 40 && typeof SoundEngine !== 'undefined') {
          SoundEngine.playMarbleRollTick();
        }
      }

      // Integrate position
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      // Rolling angular rotation
      m.rotation += (m.vx / m.radius) * dt;

      // Record subtle motion trail
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 7) {
        m.trail.shift();
      }

      // 1. Static wooden shelf collisions (excluding floor [0] and adjustable bridge [3])
      m.grounded = false;
      for (let i = 1; i < GameEnvironment.platforms.length; i += 1) {
        if (i === 3) continue; // Handled by narrow bridge collision below
        const plat = GameEnvironment.platforms[i];
        const withinX =
          m.x + m.radius * 0.45 >= plat.x &&
          m.x - m.radius * 0.45 <= plat.x + plat.width;

        if (!withinX) continue;

        const prevBottom = prevY + m.radius;
        const currBottom = m.y + m.radius;

        if (m.vy >= 0 && prevBottom <= plat.y + 8 && currBottom >= plat.y) {
          m.y = plat.y - m.radius;
          if (m.vy > 150) {
            m.vy = -m.vy * this.RESTITUTION;
            if (typeof SoundEngine !== 'undefined') {
              SoundEngine.playMarbleLanding();
            }
          } else {
            m.vy = 0;
            m.grounded = true;
          }
        }
      }

      // 2. Narrow adjustable bridge collisions & alignment outcome
      for (const bridge of BridgeManager.bridges) {
        const narrow = BridgeManager.getNarrowBounds(bridge);
        const prevBottom = prevY + m.radius;
        const currBottom = m.y + m.radius;

        // Side-wall collision if misaligned bridge is raised in the marble's path
        const hitLeftWall =
          !bridge.aligned &&
          m.vx > 0 &&
          prevX + m.radius <= narrow.x + 6 &&
          m.x + m.radius >= narrow.x &&
          m.y + m.radius > narrow.y + 6 &&
          m.y - m.radius < narrow.y + narrow.height;

        const hitRightWall =
          !bridge.aligned &&
          m.vx < 0 &&
          prevX - m.radius >= narrow.x + narrow.width - 6 &&
          m.x - m.radius <= narrow.x + narrow.width &&
          m.y + m.radius > narrow.y + 6 &&
          m.y - m.radius < narrow.y + narrow.height;

        if (hitLeftWall || hitRightWall) {
          m.x = hitLeftWall ? narrow.x - m.radius : narrow.x + narrow.width + m.radius;
          m.vx = hitLeftWall ? -Math.abs(m.vx) * 0.55 : Math.abs(m.vx) * 0.55;
          m.grounded = false;
          this.lastEventText = 'Bridge Too High — Blocked!';
          this.lastEventTimer = 1.3;
          if (typeof callbacks.onMisaligned === 'function') {
            callbacks.onMisaligned(m, bridge);
          }
          continue;
        }

        // Strict narrow top-surface check (no wide edge forgiveness)
        const withinNarrowX = m.x >= narrow.x && m.x <= narrow.x + narrow.width;
        if (withinNarrowX && m.vy >= 0 && prevBottom <= narrow.y + 7 && currBottom >= narrow.y) {
          m.y = narrow.y - m.radius;

          if (bridge.aligned) {
            // Correct calibration: stable roll across in the marble's route direction
            if (m.vy > 150) {
              m.vy = -m.vy * this.RESTITUTION;
            } else {
              m.vy = 0;
              m.grounded = true;
              const dir = m.direction || 1;
              const minRoll = this.BASE_ROLL_SPEED * m.speedMultiplier * 1.06;
              m.vx = dir > 0 ? Math.max(m.vx, minRoll) : Math.min(m.vx, -minRoll);
            }
          } else {
            // Incorrect calibration: unstable bounce & slowed/deflected roll
            m.vy = -105;
            m.vx *= 0.45;
            m.grounded = false;
            this.lastEventText = 'Misaligned Bridge!';
            this.lastEventTimer = 1.2;
            if (typeof callbacks.onMisaligned === 'function') {
              callbacks.onMisaligned(m, bridge);
            }
          }
        }
      }

      // Pendulum bob collision
      const hitPendulum = PendulumManager.checkCircleCollision(m);
      if (hitPendulum) {
        const dx = m.x - hitPendulum.bobX;
        const dy = m.y - hitPendulum.bobY;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        // Separate marble from pendulum bob
        const overlap = m.radius + hitPendulum.bobRadius - dist;
        if (overlap > 0) {
          m.x += nx * overlap;
          m.y += ny * overlap;
        }

        // Apply deflection impulse
        m.vx = nx * 190 + hitPendulum.angularVelocity * 45;
        m.vy = Math.min(ny * 190, -120);
        m.grounded = false;

        if (typeof callbacks.onPendulumHit === 'function') {
          callbacks.onPendulumHit(m, hitPendulum);
        }
      }

      // Active Cuckoo Weight collision (Level 2+)
      const weightHit = CuckooWeightManager.checkMarbleCollision(m);
      if (weightHit) {
        m.x += weightHit.nx * weightHit.overlap;
        m.y += weightHit.ny * weightHit.overlap;
        m.vx = weightHit.nx !== 0 ? weightHit.nx * 155 : -m.vx * 0.7;
        m.vy = weightHit.ny < 0 ? -125 : 75;
        m.grounded = false;
        this.lastEventText = weightHit.weight.obstructingBridge
          ? 'Weight Obstructing Bridge!'
          : 'Cuckoo Weight Impact!';
        this.lastEventTimer = 1.2;
        this.spawnParticles(m.x, m.y, '#fbbf24', 10);
        if (typeof callbacks.onPendulumHit === 'function') {
          callbacks.onPendulumHit(m, weightHit.weight);
        }
      }

      // Active Maze Gear collision (Level 4+ for fallen/low marbles)
      const gearHit = GameEnvironment.checkGearCollision(m, levelConfig);
      if (gearHit) {
        const dx = m.x - gearHit.x;
        const dy = m.y - gearHit.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = m.radius + gearHit.radius - dist;
        if (overlap > 0) {
          m.x += nx * overlap;
          m.y += ny * overlap;
        }
        m.vx = nx * 165 + gearHit.speed * 40;
        m.vy = Math.min(ny * 165, -110);
        m.grounded = false;
        this.spawnParticles(m.x, m.y, '#fb7185', 8);
        if (typeof SoundEngine !== 'undefined') {
          SoundEngine.playGearTick();
        }
      }

      // Destination detection (Route A right cup, or Route B left cup on Level 3+)
      const routes = levelConfig && levelConfig.marbleRoutes ? levelConfig.marbleRoutes : 1;
      const goalTargets = routes >= 2 ? [this.destination, this.destinationLeft] : [this.destination];

      let reachedGoal = false;
      for (const goalRect of goalTargets) {
        const closestX = GameUtils.clamp(m.x, goalRect.x, goalRect.x + goalRect.width);
        const closestY = GameUtils.clamp(m.y, goalRect.y, goalRect.y + goalRect.height);
        if (GameUtils.distance(m.x, m.y, closestX, closestY) <= m.radius) {
          m.state = 'goal';
          if (m.route === 'B') {
            this.routeCompletions.B += 1;
          } else {
            this.routeCompletions.A += 1;
          }
          this.lastEventText = `Route ${m.route} Calibrated! +150`;
          this.lastEventTimer = 1.6;
          this.respawnTimer = 0.85;
          this.spawnParticles(
            goalRect.x + goalRect.width / 2,
            goalRect.y + 10,
            '#34d399',
            18
          );

          if (typeof callbacks.onGoal === 'function') {
            callbacks.onGoal(m);
          }
          reachedGoal = true;
          break;
        }
      }
      if (reachedGoal) continue;

      // Falling detection (hits workbench floor y=492 or exits screen bounds)
      const floorY = GameEnvironment.platforms[0].y;
      if (
        m.y + m.radius >= floorY ||
        m.x < -m.radius * 2 ||
        m.x > 960 + m.radius * 2
      ) {
        m.state = 'fallen';
        this.lastEventText = 'Marble Dropped!';
        this.lastEventTimer = 1.4;
        this.respawnTimer = 0.9;
        this.spawnParticles(m.x, Math.min(m.y, floorY - 4), '#fbbf24', 10);

        if (typeof callbacks.onFall === 'function') {
          callbacks.onFall(m);
        }
      }
    }

    // Prevent marble-to-marble overlap when two marbles are active
    this.resolveMarbleCollisions();

    // Keep only active marbles for rendering
    this.marbles = this.marbles.filter((m) => m.state === 'active');
  },

  /**
   * Render the destination receiver cup, marbles, and brief status feedback.
   */
  render(ctx, levelConfig) {
    // 0. Single training marble route guide on Level 1
    if (levelConfig && levelConfig.id === 1 && BridgeManager.bridges[0]) {
      const b = BridgeManager.bridges[0];
      const targetY = BridgeManager.getTargetY(b);
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(this.spawnPoint.x, 202);
      ctx.lineTo(285, 202);
      ctx.quadraticCurveTo(320, 202, b.x + 20, targetY - 12);
      ctx.lineTo(b.x + b.width - 14, targetY - 12);
      ctx.quadraticCurveTo(645, targetY - 12, 695, 370);
      ctx.lineTo(this.destination.x + 12, 370);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 1. Destination receiver cup(s)
    const routes = levelConfig && levelConfig.marbleRoutes ? levelConfig.marbleRoutes : 1;
    const goalCups = routes >= 2 ? [this.destination, this.destinationLeft] : [this.destination];

    for (let gIdx = 0; gIdx < goalCups.length; gIdx += 1) {
      const d = goalCups[gIdx];
      const routeKey = gIdx === 0 ? 'A' : 'B';
      const minReq =
        levelConfig && levelConfig.id >= 6
          ? 5
          : levelConfig && levelConfig.id >= 5
            ? 4
            : 1;
      const count = this.routeCompletions[routeKey];
      const routeDone = count >= minReq;

      ctx.save();
      ctx.fillStyle = routeDone ? 'rgba(16, 185, 129, 0.34)' : 'rgba(16, 185, 129, 0.2)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(d.x, d.y, d.width, d.height, [4, 4, 10, 10]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        routes >= 2
          ? routeDone
            ? `${routeKey} ${count} ✓`
            : minReq > 1
              ? `${routeKey} ${count}/${minReq}`
              : `GOAL ${routeKey}`
          : 'GOAL';
      ctx.fillText(label, d.x + d.width / 2, d.y + d.height / 2);
      ctx.restore();
    }

    // 2. Active marbles & subtle motion trails
    for (const m of this.marbles) {
      for (let i = 0; i < m.trail.length - 1; i += 1) {
        const tp = m.trail[i];
        const alpha = ((i + 1) / m.trail.length) * 0.22;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, m.radius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rotation);

      // Metallic steel-brass marble body
      const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, m.radius);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.45, '#94a3b8');
      grad.addColorStop(1, '#334155');

      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#e2e8f0';
      ctx.stroke();

      // Engraved rotation seam so rolling is clearly visible
      ctx.beginPath();
      ctx.moveTo(-m.radius + 2, 0);
      ctx.lineTo(m.radius - 2, 0);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }

    // 2b. Spark particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = GameUtils.clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Transient feedback banner
    if (this.lastEventTimer > 0 && this.lastEventText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.lastEventTimer);
      ctx.fillStyle = this.lastEventText.includes('Dropped') ? '#fca5a5' : '#6ee7b7';
      ctx.font = '700 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.lastEventText, 480, 78);
      ctx.restore();
    }
  },
};
