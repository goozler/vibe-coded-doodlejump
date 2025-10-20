import { Game } from "./game";

// Parse seed from URL (?seed=1234)
function parseSeed(): number {
  const url = new URL(window.location.href);
  const seedParam = url.searchParams.get("seed");
  if (seedParam) {
    const n = Number(seedParam);
    if (Number.isFinite(n)) return Math.floor(n);
  }
  // otherwise use time-based but clamp to 32-bit
  return (Date.now() ^ Math.floor(Math.random() * 2 ** 32)) >>> 0;
}

const canvas = document.getElementById("game") as HTMLCanvasElement;
const seed = parseSeed();

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const game = new Game(canvas, seed);
