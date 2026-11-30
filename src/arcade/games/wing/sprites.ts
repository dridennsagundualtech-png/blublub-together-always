import { INK } from "@/arcade/art";
import type { SpriteDef } from "@/arcade/engine/types";

/** A winged pixel heart: pink body, a lighter wing so its flapping is easy to see. */
const PENGUIN = {
  o: "#3E3A55",
  c: "#FF6F9C",
  d: "#E0406F",
  f: "#FFD3E1",
  // The wing is much lighter than the body so its movement is easy to see.
  w: "#FFE3EC",
};

/** The flier, seen from the side. The wing is drawn separately (three poses). */
export const BIRD_BODY: SpriteDef = {
  palette: PENGUIN,
  rows: [
    "....oooo..oooo....",
    "...occccoocccdo...",
    "..occcccccccccdo..",
    ".occffcccccccccdo.",
    ".occfccccccccccdo.",
    ".occcccccccccccdo.",
    ".occcccccccccccdo.",
    "..occcccccccccdo..",
    "..occcccccccccdo..",
    "...occcccccccdo...",
    "....occcccccdo....",
    ".....occcccdo.....",
    "......occddo......",
    ".......oooo.......",
    "..................",
    "..................",
  ],
};

/** Wing raised (gliding / falling). Sits at body offset (1, 1). */
export const WING_UP: SpriteDef = {
  palette: PENGUIN,
  rows: [".oo...", "owwo..", "owwwo.", ".owwwo", ".owwwo", "..owwo", "...oo."],
};

/** Wing level (between strokes). Sits at body offset (1, 6). */
export const WING_MID: SpriteDef = {
  palette: PENGUIN,
  rows: [".oooooo.", "owwwwwwo", ".owwwwo.", "..oooo.."],
};

/** Wing pushed down (the flap itself). Sits at body offset (1, 7). */
export const WING_DOWN: SpriteDef = {
  palette: PENGUIN,
  rows: ["...oo.", "..owwo", ".owwwo", ".owwwo", "owwwo.", "owwo..", ".oo..."],
};

/** A star to catch between the pillars. */
export const FISH: SpriteDef = {
  palette: { o: INK, y: "#FFD166", s: "#FFF1C2" },
  rows: [
    "....o.....",
    "...oyo....",
    "oooysyooo.",
    "oyyysyyyo.",
    ".oyyyyyo..",
    "..oyyyo...",
    ".oyyoyyo..",
    ".oyo.oyo..",
    ".oo...oo..",
  ],
};

/** Layer `over` on top of `base` at (dx, dy) and return the result as one sprite. */
export function compose(base: SpriteDef, over: SpriteDef, dx: number, dy: number): SpriteDef {
  const rows = base.rows.map((r) => r.split(""));
  over.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x]!;
      const target = rows[y + dy];
      if (ch !== "." && target && x + dx >= 0 && x + dx < target.length) target[x + dx] = ch;
    }
  });
  return { palette: { ...base.palette, ...over.palette }, rows: rows.map((r) => r.join("")) };
}

export const BIRD_UP = compose(BIRD_BODY, WING_UP, 1, 1);
export const BIRD_MID = compose(BIRD_BODY, WING_MID, 1, 6);
export const BIRD_DOWN = compose(BIRD_BODY, WING_DOWN, 1, 7);
