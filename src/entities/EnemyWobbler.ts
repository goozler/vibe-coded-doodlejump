import { type EnemyEntity, type Float, type Vec2, settings } from "../types";
import { vec2 } from "../math";

/**
 * A second enemy type that wobbles horizontally in a sine pattern at a fixed band.
 * It provides variety versus the straight-left/right bouncer.
 */
export class EnemyWobbler implements EnemyEntity {
  readonly type = "enemy" as const;
  pos: Vec2 = vec2();
  prev: Vec2 = vec2();
  size: Vec2 = vec2(settings.enemy.size, settings.enemy.size);
  alive = true;
  vel: Vec2 = vec2();

  private centerX: number;
  private amplitude: number;
  private freq: number;
  private t = 0;

  constructor(x: Float, y: Float, amplitude: Float, freq: Float) {
    this.centerX = x;
    this.amplitude = amplitude;
    this.freq = freq;
    this.pos.x = x;
    this.pos.y = y;
    this.prev.x = x;
    this.prev.y = y;
  }

  update(dt: Float): void {
    this.prev.x = this.pos.x;
    this.prev.y = this.pos.y;

    this.t += dt;
    this.pos.x = this.centerX + Math.sin(this.t * this.freq) * this.amplitude;

    // Keep inside horizontal bounds by clamping center if needed
    const minX =
      settings.world.paddingHorizontal + this.size.x * 0.5 + this.amplitude;
    const maxX =
      settings.virtualWidth -
      settings.world.paddingHorizontal -
      this.size.x * 0.5 -
      this.amplitude;
    this.centerX = Math.min(Math.max(this.centerX, minX), maxX);
  }

  draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void {
    const ix = this.prev.x + (this.pos.x - this.prev.x) * alpha;
    const iy = this.prev.y + (this.pos.y - this.prev.y) * alpha;
    const sy = worldToScreenY(iy, cameraY);
    const r = this.size.x * 0.5;

    ctx.save();
    ctx.translate(Math.round(ix) + 0.5, Math.round(sy) + 0.5);
    // Body: circle
    ctx.fillStyle = settings.colors.enemy;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Face: single eye and a small dot mouth
    ctx.fillStyle = "#111820";
    ctx.fillRect(-4, -4, 6, 6);
    ctx.fillRect(3, 2, 3, 3);
    ctx.restore();
  }
}

function worldToScreenY(y: number, cameraY: number): number {
  return settings.virtualHeight - (y - cameraY);
}

