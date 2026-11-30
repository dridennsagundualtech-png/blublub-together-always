/**
 * Art shared by the arcade games. Everything is text: one character per pixel, "." is empty.
 * House style (matches Our Room): dark outline, flat fills, one shade.
 */
import type { SpriteDef } from "@/arcade/engine/types";

/** The outline colour used for everything the player can touch. */
export const INK = "#3E3A55";

const HOPPER_PALETTE = { o: INK, r: "#FF6F9C", d: "#E0406F", w: "#FFD3E1" };

/** Hop Up's player: a round pixel heart (24×24, its tip on the bottom row when standing). */
export const HOPPER_STAND: SpriteDef = {
  palette: HOPPER_PALETTE,
  rows: [
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    ".....oooooo..oooooo.....",
    "....orrrrrroorrrrrdo....",
    "...orrrrrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "..orrrwwrrrrrrrrrrrrdo..",
    "..orrrwrrrrrrrrrrrrrdo..",
    "..orrrrrrrrrrrrrrrrrdo..",
    "..orrrrrrrrrrrrrrrrrdo..",
    "...orrrrrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "....orrrrrrrrrrrrrdo....",
    "....orrrrrrrrrrrrrdo....",
    ".....orrrrrrrrrrrdo.....",
    "......orrrrrrrrrdo......",
    ".......orrrrrrrdo.......",
    "........orrrrddo........",
    ".........oordoo.........",
    "...........oo...........",
  ],
};

/** Mid-jump: a little taller. */
export const HOPPER_UP: SpriteDef = {
  palette: HOPPER_PALETTE,
  rows: [
    "........................",
    "......ooooo..ooooo......",
    ".....orrrrroorrrrdo.....",
    "....orrrrrrrrrrrrrdo....",
    "....orrrrrrrrrrrrrdo....",
    "...orrrwwrrrrrrrrrrdo...",
    "...orrrwrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "....orrrrrrrrrrrrrdo....",
    "....orrrrrrrrrrrrrdo....",
    "....orrrrrrrrrrrrrdo....",
    ".....orrrrrrrrrrrdo.....",
    ".....orrrrrrrrrrrdo.....",
    "......orrrrrrrrrdo......",
    ".......orrrrrrrdo.......",
    "........orrrrrdo........",
    ".........orrrdo.........",
    "..........ordo..........",
    "...........oo...........",
    "........................",
    "........................",
    "........................",
  ],
};

/** Falling off the bottom: squashed flat. */
export const HOPPER_OOPS: SpriteDef = {
  palette: HOPPER_PALETTE,
  rows: [
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    ".....oooooo..oooooo.....",
    "...oorrrrrroorrrrrdoo...",
    "..orrrrrrrrrrrrrrrrrdo..",
    "..orrrrrrrrrrrrrrrrrdo..",
    ".orrrwwrrrrrrrrrrrrrrdo.",
    ".orrrwrrrrrrrrrrrrrrrdo.",
    "..orrrrrrrrrrrrrrrrrdo..",
    "..orrrrrrrrrrrrrrrrrdo..",
    "...orrrrrrrrrrrrrrrdo...",
    "...orrrrrrrrrrrrrrrdo...",
    "....orrrrrrrrrrrrddo....",
    ".....oorrrrrrrrrdoo.....",
    ".......orrrrrrddo.......",
    "........oorrddoo........",
    "..........oooo..........",
  ],
};

export const HEART: SpriteDef = {
  palette: { o: INK, r: "#FF6F9C", w: "#FFD3E1", d: "#E0406F" },
  rows: [
    "..ooo.ooo..",
    ".orrrorrro.",
    "orwwrrrrrro",
    "orwrrrrrrro",
    "orrrrrrrrro",
    ".orrrrrrdo.",
    "..orrrrdo..",
    "...orrdo...",
    "....odo....",
    ".....o.....",
  ],
};

/** A soft background cloud (no outline, so it stays behind the action). */
export const CLOUD_BIG: SpriteDef = {
  palette: { w: "#FFFFFF", s: "#E3ECFA" },
  rows: [
    "......wwwww...........",
    "....wwwwwwwww...wwww..",
    "..wwwwwwwwwwwwwwwwwwww",
    ".wwwwwwwwwwwwwwwwwwwww",
    "wwwwwwwwwwwwwwwwwwwwww",
    ".sswwwwwwwwwwwwwwwwss.",
    "...ssssswwwwwsssss....",
  ],
};

export const CLOUD_SMALL: SpriteDef = {
  palette: { w: "#FFFFFF", s: "#E3ECFA" },
  rows: ["...wwww.....", ".wwwwwwww...", "wwwwwwwwwwww", ".swwwwwwwws.", "...ssssss..."],
};

export const MOON: SpriteDef = {
  palette: { o: "#FFE9A8", y: "#FFF6D6", d: "#F0DD9C" },
  rows: [
    ".....oooo.....",
    "...ooyyyyoo...",
    "..oyyyyyyyyo..",
    ".oyyyyyydyyyo.",
    ".oyydyyyyyyyo.",
    "oyyyyyyyyyyyyo",
    "oyyyyyyyyydyyo",
    "oyyyyydyyyyyyo",
    "oyyyyyyyyyyyyo",
    ".oyyyyyyyyyyo.",
    ".oyydyyyyyyyo.",
    "..oyyyyyyyyo..",
    "...ooyyyyoo...",
    ".....oooo.....",
  ],
};

/** A four-point twinkle, for stars and pick-up sparkles. */
export const SPARKLE: SpriteDef = {
  palette: { y: "#FFE680", w: "#FFFFFF" },
  rows: ["..y..", "..y..", "yywyy", "..y..", "..y.."],
};

/** Mix two "#rrggbb" colours; t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => {
    const x = (pa >> shift) & 255;
    const y = (pb >> shift) & 255;
    return Math.round(x + (y - x) * t) << shift;
  };
  // Returned as "#rrggbb" again so the result can be mixed further.
  return `#${(ch(16) | ch(8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** A cheap repeatable "random" number in [0, 1) from a whole number — for scenery placement. */
export function hash(n: number): number {
  let t = (n * 374761393 + 668265263) | 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

/**
 * Fill the whole picture with a banded sky: hard-edged colour bands from `top` to `bottom`,
 * which reads as pixel art instead of a smooth gradient.
 */
export function drawSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  top: string,
  bottom: string,
  bands = 12,
) {
  const bandH = Math.ceil(h / bands);
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = mix(top, bottom, i / (bands - 1));
    ctx.fillRect(0, i * bandH, w, bandH);
  }
}
