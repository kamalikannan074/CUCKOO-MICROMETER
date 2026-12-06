'use strict';

/**
 * Reusable math, geometry, easing, and formatting utilities.
 */
const GameUtils = {
  /**
   * Constrain a number between min and max.
   */
  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  },

  /**
   * Linearly interpolate between start and end by t in [0, 1].
   */
  lerp(start, end, t) {
    return start + (end - start) * t;
  },

  /**
   * Return normalized progress of value between start and end.
   */
  inverseLerp(start, end, value) {
    if (start === end) return 0;
    return (value - start) / (end - start);
  },

  /**
   * Remap a value from one range to another.
   */
  remap(inMin, inMax, outMin, outMax, value) {
    const t = GameUtils.inverseLerp(inMin, inMax, value);
    return GameUtils.lerp(outMin, outMax, t);
  },

  /**
   * Random float in [min, max).
   */
  randomRange(min, max) {
    return min + Math.random() * (max - min);
  },

  /**
   * Random integer in [min, max] (inclusive).
   */
  randomInt(min, max) {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    return Math.floor(Math.random() * (high - low + 1)) + low;
  },

  /**
   * Convert degrees to radians.
   */
  degToRad(degrees) {
    return (degrees * Math.PI) / 180;
  },

  /**
   * Convert radians to degrees.
   */
  radToDeg(radians) {
    return (radians * 180) / Math.PI;
  },

  /**
   * Euclidean distance between two 2D points.
   */
  distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  },

  /**
   * Check whether a point (px, py) lies inside a rectangle { x, y, width, height }.
   */
  pointInRect(px, py, rect) {
    return (
      px >= rect.x &&
      px <= rect.x + rect.width &&
      py >= rect.y &&
      py <= rect.y + rect.height
    );
  },

  /**
   * Axis-aligned bounding box overlap check for { x, y, width, height }.
   */
  rectsOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  },

  /**
   * Smooth quadratic ease-in-out for t in [0, 1].
   */
  easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  },

  /**
   * Smooth cubic ease-out for t in [0, 1].
   */
  easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  },

  /**
   * Format seconds as MM:SS.
   */
  formatTime(totalSeconds) {
    const clamped = Math.max(0, Math.ceil(totalSeconds));
    const minutes = Math.floor(clamped / 60);
    const seconds = clamped % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  },
};
