import { memo } from "react";
import { cn } from "@/lib/utils";

/**
 * Small pixel symbols used as game pieces and player markers (they replaced the old cat, seal
 * and penguin mascots). Each is a 12×12 grid, one character per pixel ("." is empty), drawn as
 * crisp SVG squares so it stays sharp at any size.
 */
const INK = "#3E3A55";

const TOKENS = {
  heart: {
    palette: { o: INK, r: "#FF6F9C", d: "#E0406F", w: "#FFD3E1" },
    rows: [
      "............",
      "..ooo..ooo..",
      ".orrro.orrdo",
      "orwwrrorrrdo",
      "orwrrrrrrrdo",
      "orrrrrrrrrdo",
      ".orrrrrrrdo.",
      "..orrrrrdo..",
      "...orrrdo...",
      "....ordo....",
      ".....oo.....",
      "............",
    ],
  },
  star: {
    palette: { o: INK, y: "#FFD166", d: "#F4A93B", w: "#FFF1C2" },
    rows: [
      ".....oo.....",
      ".....oyo....",
      "....oywyo...",
      "ooooyywyoooo",
      "oyyyyywyyydo",
      ".oyyyyyyydo.",
      "..oyyyyyddo.",
      "..oyyyyyydo.",
      ".oyyyoyyyydo",
      ".oyydo.oyydo",
      "oyddo...oddo",
      "oooo.....ooo",
    ],
  },
  moon: {
    palette: { o: INK, m: "#B8A4E3", d: "#9A7FD1", w: "#E6DCFA" },
    rows: [
      "....oooo....",
      "..oommmmo...",
      ".omwmmmo....",
      ".omwmmo.....",
      "omwmmo......",
      "ommmmo......",
      "ommmmo......",
      "ommmmmo.....",
      ".ommmmmo..o.",
      ".odmmmmmoomo",
      "..oddmmmmmo.",
      "....oooooo..",
    ],
  },
  flower: {
    palette: { o: INK, p: "#FF9DB5", c: "#FFD166", g: "#6F9A6A", w: "#FFD3E1" },
    rows: [
      "....oooo....",
      "...opwppo...",
      ".ooopppooo..",
      "opppocccoppo",
      "opwpocccoppo",
      "opppocccoppo",
      ".ooopppooo..",
      "...opppo....",
      "....ogo.....",
      ".oo.ogo.oo..",
      "..oooggoo...",
      "....ooo.....",
    ],
  },
  sun: {
    palette: { o: INK, y: "#FFB547", w: "#FFE3A3", d: "#F08C2E" },
    rows: [
      ".....oo.....",
      ".o...yy...o.",
      "..o.oooo.o..",
      "...oyyyyo...",
      "..oywwyyyo..",
      "yooywyyyydoy",
      "yooyyyyyydoy",
      "..oyyyyyddo.",
      "...oyyddo...",
      "..o.oooo.o..",
      ".o...yy...o.",
      ".....oo.....",
    ],
  },
  cloud: {
    palette: { o: INK, c: "#FFFFFF", s: "#CFE3FA" },
    rows: [
      "............",
      "............",
      "....oooo....",
      "...occcco...",
      ".oooccccoo..",
      "occcccccccoo",
      "occcccccccco",
      "occcccccccco",
      "osssccccssso",
      ".oooooooooo.",
      "............",
      "............",
    ],
  },
  rock: {
    palette: { o: INK, g: "#A9A2B8", d: "#7E7791", w: "#D5D0DF" },
    rows: [
      "............",
      "............",
      "....oooo....",
      "..oogwwgoo..",
      ".oggwggggdo.",
      ".ogwgggggdo.",
      "oggggggggddo",
      "ogggggggdddo",
      "ogggggggddo.",
      ".oddddddddo.",
      "..oooooooo..",
      "............",
    ],
  },
  paper: {
    palette: { o: INK, p: "#FFFFFF", l: "#A2D2FF", f: "#E3ECFA" },
    rows: [
      ".ooooooo....",
      ".opppppoo...",
      ".opllllpfo..",
      ".oppppppfo..",
      ".opllllllpo.",
      ".oppppppppo.",
      ".opllllllpo.",
      ".oppppppppo.",
      ".opllllllpo.",
      ".oppppppppo.",
      ".oooooooooo.",
      "............",
    ],
  },
  scissors: {
    palette: { o: INK, s: "#DCE5F1", r: "#FF6F9C", d: "#A9B9D3" },
    rows: [
      "o.........o.",
      "oso.....oso.",
      ".oso...oso..",
      "..osooosdo..",
      "...osssdo...",
      "....osdo....",
      "...oooooo...",
      "..orro.orro.",
      ".oro..o..oro",
      ".oro..o..oro",
      "..orro.orro.",
      "...oo...oo..",
    ],
  },
} as const;

export type TokenName = keyof typeof TOKENS;

/** Player markers: the game's starter plays the heart, the other player the star. */
export const SEAT_TOKEN: readonly [TokenName, TokenName] = ["heart", "star"];

export const PixelToken = memo(function PixelToken({
  name,
  size = 40,
  className,
}: {
  name: TokenName;
  size?: number;
  className?: string;
}) {
  const art = TOKENS[name];
  const palette = art.palette as Record<string, string>;
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      {art.rows.flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === "." || !palette[ch] ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={palette[ch]} />
          ),
        ),
      )}
    </svg>
  );
});
