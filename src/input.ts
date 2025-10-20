import type { Float } from "./types";

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  firePressed: boolean;
  pausePressed: boolean;
  mutePressed: boolean;
  debugPressed: boolean;
  tiltX: Float; // -1..1
}

/**
 * Handles keyboard, touch, and device tilt.
 */
export class Input {
  private left = false;
  private right = false;
  private fire = false;
  private fireLatch = false;
  private pause = false;
  private pauseLatch = false;
  private mute = false;
  private muteLatch = false;
  private debug = false;
  private debugLatch = false;
  private tiltX: number = 0;

  private touchLeft = false;
  private touchRight = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onTouchStart = this.onTouchStart.bind(this);
    this.onTouchMove = this.onTouchMove.bind(this);
    this.onTouchEnd = this.onTouchEnd.bind(this);
    this.onDeviceOrientation = this.onDeviceOrientation.bind(this);
  }

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("touchstart", this.onTouchStart, {
      passive: true,
    });
    this.canvas.addEventListener("touchmove", this.onTouchMove, {
      passive: true,
    });
    this.canvas.addEventListener("touchend", this.onTouchEnd, {
      passive: true,
    });
    window.addEventListener("deviceorientation", this.onDeviceOrientation);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("touchstart", this.onTouchStart);
    this.canvas.removeEventListener("touchmove", this.onTouchMove);
    this.canvas.removeEventListener("touchend", this.onTouchEnd);
    window.removeEventListener("deviceorientation", this.onDeviceOrientation);
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.repeat) return;
    switch (e.key) {
      case "ArrowLeft":
      case "a":
      case "A":
        this.left = true;
        break;
      case "ArrowRight":
      case "d":
      case "D":
        this.right = true;
        break;
      case " ":
        this.fire = true;
        break;
      case "p":
      case "P":
        this.pause = true;
        break;
      case "m":
      case "M":
        this.mute = true;
        break;
      case "d":
      case "D":
        this.debug = true;
        break;
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    switch (e.key) {
      case "ArrowLeft":
      case "a":
      case "A":
        this.left = false;
        break;
      case "ArrowRight":
      case "d":
      case "D":
        this.right = false;
        break;
      case " ":
        this.fire = false;
        break;
      case "p":
      case "P":
        this.pause = false;
        break;
      case "m":
      case "M":
        this.mute = false;
        break;
      case "d":
      case "D":
        this.debug = false;
        break;
    }
  }

  private onTouchStart(e: TouchEvent) {
    if (e.touches.length === 0) return;
    this.updateTouch(e);
  }

  private onTouchMove(e: TouchEvent) {
    this.updateTouch(e);
  }

  private onTouchEnd(_: TouchEvent) {
    this.touchLeft = false;
    this.touchRight = false;
  }

  private updateTouch(e: TouchEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.touchLeft = false;
    this.touchRight = false;
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      const x = t.clientX - rect.left;
      if (x < rect.width * 0.5) this.touchLeft = true;
      else this.touchRight = true;
    }
  }

  private onDeviceOrientation(e: DeviceOrientationEvent) {
    // gamma: left-right tilt, -90..90
    if (typeof e.gamma === "number") {
      const normalized = Math.max(-1, Math.min(1, e.gamma / 30));
      this.tiltX = normalized;
    }
  }

  tick(): InputSnapshot {
    const left = this.left || this.touchLeft || this.tiltX < -0.15;
    const right = this.right || this.touchRight || this.tiltX > 0.15;

    const firePressed = this.fire && !this.fireLatch;
    this.fireLatch = this.fire;

    const pausePressed = this.pause && !this.pauseLatch;
    this.pauseLatch = this.pause;

    const mutePressed = this.mute && !this.muteLatch;
    this.muteLatch = this.mute;

    const debugPressed = this.debug && !this.debugLatch;
    this.debugLatch = this.debug;

    return {
      left,
      right,
      firePressed,
      pausePressed,
      mutePressed,
      debugPressed,
      tiltX: this.tiltX,
    };
  }
}
