import { settings } from "../types";

export interface HUDState {
	score: number;
	best: number;
	jetpackFuel: number; // seconds remaining 0..settings.jetpackFuelSeconds
	muted: boolean;
}

/** Heads-up display: score, best, fuel bar. */
export class HUD {
	draw(ctx: CanvasRenderingContext2D, state: HUDState): void {
		ctx.save();
		ctx.font = "14px system-ui, -apple-system, Segoe UI, Roboto, Arial";
		ctx.fillStyle = settings.colors.hudText;
		ctx.textAlign = "left";
		ctx.textBaseline = "top";
		const pad = 8;

		ctx.fillText(`Score: ${Math.floor(state.score)}  Best: ${Math.floor(state.best)}`, pad, pad);

		// Fuel bar (top-right)
		const fuelFrac = Math.max(0, Math.min(1, state.jetpackFuel / settings.jetpackFuelSeconds));
		const barW = 110;
		const barH = 10;
		const x = settings.virtualWidth - barW - pad;
		const y = pad;

		// Background
		ctx.fillStyle = settings.colors.hudBarBg;
		roundRect(ctx, x, y, barW, barH, 5);
		ctx.fill();

		// Foreground
		ctx.fillStyle = settings.colors.hudBar;
		roundRect(ctx, x, y, barW * fuelFrac, barH, 5);
		ctx.fill();

		ctx.restore();
	}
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


