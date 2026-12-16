import * as THREE from 'three';

/** Keyboard + mouse-drag input manager (PC). */
export class Input {
  private readonly keys = new Set<string>();
  private jumpQueued = false;
  private boostQueued = false;
  private respawnQueued = false;
  private camQueued = false;

  dragging = false;
  dragDeltaX = 0;
  dragDeltaY = 0;

  private lastX = 0;
  private lastY = 0;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.dragDeltaX += e.clientX - this.lastX;
      this.dragDeltaY += e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (!this.keys.has(code)) {
      if (code === 'Space') this.jumpQueued = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.boostQueued = true;
      if (code === 'KeyR') this.respawnQueued = true;
      if (code === 'KeyC') this.camQueued = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.dragging = false;
  };

  axes(): { forward: number; right: number } {
    const f = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const r = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    return { forward: f, right: r };
  }

  consumeJump() {
    const v = this.jumpQueued;
    this.jumpQueued = false;
    return v;
  }

  consumeBoost() {
    const v = this.boostQueued;
    this.boostQueued = false;
    return v;
  }

  consumeRespawn() {
    const v = this.respawnQueued;
    this.respawnQueued = false;
    return v;
  }

  consumeCamToggle() {
    const v = this.camQueued;
    this.camQueued = false;
    return v;
  }

  consumeDrag(): { dx: number; dy: number } {
    const dx = this.dragDeltaX;
    const dy = this.dragDeltaY;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    return { dx, dy };
  }
}

export function zeroVec() {
  return new THREE.Vector3();
}
