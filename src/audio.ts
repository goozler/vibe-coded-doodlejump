/**
 * Minimal WebAudio SFX with oscillator bursts. All sounds are synthesized.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private _muted = false;

  get muted(): boolean {
    return this._muted;
  }

  setMuted(m: boolean) {
    this._muted = m;
  }

  async resume(): Promise<void> {
    if (this._muted) return;
    if (!this.ctx)
      this.ctx = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: AudioContext })
          .webkitAudioContext)();
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  private now(): number {
    if (!this.ctx) return 0;
    return this.ctx.currentTime;
  }

  private createNode(): { o: OscillatorNode; g: GainNode } | null {
    if (this._muted) return null;
    if (!this.ctx) return null;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g);
    g.connect(this.ctx.destination);
    return { o, g };
  }

  /** One-shot beep with envelope. */
  private blip(
    type: OscillatorType,
    freq: number,
    seconds: number,
    gain = 0.12
  ) {
    const node = this.createNode();
    if (!node || !this.ctx) return;
    const t0 = this.now();
    node.o.type = type;
    node.o.frequency.setValueAtTime(freq, t0);
    node.g.gain.setValueAtTime(0, t0);
    node.g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    node.g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    node.o.start(t0);
    node.o.stop(t0 + seconds + 0.02);
  }

  jump() {
    this.blip("square", 440, 0.15, 0.1);
  }
  break() {
    this.blip("sawtooth", 220, 0.2, 0.12);
  }
  powerup() {
    this.blip("triangle", 880, 0.25, 0.08);
  }
  hitEnemy() {
    this.blip("square", 660, 0.12, 0.09);
  }
  shoot() {
    this.blip("triangle", 520, 0.08, 0.06);
  }
  gameOver() {
    this.blip("sine", 180, 0.6, 0.12);
  }
}
