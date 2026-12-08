#!/usr/bin/env python3
"""Render Chapter 1, Lesson 2 using the shared Rover video template."""
from __future__ import annotations

import math
import re
import subprocess
from pathlib import Path

import render_history_video as base
from PIL import Image, ImageDraw, ImageOps

ROOT = base.ROOT
ASSETS = ROOT / "video-academy" / "assets"
TRANSCRIPT = ROOT / "video-academy" / "start-of-modern-trading.md"
OUTPUT = ROOT / "public" / "videos" / "start-of-modern-trading.mp4"
AUDIO_PATHS = [ASSETS / f"modern-{i:02d}.mp3" for i in range(1, 6)]


def load_sections() -> list[str]:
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
        raise SystemExit(f"Expected five narration sections, found {len(sections)}.")
    return sections


def header(draw: ImageDraw.ImageDraw, fraction: float, global_time: float) -> None:
    base.rounded(draw, (47, 20, 89, 62), base.LIME, None, 1, 12)
    base.text(draw, (68, 41), "R", ImageFont26, (7, 12, 11), anchor="mm")
    base.text(draw, (103, 22), "ROVER TRADING", base.LABEL, base.WHITE)
    base.text(draw, (103, 43), "VIDEO ACADEMY", base.TINY, base.LIME)
    base.text(draw, (1226, 25), "CHAPTER 01 · MARKET FOUNDATIONS", base.LABEL, base.WHITE, anchor="ra")
    base.text(draw, (1226, 46), "LESSON 02  /  05", base.TINY, base.MUTED, anchor="ra")
    draw.rounded_rectangle((48, 79, 1232, 85), radius=3, fill=(29, 42, 35))
    fill_x = 48 + int(1184 * max(0, min(1, fraction)))
    draw.rounded_rectangle((48, 79, fill_x, 85), radius=3, fill=base.LIME)
    if 48 < fill_x < 1232:
        draw.ellipse((fill_x - 5, 76, fill_x + 5, 88), fill=(211, 255, 116))


# Keep the template's typeface without constructing a font for every frame.
from PIL import ImageFont
ImageFont26 = ImageFont.truetype(str(base.BOLD_FONT), 26)


def heading(draw: ImageDraw.ImageDraw, kicker: str, title: str, subtitle: str) -> None:
    base.section_header(draw, kicker, title, subtitle, 2)


def center(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, font=base.FONT, color=base.WHITE) -> None:
    base.text(draw, (x, y), value, font, color, anchor="mm", align="center")


def laptop(draw: ImageDraw.ImageDraw, x: int, y: int, w: int = 140, h: int = 94) -> None:
    base.rounded(draw, (x, y, x + w, y + h), (10, 18, 16), (123, 150, 125), 2, 9)
    draw.rectangle((x + 10, y + 10, x + w - 10, y + h - 13), fill=(18, 30, 27), outline=(58, 78, 63))
    draw.line((x - 10, y + h + 7, x + w + 10, y + h + 7), fill=(176, 190, 174), width=4)
    draw.line((x + 18, y + h, x + w - 18, y + h), fill=(112, 130, 115), width=2)


def candlestick_chart(draw: ImageDraw.ImageDraw, x: int, y: int, w: int, h: int, phase: float = 0.0) -> None:
    draw.line((x, y + h, x + w, y + h), fill=(87, 103, 92), width=2)
    draw.line((x, y, x, y + h), fill=(87, 103, 92), width=2)
    values = [0.57, 0.47, 0.60, 0.43, 0.53, 0.34, 0.45, 0.28, 0.38, 0.22, 0.32, 0.18]
    step = w / (len(values) + 1)
    prev = y + int(h * values[0])
    for i, value in enumerate(values):
        xmid = int(x + (i + 1) * step)
        wobble = math.sin(phase * 2 + i * 0.8) * 2
        open_y = int(prev + wobble)
        close_y = int(y + h * value)
        high_y = min(open_y, close_y) - 13
        low_y = max(open_y, close_y) + 13
        color = base.LIME if close_y < open_y else base.RED
        draw.line((xmid, high_y, xmid, low_y), fill=color, width=2)
        draw.rectangle((xmid - 5, min(open_y, close_y), xmid + 5, max(open_y, close_y) + 1), fill=color)
        prev = close_y


def scene_map(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Three shifts", "How trading moved onto the screen", "Rules changed, orders travelled, and access widened.")
    cards = [
        (82, "CURRENCIES", "FIXED → FLOAT", "Rates can move", base.GOLD),
        (347, "EXECUTION", "FLOOR → NETWORK", "Orders connect", base.LIME),
        (612, "ACCESS", "DESK → DEVICE", "Charts go retail", base.BLUE),
    ]
    for index, (x, label, change, sub, accent) in enumerate(cards):
        active = int((t * 0.7) % 3) == index
        base.rounded(draw, (x, 295, x + 224, 507), base.CARD2, accent if active else base.BORDER, 2 if active else 1, 16)
        base.pill(draw, x + 22, 314, label, (19, 31, 25), accent, base.TINY, base.BORDER, 12, 26)
        if index == 0:
            base.draw_coin(draw, x + 112, 390, 34, base.GOLD)
            draw.line((x + 65, 442, x + 159, 442), fill=(102, 116, 99), width=3)
            draw.line((x + 112, 429, x + 112, 455), fill=(102, 116, 99), width=2)
        elif index == 1:
            base.draw_arrow(draw, (x + 57, 397), (x + 168, 397), accent, 4, (t * 0.38) % 1)
            base.draw_arrow(draw, (x + 168, 429), (x + 57, 429), base.GOLD, 3, (t * 0.34) % 1)
        else:
            laptop(draw, x + 50, 364, 125, 77)
        center(draw, x + 112, 464, change, base.LABEL, accent)
        center(draw, x + 112, 488, sub, base.TINY, base.MUTED)
    base.pill(draw, 225, 535, "MORE ACCESS ≠ LESS RISK", base.CARD, base.WHITE, base.TINY, base.BORDER, 16, 28)


def scene_fixed_rates(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Currency arrangements", "From a fixed link to floating rates", "The shift unfolded over several years—not in one instant.")
    base.rounded(draw, (84, 284, 428, 515), base.CARD2, base.BORDER, 1, 16)
    base.rounded(draw, (452, 284, 842, 515), base.CARD2, base.BORDER, 1, 16)
    center(draw, 256, 307, "BRETTON WOODS", base.LABEL, base.WHITE)
    base.draw_coin(draw, 166, 376, 32, base.GOLD)
    center(draw, 166, 425, "GOLD", base.TINY, base.GOLD)
    base.draw_arrow(draw, (205, 376), (286, 376), base.GOLD, 3, (t * 0.3) % 1)
    base.rounded(draw, (297, 346, 386, 405), (20, 38, 30), (72, 112, 67), 1, 12)
    center(draw, 341, 364, "US DOLLAR", base.TINY, base.LIME)
    center(draw, 341, 387, "CONVERTIBLE", base.TINY, base.WHITE)
    center(draw, 256, 475, "Many currencies linked to the dollar", base.TINY, base.MUTED)
    center(draw, 647, 307, "THE TRANSITION", base.LABEL, base.WHITE)
    points = [(496, "1944", "Bretton Woods"), (647, "1971", "Gold link suspended"), (798, "1973", "Major floats expand")]
    draw.line((496, 380, 798, 380), fill=(73, 94, 78), width=4)
    for i, (x, year, label) in enumerate(points):
        color = base.LIME if int(t * 0.45) % 3 == i else base.GOLD
        draw.ellipse((x - 9, 371, x + 9, 389), fill=color, outline=base.WHITE, width=1)
        center(draw, x, 414, year, base.LABEL, color)
        center(draw, x, 448, label, base.TINY, base.MUTED)
    base.pill(draw, 559, 472, "RATES CAN MOVE WITH SUPPLY & DEMAND", base.CARD, base.LIME, base.TINY, base.BORDER, 12, 26)


def scene_rand_example(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Hypothetical currency example", "A stronger dollar changes the rand cost", "The invoice stays the same; the exchange rate changes.")
    base.rounded(draw, (84, 282, 438, 520), base.CARD2, base.BORDER, 1, 16)
    base.rounded(draw, (461, 282, 842, 520), base.CARD2, base.BORDER, 1, 16)
    center(draw, 261, 307, "IMPORTER · $100 INVOICE", base.LABEL, base.WHITE)
    base.pill(draw, 108, 332, "R18 / USD  →  R1,800", (18, 44, 30), base.LIME, base.SMALL, (59, 92, 61), 13, 34)
    base.pill(draw, 108, 379, "R20 / USD  →  R2,000", (47, 29, 28), base.RED, base.SMALL, (105, 53, 52), 13, 34)
    candlestick_chart(draw, 128, 435, 260, 51, t)
    center(draw, 261, 501, "More rand needed when USD strengthens", base.TINY, base.MUTED)
    center(draw, 651, 307, "EXPORTER · SAME USD REVENUE", base.LABEL, base.WHITE)
    base.draw_arrow(draw, (510, 377), (789, 377), base.GOLD, 4, (t * 0.4) % 1)
    base.pill(draw, 516, 350, "USD EARNINGS", base.CARD, base.GOLD, base.TINY, base.BORDER, 12, 26)
    base.pill(draw, 570, 412, "CONVERT TO RAND", base.CARD, base.LIME, base.TINY, base.BORDER, 12, 26)
    center(draw, 651, 474, "Same dollar income can convert to more rand.", base.TINY, base.MUTED)
    center(draw, 651, 496, "ILLUSTRATIVE ONLY · NOT A LIVE QUOTE", base.TINY, base.RED)


def scene_floor(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Before digital networks", "Open-outcry trading happened in person", "Traders called prices; brokers brought interest together on the floor.")
    base.rounded(draw, (84, 282, 842, 520), base.CARD2, base.BORDER, 1, 16)
    center(draw, 463, 306, "TRADING FLOOR", base.LABEL, base.WHITE)
    floor_y = 455
    draw.ellipse((178, 335, 748, 465), outline=(69, 94, 75), width=3)
    draw.ellipse((262, 352, 665, 451), outline=(57, 78, 64), width=2)
    positions = [(245, 346), (357, 329), (464, 345), (575, 329), (680, 348)]
    shirts = [(98, 149, 98), (83, 138, 171), (174, 127, 77), (117, 128, 171), (115, 158, 112)]
    for i, ((x, y), shirt) in enumerate(zip(positions, shirts)):
        base.draw_person(draw, x, y, 0.68, shirt)
        draw.ellipse((x - 27, y - 7 + int(3 * math.sin(t * 4 + i)), x + 27, y + 47 + int(3 * math.sin(t * 4 + i))), outline=base.GOLD if i % 2 else base.LIME, width=2)
    base.pill(draw, 155, 475, "BUY · BID", (18, 45, 31), base.LIME, base.TINY, (59, 92, 61), 14, 27)
    base.pill(draw, 369, 475, "BROKER MATCHES", base.CARD, base.WHITE, base.TINY, base.BORDER, 14, 27)
    base.pill(draw, 600, 475, "SELL · ASK", (47, 29, 28), base.RED, base.TINY, (105, 53, 52), 14, 27)


def scene_nasdaq(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "NASDAQ · 1971", "Electronic quotations put prices on screens", "NASDAQ began as an automated quotation system—not a trading pit.")
    base.rounded(draw, (96, 280, 831, 520), (10, 17, 16), (63, 86, 70), 1, 16)
    # Terminal frame and monochrome quote rows.
    base.rounded(draw, (124, 302, 801, 453), (18, 31, 27), (68, 97, 74), 2, 10)
    center(draw, 462, 326, "ELECTRONIC QUOTATION BOARD", base.LABEL, base.LIME)
    rows = [("PAIR A", "BID 100", "ASK 101"), ("PAIR B", "BID 208", "ASK 210"), ("PAIR C", "BID 54", "ASK 55")]
    for i, row in enumerate(rows):
        y = 352 + i * 29
        if i == (int(t * 1.1) % 3):
            draw.rounded_rectangle((151, y - 4, 771, y + 22), radius=5, fill=(29, 49, 35))
        base.text(draw, (171, y), row[0], base.MONO, base.WHITE)
        base.text(draw, (394, y), row[1], base.MONO, base.LIME)
        base.text(draw, (598, y), row[2], base.MONO, base.GOLD)
    base.pill(draw, 192, 474, "SEE DEALER QUOTES", base.CARD, base.LIME, base.TINY, base.BORDER, 14, 27)
    base.pill(draw, 496, 474, "NO OPEN-OUTCRY FLOOR", base.CARD, base.BLUE, base.TINY, base.BORDER, 14, 27)


def scene_matching(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Electronic order networks", "Compatible orders can meet digitally", "A simple example: a buyer’s bid and a seller’s ask both reach 100.")
    base.rounded(draw, (89, 284, 837, 516), base.CARD2, base.BORDER, 1, 16)
    base.rounded(draw, (118, 317, 351, 428), (18, 44, 30), (59, 92, 61), 1, 13)
    base.rounded(draw, (577, 317, 808, 428), (47, 29, 28), (105, 53, 52), 1, 13)
    center(draw, 234, 343, "BUYER BID", base.LABEL, base.LIME)
    center(draw, 234, 383, "100", base.BIG, base.WHITE)
    center(draw, 692, 343, "SELLER ASK", base.LABEL, base.RED)
    center(draw, 692, 383, "100", base.BIG, base.WHITE)
    draw.line((352, 373, 576, 373), fill=(80, 102, 84), width=4)
    match_x = int(360 + 208 * ((t * 0.4) % 1))
    draw.ellipse((match_x - 10, 363, match_x + 10, 383), fill=base.WHITE, outline=base.LIME, width=3)
    base.pill(draw, 410, 338, "MATCH", (24, 55, 33), base.LIME, base.LABEL, (69, 113, 73), 16, 31)
    center(draw, 463, 465, "Faster updates broaden access — they do not guarantee a fill.", base.SMALL, base.BODY)
    center(draw, 463, 492, "SPREAD · LIQUIDITY · VOLATILITY · ORDER TYPE STILL MATTER", base.TINY, base.MUTED)


def scene_retail_tools(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Retail access", "The internet brought charts to everyday traders", "Online brokers and platforms put market tools on a laptop or phone.")
    base.rounded(draw, (91, 283, 438, 521), base.CARD2, base.BORDER, 1, 16)
    base.rounded(draw, (462, 283, 837, 521), base.CARD2, base.BORDER, 1, 16)
    center(draw, 264, 307, "TOOLS ON A SCREEN", base.LABEL, base.WHITE)
    laptop(draw, 142, 344, 145, 94)
    # Phone silhouette
    base.rounded(draw, (318, 348, 377, 455), (9, 16, 15), (132, 151, 133), 2, 11)
    draw.rounded_rectangle((326, 359, 369, 440), radius=5, fill=(21, 35, 30))
    candlestick_chart(draw, 332, 374, 31, 50, t)
    base.pill(draw, 115, 469, "MT4 / MT5", base.CARD, base.LIME, base.TINY, base.BORDER, 11, 25)
    base.pill(draw, 238, 469, "TRADINGVIEW", base.CARD, base.BLUE, base.TINY, base.BORDER, 11, 25)
    center(draw, 649, 307, "A RETAIL USER CAN VIEW", base.LABEL, base.WHITE)
    base.pill(draw, 508, 342, "CANDLESTICKS", (18, 45, 31), base.LIME, base.TINY, (59, 92, 61), 12, 27)
    base.pill(draw, 666, 342, "TIMEFRAMES", (42, 38, 21), base.GOLD, base.TINY, (92, 76, 31), 12, 27)
    base.pill(draw, 544, 383, "QUOTES", base.CARD, base.BLUE, base.TINY, base.BORDER, 12, 27)
    base.pill(draw, 660, 383, "ORDER CONTROLS", base.CARD, base.WHITE, base.TINY, base.BORDER, 12, 27)
    center(draw, 649, 452, "Access is easier; judgement is still yours.", base.SMALL, base.BODY)
    center(draw, 649, 482, "DEMO FIRST", base.TINY, base.LIME)


def scene_demo_chart(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Practice example", "Easy access doesn't make a trade wise", "Use a demo chart to practise a plan before placing a live order.")
    base.rounded(draw, (86, 280, 594, 522), base.CARD2, base.BORDER, 1, 16)
    base.rounded(draw, (612, 280, 844, 522), (12, 20, 17), base.BORDER, 1, 16)
    base.pill(draw, 106, 297, "EUR / USD · 1H · DEMO", (20, 43, 31), base.LIME, base.TINY, (59, 92, 61), 13, 27)
    candlestick_chart(draw, 119, 346, 433, 129, t)
    # An example level, a hypothetical entry and stop line.
    for xx in range(134, 547, 18):
        draw.line((xx, 397, min(xx + 8, 547), 397), fill=base.GOLD, width=2)
        draw.line((xx, 441, min(xx + 8, 547), 441), fill=base.RED, width=2)
    base.text(draw, (121, 487), "LEVEL", base.TINY, base.GOLD)
    center(draw, 728, 310, "BEFORE A PRACTICE ORDER", base.TINY, base.MUTED)
    base.pill(draw, 644, 341, "1 · CHECK SPREAD", base.CARD, base.WHITE, base.TINY, base.BORDER, 11, 28)
    base.pill(draw, 644, 379, "2 · SET INVALIDATION", base.CARD, base.GOLD, base.TINY, base.BORDER, 11, 28)
    base.pill(draw, 644, 417, "3 · SIZE THE RISK", base.CARD, base.LIME, base.TINY, base.BORDER, 11, 28)
    center(draw, 728, 475, "A market order may slip", base.TINY, base.RED)
    center(draw, 728, 494, "in a fast market.", base.TINY, base.MUTED)


def scene_stack(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Three layers of modern trading", "Convenience increased; uncertainty remained", "Technology connects the process—it does not promise an outcome.")
    layers = [
        ("01", "MARKET RULES", "Set currency and market conditions", base.GOLD),
        ("02", "ORDER NETWORKS", "Route and match compatible orders", base.LIME),
        ("03", "TRADING PLATFORMS", "Display information; let users act", base.BLUE),
    ]
    for i, (number, title, subtitle, color) in enumerate(layers):
        y = 284 + i * 76
        active = int(t * 0.55) % 3 == i
        base.rounded(draw, (151, y, 777, y + 59), (20, 34, 28) if active else base.CARD2, color if active else base.BORDER, 2 if active else 1, 13)
        base.rounded(draw, (171, y + 11, 215, y + 48), color, None, 1, 9)
        center(draw, 193, y + 29, number, base.LABEL, (7, 12, 11))
        base.text(draw, (237, y + 8), title, base.LABEL, base.WHITE)
        base.text(draw, (237, y + 31), subtitle, base.TINY, base.MUTED)
        if i < 2:
            base.draw_arrow(draw, (464, y + 60), (464, y + 76), color, 2, (t * 0.35) % 1)
    base.pill(draw, 294, 535, "SPEED IS A TOOL, NOT AN EDGE BY ITSELF", base.CARD, base.GOLD, base.TINY, base.BORDER, 14, 28)


def scene_takeaway(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Key takeaway", "The screen changed access—not human nature", "Buyers and sellers still disagree about value; discipline still matters.")
    base.rounded(draw, (94, 284, 834, 390), (18, 34, 27), (62, 96, 60), 2, 16)
    center(draw, 464, 321, "Technology made participation easier.", base.SUBHEAD, base.WHITE)
    center(draw, 464, 356, "It did not remove uncertainty or risk.", base.SUBHEAD, base.LIME)
    checklist = ["Know the instrument", "Check the spread", "Plan invalidation + size", "Practise on demo"]
    for i, item in enumerate(checklist):
        x = 104 + i * 183
        color = (base.LIME, base.GOLD, base.BLUE, base.LIME)[i]
        active = int(t * 0.6) % len(checklist) == i
        base.rounded(draw, (x, 432, x + 166, 493), (20, 35, 28) if active else base.CARD2, color if active else base.BORDER, 2 if active else 1, 12)
        center(draw, x + 83, 462, item, base.TINY, color if active else base.BODY)
    center(draw, 464, 535, "Education only · No profit is guaranteed · Manage risk", base.TINY, base.MUTED)


def get_scene_index(segment: int, progress: float) -> str:
    if segment == 0:
        return "map" if progress < 0.55 else "map"
    if segment == 1:
        return "fixed" if progress < 0.55 else "rand"
    if segment == 2:
        if progress < 0.38:
            return "floor"
        if progress < 0.68:
            return "nasdaq"
        return "matching"
    if segment == 3:
        return "retail" if progress < 0.43 else "demo"
    return "stack" if progress < 0.48 else "takeaway"


def draw_scene(draw: ImageDraw.ImageDraw, scene: str, local_time: float, progress: float) -> None:
    functions = {
        "map": scene_map,
        "fixed": scene_fixed_rates,
        "rand": scene_rand_example,
        "floor": scene_floor,
        "nasdaq": scene_nasdaq,
        "matching": scene_matching,
        "retail": scene_retail_tools,
        "demo": scene_demo_chart,
        "stack": scene_stack,
        "takeaway": scene_takeaway,
    }
    functions[scene](draw, local_time)


# Reuse the same frame, presenter, waveform and caption style, with Lesson 02 labeling.
_original_presenter = base.draw_presenter

def draw_presenter(frame: Image.Image, presenter_image: Image.Image, global_time: float) -> None:
    _original_presenter(frame, presenter_image, global_time)
    draw = ImageDraw.Draw(frame)
    draw.rectangle((930, 527, 1210, 552), fill=base.CARD)
    base.text(draw, (937, 532), "ROVER TRADING  ·  LESSON 02", base.LABEL, base.WHITE)


base.draw_header = header
base.get_scene_index = get_scene_index
base.draw_scene = draw_scene
base.draw_presenter = draw_presenter


def main() -> None:
    sections = load_sections()
    for path in AUDIO_PATHS:
        if not path.exists():
            raise SystemExit(f"Missing generated narration: {path}")
    durations = [base.get_audio_duration(path) for path in AUDIO_PATHS]
    total_duration = sum(durations)
    if not (180 <= total_duration <= 300):
        raise SystemExit(f"Narration is {total_duration:.1f}s; target is 3–5 minutes.")
    captions = [base.build_caption_schedule(text, duration) for text, duration in zip(sections, durations)]
    presenter = ImageOps.fit(Image.open(ASSETS / "presenter.png").convert("RGB"), (300, 378), centering=(0.5, 0.37))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    list_path = ASSETS / "modern-audio-list.txt"
    with list_path.open("w", encoding="utf-8") as handle:
        for path in AUDIO_PATHS:
            handle.write(f"file '{path.as_posix()}'\n")

    frame_count = math.ceil(total_duration * base.SOURCE_FPS)
    command = [
        base.FFMPEG, "-y", "-hide_banner", "-loglevel", "warning",
        "-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{base.WIDTH}x{base.HEIGHT}",
        "-framerate", str(base.SOURCE_FPS), "-i", "-",
        "-f", "concat", "-safe", "0", "-i", str(list_path),
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf", f"fps={base.OUTPUT_FPS},format=yuv420p",
        "-af", "highpass=f=75,lowpass=f=15000,loudnorm=I=-16:LRA=7:TP=-1.5",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-fps_mode", "cfr", "-r", str(base.OUTPUT_FPS),
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-metadata", "title=The Start of Modern Trading | Rover Trading Academy",
        "-metadata", "artist=Rover Trading Academy",
        "-movflags", "+faststart", "-shortest", str(OUTPUT),
    ]
    print(f"Rendering Lesson 02: {total_duration:.2f}s ({total_duration / 60:.2f} min)...")
    log_path = ROOT / "video-academy" / "modern-ffmpeg.log"
    try:
        with log_path.open("w", encoding="utf-8") as log:
            process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
            assert process.stdin is not None
            try:
                for frame_no in range(frame_count):
                    timestamp = frame_no / base.SOURCE_FPS
                    frame = base.make_frame(timestamp, total_duration, durations, captions, presenter)
                    process.stdin.write(frame.tobytes())
                    if (frame_no + 1) % (base.SOURCE_FPS * 20) == 0:
                        print(f"  rendered {min(timestamp + 1 / base.SOURCE_FPS, total_duration):.0f}s / {total_duration:.0f}s", flush=True)
                process.stdin.close()
            except BrokenPipeError:
                pass
            return_code = process.wait()
        if return_code != 0:
            tail = log_path.read_text(encoding="utf-8", errors="replace")[-5000:]
            raise SystemExit(f"ffmpeg failed with exit code {return_code}:\n{tail}")
    finally:
        list_path.unlink(missing_ok=True)
    log_path.unlink(missing_ok=True)
    print(f"Created {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size / (1024 * 1024):.1f} MB)")
    print(f"Narration runtime: {total_duration / 60:.2f} minutes")


if __name__ == "__main__":
    main()
