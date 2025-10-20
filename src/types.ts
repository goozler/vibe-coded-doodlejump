export type Float = number;
export type Int = number;

export type GameState = "loading" | "title" | "playing" | "paused" | "gameover";

export type PlatformType = "static" | "moving" | "breakable" | "disappearing";
export type PowerUpType = "spring" | "jetpack";

export interface Vec2 {
  x: Float;
  y: Float;
}

export interface Rect {
  x: Float;
  y: Float;
  w: Float;
  h: Float;
}

export interface Entity {
  pos: Vec2;
  prev: Vec2;
  size: Vec2;
  alive: boolean;
  update(dt: Float): void;
  draw(ctx: CanvasRenderingContext2D, alpha: Float, cameraY: Float): void;
}

export interface EnemyEntity extends Entity {
  readonly type: "enemy";
  vel: Vec2;
}

export interface ProjectileEntity extends Entity {
  readonly type: "projectile";
  vel: Vec2;
}

export interface PlatformEntity extends Entity {
  readonly type: "platform";
  kind: PlatformType;
  velX: Float;
  broken: boolean;
  fadeT: Float; // 0..1 disappearing
  canCollide: boolean;
  markTouched(): void;
}

export interface PowerUpEntity {
  type: PowerUpType;
  pos: Vec2;
  prev: Vec2;
  size: Vec2;
  alive: boolean;
}

export interface DifficultyBand {
  startY: Float; // height inclusive
  endY: Float; // height exclusive
  platformGapMin: Float;
  platformGapMax: Float;
  movingChance: Float; // 0..1
  breakableChance: Float; // 0..1
  disappearChance: Float; // 0..1
  enemyChance: Float; // 0..1
  springChance: Float; // 0..1
  jetpackChance: Float; // 0..1
}

export interface ColorPalette {
  bg0: string;
  bg1: string;
  ground: string;
  player: string;
  playerAlt: string;
  platform: string;
  breakable: string;
  disappear: string;
  moving: string;
  enemy: string;
  proj: string;
  spring: string;
  jetpack: string;
  hudText: string;
  hudBar: string;
  hudBarBg: string;
  debug: string;
}

/**
 * Centralized settings for game constants.
 */
export const settings = {
  virtualWidth: 360,
  virtualHeight: 640,
  aspectWidth: 9,
  aspectHeight: 16,
  gravity: 1600,
  airFriction: 0.02,
  moveAcceleration: 2400,
  moveMaxSpeed: 260,
  moveFriction: 1400,
  jumpVelocity: 820,
  springMultiplier: 1.6,
  jetpackForce: 1400,
  jetpackFuelSeconds: 2.2,
  jetpackConsumePerSec: 1.0,
  // Invincibility behavior while jetpack is active and grace after it ends
  jetpackGraceSeconds: 0.3,
  projectileSpeed: 950,
  projectileCooldown: 0.25,
  player: {
    width: 32,
    height: 40,
  },
  platform: {
    widthMin: 60,
    widthMax: 120,
    height: 14,
    moveSpeed: 60,
    breakTime: 0.15,
    disappearTime: 0.9,
  },
  enemy: {
    size: 26,
    speedMin: 30,
    speedMax: 90,
  },
  world: {
    paddingHorizontal: 12,
  },
  camera: {
    lead: 0.35,
  },
  spawn: {
    initialPlatforms: 14,
    initialGap: 44,
  },
  score: {
    localStorageKey: "doodle-ts-best",
  },
  colors: {
    bg0: "#0b0f14",
    bg1: "#112031",
    ground: "#274060",
    player: "#7cff9e",
    playerAlt: "#37c6ff",
    platform: "#93e5ab",
    breakable: "#ffd166",
    disappear: "#cdb4db",
    moving: "#80ed99",
    enemy: "#ff6b6b",
    proj: "#ffe066",
    spring: "#6ae1ff",
    jetpack: "#e86af0",
    hudText: "#f0f4f8",
    hudBar: "#37c6ff",
    hudBarBg: "#1b1f26",
    debug: "#ffffff",
  } as ColorPalette,
  difficulty: [
    {
      startY: 0,
      endY: 500,
      platformGapMin: 40,
      platformGapMax: 70,
      movingChance: 0.08,
      breakableChance: 0.05,
      disappearChance: 0.03,
      enemyChance: 0.05,
      springChance: 0.12,
      jetpackChance: 0.02,
    },
    {
      startY: 500,
      endY: 1200,
      platformGapMin: 46,
      platformGapMax: 82,
      movingChance: 0.12,
      breakableChance: 0.08,
      disappearChance: 0.05,
      enemyChance: 0.1,
      springChance: 0.1,
      jetpackChance: 0.03,
    },
    {
      startY: 1200,
      endY: 2500,
      platformGapMin: 52,
      platformGapMax: 94,
      movingChance: 0.18,
      breakableChance: 0.13,
      disappearChance: 0.08,
      enemyChance: 0.14,
      springChance: 0.08,
      jetpackChance: 0.04,
    },
    {
      startY: 2500,
      endY: 999999,
      platformGapMin: 60,
      platformGapMax: 110,
      movingChance: 0.22,
      breakableChance: 0.18,
      disappearChance: 0.12,
      enemyChance: 0.2,
      springChance: 0.06,
      jetpackChance: 0.05,
    },
  ] as DifficultyBand[],
} as const;
