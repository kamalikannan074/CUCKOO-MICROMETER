'use strict';

/**
 * Centralized Keyboard, Mouse/Pointer, and Interactive Object Selection manager.
 * Prevents accidental repeated inputs via repeat filtering, edge-trigger consumption,
 * and per-action cooldowns.
 */
const InputManager = {
  keysHeld: Object.create(null),
  keysJustPressed: Object.create(null),
  actionTimestamps: Object.create(null),

  pointer: {
    x: 0,
    y: 0,
    down: false,
    justPressed: false,
    justReleased: false,
    wheelDelta: 0,
  },

  /**
   * Interactive workbench/attic objects available for selection during gameplay.
   */
  interactables: [
    {
      id: 'escapement',
      label: 'Escapement Wheel',
      x: 112,
      y: 332,
      width: 114,
      height: 50,
    },
    {
      id: 'micrometer',
      label: 'Micrometer Anvil',
      x: 410,
      y: 256,
      width: 140,
      height: 50,
    },
    {
      id: 'cuckoo_door',
      label: 'Cuckoo Chime Door',
      x: 734,
      y: 332,
      width: 114,
      height: 50,
    },
  ],

  hoveredId: null,
  selectedId: 'micrometer',

  /**
   * Attach keyboard, pointer, and window blur listeners.
   */
  init(canvas, logicalWidth, logicalHeight, onAction) {
    const toLogicalPoint = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: GameUtils.clamp(((clientX - rect.left) / rect.width) * logicalWidth, 0, logicalWidth),
        y: GameUtils.clamp(((clientY - rect.top) / rect.height) * logicalHeight, 0, logicalHeight),
      };
    };

    window.addEventListener('keydown', (event) => {
      // Prevent browser scrolling on game control keys
      if (
        event.code === 'Space' ||
        event.code === 'ArrowUp' ||
        event.code === 'ArrowDown' ||
        event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight'
      ) {
        event.preventDefault();
      }

      // Prevent accidental repeated inputs from OS key auto-repeat
      if (event.repeat) return;

      if (!this.keysHeld[event.code]) {
        this.keysJustPressed[event.code] = true;
      }
      this.keysHeld[event.code] = true;

      if (typeof onAction === 'function') {
        onAction(event.code);
      }
    });

    window.addEventListener('keyup', (event) => {
      this.keysHeld[event.code] = false;
    });

    // Clear held keys if window loses focus so inputs never get stuck
    window.addEventListener('blur', () => {
      for (const code of Object.keys(this.keysHeld)) {
        this.keysHeld[code] = false;
      }
      this.pointer.down = false;
    });

    canvas.addEventListener('pointermove', (event) => {
      const pt = toLogicalPoint(event.clientX, event.clientY);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      this.updateHover(canvas);
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const pt = toLogicalPoint(event.clientX, event.clientY);
      this.pointer.x = pt.x;
      this.pointer.y = pt.y;
      if (!this.pointer.down) {
        this.pointer.justPressed = true;
      }
      this.pointer.down = true;
      this.updateHover(canvas);
    });

    window.addEventListener('pointerup', (event) => {
      if (event.button !== 0) return;
      if (this.pointer.down) {
        this.pointer.justReleased = true;
      }
      this.pointer.down = false;
    });

    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.pointer.wheelDelta += Math.sign(event.deltaY);
      },
      { passive: false }
    );
  },

  /**
   * Check whether a named action can fire given a minimum cooldown (ms).
   */
  canTriggerAction(actionName, cooldownMs = 180) {
    const now = performance.now();
    const last = this.actionTimestamps[actionName] || 0;
    if (now - last < cooldownMs) {
      return false;
    }
    this.actionTimestamps[actionName] = now;
    return true;
  },

  /**
   * Consume a one-shot key press so it only fires once per physical press.
   */
  consumeKeyPress(code) {
    if (this.keysJustPressed[code]) {
      this.keysJustPressed[code] = false;
      return true;
    }
    return false;
  },

  /**
   * Check if a key is currently held down.
   */
  isKeyHeld(code) {
    return Boolean(this.keysHeld[code]);
  },

  /**
   * Update which interactive object is currently hovered by the pointer.
   */
  updateHover(canvas) {
    let foundId = null;
    for (const item of this.interactables) {
      if (GameUtils.pointInRect(this.pointer.x, this.pointer.y, item)) {
        foundId = item.id;
        break;
      }
    }
    this.hoveredId = foundId;
    if (canvas) {
      canvas.style.cursor = foundId ? 'pointer' : 'default';
    }
  },

  /**
   * Handle mouse click selection or keyboard cycling of interactive objects.
   */
  processSelection() {
    if (this.pointer.justPressed) {
      this.pointer.justPressed = false;
      if (this.hoveredId && this.canTriggerAction('selectObject', 120)) {
        this.selectedId = this.hoveredId;
        return this.selectedId;
      }
    }

    if (this.consumeKeyPress('Tab') && this.canTriggerAction('cycleObject', 120)) {
      const idx = this.interactables.findIndex((o) => o.id === this.selectedId);
      const nextIdx = (idx + 1) % this.interactables.length;
      this.selectedId = this.interactables[nextIdx].id;
      return this.selectedId;
    }

    return null;
  },

  /**
   * Clear per-frame edge flags at the end of an update tick.
   */
  endFrame() {
    for (const code of Object.keys(this.keysJustPressed)) {
      this.keysJustPressed[code] = false;
    }
    this.pointer.justPressed = false;
    this.pointer.justReleased = false;
    this.pointer.wheelDelta = 0;
  },
};
