import {
  type Float,
  type ProjectileEntity,
  type Vec2,
  settings,
} from "../types";
import { vec2 } from "../math";

export class Projectile implements ProjectileEntity {
  readonly type = "projectile" as const;
  pos: Vec2 = vec2();
  prev: Vec2 = vec2();
  size: Vec2 = vec2(4, 14);
  alive = true;
  vel: Vec2 = vec2(0, settings.projectileSpeed);

  constructor(x: Float, y: Float) {
    this.pos.x = x;
    this.pos.y = y;
    this.prev.x = x;
    this.prev.y = y;
  }

  update(dt: Float): void {
    this.prev.x = this.pos.x;
    this.prev.y = this.pos.y;
    this.pos.y += this.vel.y * dt;
    if (this.pos.y - 10 > 99999) this.alive = false;
  }

  draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void {
    const y = this.prev.y + (this.pos.y - this.prev.y) * alpha;
    const x = this.prev.x + (this.pos.x - this.prev.x) * alpha;
    const sy = worldToScreenY(y, cameraY);
    ctx.fillStyle = settings.colors.proj;
    ctx.fillRect(
      Math.round(x - this.size.x * 0.5) + 0.5,
      Math.round(sy - this.size.y * 0.5) + 0.5,
      this.size.x,
      this.size.y
    );
  }
}

function worldToScreenY(y: number, cameraY: number): number {
  return settings.virtualHeight - (y - cameraY);
}
