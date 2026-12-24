'use strict';

/**
 * Level configuration definitions for Cuckoo Micrometer (5 Levels).
 * Each level is designed to be distinct, beginner-friendly, and progressively engaging.
 */
const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "Clockmaker's Training Attic",
    description: 'Easy tutorial: learn micrometer controls and guide marbles to the goal.',
    hint: 'Turn the Micrometer Dial (Drag, Wheel, or Arrows) until the bridge aligns with TARGET.',
    targetScore: 450,
    requiredRounds: 3,
    timeLimit: 90,
    tolerance: 0.75, // Generous beginner tolerance (mm)
    cuckooInterval: 6.0,
    speedMultiplier: 0.85,
    pressureRiseMultiplier: 0.35,
    stationaryPendulums: true,
    hasCuckooWeights: false,
    hasRotatingGears: false,
    hasMasterClock: false,
    micrometerNodes: 2,
    bridgeSections: 1,
    marbleRoutes: 1,
    theme: {
      background: '#181c24',
      accent: '#38bdf8',
    },
  },
  {
    id: 2,
    name: 'High-Pressure Cuckoo Chamber',
    description: 'Gentle moving pendulums, one cuckoo weight, and pressure management.',
    hint: 'Watch the slow cuckoo weight and hold [V] (or click the gauge) if pressure rises.',
    targetScore: 750,
    requiredRounds: 4,
    timeLimit: 95,
    tolerance: 0.55,
    cuckooInterval: 5.5,
    speedMultiplier: 0.8,
    pressureRiseMultiplier: 0.65,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    cuckooWeightCount: 1,
    hasRotatingGears: false,
    hasMasterClock: false,
    micrometerNodes: 2,
    bridgeSections: 1,
    marbleRoutes: 1,
    theme: {
      background: '#1a1b26',
      accent: '#f59e0b',
    },
  },
  {
    id: 3,
    name: 'Twin Pendulum Laboratory',
    description: 'Two slow predictable pendulums and two marble routes with separate objectives.',
    hint: 'Complete both Route A (Right Cup: 2) and Route B (Left Cup: 3) objectives.',
    targetScore: 1200,
    requiredRounds: 5,
    timeLimit: 100,
    tolerance: 0.45,
    cuckooInterval: 5.0,
    speedMultiplier: 0.85,
    pressureRiseMultiplier: 0.7,
    stationaryPendulums: false,
    hasCuckooWeights: false,
    hasRotatingGears: false,
    hasMasterClock: false,
    micrometerNodes: 3,
    bridgeSections: 1,
    marbleRoutes: 2,
    routeObjectives: { A: 2, B: 3 },
    theme: {
      background: '#15182b',
      accent: '#a78bfa',
    },
  },
  {
    id: 4,
    name: 'Gearbox Bridge Maze',
    description: 'Slow rotating gears with long, clear safe alignment windows.',
    hint: 'Align the dual bridge and cross during the green SAFE WINDOW indicator.',
    targetScore: 1600,
    requiredRounds: 5,
    timeLimit: 105,
    tolerance: 0.35,
    cuckooInterval: 5.0,
    speedMultiplier: 0.9,
    pressureRiseMultiplier: 0.75,
    stationaryPendulums: false,
    hasCuckooWeights: false,
    hasRotatingGears: true,
    gearSpeedMultiplier: 0.45,
    gearCycleSeconds: 8.0,
    gearWindowRatio: 0.78,
    hasMasterClock: false,
    micrometerNodes: 4,
    bridgeSections: 2,
    marbleRoutes: 2,
    routeObjectives: { A: 2, B: 2 },
    theme: {
      background: '#1b141d',
      accent: '#fb7185',
    },
  },
  {
    id: 5,
    name: 'Master Clock Restoration',
    description: 'Final 3-stage challenge combining pendulums, gears, and dual routes.',
    hint: 'Complete all 3 restoration stages to synchronize and restore the Master Clock!',
    targetScore: 2400,
    requiredRounds: 6,
    timeLimit: 120,
    tolerance: 0.28,
    cuckooInterval: 4.8,
    speedMultiplier: 0.95,
    pressureRiseMultiplier: 0.8,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    cuckooWeightCount: 1,
    hasRotatingGears: true,
    gearSpeedMultiplier: 0.5,
    gearCycleSeconds: 8.0,
    gearWindowRatio: 0.78,
    hasMasterClock: true,
    interconnectedBridges: true,
    micrometerNodes: 5,
    bridgeSections: 3,
    marbleRoutes: 2,
    routeObjectives: { A: 3, B: 3 },
    stages: [
      { name: 'Stage 1: Escapement Sync', targetRounds: 2 },
      { name: 'Stage 2: Dual Route Balance', targetRounds: 4 },
      { name: 'Stage 3: Master Lock-In', targetRounds: 6 },
    ],
    theme: {
      background: '#14121d',
      accent: '#fbbf24',
    },
  },
];

/**
 * Safely retrieve a level configuration by 1-based level number.
 * Clamps to valid range if out of bounds.
 * @param {number} levelNumber
 */
function getLevelConfig(levelNumber) {
  const index = GameUtils.clamp(levelNumber - 1, 0, LEVEL_CONFIGS.length - 1);
  return LEVEL_CONFIGS[index];
}

const PROGRESS_STORAGE_KEY = 'cuckoo_micrometer_progress';

/**
 * Manages level unlocking, completion tracking, best scores, and localStorage persistence.
 */
const LevelProgressManager = {
  unlockedLevel: 1,
  completedLevels: Object.create(null),

  load() {
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.unlockedLevel === 'number') {
        this.unlockedLevel = GameUtils.clamp(
          Math.floor(parsed.unlockedLevel),
          1,
          LEVEL_CONFIGS.length
        );
      }
      if (parsed.completedLevels && typeof parsed.completedLevels === 'object') {
        const cleaned = Object.create(null);
        for (let id = 1; id <= LEVEL_CONFIGS.length; id += 1) {
          if (parsed.completedLevels[id]) {
            cleaned[id] = parsed.completedLevels[id];
          }
        }
        this.completedLevels = cleaned;
      }
    } catch (err) {
      void err;
    }
  },

  save() {
    try {
      window.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          completedLevels: this.completedLevels,
        })
      );
    } catch (err) {
      void err;
    }
  },

  isUnlocked(levelId) {
    return levelId <= this.unlockedLevel;
  },

  isCompleted(levelId) {
    return Boolean(this.completedLevels[levelId] && this.completedLevels[levelId].completed);
  },

  getBestScore(levelId) {
    return this.completedLevels[levelId] ? this.completedLevels[levelId].bestScore || 0 : 0;
  },

  markCompleted(levelId, score) {
    const prevBest = this.getBestScore(levelId);
    this.completedLevels[levelId] = {
      completed: true,
      bestScore: Math.max(prevBest, score),
    };

    if (levelId >= this.unlockedLevel && levelId < LEVEL_CONFIGS.length) {
      this.unlockedLevel = levelId + 1;
    }
    this.save();
  },

  resetProgress() {
    this.unlockedLevel = 1;
    this.completedLevels = Object.create(null);
    this.save();
  },
};
