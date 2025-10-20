import { type Float, type PlatformEntity, type PlatformType, type Vec2, settings } from "../types";
import { clamp, vec2 } from "../math";

export class Platform implements PlatformEntity {
	readonly type = "platform" as const;
	kind: PlatformType;
	pos: Vec2 = vec2();
	prev: Vec2 = vec2();
	size: Vec2 = vec2(100, settings.platform.height);
	alive = true;
	velX: Float = 0;
	broken = false;
	fadeT = 0;
	canCollide = true;

	constructor(kind: PlatformType, x: Float, y: Float, width: Float) {
		this.kind = kind;
		this.size.x = width;
		this.pos.x = x;
		this.pos.y = y;
		this.prev.x = x;
		this.prev.y = y;

		if (kind === "moving") {
			// Moving platforms will be assigned velocity later by generator for determinism.
		}
	}

	update(dt: Float): void {
		this.prev.x = this.pos.x;
		this.prev.y = this.pos.y;

		if (this.kind === "moving") {
			this.pos.x += this.velX * dt;
			const minX = settings.world.paddingHorizontal + this.size.x * 0.5;
			const maxX = settings.virtualWidth - settings.world.paddingHorizontal - this.size.x * 0.5;
			if (this.pos.x < minX) {
				this.pos.x = minX;
				this.velX = Math.abs(this.velX);
			} else if (this.pos.x > maxX) {
				this.pos.x = maxX;
				this.velX = -Math.abs(this.velX);
			}
		}

		if (this.kind === "breakable" && this.broken) {
			// Quick disappear after breaking
			this.fadeT = clamp(this.fadeT + dt / settings.platform.breakTime, 0, 1);
			if (this.fadeT >= 1) {
				this.alive = false;
				this.canCollide = false;
			}
		}

		if (this.kind === "disappearing" && this.fadeT > 0) {
			this.fadeT = clamp(this.fadeT + dt / settings.platform.disappearTime, 0, 1);
			if (this.fadeT >= 1) {
				this.alive = false;
				this.canCollide = false;
			}
		}
	}

	markTouched(): void {
		if (this.kind === "breakable") {
			this.broken = true;
			this.canCollide = false;
		} else if (this.kind === "disappearing") {
			if (this.fadeT === 0) this.fadeT = 0.01; // start fading
		}
	}

	draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void {
		const ix = this.prev.x + (this.pos.x - this.prev.x) * alpha;
		const iy = this.prev.y + (this.pos.y - this.prev.y) * alpha;
		const sy = worldToScreenY(iy, cameraY);
		let col = settings.colors.platform;
		if (this.kind === "moving") col = settings.colors.moving;
		else if (this.kind === "breakable") col = settings.colors.breakable;
		else if (this.kind === "disappearing") col = settings.colors.disappear;

		const fade = this.kind === "breakable" || this.kind === "disappearing" ? (1 - this.fadeT) : 1;
		ctx.globalAlpha = fade;
		ctx.fillStyle = col;
		const halfW = this.size.x * 0.5;
		const h = this.size.y;

		roundRect(ctx, Math.round(ix - halfW) + 0.5, Math.round(sy - h * 0.5) + 0.5, this.size.x, h, 6);
		ctx.fill();
		ctx.globalAlpha = 1;
	}
}

function worldToScreenY(y: number, cameraY: number): number {
	return settings.virtualHeight - (y - cameraY);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	const rr = Math.min(r, w * 0.5, h * 0.5);
	ctx.beginPath();
	ctx.moveTo(x + rr, y);
	ctx.arcTo(x + w, y, x + w, y + h, rr);
	ctx.arcTo(x + w, y + h, x, y + h, rr);
	ctx.arcTo(x, y + h, x, y, rr);
	ctx.arcTo(x, y, x + w, y, rr);
	ctx.closePath();
}


