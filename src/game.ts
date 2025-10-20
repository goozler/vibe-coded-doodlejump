import { AudioSystem } from "./audio";
import { Input } from "./input";
import { aabbOverlap, clamp, lerp, mulberry32, vec2, randRange } from "./math";
import { Platform } from "./entities/Platform";
import { Projectile } from "./entities/Projectile";
import { Player } from "./entities/Player";
import { Generator } from "./world/Generator";
import { HUD } from "./ui/HUD";
import { Menu } from "./ui/Menu";
import type {
  EnemyEntity,
  Float,
  GameState,
  PlatformEntity,
  PowerUpEntity,
  ProjectileEntity,
} from "./types";
import { settings } from "./types";

interface DebugInfo {
  fps: number;
  ms: number;
  entities: number;
  platforms: number;
  enemies: number;
  projectiles: number;
  seed: number;
  cameraY: number;
  playerY: number;
  playerVy: number;
}

export class Game {
  private ctx: CanvasRenderingContext2D;
  private input: Input;
  private audio = new AudioSystem();
  private hud = new HUD();
  private menu: Menu;

  private rng: () => number;
  private rngSeed: number;

  private state: GameState = "loading";
  private timeScale = 1;

  private accumulator = 0;
  private readonly dt = 1 / 120; // fixed-step for physics
  private lastTs = 0;

  private canvasSizeCss = vec2(settings.virtualWidth, settings.virtualHeight);
  private dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));

  private player = new Player(settings.virtualWidth * 0.5, 60);

  private platforms: PlatformEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private powerups: PowerUpEntity[] = [];

  private generator: Generator;

  private cameraY = 0;
  private maxHeight = 0;
  private score = 0;
  private best = 0;

  private debug = false;
  private dbgInfo: DebugInfo = {
    fps: 0,
    ms: 0,
    entities: 0,
    platforms: 0,
    enemies: 0,
    projectiles: 0,
    seed: 0,
    cameraY: 0,
    playerY: 0,
    playerVy: 0,
  };

  constructor(private canvas: HTMLCanvasElement, seed: number) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;

    this.rngSeed = seed;
    this.rng = mulberry32(seed);
    this.generator = new Generator(this.rng);

    this.input = new Input(canvas);
    this.input.attach();

    this.menu = new Menu({
      onPlay: () => this.startGame(),
      onResume: () => this.resumeGame(),
      onRestart: () => this.restartGame(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => this.toggleMute(),
    });

    this.best = this.loadBest();
    this.menu.updateButtonsMuted(this.audio.muted);
    this.menu.setState("title");

    this.setupEvents();
    this.resize();
    this.initWorld();
    this.state = "title";
    this.lastTs = performance.now();
    requestAnimationFrame(this.frame);
  }

  private resize() {
    // Recompute canvas layout immediately for initial frame and on window resize.
    // Actual backing store dimensions are handled in ensureCanvas per-frame.
    // Here we only trigger a reflow by calling ensureCanvas once.
    this.ensureCanvas();
  }

  private setupEvents() {
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => this.resize());
  }

  private loadBest(): number {
    const key = settings.score.localStorageKey;
    const raw = localStorage.getItem(key);
    return raw ? Number(raw) || 0 : 0;
  }

  private saveBest() {
    const key = settings.score.localStorageKey;
    localStorage.setItem(key, String(this.best));
  }

  private resetEntities() {
    this.platforms.length = 0;
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.powerups.length = 0;
  }

  private initWorld() {
    this.resetEntities();
    this.cameraY = 0;
    this.maxHeight = 0;
    this.score = 0;

    // We'll reset generator after we seed the initial stack to avoid duplicates

    // Create a safe starting platform near the bottom center
    const startPlatformY = 40;
    const startPlatformWidth = Math.max(
      settings.platform.widthMax,
      settings.platform.widthMin
    );
    this.platforms.push(
      new Platform(
        "static",
        settings.virtualWidth * 0.5,
        startPlatformY,
        startPlatformWidth
      )
    );

    // Reset and place player above the starting platform so they land immediately
    this.player.pos.x = settings.virtualWidth * 0.5;
    this.player.pos.y =
      startPlatformY +
      settings.platform.height * 0.5 +
      settings.player.height * 0.5 +
      20; // start with feet above platform top
    this.player.prev.x = this.player.pos.x;
    this.player.prev.y = this.player.pos.y;
    this.player.vel.x = 0;
    this.player.vel.y = 0;
    this.player.alive = true;
    this.player.isOnJetpack = false;
    this.player.jetpackFuel = 0;

    // Seed a vertical stack of initial platforms above (randomized position/width)
    let y = startPlatformY;
    for (let i = 0; i < settings.spawn.initialPlatforms; i++) {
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
      y += settings.spawn.initialGap;
      this.platforms.push(new Platform("static", x, y, width));
    }
    // Start generator from the last seeded Y so it doesn't duplicate starter platforms
    this.generator.reset(y);
    this.generator.ensure(this.cameraY + settings.virtualHeight * 8);
  }

  private async startGame() {
    await this.audio.resume();
    this.state = "playing";
    this.menu.setState("playing");
  }

  private resumeGame() {
    this.state = "playing";
    this.menu.setState("playing");
  }

  private restartGame() {
    this.initWorld();
    this.state = "playing";
    this.menu.setState("playing");
  }

  private togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.menu.setState("paused");
    } else if (this.state === "paused") {
      this.resumeGame();
    }
  }

  private toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.menu.updateButtonsMuted(this.audio.muted);
  }

  private frame = (ts: number) => {
    const elapsed = Math.min(0.1, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.accumulator += elapsed * this.timeScale;

    // Input polling for edge presses even while paused/title to handle toggles
    const snap = this.input.tick();
    if (snap.mutePressed) this.toggleMute();
    if (snap.debugPressed) this.debug = !this.debug;
    if (snap.pausePressed) this.togglePause();

    if (this.state === "playing") {
      const stepStart = performance.now();
      while (this.accumulator >= this.dt) {
        this.update(this.dt, snap);
        this.accumulator -= this.dt;
      }
      const stepEnd = performance.now();
      const ms = stepEnd - stepStart;
      this.dbgInfo.ms = lerp(this.dbgInfo.ms, ms, 0.1);
      this.dbgInfo.fps = lerp(this.dbgInfo.fps, 1 / elapsed, 0.1);
    } else {
      // Drain accumulator to avoid big catch-up
      this.accumulator = 0;
    }

    const alpha = clamp(this.accumulator / this.dt, 0, 1);
    this.render(alpha);

    requestAnimationFrame(this.frame);
  };

  private update(dt: Float, snap: ReturnType<Input["tick"]>) {
    // Update player
    this.player.update(dt, snap.left, snap.right);

    // Shooting
    if (snap.firePressed && this.player.canShoot()) {
      this.player.shotFired();
      this.audio.shoot();
      this.projectiles.push(
        new Projectile(
          this.player.pos.x,
          this.player.pos.y + this.player.size.y * 0.5
        )
      );
    }

    // Generate more world well above current camera to keep endless
    const targetGenY = this.cameraY + settings.virtualHeight * 6;
    const created = this.generator.ensure(targetGenY);
    if (created.platforms.length) this.platforms.push(...created.platforms);
    if (created.enemies.length) this.enemies.push(...created.enemies);
    if (created.powerups.length) this.powerups.push(...created.powerups);

    // Safety net: ensure we always have platforms up to a generous headroom.
    // This supplements the generator rather than replacing it and avoids duplicates
    // by looking at the current highest platform.
    {
      let topY = -Infinity;
      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        if (p.pos.y > topY) topY = p.pos.y;
      }
      if (!Number.isFinite(topY)) topY = this.player.pos.y;
      const desiredTop = this.cameraY + settings.virtualHeight * 6;
      while (topY < desiredTop) {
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
        const gap = randRange(this.rng, 44, 90);
        topY += gap;
        this.platforms.push(new Platform("static", x, topY, width));
      }
    }

    // Update platforms
    for (let i = 0; i < this.platforms.length; i++) {
      this.platforms[i].update(dt);
    }

    // Update enemies
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].update(dt);
    }

    // Update projectiles
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].update(dt);
    }

    // Collisions: player-projectile with enemies
    for (let p = 0; p < this.projectiles.length; p++) {
      const proj = this.projectiles[p];
      if (!proj.alive) continue;
      for (let e = 0; e < this.enemies.length; e++) {
        const enemy = this.enemies[e];
        if (!enemy.alive) continue;
        if (
          aabbOverlap(
            proj.pos.x - proj.size.x * 0.5,
            proj.pos.y - proj.size.y * 0.5,
            proj.size.x,
            proj.size.y,
            enemy.pos.x - enemy.size.x * 0.5,
            enemy.pos.y - enemy.size.y * 0.5,
            enemy.size.x,
            enemy.size.y
          )
        ) {
          enemy.alive = false;
          proj.alive = false;
          this.audio.hitEnemy();
          break;
        }
      }
    }

    // Collisions: player with powerups
    for (let i = 0; i < this.powerups.length; i++) {
      const pu = this.powerups[i];
      if (!pu.alive) continue;
      if (
        aabbOverlap(
          this.player.pos.x - this.player.size.x * 0.5,
          this.player.pos.y - this.player.size.y * 0.5,
          this.player.size.x,
          this.player.size.y,
          pu.pos.x - pu.size.x * 0.5,
          pu.pos.y - pu.size.y * 0.5,
          pu.size.x,
          pu.size.y
        )
      ) {
        if (pu.type === "spring") {
          this.player.pickSpring();
        } else {
          this.player.pickJetpack();
        }
        pu.alive = false;
        this.audio.powerup();
      }
    }

    // Collisions: player feet with platforms (top-only). Only when moving downwards
    if (this.player.vel.y <= 0) {
      const feetPrev = this.player.prev.y - this.player.size.y * 0.5;
      const feetNow = this.player.pos.y - this.player.size.y * 0.5;
      const visibleBottom = this.cameraY + 8; // small gap above bottom edge
      for (let i = 0; i < this.platforms.length; i++) {
        const pl = this.platforms[i];
        if (!pl.alive || !pl.canCollide) continue;

        const left = pl.pos.x - pl.size.x * 0.5;
        const right = pl.pos.x + pl.size.x * 0.5;
        const top = pl.pos.y + pl.size.y * 0.5;

        // Ignore platforms that are below the bottom of the viewport
        if (top < visibleBottom) continue;

        const pxLeft = this.player.pos.x - this.player.size.x * 0.35;
        const pxRight = this.player.pos.x + this.player.size.x * 0.35;

        // Check horizontal overlap
        if (pxRight < left || pxLeft > right) continue;

        // Check if feet crossed the platform top between frames
        if (feetPrev >= top && feetNow <= top) {
          // Landed
          this.player.pos.y = top + this.player.size.y * 0.5;
          this.player.prev.y = this.player.pos.y;
          this.player.bounce(1);
          this.audio.jump();
          pl.markTouched();
          break;
        }
      }
    }

    // Collisions: player with enemies (stomp to kill) — ignore if invincible
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;

      const playerTopPrev = this.player.prev.y + this.player.size.y * 0.5;
      const playerBottomPrev = this.player.prev.y - this.player.size.y * 0.5;
      const playerTopNow = this.player.pos.y + this.player.size.y * 0.5;
      const playerBottomNow = this.player.pos.y - this.player.size.y * 0.5;

      const ex = e.pos.x - e.size.x * 0.5;
      const ey = e.pos.y - e.size.y * 0.5;

      const overlap = aabbOverlap(
        this.player.pos.x - this.player.size.x * 0.5,
        this.player.pos.y - this.player.size.y * 0.5,
        this.player.size.x,
        this.player.size.y,
        ex,
        ey,
        e.size.x,
        e.size.y
      );
      if (!overlap) continue;

      // If player is invincible (jetpack or ascending after jetpack), destroy enemy and continue
      if ((this.player as any).invincibleTimer > 0) {
        e.alive = false;
        this.audio.hitEnemy();
        continue;
      }

      // Stomp check: player moving downward and top of enemy crossed by player's bottom
      if (
        this.player.vel.y <= 0 &&
        playerBottomPrev >= e.pos.y + e.size.y * 0.5 &&
        playerBottomNow <= e.pos.y + e.size.y * 0.5
      ) {
        // Stomp kill
        e.alive = false;
        this.player.bounce(1);
        this.audio.hitEnemy();
      } else {
        // Hit from side or below => game over
        this.endGame();
        return;
      }
    }

    // Cull dead or below camera entities (tight to avoid off-screen collisions)
    const minY = this.cameraY - 40;
    this.platforms = this.platforms.filter(
      (p) => p.alive && p.pos.y + p.size.y * 0.5 > minY
    );
    this.enemies = this.enemies.filter((e) => e.alive && e.pos.y > minY);
    this.powerups = this.powerups.filter((p) => p.alive && p.pos.y > minY);
    this.projectiles = this.projectiles.filter(
      (p) => p.alive && p.pos.y > this.cameraY - settings.virtualHeight - 20
    );

    // Camera follows player upwards but keeps a floor margin so landing platforms are visible
    const desired =
      this.player.pos.y - settings.virtualHeight * settings.camera.lead;
    const minCam = Math.max(0, desired - settings.virtualHeight * 0.1);
    const targetCam = Math.max(this.cameraY, minCam);
    this.cameraY = targetCam;

    // Score is max height reached
    this.maxHeight = Math.max(this.maxHeight, this.player.pos.y);
    this.score = this.maxHeight;

    // Death if fell below screen bottom
    if (this.player.pos.y < this.cameraY - 80) {
      this.endGame();
      return;
    }

    // Debug info
    this.dbgInfo.entities =
      this.platforms.length + this.enemies.length + this.projectiles.length + 1;
    this.dbgInfo.platforms = this.platforms.length;
    this.dbgInfo.enemies = this.enemies.length;
    this.dbgInfo.projectiles = this.projectiles.length;
    this.dbgInfo.seed = this.rngSeed;
    this.dbgInfo.cameraY = this.cameraY;
    this.dbgInfo.playerY = this.player.pos.y;
    this.dbgInfo.playerVy = this.player.vel.y;
  }

  private endGame() {
    this.audio.gameOver();
    this.state = "gameover";
    if (this.score > this.best) {
      this.best = this.score;
      this.saveBest();
    }
    this.menu.setState("gameover", this.score, this.best);
  }

  private render(alpha: Float) {
    const ctx = this.ctx;
    this.ensureCanvas();

    // Background
    const g = ctx.createLinearGradient(0, 0, 0, settings.virtualHeight);
    g.addColorStop(0, settings.colors.bg0);
    g.addColorStop(1, settings.colors.bg1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, settings.virtualWidth, settings.virtualHeight);

    // No ground line for an endless vertical world (remove moving band)

    // Draw powerups
    for (let i = 0; i < this.powerups.length; i++) {
      const pu = this.powerups[i];
      const ix = pu.prev.x + (pu.pos.x - pu.prev.x) * alpha;
      const iy = pu.prev.y + (pu.pos.y - pu.prev.y) * alpha;
      const sy = worldToScreenY(iy, this.cameraY);
      if (pu.type === "spring") {
        // Simple coil
        ctx.fillStyle = settings.colors.spring;
        ctx.fillRect(
          Math.round(ix) - 8 + 0.5,
          Math.round(sy) - 5 + 0.5,
          16,
          10
        );
      } else {
        // Jetpack icon
        ctx.fillStyle = settings.colors.jetpack;
        ctx.fillRect(
          Math.round(ix) - 9 + 0.5,
          Math.round(sy) - 12 + 0.5,
          18,
          24
        );
        ctx.fillStyle = "#111820";
        ctx.fillRect(Math.round(ix) - 5 + 0.5, Math.round(sy) - 4 + 0.5, 10, 8);
      }
    }

    // Platforms
    for (let i = 0; i < this.platforms.length; i++) {
      this.platforms[i].draw(ctx, alpha, this.cameraY);
    }

    // Enemies
    for (let i = 0; i < this.enemies.length; i++) {
      this.enemies[i].draw(ctx, alpha, this.cameraY);
    }

    // Projectiles
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].draw(ctx, alpha, this.cameraY);
    }

    // Player
    this.player.draw(ctx, alpha, this.cameraY);

    // HUD
    this.hud.draw(ctx, {
      score: this.score,
      best: this.best,
      jetpackFuel: this.player.jetpackFuel,
      muted: this.audio.muted,
    });

    // Debug overlay
    if (this.debug) {
      ctx.save();
      ctx.fillStyle = "#00000080";
      ctx.fillRect(6, settings.virtualHeight - 140, 180, 134);
      ctx.fillStyle = settings.colors.debug;
      ctx.font =
        "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      const baseY = settings.virtualHeight - 132;
      const line = 14;
      ctx.fillText(`FPS: ${this.dbgInfo.fps.toFixed(1)}`, 10, baseY);
      ctx.fillText(`ms: ${this.dbgInfo.ms.toFixed(2)}`, 10, baseY + line);
      ctx.fillText(`Ent: ${this.dbgInfo.entities}`, 10, baseY + line * 2);
      ctx.fillText(`Plat: ${this.dbgInfo.platforms}`, 10, baseY + line * 3);
      ctx.fillText(`Enem: ${this.dbgInfo.enemies}`, 10, baseY + line * 4);
      ctx.fillText(`Proj: ${this.dbgInfo.projectiles}`, 10, baseY + line * 5);
      ctx.fillText(`Seed: ${this.dbgInfo.seed}`, 10, baseY + line * 6);
      ctx.fillText(
        `CamY: ${this.dbgInfo.cameraY.toFixed(1)}`,
        10,
        baseY + line * 7
      );
      ctx.fillText(
        `PY: ${this.dbgInfo.playerY.toFixed(
          1
        )} VY:${this.dbgInfo.playerVy.toFixed(1)}`,
        10,
        baseY + line * 8
      );
      ctx.restore();
    }

    // Letterbox within safe area handled by CSS sizing
  }

  private ensureCanvas() {
    // Keep DPR updated
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    if (this.dpr !== dpr) this.dpr = dpr;

    // Compute safe area fit for 9:16, centered
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const pw = parent.clientWidth;
    const ph = parent.clientHeight;

    const aspect = settings.aspectWidth / settings.aspectHeight;
    let cssW = pw;
    let cssH = Math.floor(pw / aspect);
    if (cssH > ph) {
      cssH = ph;
      cssW = Math.floor(ph * aspect);
    }
    cssW = Math.max(240, Math.min(pw, cssW));
    cssH = Math.max(426, Math.min(ph, cssH));

    if (this.canvasSizeCss.x !== cssW || this.canvasSizeCss.y !== cssH) {
      this.canvasSizeCss.x = cssW;
      this.canvasSizeCss.y = cssH;
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
    }

    const targetW = Math.floor(settings.virtualWidth * this.dpr);
    const targetH = Math.floor(settings.virtualHeight * this.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    // Pixel crispness
    this.ctx.imageSmoothingEnabled = false;
  }
}

function worldToScreenY(y: number, cameraY: number): number {
  return settings.virtualHeight - (y - cameraY);
}
