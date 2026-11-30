"""
Draws the art for the phone app's notifications:

  * the status-bar icon (Android wants a plain white shape): a little pixel heart,
  * the short chirp played for new messages (res/raw/blublub_chirp.wav).

Notifications show no other picture (the mascots were retired). Run from the project folder
(needs Python with Pillow):

    python3 scripts/phone/make-notification-art.py

It overwrites the files it makes under android/app/src/main/res/.
"""
import math
import struct
import wave
from pathlib import Path

from PIL import Image, ImageDraw

RES = Path("android/app/src/main/res")

# 12 x 12 pixel heart: "#" is drawn, "." is see-through.
STATUS_ICON = [
    "............",
    ".###....###.",
    "#####..#####",
    "############",
    "############",
    "############",
    ".##########.",
    "..########..",
    "...######...",
    "....####....",
    ".....##.....",
    "............",
]
# Android's status-bar icon is 24dp; 12 art pixels fit every screen density exactly.
DENSITIES = {"mdpi": 2, "hdpi": 3, "xhdpi": 4, "xxhdpi": 6, "xxxhdpi": 8}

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


status_icons()
chirp()
print("notification art written to", RES)
