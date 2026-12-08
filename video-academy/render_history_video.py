#!/usr/bin/env python3
"""Render the narrated Lesson 1 explainer into a 720p MP4.

Run from the repository root after installing video-academy/requirements.txt.
The generated narration and presenter portrait live in video-academy/assets/.
"""
from __future__ import annotations

import math
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "video-academy" / "assets"
TRANSCRIPT = ROOT / "video-academy" / "history-of-trading.md"
OUTPUT = ROOT / "public" / "videos" / "history-of-trading.mp4"
WIDTH, HEIGHT = 1280, 720
SOURCE_FPS = 15
OUTPUT_FPS = 30

BG = (7, 12, 11)
CARD = (16, 25, 23)
CARD2 = (21, 33, 29)
BORDER = (39, 52, 46)
LIME = (163, 230, 53)
GOLD = (255, 215, 0)
WHITE = (246, 250, 247)
BODY = (215, 226, 218)
MUTED = (148, 166, 154)
RED = (255, 119, 119)
BLUE = (107, 181, 255)

FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
REGULAR_FONT = FONT_DIR / "DejaVuSans.ttf"
BOLD_FONT = FONT_DIR / "DejaVuSans-Bold.ttf"
MONO_FONT = FONT_DIR / "DejaVuSansMono-Bold.ttf"

FONT = ImageFont.truetype(str(REGULAR_FONT), 18)
SMALL = ImageFont.truetype(str(REGULAR_FONT), 15)
TINY = ImageFont.truetype(str(REGULAR_FONT), 12)
LABEL = ImageFont.truetype(str(BOLD_FONT), 14)
SUBHEAD = ImageFont.truetype(str(BOLD_FONT), 22)
TITLE = ImageFont.truetype(str(BOLD_FONT), 29)
BIG = ImageFont.truetype(str(BOLD_FONT), 39)
CAPTION = ImageFont.truetype(str(BOLD_FONT), 21)
MONO = ImageFont.truetype(str(MONO_FONT), 13)


def ffmpeg_path() -> str:
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        import shutil
        found = shutil.which("ffmpeg")
        if not found:
            raise SystemExit("Install video-academy/requirements.txt or provide ffmpeg on PATH.")
        return found


FFMPEG = ffmpeg_path()


def load_script_sections() -> list[str]:
    lines = TRANSCRIPT.read_text(encoding="utf-8").splitlines()
    sections: list[str] = []
    collecting = False
    for line in lines:
        if line.strip() == "## Narration":
            collecting = True
            continue
        if collecting and line.startswith("## "):
            break
        if collecting and line.startswith("### "):
            continue
        if collecting and line.strip():
            sections.append(line.strip())
    if len(sections) != 5:
        raise SystemExit(f"Expected five narration sections in {TRANSCRIPT}; found {len(sections)}.")
    return sections


def get_audio_duration(path: Path) -> float:
    result = subprocess.run(
        [FFMPEG, "-hide_banner", "-i", str(path), "-f", "null", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
        text=True,
    )
    match = re.search(r"Duration:\s*(\d+):(\d+):([\d.]+)", result.stderr)
    if not match:
        raise SystemExit(f"Could not read audio duration for {path.name}:\n{result.stderr[-1200:]}")
    hours, minutes, seconds = match.groups()
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


def build_caption_schedule(text: str, duration: float) -> list[tuple[float, float, str]]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    if not sentences:
        return [(0.0, duration, text)]
    weights = [max(1, len(s)) + s.count(",") * 5 for s in sentences]
    total_weight = sum(weights)
    schedule = []
    cursor = 0.0
    for sentence, weight in zip(sentences, weights):
        span = duration * weight / total_weight
        schedule.append((cursor, cursor + span, sentence))
        cursor += span
    return schedule


def make_background() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)
    for y in range(HEIGHT):
        k = y / max(1, HEIGHT - 1)
        color = (
            int(7 + 3 * (1 - k)),
            int(12 + 8 * (1 - k)),
            int(11 + 5 * (1 - k)),
        )
        draw.line((0, y, WIDTH, y), fill=color)
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse((760, -220, 1450, 500), fill=(105, 145, 30, 32))
    glow_draw.ellipse((-250, 330, 500, 900), fill=(26, 99, 64, 22))
    glow = glow.filter(ImageFilter.GaussianBlur(110))
    image = Image.alpha_composite(image.convert("RGBA"), glow).convert("RGB")
    grid = ImageDraw.Draw(image)
    for x in range(42, WIDTH, 82):
        grid.line((x, 100, x, 600), fill=(14, 23, 19), width=1)
    for y in range(110, 605, 82):
        grid.line((42, y, WIDTH - 42, y), fill=(14, 23, 19), width=1)
    return image


BACKGROUND = make_background()


def rounded(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], fill: tuple[int, ...], outline: tuple[int, ...] | None = None, width: int = 1, radius: int = 16) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def text(draw: ImageDraw.ImageDraw, xy: tuple[float, float], value: str, font: ImageFont.FreeTypeFont = FONT, fill: tuple[int, ...] = WHITE, anchor: str | None = None, spacing: int = 4, align: str = "left") -> None:
    draw.multiline_text(xy, value, font=font, fill=fill, anchor=anchor, spacing=spacing, align=align)


def pill(draw: ImageDraw.ImageDraw, x: int, y: int, label: str, fill: tuple[int, ...] = CARD2, color: tuple[int, ...] = LIME, font: ImageFont.FreeTypeFont = TINY, outline: tuple[int, ...] = BORDER, pad_x: int = 12, height: int = 27) -> int:
    width = int(font.getlength(label)) + pad_x * 2
    rounded(draw, (x, y, x + width, y + height), fill, outline, 1, height // 2)
    text(draw, (x + pad_x, y + (height - font.size) // 2 - 1), label, font, color)
    return width


def wrapped(text_value: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text_value.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else current + " " + word
        if current and font.getlength(candidate) > max_width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines


def draw_arrow(draw: ImageDraw.ImageDraw, start: tuple[float, float], end: tuple[float, float], color: tuple[int, ...] = LIME, width: int = 3, phase: float = 0.5, reverse: bool = False) -> None:
    sx, sy = start
    ex, ey = end
    draw.line((sx, sy, ex, ey), fill=color, width=width)
    angle = math.atan2(ey - sy, ex - sx)
    head = 13
    a1 = angle + math.radians(150)
    a2 = angle - math.radians(150)
    draw.polygon([(ex, ey), (ex + head * math.cos(a1), ey + head * math.sin(a1)), (ex + head * math.cos(a2), ey + head * math.sin(a2))], fill=color)
    p = max(0.0, min(1.0, phase))
    if reverse:
        p = 1.0 - p
    px, py = sx + (ex - sx) * p, sy + (ey - sy) * p
    r = 7
    draw.ellipse((px - r, py - r, px + r, py + r), fill=WHITE, outline=color, width=2)


def draw_person(draw: ImageDraw.ImageDraw, cx: int, top: int, scale: float = 1.0, shirt: tuple[int, ...] = LIME) -> None:
    s = scale
    skin = (190, 139, 99)
    head_r = int(15 * s)
    draw.ellipse((cx - head_r, top, cx + head_r, top + 2 * head_r), fill=skin, outline=(220, 177, 137), width=max(1, int(2 * s)))
    draw.arc((cx - head_r, top - 3 * s, cx + head_r, top + 12 * s), 185, 355, fill=(40, 31, 28), width=max(2, int(5 * s)))
    body_top = top + int(29 * s)
    body_bottom = body_top + int(58 * s)
    rounded(draw, (cx - int(25 * s), body_top, cx + int(25 * s), body_bottom), shirt, None, 1, max(5, int(12 * s)))
    draw.line((cx - 18 * s, body_top + 8 * s, cx - 40 * s, body_top + 36 * s), fill=skin, width=max(4, int(8 * s)))
    draw.line((cx + 18 * s, body_top + 8 * s, cx + 39 * s, body_top + 33 * s), fill=skin, width=max(4, int(8 * s)))
    draw.line((cx - 12 * s, body_bottom - 2 * s, cx - 14 * s, body_bottom + 27 * s), fill=(46, 52, 47), width=max(5, int(10 * s)))
    draw.line((cx + 12 * s, body_bottom - 2 * s, cx + 14 * s, body_bottom + 27 * s), fill=(46, 52, 47), width=max(5, int(10 * s)))


def draw_sack(draw: ImageDraw.ImageDraw, cx: int, cy: int, scale: float = 1.0) -> None:
    s = scale
    w, h = int(31 * s), int(38 * s)
    box = (cx - w, cy - h, cx + w, cy + h)
    draw.polygon([(cx - w, cy - h + 10 * s), (cx - w + 7 * s, cy - h), (cx + w - 7 * s, cy - h), (cx + w, cy - h + 10 * s), (cx + w - 5 * s, cy + h), (cx - w + 5 * s, cy + h)], fill=(166, 127, 66), outline=(220, 182, 101))
    draw.arc((cx - w + 5 * s, cy - h + 2 * s, cx + w - 5 * s, cy - h + 20 * s), 0, 180, fill=(245, 211, 138), width=max(1, int(2 * s)))
    draw.line((cx, cy - h + 12 * s, cx, cy + h - 5 * s), fill=(125, 91, 45), width=max(1, int(2 * s)))


def draw_goat(draw: ImageDraw.ImageDraw, cx: int, cy: int, scale: float = 1.0) -> None:
    s = scale
    coat = (225, 222, 205)
    outline = (45, 52, 46)
    draw.ellipse((cx - 36 * s, cy - 21 * s, cx + 24 * s, cy + 20 * s), fill=coat, outline=outline, width=max(1, int(2 * s)))
    draw.ellipse((cx + 13 * s, cy - 36 * s, cx + 43 * s, cy - 6 * s), fill=coat, outline=outline, width=max(1, int(2 * s)))
    draw.polygon([(cx + 18 * s, cy - 31 * s), (cx + 2 * s, cy - 43 * s), (cx + 25 * s, cy - 24 * s)], fill=coat, outline=outline)
    draw.polygon([(cx + 36 * s, cy - 31 * s), (cx + 51 * s, cy - 39 * s), (cx + 41 * s, cy - 20 * s)], fill=coat, outline=outline)
    draw.line((cx + 20 * s, cy - 34 * s, cx + 17 * s, cy - 51 * s), fill=(126, 105, 67), width=max(2, int(3 * s)))
    draw.line((cx + 37 * s, cy - 33 * s, cx + 43 * s, cy - 48 * s), fill=(126, 105, 67), width=max(2, int(3 * s)))
    draw.ellipse((cx + 31 * s, cy - 25 * s, cx + 35 * s, cy - 21 * s), fill=(15, 19, 17))
    for lx in (-24, 10):
        draw.line((cx + lx * s, cy + 16 * s, cx + (lx - 2) * s, cy + 47 * s), fill=outline, width=max(2, int(3 * s)))
    draw.line((cx - 34 * s, cy - 8 * s, cx - 45 * s, cy - 17 * s), fill=outline, width=max(1, int(2 * s)))
    draw.polygon([(cx + 26 * s, cy - 7 * s), (cx + 34 * s, cy - 4 * s), (cx + 29 * s, cy + 5 * s)], fill=(165, 145, 117))


def draw_coin(draw: ImageDraw.ImageDraw, cx: int, cy: int, radius: int = 26, color: tuple[int, ...] = GOLD) -> None:
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color, outline=(255, 237, 153), width=3)
    draw.ellipse((cx - radius + 6, cy - radius + 6, cx + radius - 6, cy + radius - 6), outline=(141, 109, 22), width=2)
    draw.line((cx - radius // 3, cy, cx + radius // 3, cy), fill=(141, 109, 22), width=3)
    draw.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=(141, 109, 22))


def draw_ship(draw: ImageDraw.ImageDraw, x: int, y: int, scale: float = 1.0) -> None:
    s = scale
    draw.line((x + 4 * s, y + 88 * s, x + 190 * s, y + 88 * s), fill=BLUE, width=max(1, int(2 * s)))
    draw.polygon([(x + 18 * s, y + 62 * s), (x + 181 * s, y + 62 * s), (x + 149 * s, y + 104 * s), (x + 49 * s, y + 104 * s)], fill=(111, 69, 44), outline=(222, 167, 111))
    draw.line((x + 93 * s, y + 14 * s, x + 93 * s, y + 70 * s), fill=(230, 220, 190), width=max(1, int(3 * s)))
    draw.polygon([(x + 88 * s, y + 20 * s), (x + 40 * s, y + 58 * s), (x + 88 * s, y + 58 * s)], fill=(235, 231, 209), outline=(189, 200, 181))
    draw.polygon([(x + 100 * s, y + 25 * s), (x + 145 * s, y + 58 * s), (x + 100 * s, y + 58 * s)], fill=(244, 241, 221), outline=(189, 200, 181))
    draw.line((x + 42 * s, y + 77 * s, x + 153 * s, y + 77 * s), fill=(205, 154, 97), width=max(1, int(2 * s)))


def draw_contract(draw: ImageDraw.ImageDraw, x: int, y: int, w: int = 170, h: int = 150) -> None:
    rounded(draw, (x, y, x + w, y + h), (235, 226, 197), (203, 190, 148), 2, 10)
    draw.polygon([(x + w - 28, y), (x + w, y + 28), (x + w - 28, y + 28)], fill=(205, 192, 157))
    text(draw, (x + 16, y + 14), "FORWARD DEAL", LABEL, (34, 46, 37))
    for n, label in enumerate(("RICE · QUANTITY", "DELIVERY · AUTUMN", "PRICE · AGREED TODAY")):
        text(draw, (x + 16, y + 45 + n * 22), label, TINY, (73, 83, 68))
    draw.line((x + 18, y + h - 17, x + 82, y + h - 17), fill=(98, 112, 87), width=2)
    draw.line((x + 100, y + h - 17, x + 144, y + h - 17), fill=(98, 112, 87), width=2)
    draw.ellipse((x + w - 45, y + h - 47, x + w - 15, y + h - 17), outline=(57, 133, 83), width=3)
    draw.line((x + w - 39, y + h - 32, x + w - 31, y + h - 24), fill=(57, 133, 83), width=3)
    draw.line((x + w - 31, y + h - 24, x + w - 19, y + h - 39), fill=(57, 133, 83), width=3)


def draw_header(draw: ImageDraw.ImageDraw, fraction: float, global_time: float) -> None:
    rounded(draw, (47, 20, 89, 62), LIME, None, 1, 12)
    text(draw, (68, 41), "R", ImageFont.truetype(str(BOLD_FONT), 26), (7, 12, 11), anchor="mm")
    text(draw, (103, 22), "ROVER TRADING", LABEL, WHITE)
    text(draw, (103, 43), "VIDEO ACADEMY", TINY, LIME)
    text(draw, (1226, 25), "CHAPTER 01 · MARKET FOUNDATIONS", LABEL, WHITE, anchor="ra")
    text(draw, (1226, 46), "LESSON 01  /  05", TINY, MUTED, anchor="ra")
    draw.rounded_rectangle((48, 79, 1232, 85), radius=3, fill=(29, 42, 35))
    draw.rounded_rectangle((48, 79, 48 + int(1184 * max(0, min(1, fraction))), 85), radius=3, fill=LIME)
    # A tiny traveling light gives the chapter progress bar a subtle animation.
    glint_x = 48 + int(1184 * max(0, min(1, fraction)))
    if 48 < glint_x < 1232:
        draw.ellipse((glint_x - 5, 76, glint_x + 5, 88), fill=(211, 255, 116))


def section_header(draw: ImageDraw.ImageDraw, kicker: str, title_value: str, subtitle: str, step: int) -> None:
    text(draw, (78, 126), kicker.upper(), LABEL, LIME)
    text(draw, (78, 151), title_value, TITLE, WHITE)
    text(draw, (78, 191), subtitle, SMALL, MUTED)
    text(draw, (846, 132), f"{step:02d} / 05", MONO, MUTED, anchor="ra")
    draw.line((78, 222, 846, 222), fill=BORDER, width=1)


def scene_intro(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "The first market", "Where trading began", "The first price question: what is fair to exchange?", 1)
    rounded(draw, (105, 280, 823, 510), CARD2, BORDER, 1, 18)
    rounded(draw, (135, 315, 421, 462), (18, 31, 26), (64, 90, 65), 1, 15)
    rounded(draw, (507, 315, 793, 462), (18, 31, 26), (64, 90, 65), 1, 15)
    pill(draw, 163, 331, "WHAT I HAVE", (22, 46, 34), LIME, TINY)
    pill(draw, 541, 331, "WHAT YOU NEED", (42, 38, 21), GOLD, TINY)
    text(draw, (278, 385), "GRAIN", SUBHEAD, WHITE, anchor="mm")
    text(draw, (650, 385), "A FAIR\nEXCHANGE?", SUBHEAD, WHITE, anchor="mm", align="center")
    pulse = (math.sin(t * 2.4) + 1) / 2
    draw_arrow(draw, (420, 391), (506, 391), LIME, 4, (t * 0.35) % 1)
    draw.ellipse((454 - 7, 433 - 7, 454 + 7, 433 + 7), fill=(int(140 + 70 * pulse), int(120 + 90 * pulse), 38))
    text(draw, (464, 488), "TRADE STARTS WITH A NEED", SMALL, BODY, anchor="mm")
    pill(draw, 267, 530, "VALUE IS AGREED BETWEEN PEOPLE", CARD, LIME, TINY, BORDER, 14, 28)


def scene_barter(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Barter", "Goods for goods — no money needed", "A direct swap works when both sides accept the offer.", 1)
    rounded(draw, (86, 274, 389, 521), CARD2, BORDER, 1, 16)
    rounded(draw, (535, 274, 838, 521), CARD2, BORDER, 1, 16)
    draw_person(draw, 151, 316, 0.93, (96, 148, 95))
    draw_sack(draw, 292, 407, 0.78)
    draw_sack(draw, 340, 411, 0.68)
    text(draw, (235, 460), "FARMER", LABEL, WHITE, anchor="mm")
    text(draw, (235, 486), "HAS GRAIN  ·  WANTS GOAT", TINY, MUTED, anchor="mm")
    draw_person(draw, 594, 316, 0.93, (77, 133, 167))
    draw_goat(draw, 739, 398, 0.78)
    text(draw, (684, 460), "HERDER", LABEL, WHITE, anchor="mm")
    text(draw, (684, 486), "HAS GOAT  ·  WANTS GRAIN", TINY, MUTED, anchor="mm")
    draw_arrow(draw, (401, 357), (520, 357), GOLD, 3, (t * 0.42) % 1)
    draw_arrow(draw, (520, 423), (401, 423), LIME, 3, (t * 0.42) % 1)
    text(draw, (460, 333), "GRAIN", TINY, GOLD, anchor="mm")
    text(draw, (460, 440), "GOAT", TINY, LIME, anchor="mm")
    pill(draw, 367, 530, "BARTER = DIRECT EXCHANGE", CARD, GOLD, TINY, BORDER, 14, 28)


def mini_person_card(draw: ImageDraw.ImageDraw, x: int, role: str, has: str, wants: str, accent: tuple[int, ...]) -> None:
    rounded(draw, (x, 286, x + 232, 437), CARD2, BORDER, 1, 14)
    draw.ellipse((x + 17, 304, x + 53, 340), fill=accent, outline=(205, 223, 207), width=1)
    text(draw, (x + 35, 322), role[0], LABEL, (7, 12, 11), anchor="mm")
    text(draw, (x + 63, 306), role, LABEL, WHITE)
    text(draw, (x + 19, 359), "HAS", TINY, LIME)
    text(draw, (x + 63, 356), has, SMALL, BODY)
    text(draw, (x + 19, 389), "WANTS", TINY, GOLD)
    text(draw, (x + 76, 386), wants, SMALL, BODY)


def scene_barter_problem(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "The barter bottleneck", "Useful goods can still fail to match", "If wants do not line up, a direct trade stalls.", 1)
    mini_person_card(draw, 82, "FARMER", "GRAIN", "A GOAT", (111, 170, 103))
    mini_person_card(draw, 346, "HERDER", "A GOAT", "A POT", (100, 157, 188))
    mini_person_card(draw, 610, "POTTER", "A POT", "GRAIN", (190, 153, 90))
    draw_arrow(draw, (305, 459), (345, 459), RED, 2, (t * 0.6) % 1)
    draw_arrow(draw, (569, 459), (609, 459), RED, 2, (t * 0.6) % 1)
    for cx in (326, 590):
        draw.ellipse((cx - 13, 447, cx + 13, 473), fill=(49, 27, 28), outline=RED, width=2)
        text(draw, (cx, 460), "×", SUBHEAD, RED, anchor="mm")
    pill(draw, 294, 486, "DOUBLE COINCIDENCE OF WANTS", (47, 29, 28), RED, LABEL, (105, 53, 52), 17, 31)
    text(draw, (460, 540), "Both sides must want what the other offers — at the same time.", SMALL, BODY, anchor="mm")


def scene_money(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Commodity & currency money", "A common measure made comparison easier", "Portable, durable, divisible and trusted units reduced friction.", 2)
    rounded(draw, (84, 273, 411, 520), CARD2, BORDER, 1, 16)
    rounded(draw, (530, 273, 841, 520), CARD2, BORDER, 1, 16)
    text(draw, (247, 295), "COMMODITIES", LABEL, LIME, anchor="mm")
    draw_sack(draw, 150, 383, 0.76)
    draw_coin(draw, 246, 379, 30, (190, 198, 181))
    draw.ellipse((311, 365, 352, 402), fill=(227, 222, 204), outline=(255, 249, 228), width=2)
    draw.ellipse((323, 374, 338, 390), fill=(185, 174, 151))
    text(draw, (150, 438), "GRAIN", TINY, MUTED, anchor="mm")
    text(draw, (246, 438), "METAL", TINY, MUTED, anchor="mm")
    text(draw, (332, 438), "SALT", TINY, MUTED, anchor="mm")
    draw_arrow(draw, (421, 383), (518, 383), LIME, 3, (t * 0.36) % 1)
    # A short procession of coins implies a more portable medium of exchange.
    for i in range(3):
        coin_x = 453 + i * 22
        coin_y = 425 + int(math.sin(t * 3 + i) * 4)
        draw_coin(draw, coin_x, coin_y, 10, GOLD)
    text(draw, (685, 299), "MINTED COINS", LABEL, GOLD, anchor="mm")
    draw_coin(draw, 685, 365, 42, GOLD)
    text(draw, (685, 425), "A SHARED MEASURING STICK", TINY, BODY, anchor="mm")
    text(draw, (685, 451), "3 coins → cloth   ·   1 coin → grain", SMALL, WHITE, anchor="mm")
    pill(draw, 105, 478, "DURABLE", CARD, BODY, TINY, BORDER, 11, 25)
    pill(draw, 197, 478, "PORTABLE", CARD, BODY, TINY, BORDER, 11, 25)
    pill(draw, 297, 478, "DIVISIBLE", CARD, BODY, TINY, BORDER, 11, 25)
    text(draw, (685, 490), "Illustrative example — not a live price", TINY, MUTED, anchor="mm")


def draw_supply_chart(draw: ImageDraw.ImageDraw, x: int, title_value: str, supply_height: int, price: str, t: float, poor: bool) -> None:
    y = 280
    w = 358
    h = 231
    rounded(draw, (x, y, x + w, y + h), CARD2, BORDER, 1, 15)
    text(draw, (x + w // 2, y + 20), title_value, LABEL, WHITE, anchor="mm")
    pill(draw, x + 211, y + 38, price, (43, 37, 19), GOLD, TINY, (92, 76, 31), 11, 25)
    baseline = y + 183
    draw.line((x + 45, baseline, x + 312, baseline), fill=(96, 112, 101), width=2)
    demand_height = 91
    animated_supply = max(40, int(supply_height * (0.94 + 0.06 * math.sin(t * 2))))
    draw.rounded_rectangle((x + 86, baseline - animated_supply, x + 151, baseline), radius=7, fill=LIME)
    draw.rounded_rectangle((x + 211, baseline - demand_height, x + 276, baseline), radius=7, fill=GOLD)
    text(draw, (x + 118, baseline + 8), "SUPPLY", TINY, MUTED, anchor="ma")
    text(draw, (x + 244, baseline + 8), "DEMAND", TINY, MUTED, anchor="ma")
    label = "LESS" if poor else "MORE"
    text(draw, (x + 118, baseline - animated_supply - 21), label, TINY, LIME, anchor="mm")
    text(draw, (x + 244, baseline - demand_height - 21), "STEADY", TINY, GOLD, anchor="mm")


def scene_scarcity(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "A simple market example", "When supply tightens, price can rise", "The grain stays the same; the balance of supply and demand changes.", 2)
    draw_supply_chart(draw, 84, "GOOD HARVEST", 123, "1 COIN / BASKET", t, False)
    draw_supply_chart(draw, 466, "POOR HARVEST", 61, "3 COINS / BASKET", t, True)
    pill(draw, 196, 530, "SAME NEED FOR BREAD  ·  FEWER BASKETS", CARD, LIME, TINY, BORDER, 15, 29)


def scene_forward_setup(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Early merchant agreements", "Trade created a problem across time", "A farmer plants in spring; the final harvest price is still unknown.", 3)
    rounded(draw, (92, 285, 311, 510), CARD2, BORDER, 1, 16)
    rounded(draw, (614, 285, 833, 510), CARD2, BORDER, 1, 16)
    draw_person(draw, 174, 319, 0.95, (102, 151, 91))
    draw_person(draw, 692, 319, 0.95, (100, 143, 176))
    text(draw, (201, 454), "RICE FARMER", LABEL, WHITE, anchor="mm")
    text(draw, (201, 481), "Wants a reliable sale", TINY, MUTED, anchor="mm")
    text(draw, (723, 454), "MILLER", LABEL, WHITE, anchor="mm")
    text(draw, (723, 481), "Wants a known cost", TINY, MUTED, anchor="mm")
    draw.line((312, 366, 613, 366), fill=(80, 104, 83), width=4)
    draw.ellipse((305, 359, 319, 373), fill=LIME)
    draw.ellipse((606, 359, 620, 373), fill=GOLD)
    marker_x = int(325 + 275 * ((t * 0.12) % 1))
    draw.ellipse((marker_x - 10, 356, marker_x + 10, 376), fill=WHITE, outline=LIME, width=3)
    pill(draw, 302, 316, "SPRING", (22, 46, 34), LIME, TINY, (64, 90, 65), 13)
    pill(draw, 602, 316, "AUTUMN", (42, 38, 21), GOLD, TINY, (92, 76, 31), 13)
    text(draw, (463, 401), "PRICE\nUNKNOWN", LABEL, MUTED, anchor="mm", align="center")
    pill(draw, 309, 530, "UNCERTAINTY ACROSS TIME", CARD, GOLD, TINY, BORDER, 15, 29)


def scene_forward_contract(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Forward agreement", "Agree now. Deliver later.", "Set the quantity, delivery date and price before the harvest.", 3)
    rounded(draw, (92, 277, 307, 508), CARD2, BORDER, 1, 16)
    rounded(draw, (616, 277, 832, 508), CARD2, BORDER, 1, 16)
    draw_person(draw, 164, 311, 0.9, (102, 151, 91))
    draw_person(draw, 681, 311, 0.9, (100, 143, 176))
    text(draw, (199, 447), "FARMER", LABEL, WHITE, anchor="mm")
    text(draw, (199, 473), "Locks in a sale price", TINY, MUTED, anchor="mm")
    text(draw, (718, 447), "MILLER", LABEL, WHITE, anchor="mm")
    text(draw, (718, 473), "Locks in a purchase cost", TINY, MUTED, anchor="mm")
    draw_contract(draw, 368, 301, 187, 167)
    draw_arrow(draw, (305, 388), (361, 388), LIME, 3, (t * 0.4) % 1)
    draw_arrow(draw, (614, 416), (558, 416), GOLD, 3, (t * 0.4) % 1, True)
    pill(draw, 339, 530, "BOTH CAN PLAN — FUTURE RISK STILL EXISTS", CARD, GOLD, TINY, BORDER, 14, 29)


def scene_forward_risk(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "How to interpret the contract", "A hedge, not a crystal ball", "An agreed price manages uncertainty; it does not erase it.", 3)
    x0, y0, x1, y1 = 92, 286, 497, 493
    rounded(draw, (x0, y0, x1, y1), CARD2, BORDER, 1, 15)
    # Chart axes and agreed price.
    draw.line((x0 + 44, y1 - 34, x1 - 20, y1 - 34), fill=(105, 122, 109), width=2)
    draw.line((x0 + 44, y0 + 31, x0 + 44, y1 - 34), fill=(105, 122, 109), width=2)
    agreed_y = y0 + 107
    for dash_x in range(x0 + 44, x1 - 20, 16):
        draw.line((dash_x, agreed_y, min(dash_x + 8, x1 - 20), agreed_y), fill=GOLD, width=2)
    text(draw, (x0 + 53, agreed_y - 24), "AGREED PRICE", TINY, GOLD)
    path1 = [(x0 + 51, y0 + 154), (x0 + 117, y0 + 130), (x0 + 188, y0 + 176), (x0 + 260, y0 + 159), (x0 + 330, y0 + 183)]
    path2 = [(x0 + 51, y0 + 154), (x0 + 117, y0 + 119), (x0 + 188, y0 + 94), (x0 + 260, y0 + 68), (x0 + 330, y0 + 52)]
    for path, color in ((path1, BLUE), (path2, LIME)):
        for a, b in zip(path, path[1:]):
            draw.line((*a, *b), fill=color, width=3)
        px, py = path[-2]
        ex, ey = path[-1]
        point = ((t * 0.6) % 1)
        draw.ellipse((px + (ex - px) * point - 5, py + (ey - py) * point - 5, px + (ex - px) * point + 5, py + (ey - py) * point + 5), fill=WHITE, outline=color, width=2)
    text(draw, (x0 + 45, y1 - 24), "TODAY", TINY, MUTED)
    text(draw, (x1 - 22, y1 - 24), "AUTUMN", TINY, MUTED, anchor="ra")
    rounded(draw, (522, 285, 839, 354), (18, 39, 29), (58, 90, 61), 1, 13)
    text(draw, (543, 300), "IF MARKET PRICE FALLS", TINY, LIME)
    text(draw, (543, 322), "Farmer keeps the higher agreed sale.", SMALL, BODY)
    rounded(draw, (522, 369, 839, 438), (40, 36, 20), (92, 76, 31), 1, 13)
    text(draw, (543, 384), "IF MARKET PRICE RISES", TINY, GOLD)
    text(draw, (543, 406), "Miller keeps the lower agreed cost.", SMALL, BODY)
    text(draw, (680, 466), "MESOPOTAMIA  ·  VENICE  ·  DOJIMA", TINY, MUTED, anchor="mm")
    pill(draw, 555, 530, "CERTAINTY FOR BOTH SIDES  ·  NO GUARANTEED PROFIT", CARD, BLUE, TINY, BORDER, 12, 29)


def scene_shares(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Amsterdam · 1602", "A company could be divided into shares", "A share represents a small ownership claim — not a promised return.", 4)
    rounded(draw, (84, 273, 315, 520), CARD2, BORDER, 1, 15)
    rounded(draw, (342, 273, 578, 520), CARD2, BORDER, 1, 15)
    rounded(draw, (605, 273, 841, 520), CARD2, BORDER, 1, 15)
    text(draw, (199, 294), "FUND THE VOYAGE", LABEL, WHITE, anchor="mm")
    draw_ship(draw, 104, 338, 0.95)
    text(draw, (199, 484), "Investors helped fund", TINY, MUTED, anchor="mm")
    text(draw, (199, 502), "costly, risky journeys", TINY, MUTED, anchor="mm")
    text(draw, (460, 294), "OWNERSHIP UNITS", LABEL, WHITE, anchor="mm")
    gx, gy, cell, gap = 380, 326, 12, 4
    selected = int((t * 2.5) % 100)
    for i in range(100):
        row, col = divmod(i, 10)
        xx, yy = gx + col * (cell + gap), gy + row * (cell + gap)
        fill = LIME if i == selected else (45, 64, 52)
        draw.rounded_rectangle((xx, yy, xx + cell, yy + cell), radius=3, fill=fill, outline=(92, 117, 91), width=1)
    text(draw, (460, 499), "1 SHARE  /  100", TINY, LIME, anchor="mm")
    text(draw, (723, 294), "A PUBLIC MARKET", LABEL, WHITE, anchor="mm")
    pill(draw, 630, 320, "BUYERS BID ↑", (18, 45, 31), LIME, TINY, (59, 92, 61), 12, 28)
    pill(draw, 630, 359, "SELLERS OFFER ↓", (47, 29, 28), RED, TINY, (105, 53, 52), 12, 28)
    # Price marker moves between buyer-led and seller-led zones.
    marker = 0.5 + 0.34 * math.sin(t * 0.9)
    bar_x0, bar_x1, bar_y = 640, 818, 432
    draw.rounded_rectangle((bar_x0, bar_y, bar_x1, bar_y + 9), radius=4, fill=(55, 69, 60))
    mx = int(bar_x0 + (bar_x1 - bar_x0) * marker)
    draw.ellipse((mx - 9, bar_y - 7, mx + 9, bar_y + 16), fill=GOLD, outline=WHITE, width=2)
    text(draw, (723, 474), "PRICE CHANGES WITH EXPECTATIONS", TINY, MUTED, anchor="mm")
    pill(draw, 355, 530, "EARLY CONTINUOUS PUBLIC SECURITIES MARKET", CARD, GOLD, TINY, BORDER, 13, 29)


def scene_price_agreement(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "Price discovery", "More buyers or more sellers can move price", "A market price reflects what participants agree on right now.", 4)
    rounded(draw, (89, 276, 838, 511), CARD2, BORDER, 1, 16)
    # Line chart.
    chart = (128, 304, 803, 446)
    draw.line((chart[0], chart[3], chart[2], chart[3]), fill=(91, 108, 98), width=2)
    draw.line((chart[0], chart[1], chart[0], chart[3]), fill=(91, 108, 98), width=2)
    pts = []
    for i in range(8):
        px = chart[0] + i * (chart[2] - chart[0]) / 7
        py = chart[3] - (54 + 32 * math.sin(i * 0.92 + t * 0.65))
        pts.append((px, py))
    for a, b in zip(pts, pts[1:]):
        draw.line((*a, *b), fill=LIME if math.sin(t * 0.65) > 0 else GOLD, width=4)
    px, py = pts[-1]
    draw.ellipse((px - 8, py - 8, px + 8, py + 8), fill=WHITE, outline=LIME, width=3)
    pill(draw, 145, 465, "BUYERS VALUE THE OUTLOOK", (18, 45, 31), LIME, TINY, (59, 92, 61), 12, 27)
    pill(draw, 531, 465, "SELLERS MAY DISAGREE", (47, 29, 28), RED, TINY, (105, 53, 52), 12, 27)
    text(draw, (463, 540), "A share's price is not a guaranteed measure of its worth.", SMALL, BODY, anchor="mm")


def draw_small_icon(draw: ImageDraw.ImageDraw, kind: str, cx: int, cy: int, phase: float) -> None:
    if kind == "GRAIN":
        draw_sack(draw, cx, cy + 6, 0.48)
    elif kind == "COINS":
        draw_coin(draw, cx - 10, cy + 2, 17, GOLD)
        draw_coin(draw, cx + 13, cy - 6, 17, (194, 203, 184))
    elif kind == "FORWARD":
        rounded(draw, (cx - 25, cy - 23, cx + 25, cy + 23), (225, 216, 188), (171, 158, 124), 1, 5)
        draw.line((cx - 15, cy - 9, cx + 15, cy - 9), fill=(77, 94, 71), width=2)
        draw.line((cx - 15, cy, cx + 7, cy), fill=(77, 94, 71), width=2)
        draw.line((cx - 15, cy + 9, cx + 14, cy + 9), fill=(77, 94, 71), width=2)
    elif kind == "SHARES":
        rounded(draw, (cx - 25, cy - 22, cx + 25, cy + 22), (31, 45, 36), LIME, 2, 4)
        for row in range(2):
            for col in range(3):
                xx = cx - 17 + col * 12
                yy = cy - 13 + row * 14
                draw.rectangle((xx, yy, xx + 7, yy + 7), fill=LIME if (row == 0 and col == 0) else (86, 114, 90))
    else:
        pts = [(cx - 25, cy + 15), (cx - 12, cy + 3), (cx, cy + 8), (cx + 12, cy - 13), (cx + 27, cy - 22)]
        for a, b in zip(pts, pts[1:]):
            draw.line((*a, *b), fill=LIME, width=3)
        draw.line((cx - 27, cy + 24, cx + 29, cy + 24), fill=(87, 102, 92), width=1)


def scene_timeline(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "A short history of markets", "The tools evolved — the exchange stayed", "From useful goods to digital screens, each step made matching easier.", 5)
    items = [("BARTER", "GRAIN", "Direct swap"), ("MONEY", "COINS", "Common measure"), ("FORWARD", "FORWARD", "Future terms"), ("SHARES", "SHARES", "Ownership"), ("TODAY", "CHART", "Digital orders")]
    xs = [82, 236, 390, 544, 698]
    for index, (label, icon, desc) in enumerate(items):
        x = xs[index]
        active = (int(t * 0.65) % len(items)) == index
        outline = LIME if active else BORDER
        rounded(draw, (x, 303, x + 135, 482), (20, 30, 26) if active else CARD2, outline, 2 if active else 1, 15)
        draw_small_icon(draw, icon, x + 67, 365, t)
        text(draw, (x + 67, 420), label, LABEL, LIME if active else WHITE, anchor="mm")
        text(draw, (x + 67, 450), desc, TINY, MUTED, anchor="mm")
        if index < len(items) - 1:
            draw_arrow(draw, (x + 137, 386), (xs[index + 1] - 4, 386), LIME if active else (74, 91, 78), 2, (t * 0.3) % 1)
    pill(draw, 246, 530, "BARTER  →  COINS  →  CONTRACTS  →  SHARES  →  CHARTS", CARD, LIME, TINY, BORDER, 15, 29)


def scene_takeaway(draw: ImageDraw.ImageDraw, t: float) -> None:
    section_header(draw, "The key takeaway", "The tools changed. People did not.", "Scarcity, expectations and emotion still shape every price.", 5)
    rounded(draw, (92, 276, 839, 393), (18, 34, 27), (62, 96, 60), 2, 17)
    text(draw, (465, 316), "Every market price is a temporary", SUBHEAD, WHITE, anchor="mm")
    text(draw, (465, 352), "meeting point between buyers and sellers.", SUBHEAD, LIME, anchor="mm")
    # Balance beam: supply and demand remain in motion.
    beam_angle = math.sin(t * 1.2) * 0.08
    cx, cy = 465, 452
    half = 218
    dx, dy = half * math.cos(beam_angle), half * math.sin(beam_angle)
    draw.line((cx - dx, cy + dy, cx + dx, cy - dy), fill=(194, 207, 190), width=6)
    draw.polygon([(cx, cy + 4), (cx - 43, 519), (cx + 43, 519)], fill=(69, 89, 69), outline=LIME)
    draw.line((cx - dx, cy + dy, cx - dx, cy + dy + 37), fill=BLUE, width=2)
    draw.line((cx + dx, cy - dy, cx + dx, cy - dy + 37), fill=GOLD, width=2)
    draw.arc((cx - dx - 52, cy + dy + 20, cx - dx + 52, cy + dy + 56), 0, 180, fill=BLUE, width=3)
    draw.arc((cx + dx - 52, cy - dy + 20, cx + dx + 52, cy - dy + 56), 0, 180, fill=GOLD, width=3)
    text(draw, (247, 540), "SUPPLY", LABEL, BLUE, anchor="mm")
    text(draw, (681, 540), "DEMAND", LABEL, GOLD, anchor="mm")
    text(draw, (465, 566), "Quick check: name one buyer, one seller, and why each accepts a price.", TINY, BODY, anchor="mm")


def get_scene_index(segment: int, progress: float) -> str:
    if segment == 0:
        if progress < 0.18:
            return "intro"
        if progress < 0.62:
            return "barter"
        return "barter_problem"
    if segment == 1:
        return "money" if progress < 0.53 else "scarcity"
    if segment == 2:
        if progress < 0.27:
            return "forward_setup"
        if progress < 0.70:
            return "forward_contract"
        return "forward_risk"
    if segment == 3:
        return "shares" if progress < 0.55 else "price_agreement"
    return "timeline" if progress < 0.47 else "takeaway"


def draw_scene(draw: ImageDraw.ImageDraw, scene: str, local_time: float, progress: float) -> None:
    funcs = {
        "intro": scene_intro,
        "barter": scene_barter,
        "barter_problem": scene_barter_problem,
        "money": scene_money,
        "scarcity": scene_scarcity,
        "forward_setup": scene_forward_setup,
        "forward_contract": scene_forward_contract,
        "forward_risk": scene_forward_risk,
        "shares": scene_shares,
        "price_agreement": scene_price_agreement,
        "timeline": scene_timeline,
        "takeaway": scene_takeaway,
    }
    funcs[scene](draw, local_time)


def draw_presenter(frame: Image.Image, presenter: Image.Image, global_time: float) -> None:
    draw = ImageDraw.Draw(frame)
    x0, y0, x1, y1 = 908, 108, 1232, 595
    pulse = (math.sin(global_time * 3.6) + 1) / 2
    outline = (int(69 + 55 * pulse), int(105 + 70 * pulse), int(55 + 30 * pulse))
    rounded(draw, (x0, y0, x1, y1), CARD, outline, 2, 20)
    px, py, pw, ph = 920, 120, 300, 378
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw - 1, ph - 1), radius=15, fill=255)
    frame.paste(presenter, (px, py), mask)
    # A dark lower edge integrates the portrait with its on-screen presenter card.
    fade = Image.new("RGBA", (pw, 78), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fade)
    for yy in range(78):
        alpha = int(10 + yy * 2.4)
        fd.line((0, yy, pw, yy), fill=(7, 12, 11, min(220, alpha)))
    frame.paste(fade, (px, py + ph - 78), fade)
    draw = ImageDraw.Draw(frame)
    text(draw, (937, 511), "ON-SCREEN PRESENTER", TINY, MUTED)
    text(draw, (937, 532), "ROVER TRADING  ·  LESSON 01", LABEL, WHITE)
    # The pulsing bars make the narration visibly active while the presenter is explaining.
    base_y = 574
    for index in range(11):
        wave = abs(math.sin(global_time * 5.1 + index * 0.67))
        height = 5 + int(19 * wave)
        x = 939 + index * 13
        draw.rounded_rectangle((x, base_y - height, x + 7, base_y), radius=3, fill=LIME if index % 3 else GOLD)
    dot_y = 573
    draw.ellipse((1090, dot_y - 5, 1100, dot_y + 5), fill=LIME)
    text(draw, (1110, 566), "SPEAKING", TINY, LIME)


def draw_caption(draw: ImageDraw.ImageDraw, caption_value: str) -> None:
    rounded(draw, (48, 610, 1232, 697), (12, 19, 16), BORDER, 1, 15)
    rounded(draw, (62, 626, 68, 681), LIME, None, 1, 3)
    lines = wrapped(caption_value, CAPTION, 1115)
    if len(lines) > 2:
        caption_font = ImageFont.truetype(str(BOLD_FONT), 18)
        lines = wrapped(caption_value, caption_font, 1115)
    else:
        caption_font = CAPTION
    if len(lines) > 2:
        lines = lines[:2]
    line_h = caption_font.size + 5
    y = 610 + (87 - len(lines) * line_h) // 2
    text(draw, (87, y), "\n".join(lines), caption_font, WHITE, spacing=4)


def make_frame(global_time: float, total_duration: float, durations: list[float], captions: list[list[tuple[float, float, str]]], presenter: Image.Image) -> Image.Image:
    frame = BACKGROUND.copy()
    draw = ImageDraw.Draw(frame)
    fraction = global_time / total_duration if total_duration else 0
    draw_header(draw, fraction, global_time)
    rounded(draw, (48, 108, 880, 595), CARD, BORDER, 1, 20)
    elapsed = global_time
    segment = len(durations) - 1
    local_time = 0.0
    for i, duration in enumerate(durations):
        if elapsed < duration or i == len(durations) - 1:
            segment = i
            local_time = max(0.0, min(duration, elapsed))
            break
        elapsed -= duration
    progress = local_time / durations[segment] if durations[segment] else 0
    scene = get_scene_index(segment, progress)
    draw_scene(draw, scene, local_time, progress)
    draw_presenter(frame, presenter, global_time)
    sentence = captions[segment][-1][2]
    for start, end, candidate in captions[segment]:
        if start <= local_time < end or (candidate == captions[segment][-1][2] and local_time >= start):
            sentence = candidate
            break
    draw_caption(draw, sentence)
    return frame.convert("RGB")


def main() -> None:
    sections = load_script_sections()
    audio_paths = [ASSETS / f"narration-{i:02d}.mp3" for i in range(1, 6)]
    for path in audio_paths:
        if not path.exists():
            raise SystemExit(f"Missing generated narration: {path}")
    presenter_path = ASSETS / "presenter.png"
    if not presenter_path.exists():
        raise SystemExit(f"Missing presenter portrait: {presenter_path}")
    durations = [get_audio_duration(path) for path in audio_paths]
    total_duration = sum(durations)
    if not (180 <= total_duration <= 300):
        raise SystemExit(f"Narration is {total_duration:.1f}s; target is 3–5 minutes.")
    caption_schedules = [build_caption_schedule(text_value, duration) for text_value, duration in zip(sections, durations)]
    presenter = ImageOps.fit(Image.open(presenter_path).convert("RGB"), (300, 378), centering=(0.5, 0.37))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    list_path = ASSETS / "audio-concat-list.txt"
    with list_path.open("w", encoding="utf-8") as handle:
        for path in audio_paths:
            handle.write(f"file '{path.as_posix()}'\n")

    frame_count = math.ceil(total_duration * SOURCE_FPS)
    command = [
        FFMPEG, "-y", "-hide_banner", "-loglevel", "warning",
        "-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{WIDTH}x{HEIGHT}",
        "-framerate", str(SOURCE_FPS), "-i", "-",
        "-f", "concat", "-safe", "0", "-i", str(list_path),
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf", f"fps={OUTPUT_FPS},format=yuv420p",
        "-af", "highpass=f=75,lowpass=f=15000,loudnorm=I=-16:LRA=7:TP=-1.5",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-fps_mode", "cfr", "-r", str(OUTPUT_FPS),
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest", str(OUTPUT),
    ]
    print(f"Rendering {total_duration:.2f}s ({total_duration / 60:.2f} min) at {SOURCE_FPS} source fps → {OUTPUT_FPS} fps...")
    stderr_log = ROOT / "video-academy" / "render-ffmpeg.log"
    try:
        with stderr_log.open("w", encoding="utf-8") as log:
            proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
            assert proc.stdin is not None
            try:
                for frame_no in range(frame_count):
                    timestamp = frame_no / SOURCE_FPS
                    image = make_frame(timestamp, total_duration, durations, caption_schedules, presenter)
                    proc.stdin.write(image.tobytes())
                    if (frame_no + 1) % (SOURCE_FPS * 20) == 0:
                        print(f"  rendered {min(timestamp + 1 / SOURCE_FPS, total_duration):.0f}s / {total_duration:.0f}s", flush=True)
                proc.stdin.close()
            except BrokenPipeError:
                pass
            code = proc.wait()
        if code != 0:
            tail = stderr_log.read_text(encoding="utf-8", errors="replace")[-5000:]
            raise SystemExit(f"ffmpeg failed with exit code {code}:\n{tail}")
    finally:
        list_path.unlink(missing_ok=True)
    stderr_log.unlink(missing_ok=True)
    print(f"Created {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size / (1024 * 1024):.1f} MB)")
    print(f"Narration runtime: {total_duration / 60:.2f} minutes")


if __name__ == "__main__":
    main()
