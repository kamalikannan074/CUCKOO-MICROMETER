'use strict';

/**
 * Level configuration definitions for Cuckoo Micrometer.
 * Each level defines pacing, precision tolerance, and visual theme parameters.
 */
const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "Clockmaker's Training Attic",
    description: 'Two-node micrometer, stationary pendulums, and one marble route.',
    targetScore: 500,
    requiredRounds: 5,
    timeLimit: 60,
    tolerance: 0.5, // mm
    cuckooInterval: 4.5, // seconds
    speedMultiplier: 1.0,
    stationaryPendulums: true,
    hasCuckooWeights: false,
    micrometerNodes: 2,
    marbleRoutes: 1,
    theme: {
      background: '#181c24',
      accent: '#38bdf8',
    },
  },
  {
    id: 2,
    name: 'High-Pressure Cuckoo Chamber',
    description: 'Moving pendulums, active cuckoo weights, and dual bridge sections.',
    targetScore: 1000,
    requiredRounds: 7,
    timeLimit: 65,
    tolerance: 0.3,
    cuckooInterval: 3.8,
    speedMultiplier: 1.2,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    micrometerNodes: 2,
    bridgeSections: 2,
    marbleRoutes: 1,
    theme: {
      background: '#1a1b26',
      accent: '#f59e0b',
    },
  },
  {
    id: 3,
    name: 'Twin Pendulum Laboratory',
    description: 'Two independent pendulums, three micrometer nodes, and dual marble routes.',
    targetScore: 1600,
    requiredRounds: 9,
    timeLimit: 70,
    tolerance: 0.18,
    cuckooInterval: 3.2,
    speedMultiplier: 1.45,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    micrometerNodes: 3,
    bridgeSections: 2,
    marbleRoutes: 2,
    theme: {
      background: '#15182b',
      accent: '#a78bfa',
    },
  },
  {
    id: 4,
    name: 'Gearbox Bridge Maze',
    description: 'Rotating gears, four micrometer nodes, and moving bridge sections.',
    targetScore: 2400,
    requiredRounds: 10,
    timeLimit: 80,
    tolerance: 0.12,
    cuckooInterval: 2.6,
    speedMultiplier: 1.55,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    hasRotatingGears: true,
    micrometerNodes: 4,
    bridgeSections: 3,
    marbleRoutes: 2,
    maxAdjustments: 25,
    theme: {
      background: '#1b141d',
      accent: '#fb7185',
    },
  },
  {
    id: 5,
    name: 'Cuckoo Chaos Tower',
    description: 'Three pendulums, multiple cuckoo weights, and interconnected tower bridges.',
    targetScore: 3500,
    requiredRounds: 12,
    timeLimit: 90,
    tolerance: 0.1,
    cuckooInterval: 2.2,
    speedMultiplier: 1.7,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    hasRotatingGears: true,
    interconnectedBridges: true,
    micrometerNodes: 5,
    bridgeSections: 3,
    marbleRoutes: 2,
    maxAdjustments: 28,
    theme: {
      background: '#17111a',
      accent: '#f97316',
    },
  },
  {
    id: 6,
    name: 'Master Clock Restoration',
    description: 'Restore the central Master Clock across complex bridge networks, gears, pendulums, and weights.',
    targetScore: 5000,
    requiredRounds: 14,
    timeLimit: 100,
    tolerance: 0.08,
    cuckooInterval: 2.0,
    speedMultiplier: 1.85,
    stationaryPendulums: false,
    hasCuckooWeights: true,
    hasRotatingGears: true,
    hasMasterClock: true,
    interconnectedBridges: true,
    micrometerNodes: 5,
    bridgeSections: 4,
    marbleRoutes: 2,
    maxAdjustments: 30,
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
        this.completedLevels = parsed.completedLevels;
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
