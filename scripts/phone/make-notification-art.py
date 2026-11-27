"""
Draws the art for the phone app's notifications from the app's own pixel mascots:

  * the status-bar icon (Android wants a plain white shape): a little pixel cat face,
  * the picture shown inside each notification: a mascot on a soft pink circle,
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

from PIL import Image, ImageDraw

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

# Which mascot pose each kind of notification shows.
LARGE_ICONS = {
    "notif_message": ("penguin", "wave"),
    "notif_question": ("penguin", "curious"),
    "notif_special": ("cat", "love"),
    "notif_reminder": ("seal", "wave"),
    "notif_cheer": ("cat", "cheer"),
}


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


def large_icons(data: dict) -> None:
    size, scale = 256, 8  # 24 art pixels x 8 = 192, centred on a 256 circle
    folder = RES / "drawable-nodpi"
    folder.mkdir(parents=True, exist_ok=True)
    for name, (critter, pose) in LARGE_ICONS.items():
        rows = data["sprites"][critter][pose]
        palette = {**data["palettes"][critter], **data["extras"]}
        big = size * 4  # draw the circle large, then shrink it, for a smooth edge
        mask = Image.new("L", (big, big), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, big - 1, big - 1], fill=255)
        img = Image.new("RGBA", (size, size), CIRCLE)
        img.putalpha(mask.resize((size, size), Image.LANCZOS))
        art = Image.new("RGBA", (24 * scale, 24 * scale), (0, 0, 0, 0))
        draw = ImageDraw.Draw(art)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in palette:
                    draw.rectangle([x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1], fill=palette[ch])
        offset = (size - art.width) // 2
        img.alpha_composite(art, (offset, offset + 6))
        img.save(folder / f"{name}.png")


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
