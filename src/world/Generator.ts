import { randRange, randSign } from "../math";
import { Platform } from "../entities/Platform";
import { Enemy } from "../entities/Enemy";
import { EnemyWobbler } from "../entities/EnemyWobbler";
import type {
  DifficultyBand,
  Float,
  PlatformEntity,
  PowerUpEntity,
} from "../types";
import { settings } from "../types";

export class Generator {
  private rng: () => number;
  private highestGeneratedY: number = 0;

  constructor(rng: () => number) {
    this.rng = rng;
  }

  reset(startY: Float): void {
    this.highestGeneratedY = Math.max(0, startY);
  }

  private chooseBand(y: number): DifficultyBand {
    const bands = settings.difficulty;
    for (let i = 0; i < bands.length; i++) {
      const b = bands[i];
      if (y >= b.startY && y < b.endY) return b;
    }
    return bands[bands.length - 1];
  }

  /**
   * Ensure world is generated up to targetY.
   * Returns newly created platforms, enemies, power-ups.
   */
  ensure(targetY: Float): {
    platforms: PlatformEntity[];
    enemies: Enemy[];
    powerups: PowerUpEntity[];
  } {
    const createdPlatforms: PlatformEntity[] = [];
    const createdEnemies: Enemy[] = [];
    const createdPowerups: PowerUpEntity[] = [];

    while (this.highestGeneratedY < targetY) {
      const band = this.chooseBand(this.highestGeneratedY);
      const gap = randRange(this.rng, band.platformGapMin, band.platformGapMax);
      this.highestGeneratedY += gap;

      const width = randRange(
        this.rng,
        settings.platform.widthMin,
        settings.platform.widthMax
      );
      const x = randRange(
        this.rng,
        settings.world.paddingHorizontal + width * 0.5,
        settings.virtualWidth - settings.world.paddingHorizontal - width * 0.5
      );

      const r = this.rng();
      let kind: "static" | "moving" | "breakable" | "disappearing" = "static";
      if (r < band.disappearChance) kind = "disappearing";
      else if (r < band.disappearChance + band.breakableChance)
        kind = "breakable";
      else if (
        r <
        band.disappearChance + band.breakableChance + band.movingChance
      )
        kind = "moving";

      const plat = new Platform(kind, x, this.highestGeneratedY, width);
      if (kind === "moving") {
        // Deterministic horizontal speed/direction
        plat.velX = (this.rng() < 0.5 ? -1 : 1) * settings.platform.moveSpeed;
      }
      createdPlatforms.push(plat);

      // Chance to spawn enemy above this platform
      if (this.rng() < band.enemyChance) {
        const eY = this.highestGeneratedY + randRange(this.rng, 28, 42);
        if (this.rng() < 0.5) {
          const speed = randRange(
            this.rng,
            settings.enemy.speedMin,
            settings.enemy.speedMax
          );
          const dir = randSign(this.rng);
          createdEnemies.push(new Enemy(x, eY, speed, dir));
        } else {
          const amp = randRange(this.rng, 20, 60);
          const freq = randRange(this.rng, 1.2, 2.2);
          createdEnemies.push(new EnemyWobbler(x, eY, amp, freq));
        }
      }

      // Chance to spawn powerups; prefer spring more often
      const px = x;
      const py = this.highestGeneratedY + settings.platform.height * 0.5 + 10;
      if (this.rng() < band.jetpackChance) {
        createdPowerups.push({
          type: "jetpack",
          pos: { x: px, y: py },
          prev: { x: px, y: py },
          size: { x: 18, y: 24 },
          alive: true,
        });
      } else if (this.rng() < band.springChance) {
        createdPowerups.push({
          type: "spring",
          pos: { x: px, y: py },
          prev: { x: px, y: py },
          size: { x: 18, y: 10 },
          alive: true,
        });
      }
    }

    return {
      platforms: createdPlatforms,
      enemies: createdEnemies,
      powerups: createdPowerups,
    };
  }
}
