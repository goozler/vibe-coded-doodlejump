import { type Float, type Vec2, settings } from "../types";
import { clamp, vec2 } from "../math";

export class Player {
  pos: Vec2 = vec2();
  prev: Vec2 = vec2();
  size: Vec2 = vec2(settings.player.width, settings.player.height);
  vel: Vec2 = vec2();
  alive = true;

  jetpackFuel: Float = 0; // 0..1 seconds left scaled
  isOnJetpack = false;

  shotCooldown = 0;
  // Invincibility flag represented as a timer > 0
  invincibleTimer = 0;
  // Remains invincible after jetpack ends while velocity is still upward
  private postJetpackShield = false;

  constructor(x: Float, y: Float) {
    this.pos.x = x;
    this.pos.y = y;
    this.prev.x = x;
    this.prev.y = y;
    this.vel.x = 0;
    this.vel.y = 0;
  }

  update(dt: Float, moveLeft: boolean, moveRight: boolean): void {
    this.prev.x = this.pos.x;
    this.prev.y = this.pos.y;

    const accel = settings.moveAcceleration;

    let ax = 0;
    if (moveLeft) ax -= accel;
    if (moveRight) ax += accel;

    // Friction
    const friction = settings.moveFriction;
    if (ax === 0) {
      if (this.vel.x > 0) {
        this.vel.x = Math.max(0, this.vel.x - friction * dt);
      } else if (this.vel.x < 0) {
        this.vel.x = Math.min(0, this.vel.x + friction * dt);
      }
    } else {
      this.vel.x += ax * dt;
      this.vel.x = clamp(
        this.vel.x,
        -settings.moveMaxSpeed,
        settings.moveMaxSpeed
      );
    }

    // Gravity or jetpack thrust
    if (this.isOnJetpack && this.jetpackFuel > 0) {
      this.vel.y += settings.jetpackForce * dt;
      this.jetpackFuel = Math.max(
        0,
        this.jetpackFuel - settings.jetpackConsumePerSec * dt
      );
      if (this.jetpackFuel <= 0) {
        this.isOnJetpack = false;
      }
    } else {
      this.vel.y -= settings.gravity * dt * (1 - settings.airFriction);
      this.isOnJetpack = false;
    }

    // Invincibility logic: active during jetpack and until we start falling
    if (this.isOnJetpack) {
      this.invincibleTimer = 1; // any positive value to indicate active
      this.postJetpackShield = true;
    } else if (this.postJetpackShield) {
      if (this.vel.y > 0) {
        this.invincibleTimer = 1; // still going up -> still invincible
      } else {
        // started falling -> shield ends immediately
        this.invincibleTimer = 0;
        this.postJetpackShield = false;
      }
    } else {
      this.invincibleTimer = 0;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    // Wrap horizontally
    const halfW = this.size.x * 0.5;
    if (this.pos.x < -halfW) this.pos.x = settings.virtualWidth + halfW;
    if (this.pos.x > settings.virtualWidth + halfW) this.pos.x = -halfW;

    if (this.shotCooldown > 0)
      this.shotCooldown = Math.max(0, this.shotCooldown - dt);
  }

  bounce(multiplier = 1): void {
    this.vel.y = settings.jumpVelocity * multiplier;
  }

  pickSpring(): void {
    this.bounce(settings.springMultiplier);
  }

  pickJetpack(): void {
    this.isOnJetpack = true;
    this.jetpackFuel = settings.jetpackFuelSeconds;
    // Upward nudge
    if (this.vel.y < settings.jumpVelocity * 0.8)
      this.vel.y = settings.jumpVelocity * 0.8;
    // Activate invincibility immediately; will persist while ascending even after fuel ends
    this.invincibleTimer = 1;
    this.postJetpackShield = true;
  }

  canShoot(): boolean {
    return this.shotCooldown <= 0;
  }

  shotFired(): void {
    this.shotCooldown = settings.projectileCooldown;
  }

  draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void {
    const ix = this.prev.x + (this.pos.x - this.prev.x) * alpha;
    const iy = this.prev.y + (this.pos.y - this.prev.y) * alpha;
    const sy = worldToScreenY(iy, cameraY);

    const w = this.size.x;
    const h = this.size.y;

    // Body
    ctx.save();
    ctx.translate(Math.round(ix) + 0.5, Math.round(sy) + 0.5);
    ctx.fillStyle = this.isOnJetpack
      ? settings.colors.playerAlt
      : settings.colors.player;
    roundRect(ctx, -w * 0.5, -h * 0.5, w, h, 10);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#09121a";
    const eyeOffset = this.vel.x >= 0 ? 6 : -10;
    ctx.fillRect(-8 + eyeOffset, -8, 6, 6);
    ctx.fillRect(2 + eyeOffset, -8, 6, 6);

    // Mouth
    ctx.fillStyle = "#0b0f14";
    roundRect(ctx, -6, 6, 12, 6, 3);
    ctx.fill();

    // Legs
    ctx.fillStyle = this.isOnJetpack
      ? settings.colors.playerAlt
      : settings.colors.player;
    ctx.fillRect(-w * 0.25, h * 0.5 - 2, 8, 10);
    ctx.fillRect(w * 0.15, h * 0.5 - 2, 8, 10);

    // Jetpack flame and invincibility aura
    if (this.isOnJetpack && this.jetpackFuel > 0) {
      ctx.fillStyle = "#ffb703";
      ctx.fillRect(-4, h * 0.5, 8, 12);
      ctx.fillStyle = "#fb8500";
      ctx.fillRect(-3, h * 0.5 + 10, 6, 10);
    }
    if (this.invincibleTimer > 0) {
      ctx.strokeStyle = "#ffffff88";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function worldToScreenY(y: number, cameraY: number): number {
  return settings.virtualHeight - (y - cameraY);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
