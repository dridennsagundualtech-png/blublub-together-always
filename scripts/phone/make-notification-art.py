"""
Draws the art for the phone app's notifications from the app's own pixel mascots:

  * the status-bar icon (Android wants a plain white shape): a little pixel cat face,
  * the picture shown inside each notification: a mascot in a frame made of the app style's own
    material (pixel frame, jelly, glass, scrapbook photo, neon, brass, leaves), one set per style,
  * the short chirp played for new messages (res/raw/blublub_chirp.wav).

Run from the project folder (needs Python with Pillow, and bun):

    bun -e 'import * as m from "./src/components/pixel-critters.ts";
            console.log(JSON.stringify({sprites: m.SPRITES, palettes: m.PALETTES, extras: m.OVERLAY_PALETTE}))' \
      | python3 scripts/phone/make-notification-art.py

It overwrites the files it makes under android/app/src/main/res/.
"""
import json
import math
import struct
import sys
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

RES = Path("android/app/src/main/res")
CIRCLE = "#FFC8DD"  # the app's "pastel petal" pink

# 12 x 12 pixel cat face: "#" is drawn, "." is see-through (eyes and nose are holes).
STATUS_ICON = [
    "............",
    ".##......##.",
    ".###....###.",
    ".##########.",
    "############",
    "############",
    "##..####..##",
    "##..####..##",
    "############",
    "#####..#####",
    ".##########.",
    "..########..",
]
# Android's status-bar icon is 24dp; 12 art pixels fit every screen density exactly.
DENSITIES = {"mdpi": 2, "hdpi": 3, "xhdpi": 4, "xxhdpi": 6, "xxxhdpi": 8}

# Which mascot each kind of notification shows: (critter, pixel pose, smooth drawing in src/assets).
KINDS = {
    "message": ("penguin", "wave", "penguin-wave"),
    "question": ("penguin", "curious", "penguin-curious"),
    "special": ("cat", "love", "cat-love"),
    "reminder": ("seal", "wave", "seal-wave"),
    "cheer": ("cat", "cheer", "cat-cheer"),
}
# One picture set per app style (src/lib/theme.ts SKINS). The backdrops only use colours that
# belong to the style itself (paper, brass, neon…), never the couple's own colours, so they
# never clash; the couple's colour comes in as the notification's accent (src/spa/notify.ts).
STYLES = ["classic", "pixel", "jelly", "glass", "scrapbook", "cyberpunk", "steampunk", "nature"]
SIZE = 192  # Android shows it at about 48dp: 192 pixels is sharp on every screen
SS = 4  # drawn 4x larger, then shrunk, for smooth edges
ASSETS = Path("src/assets")

def status_icons() -> None:
    for name, scale in DENSITIES.items():
        img = Image.new("RGBA", (12 * scale, 12 * scale), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        for y, row in enumerate(STATUS_ICON):
            for x, ch in enumerate(row):
                if ch == "#":
                    draw.rectangle([x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1], fill="white")
        folder = RES / f"drawable-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        img.save(folder / "ic_stat_blublub.png")


def circle_mask(size: int, inset: int = 0) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([inset, inset, size - 1 - inset, size - 1 - inset], fill=255)
    return mask


def ring(img: Image.Image, color, width: int, inset: int = 0) -> None:
    ImageDraw.Draw(img).ellipse([inset, inset, img.width - 1 - inset, img.height - 1 - inset], outline=color, width=width)


def disc(color, size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    img.paste(Image.new("RGBA", (size, size), color), (0, 0), circle_mask(size))
    return img


def backdrop(style: str) -> Image.Image:
    """The style's own frame, drawn large (SIZE * SS)."""
    big = SIZE * SS
    if style == "classic":
        img = disc("#FFF0F6", big)
        ring(img, "#F5D6E4", 4 * SS, 2 * SS)
    elif style == "jelly":
        # A glossy candy: white fading to a soft blush, a bright shine across the top.
        fade = Image.linear_gradient("L").resize((big, big))
        img = Image.composite(Image.new("RGBA", (big, big), "#F4DCEA"), Image.new("RGBA", (big, big), "#FFFFFF"), fade)
        shine = Image.new("RGBA", (big, big), (255, 255, 255, 0))  # white even where clear: no grey fringe
        ImageDraw.Draw(shine).ellipse([big * 0.22, big * 0.07, big * 0.78, big * 0.27], fill=(255, 255, 255, 230))
        img.alpha_composite(shine.filter(ImageFilter.GaussianBlur(2 * SS)))
        img.putalpha(circle_mask(big))
        ring(img, "#EBCFE0", 3 * SS, SS)
    elif style == "glass":
        img = disc((255, 255, 255, 150), big)
        gloss = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        ImageDraw.Draw(gloss).pieslice([6 * SS, 6 * SS, big - 6 * SS, big - 6 * SS], 200, 340, fill=(255, 255, 255, 90))
        img.alpha_composite(gloss)
        ring(img, (255, 255, 255, 230), 3 * SS, SS)
    elif style == "cyberpunk":
        img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        glow = Image.new("RGBA", (big, big), (110, 232, 255, 0))
        ring(glow, (110, 232, 255, 200), 10 * SS, 6 * SS)
        img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(5 * SS)))
        inner = disc("#0D1330", big - 16 * SS)
        lines = Image.new("RGBA", inner.size, (110, 232, 255, 0))
        grid = ImageDraw.Draw(lines)
        for x in range(0, inner.width, 20 * SS):
            grid.line([(x, 0), (x, inner.height)], fill=(110, 232, 255, 40), width=SS)
            grid.line([(0, x), (inner.width, x)], fill=(110, 232, 255, 40), width=SS)
        lines.putalpha(Image.composite(lines.getchannel("A"), Image.new("L", inner.size, 0), circle_mask(inner.width)))
        inner.alpha_composite(lines)  # blended over the dark disc, not cut into it
        img.alpha_composite(inner, (8 * SS, 8 * SS))
        neon = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        ring(neon, "#FFFFFF", 4 * SS, 8 * SS)
        gradient = Image.linear_gradient("L").rotate(-45, expand=False).resize((big, big))
        colored = Image.composite(Image.new("RGBA", (big, big), "#C59CFF"), Image.new("RGBA", (big, big), "#6EE8FF"), gradient)
        colored.putalpha(neon.getchannel("A"))
        img.alpha_composite(colored)
    elif style == "steampunk":
        img = disc("#B08D57", big)
        img.alpha_composite(disc("#F3E7CC", big - 22 * SS), (11 * SS, 11 * SS))
        ring(img, "#E9D29A", 3 * SS, 7 * SS)
        ring(img, "#7A5A2B", 2 * SS, 11 * SS)
        draw = ImageDraw.Draw(img)
        center, radius = big / 2, big / 2 - 5.5 * SS
        for angle in (45, 135, 225, 315):
            x = center + radius * math.cos(math.radians(angle))
            y = center + radius * math.sin(math.radians(angle))
            for r, c in ((4.2, "#7A5A2B"), (3.2, "#B08D57"), (1.6, "#E9D29A")):
                draw.ellipse([x - r * SS, y - r * SS, x + r * SS, y + r * SS], fill=c)
    elif style == "nature":
        img = disc("#EEF5E6", big)
        ring(img, "#6F9A6A", 5 * SS, 2 * SS)
        draw = ImageDraw.Draw(img)
        base = big * 0.86
        for i, (x, h, lean) in enumerate([(0.30, 0.10, -1), (0.36, 0.13, 1), (0.43, 0.09, -1), (0.58, 0.12, 1), (0.65, 0.09, -1), (0.71, 0.11, 1)]):
            x0 = big * x
            draw.line([(x0, base), (x0 + lean * 4 * SS, base - big * h)], fill="#5F8A58", width=3 * SS)
        fx, fy = big * 0.76, base - big * 0.12
        draw.line([(fx, base), (fx, fy)], fill="#5F8A58", width=2 * SS)
        draw.ellipse([fx - 6 * SS, fy - 6 * SS, fx + 6 * SS, fy + 6 * SS], fill="#F4A6C1")
        draw.ellipse([fx - 2.4 * SS, fy - 2.4 * SS, fx + 2.4 * SS, fy + 2.4 * SS], fill="#F6D365")
    else:  # scrapbook: a cream photo on kraft paper, held by striped corners, slightly tilted
        img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        card = Image.new("RGBA", (big - 34 * SS, big - 34 * SS), "#D6B994")
        photo = Image.new("RGBA", (card.width - 20 * SS, card.height - 20 * SS), "#FBF6EE")
        card.alpha_composite(photo, (10 * SS, 10 * SS))
        stripes = Image.new("RGBA", (card.width, card.height), (0, 0, 0, 0))
        sd = ImageDraw.Draw(stripes)
        for k in range(-card.height, card.width, 9 * SS):
            sd.line([(k, card.height), (k + card.height, 0)], fill="#A57D55", width=3 * SS)
            sd.line([(k + 4 * SS, card.height), (k + 4 * SS + card.height, 0)], fill="#F2C14E", width=2 * SS)
        corner = 30 * SS
        mask = Image.new("L", card.size, 0)
        md = ImageDraw.Draw(mask)
        md.polygon([(0, 0), (corner, 0), (0, corner)], fill=255)
        md.polygon([(card.width, card.height), (card.width - corner, card.height), (card.width, card.height - corner)], fill=255)
        card.paste(stripes, (0, 0), mask)
        card = card.rotate(-5, resample=Image.BICUBIC, expand=True)
        shadow = Image.new("RGBA", card.size, (59, 42, 26, 0))
        shadow.putalpha(card.getchannel("A").point(lambda a: a * 0.35))
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4 * SS)), ((big - card.width) // 2, (big - card.height) // 2 + 4 * SS))
        img.alpha_composite(card, ((big - card.width) // 2, (big - card.height) // 2))
    return img


def smooth_critter(source: str, height: int) -> Image.Image:
    art = Image.open(ASSETS / f"{source}.png").convert("RGBA")
    art = art.crop(art.getbbox())
    scale = height / art.height
    return art.resize((round(art.width * scale), height), Image.LANCZOS)


def pixel_picture(data: dict, critter: str, pose: str) -> Image.Image:
    """The Pixel style: a notched pixel frame and the pixel critter, 6 screen pixels per art pixel."""
    scale, grid = 6, SIZE // 6  # 32 x 32 art pixels
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    def px(x0, y0, x1, y1, color):
        draw.rectangle([x0 * scale, y0 * scale, x1 * scale - 1, y1 * scale - 1], fill=color)

    line = (63, 42, 58, 209)
    px(1, 1, grid - 1, grid - 2, "#FFF8F3")  # card
    px(1, 0, grid - 1, 1, line)  # top
    px(1, grid - 2, grid - 1, grid - 1, line)  # bottom
    px(0, 1, 1, grid - 2, line)  # left
    px(grid - 1, 1, grid, grid - 2, line)  # right
    px(1, grid - 1, grid - 1, grid, (63, 42, 58, 60))  # drop
    rows = data["sprites"][critter][pose]
    palette = {**data["palettes"][critter], **data["extras"]}
    sprite = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(sprite)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in palette:
                sdraw.point((x, y), fill=palette[ch])
    sprite = sprite.crop(sprite.getbbox())
    sprite = sprite.resize((sprite.width * scale, sprite.height * scale), Image.NEAREST)
    x = ((grid - sprite.width // scale) // 2) * scale
    y = ((grid - 1 - sprite.height // scale) // 2 + 1) * scale
    img.alpha_composite(sprite, (x, y))
    return img


def large_icons(data: dict) -> None:
    """notif_<style>_<kind>.png: the picture inside each notification, per app style."""
    folder = RES / "drawable-nodpi"
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("notif_*.png"):
        old.unlink()
    for style in STYLES:
        base = None if style == "pixel" else backdrop(style).resize((SIZE, SIZE), Image.LANCZOS)
        for kind, (critter, pose, smooth) in KINDS.items():
            if style == "pixel":
                img = pixel_picture(data, critter, pose)
            else:
                img = base.copy()
                art = smooth_critter(smooth, int(SIZE * (0.6 if style == "scrapbook" else 0.66)))
                img.alpha_composite(art, ((SIZE - art.width) // 2, (SIZE - art.height) // 2 + (2 if style == "scrapbook" else 6)))
            img.save(folder / f"notif_{style}_{kind}.png", optimize=True)


def chirp() -> None:
    """Three rising soft notes, like the app's own "success" chirp, made a little louder."""
    rate, notes, note_len = 44100, [784, 1047, 1319], 0.12
    total = int(rate * (note_len * 0.7 * (len(notes) - 1) + note_len + 0.05))
    samples = [0.0] * total
    for i, freq in enumerate(notes):
        start = int(rate * i * note_len * 0.7)
        for n in range(int(rate * note_len)):
            t = n / rate
            envelope = min(1.0, t / 0.004) * math.exp(-t * 18)  # quick attack, soft fade
            tone = math.sin(2 * math.pi * freq * t) + 0.25 * math.sin(2 * math.pi * freq * 2 * t)
            samples[start + n] += 0.42 * envelope * tone
    folder = RES / "raw"
    folder.mkdir(parents=True, exist_ok=True)
    with wave.open(str(folder / "blublub_chirp.wav"), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in samples))


DATA = json.load(sys.stdin)
status_icons()
large_icons(DATA)
chirp()
print("notification art written to", RES)
