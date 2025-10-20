import { type EnemyEntity, type Float, type Vec2, settings } from "../types";
import { vec2 } from "../math";

export class Enemy implements EnemyEntity {
	readonly type = "enemy" as const;
	pos: Vec2 = vec2();
	prev: Vec2 = vec2();
	size: Vec2 = vec2(settings.enemy.size, settings.enemy.size);
	alive = true;
	vel: Vec2 = vec2();

	constructor(x: Float, y: Float, speed: Float, dir: number) {
		this.pos.x = x;
		this.pos.y = y;
		this.prev.x = x;
		this.prev.y = y;
		this.vel.x = speed * dir;
		this.vel.y = 0;
	}

	update(dt: Float): void {
		this.prev.x = this.pos.x;
		this.prev.y = this.pos.y;

		this.pos.x += this.vel.x * dt;
		// Bounce off world edges
		const minX = settings.world.paddingHorizontal + this.size.x * 0.5;
		const maxX = settings.virtualWidth - settings.world.paddingHorizontal - this.size.x * 0.5;
		if (this.pos.x < minX) {
			this.pos.x = minX;
			this.vel.x = Math.abs(this.vel.x);
		}
		if (this.pos.x > maxX) {
			this.pos.x = maxX;
			this.vel.x = -Math.abs(this.vel.x);
		}
	}

	draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void {
		const ix = this.prev.x + (this.pos.x - this.prev.x) * alpha;
		const iy = this.prev.y + (this.pos.y - this.prev.y) * alpha;
		const sy = worldToScreenY(iy, cameraY);
		const half = this.size.x * 0.5;

		ctx.save();
		ctx.translate(Math.round(ix) + 0.5, Math.round(sy) + 0.5);
		ctx.fillStyle = settings.colors.enemy;
		ctx.beginPath();
		// Draw a triangle "ufo"
		ctx.moveTo(-half, half);
		ctx.lineTo(0, -half);
		ctx.lineTo(half, half);
		ctx.closePath();
		ctx.fill();

		// Eyes
		ctx.fillStyle = "#111820";
		ctx.fillRect(-6, -2, 4, 4);
		ctx.fillRect(2, -2, 4, 4);

		ctx.restore();
	}
}

function worldToScreenY(y: number, cameraY: number): number {
	return settings.virtualHeight - (y - cameraY);
}


