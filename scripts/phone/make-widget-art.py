"""
Makes the critter pictures the home-screen widgets draw (android/app/src/main/res/drawable-nodpi):

  * wpx_<name>.png — the pixel critters (tiny 1x images; the widget code draws them large
    without smoothing, so every pixel stays sharp). Used with the Pixel app style.
  * wdc_<name>.webp — the same critters as the app's smooth drawings (src/assets/*.png),
    used with every other app style.

The widgets themselves (frames, colours, fonts, text) are drawn by the app's Android code in the
app style and colours you're using: android/app/src/main/java/com/blublub/app/widgets/.

Run from the project folder (needs Python with Pillow, and bun):

    bun -e 'import * as m from "./src/components/pixel-critters.ts";
            console.log(JSON.stringify({sprites: m.SPRITES, palettes: m.PALETTES, extras: m.OVERLAY_PALETTE}))' \
      | python3 scripts/phone/make-widget-art.py

It overwrites the files it makes.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

NODPI = Path("android/app/src/main/res/drawable-nodpi")
ASSETS = Path("src/assets")

# name: (critter, pixel pose, keep the pose's floating heart/"?"/sparkles, smooth drawing)
CRITTERS = {
    "cat_love": ("cat", "love", False, "cat-love"),
    "penguin_love": ("penguin", "love", False, "penguin-love"),
    "penguin_curious": ("penguin", "curious", True, "penguin-curious"),
    "penguin_cheer": ("penguin", "cheer", True, "penguin-cheer"),
    "seal_wave": ("seal", "wave", True, "seal-wave"),
    "seal_sleep": ("seal", "sleep", True, "seal-sleep"),
}
# The smooth drawings are 512 x 512; widgets show them at most ~100dp tall.
SMOOTH_SIZE = 320

HEART = [
    "..ooo...ooo..",
    ".oRRRo.oRRRo.",
    "oRwwRRoRRRRRo",
    "oRwRRRRRRRRRo",
    "oRRRRRRRRRRRo",
    ".oRRRRRRRRRo.",
    "..oRRRRRRRo..",
    "...oRRRRRo...",
    "....oRRRo....",
    ".....oRo.....",
    "......o......",
]
HEART_PALETTE = {"o": "#4A2F3F", "R": "#FF5C8A", "w": "#FFFFFF"}


def grid_image(rows: list[str], palette: dict) -> Image.Image:
    img = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            color = palette.get(ch)
            if ch != "." and color:
                draw.point((x, y), fill=color)
    return img


def pixel_critter(data: dict, name: str, pose: str, keep_extras: bool) -> Image.Image:
    rows = data["sprites"][name][pose]
    if not keep_extras:  # drop the floating heart / sparkles (upper-case letters)
        rows = ["".join("." if c.isupper() else c for c in row) for row in rows]
    img = grid_image(rows, {**data["palettes"][name], **data["extras"]})
    return img.crop(img.getbbox())


def smooth_critter(source: str) -> Image.Image:
    img = Image.open(ASSETS / f"{source}.png").convert("RGBA")
    img = img.crop(img.getbbox())
    scale = SMOOTH_SIZE / max(img.size)
    return img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)


def main() -> None:
    data = json.load(sys.stdin)
    NODPI.mkdir(parents=True, exist_ok=True)
    for name, (critter, pose, extras, smooth) in CRITTERS.items():
        pixel_critter(data, critter, pose, extras).save(NODPI / f"wpx_{name}.png", optimize=True)
        # WebP keeps the smooth drawings small (Android reads it, see-through edges included).
        smooth_critter(smooth).save(NODPI / f"wdc_{name}.webp", quality=90, method=6)
    grid_image(HEART, HEART_PALETTE).save(NODPI / "wpx_heart.png", optimize=True)


if __name__ == "__main__":
    main()
