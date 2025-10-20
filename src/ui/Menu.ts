import type { GameState } from "../types";

export interface MenuCallbacks {
  onPlay(): void;
  onResume(): void;
  onRestart(): void;
  onTogglePause(): void;
  onToggleMute(): void;
}

export class Menu {
  private title = document.getElementById("title") as HTMLDivElement;
  private pause = document.getElementById("pause") as HTMLDivElement;
  private gameover = document.getElementById("gameover") as HTMLDivElement;
  private finalScore = document.getElementById("finalScore") as HTMLDivElement;

  private btnPlay = document.getElementById("btnPlay") as HTMLButtonElement;
  private btnResume = document.getElementById("btnResume") as HTMLButtonElement;
  private btnRestart = document.getElementById(
    "btnRestart"
  ) as HTMLButtonElement;
  private btnRestart2 = document.getElementById(
    "btnRestart2"
  ) as HTMLButtonElement;
  private btnPause = document.getElementById("btnPause") as HTMLButtonElement;
  private btnMute = document.getElementById("btnMute") as HTMLButtonElement;

  constructor(private cb: MenuCallbacks) {
    this.btnPlay.addEventListener("click", () => this.cb.onPlay());
    this.btnResume.addEventListener("click", () => this.cb.onResume());
    this.btnRestart.addEventListener("click", () => this.cb.onRestart());
    this.btnRestart2.addEventListener("click", () => this.cb.onRestart());
    this.btnPause.addEventListener("click", () => this.cb.onTogglePause());
    this.btnMute.addEventListener("click", () => this.cb.onToggleMute());
  }

  updateButtonsMuted(muted: boolean) {
    this.btnMute.textContent = muted ? "🔇" : "🔊";
    this.btnMute.setAttribute("aria-label", muted ? "Unmute" : "Mute");
  }

  setState(
    state: GameState,
    score: number | null = null,
    best: number | null = null
  ) {
    this.title.hidden = state !== "title";
    this.pause.hidden = state !== "paused";
    this.gameover.hidden = state !== "gameover";

    // Ensure only one panel is focusable at a time to avoid overlaps
    if (state === "title") {
      this.pause.setAttribute("hidden", "");
      this.gameover.setAttribute("hidden", "");
      this.title.removeAttribute("hidden");
    } else if (state === "paused") {
      this.title.setAttribute("hidden", "");
      this.gameover.setAttribute("hidden", "");
      this.pause.removeAttribute("hidden");
    } else if (state === "gameover") {
      this.title.setAttribute("hidden", "");
      this.pause.setAttribute("hidden", "");
      this.gameover.removeAttribute("hidden");
    } else {
      this.title.setAttribute("hidden", "");
      this.pause.setAttribute("hidden", "");
      this.gameover.setAttribute("hidden", "");
    }

    if (state === "gameover" && score !== null && best !== null) {
      this.finalScore.textContent = `Final Score: ${Math.floor(
        score
      )} • Best: ${Math.floor(best)}`;
    }
  }
}
