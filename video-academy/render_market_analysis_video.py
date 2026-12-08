#!/usr/bin/env python3
"""Render Chapter 1, Lesson 4 as a static chart-and-candle presentation.

All charts and presenter artwork stay still; only burned-in sentence captions
change at their scheduled boundaries. There are no motion graphics or fades.
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Callable

import render_history_video as base
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = base.ROOT
ASSETS = ROOT / "video-academy" / "assets"
TRANSCRIPT = ROOT / "video-academy" / "analysis-of-the-marketplace.md"
OUTPUT = ROOT / "public" / "videos" / "analysis-of-the-marketplace.mp4"
AUDIO_PATHS = [ASSETS / f"analysis-{i:02d}.mp3" for i in range(1, 11)]
SOURCE_FPS = 1  # one static visual frame per second; ffmpeg holds it at 30 fps
OUTPUT_FPS = 30
FONT_26 = ImageFont.truetype(str(base.BOLD_FONT), 26)
FONT_18 = ImageFont.truetype(str(base.REGULAR_FONT), 18)
FONT_16_BOLD = ImageFont.truetype(str(base.BOLD_FONT), 16)
FONT_14_BOLD = ImageFont.truetype(str(base.BOLD_FONT), 14)
FONT_12 = ImageFont.truetype(str(base.REGULAR_FONT), 12)

# Compact, fully hypothetical OHLC sequences used in still teaching charts.
UPTREND = [
    (100, 103, 98, 102), (102, 104, 100, 101), (101, 105, 100, 104),
    (104, 106, 102, 103), (103, 107, 102, 106), (106, 108, 104, 105),
    (105, 109, 104, 108), (108, 110, 106, 107), (107, 112, 106, 111),
    (111, 113, 109, 110), (110, 115, 109, 114), (114, 116, 112, 115),
]
DOWNTREND = [
    (116, 118, 113, 114), (114, 116, 111, 115), (115, 116, 109, 110),
    (110, 113, 108, 112), (112, 113, 106, 107), (107, 110, 105, 109),
    (109, 110, 102, 103), (103, 106, 101, 105), (105, 106, 98, 99),
    (99, 102, 97, 101), (101, 102, 94, 95), (95, 98, 93, 96),
]
RANGE = [
    (104, 106, 101, 103), (103, 104, 98, 100), (100, 102, 97, 101),
    (101, 105, 100, 104), (104, 106, 102, 103), (103, 104, 98, 99),
    (99, 101, 96, 100), (100, 105, 99, 104), (104, 106, 101, 102),
    (102, 103, 97, 98), (98, 101, 96, 100), (100, 105, 99, 103),
]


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
    if len(sections) != 10:
        raise SystemExit(f"Expected 10 narration sections in {TRANSCRIPT}; found {len(sections)}.")
    return sections


def center(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, font=base.FONT, color=base.WHITE) -> None:
    base.text(draw, (x, y), value, font, color, anchor="mm", align="center")


def section_header(draw: ImageDraw.ImageDraw, kicker: str, title: str, subtitle: str, step: int) -> None:
    base.text(draw, (78, 126), kicker.upper(), base.LABEL, base.LIME)
    base.text(draw, (78, 151), title, base.TITLE, base.WHITE)
    base.text(draw, (78, 191), subtitle, base.SMALL, base.MUTED)
    base.text(draw, (846, 132), f"{step:02d} / 10", base.MONO, base.MUTED, anchor="ra")
    draw.line((78, 222, 846, 222), fill=base.BORDER, width=1)


def static_pill(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, color=base.LIME, width: int | None = None, bg=base.CARD) -> None:
    if width is None:
        width = int(base.TINY.getlength(value)) + 24
    base.rounded(draw, (x, y, x + width, y + 26), bg, base.BORDER, 1, 13)
    base.text(draw, (x + 12, y + 6), value, base.TINY, color)


def draw_static_header(draw: ImageDraw.ImageDraw) -> None:
    base.rounded(draw, (47, 20, 89, 62), base.LIME, None, 1, 12)
    base.text(draw, (68, 41), "R", FONT_26, (7, 12, 11), anchor="mm")
    base.text(draw, (103, 22), "ROVER TRADING", base.LABEL, base.WHITE)
    base.text(draw, (103, 43), "VIDEO ACADEMY", base.TINY, base.LIME)
    base.text(draw, (1226, 25), "CHAPTER 01 · MARKET FOUNDATIONS", base.LABEL, base.WHITE, anchor="ra")
    base.text(draw, (1226, 46), "LESSON 04  /  05", base.TINY, base.MUTED, anchor="ra")
    draw.line((48, 82, 1232, 82), fill=(29, 42, 35), width=6)


def draw_presenter_static(frame: Image.Image, presenter: Image.Image) -> None:
    draw = ImageDraw.Draw(frame)
    base.rounded(draw, (908, 108, 1232, 595), base.CARD, (71, 105, 64), 2, 20)
    mask = Image.new("L", presenter.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, presenter.width - 1, presenter.height - 1), radius=15, fill=255)
    frame.paste(presenter, (920, 120), mask)
    draw = ImageDraw.Draw(frame)
    base.text(draw, (937, 516), "ON-SCREEN PRESENTER", base.TINY, base.MUTED)
    base.text(draw, (937, 539), "ROVER TRADING  ·  LESSON 04", base.LABEL, base.WHITE)
    static_pill(draw, 937, 559, "STATIC CHART STUDY", base.LIME, width=168, bg=(13, 23, 18))


def draw_caption(draw: ImageDraw.ImageDraw, value: str) -> None:
    base.rounded(draw, (48, 610, 1232, 697), (12, 19, 16), base.BORDER, 1, 15)
    base.rounded(draw, (62, 626, 68, 681), base.LIME, None, 1, 3)
    lines = base.wrapped(value, base.CAPTION, 1115)
    font = base.CAPTION
    if len(lines) > 2:
        font = ImageFont.truetype(str(base.BOLD_FONT), 18)
        lines = base.wrapped(value, font, 1115)
    if len(lines) > 2:
        lines = lines[:2]
    line_height = font.size + 5
    y = 610 + (87 - len(lines) * line_height) // 2
    base.text(draw, (87, y), "\n".join(lines), font, base.WHITE, spacing=4)


def chart_box(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], candles: list[tuple[float, float, float, float]],
              *, low: float | None = None, high: float | None = None,
              levels: tuple[tuple[float, str, tuple[int, ...]], ...] = (),
              xlabels: tuple[tuple[int, str], ...] = ()) -> tuple[list[tuple[int, int]], Callable[[float], int]]:
    """Draw a still OHLC chart and return candle centers plus its price-to-y mapper."""
    x0, y0, x1, y1 = box
    base.rounded(draw, box, (11, 19, 17), base.BORDER, 1, 8)
    bottom_margin = 34 if xlabels else 16
    left, right, top, bottom = x0 + 25, x1 - 15, y0 + 18, y1 - bottom_margin
    for i in range(5):
        yy = top + int((bottom - top) * i / 4)
        draw.line((left, yy, right, yy), fill=(29, 42, 36), width=1)
    all_prices = [p for candle in candles for p in candle[:3]]
    lo = min(all_prices) if low is None else low
    hi = max(all_prices) if high is None else high
    pad = max((hi - lo) * 0.09, 0.5)
    lo, hi = lo - pad, hi + pad

    def py(value: float) -> int:
        return int(bottom - (value - lo) * (bottom - top) / (hi - lo))

    for price, label, color in levels:
        yy = py(price)
        xx = left
        while xx < right:
            draw.line((xx, yy, min(xx + 8, right), yy), fill=color, width=2)
            xx += 15
        base.text(draw, (right - 4, yy - 17), label, base.TINY, color, anchor="ra")

    step = (right - left) / (len(candles) + 1)
    centers: list[tuple[int, int]] = []
    body_width = max(6, min(18, int(step * 0.52)))
    for i, (op, high_price, low_price, close) in enumerate(candles):
        cx = int(left + step * (i + 1))
        yo, yh, yl, yc = py(op), py(high_price), py(low_price), py(close)
        color = base.LIME if close >= op else base.RED
        draw.line((cx, yh, cx, yl), fill=color, width=2)
        top_body, bottom_body = min(yo, yc), max(yo, yc)
        if bottom_body - top_body < 3:
            bottom_body = top_body + 3
        draw.rectangle((cx - body_width // 2, top_body, cx + body_width // 2, bottom_body), fill=color)
        centers.append((cx, yc))

    for index, label in xlabels:
        if 0 <= index < len(centers):
            center(draw, centers[index][0], y1 - 16, label, base.TINY, base.MUTED)
    return centers, py


def line_chart(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], values: list[float],
               *, low: float | None = None, high: float | None = None,
               labels: tuple[tuple[int, str, tuple[int, ...]], ...] = ()) -> tuple[list[tuple[int, int]], Callable[[float], int]]:
    """Draw a still price path with discrete markers for labelled swing points."""
    x0, y0, x1, y1 = box
    base.rounded(draw, box, (11, 19, 17), base.BORDER, 1, 8)
    left, right, top, bottom = x0 + 26, x1 - 18, y0 + 17, y1 - 26
    for i in range(5):
        yy = top + int((bottom - top) * i / 4)
        draw.line((left, yy, right, yy), fill=(29, 42, 36), width=1)
    lo = min(values) if low is None else low
    hi = max(values) if high is None else high
    pad = max((hi - lo) * 0.14, 0.5)
    lo, hi = lo - pad, hi + pad

    def py(value: float) -> int:
        return int(bottom - (value - lo) * (bottom - top) / (hi - lo))

    step = (right - left) / max(1, len(values) - 1)
    points = [(int(left + i * step), py(value)) for i, value in enumerate(values)]
    if len(points) > 1:
        draw.line(points, fill=base.BLUE, width=3, joint="curve")
    for x, y in points:
        draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill=base.WHITE, outline=base.BLUE, width=2)
    for index, label, color in labels:
        if 0 <= index < len(points):
            x, y = points[index]
            draw.ellipse((x - 7, y - 7, x + 7, y + 7), outline=color, width=2)
            text_y = max(y0 + 12, y - 19)
            center(draw, x, text_y, label, base.TINY, color)
    return points, py


def static_arrow(draw: ImageDraw.ImageDraw, start: tuple[int, int], end: tuple[int, int], color=base.GOLD) -> None:
    draw.line((start, end), fill=color, width=2)
    angle = math.atan2(end[1] - start[1], end[0] - start[0])
    size = 10
    a1, a2 = angle + math.radians(150), angle - math.radians(150)
    draw.polygon([end, (end[0] + size * math.cos(a1), end[1] + size * math.sin(a1)),
                  (end[0] + size * math.cos(a2), end[1] + size * math.sin(a2))], fill=color)


def scene_intro(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Lesson 04 · Analysis of the Marketplace", "Candles → structure → plan", "Describe what is visible before deciding what might happen.", 1)
    steps = [("01", "CANDLE"), ("02", "TIMEFRAME"), ("03", "TREND"), ("04", "SWING"), ("05", "BOS"), ("06", "PLAN")]
    xs = [83, 210, 337, 464, 591, 718]
    for i, (number, label) in enumerate(steps):
        base.rounded(draw, (xs[i], 285, xs[i] + 112, 360), base.CARD2, base.BORDER, 1, 11)
        center(draw, xs[i] + 56, 307, number, base.SUBHEAD, (base.GOLD, base.LIME, base.BLUE)[i % 3])
        center(draw, xs[i] + 56, 338, label, base.TINY, base.WHITE)
        if i < len(steps) - 1:
            static_arrow(draw, (xs[i] + 114, 322), (xs[i + 1] - 4, 322), base.MUTED)
    chart_box(draw, (105, 395, 816, 548), UPTREND[:8])
    static_pill(draw, 322, 557, "STILL EXAMPLE · NOT A SIGNAL", base.GOLD, width=270, bg=(35, 31, 21))


def scene_candle_anatomy(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Candlestick anatomy", "Four prices describe one interval", "Open · high · low · close are a summary, not the path between them.", 2)
    base.rounded(draw, (94, 260, 457, 548), base.CARD2, base.BORDER, 1, 14)
    base.rounded(draw, (478, 260, 838, 548), base.CARD2, base.BORDER, 1, 14)
    center(draw, 276, 286, "BULLISH CLOSE", base.LABEL, base.LIME)
    center(draw, 658, 286, "BEARISH CLOSE", base.LABEL, base.RED)
    # A large static bullish candle.
    cx, top, bottom = 278, 323, 491
    draw.line((cx, top, cx, bottom), fill=base.LIME, width=4)
    draw.rectangle((cx - 29, 362, cx + 29, 445), fill=base.LIME)
    for y, label, color in [(top, "HIGH 106", base.GOLD), (445, "OPEN 100", base.WHITE), (362, "CLOSE 104", base.WHITE), (bottom, "LOW 98", base.BLUE)]:
        draw.line((cx + 36, y, 355, y), fill=color, width=1)
        base.text(draw, (364, y - 8), label, base.TINY, color)
    center(draw, 276, 520, "Close above open", base.TINY, base.MUTED)
    # A large static bearish candle with the labels on the left.
    cx, top, bottom = 665, 323, 491
    draw.line((cx, top, cx, bottom), fill=base.RED, width=4)
    draw.rectangle((cx - 29, 361, cx + 29, 444), fill=base.RED)
    for y, label, color in [(top, "HIGH", base.GOLD), (361, "OPEN", base.WHITE), (444, "CLOSE", base.WHITE), (bottom, "LOW", base.BLUE)]:
        draw.line((cx - 36, y, 573, y), fill=color, width=1)
        base.text(draw, (562, y - 8), label, base.TINY, color, anchor="ra")
    center(draw, 658, 520, "Close below open", base.TINY, base.MUTED)
    static_pill(draw, 300, 559, "COLOURS CAN BE CUSTOMISED", base.GOLD, width=300, bg=(35, 31, 21))


def single_candle(draw: ImageDraw.ImageDraw, cx: int, y_high: int, y_low: int, y_open: int, y_close: int,
                  color, width: int = 20) -> None:
    draw.line((cx, y_high, cx, y_low), fill=color, width=3)
    y0, y1 = sorted((y_open, y_close))
    if y1 - y0 < 4:
        y1 = y0 + 4
    draw.rectangle((cx - width // 2, y0, cx + width // 2, y1), fill=color)


def scene_patterns(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Candles & patterns", "Read the shape in its location", "Bodies and wicks describe the interval; context frames the question.", 3)
    cards = [(84, "WIDE BODY", base.LIME), (339, "LONG WICK", base.GOLD), (594, "SMALL BODY", base.BLUE)]
    for x, title, color in cards:
        base.rounded(draw, (x, 271, x + 224, 493), base.CARD2, base.BORDER, 1, 13)
        center(draw, x + 112, 294, title, base.LABEL, color)
    single_candle(draw, 196, 326, 449, 359, 410, base.LIME, 28)
    center(draw, 196, 465, "Open and close far apart", base.TINY, base.MUTED)
    single_candle(draw, 451, 324, 456, 371, 421, base.RED, 27)
    center(draw, 451, 465, "Price rejected from the high", base.TINY, base.MUTED)
    # A small-bodied candle with both shadows.
    single_candle(draw, 706, 329, 451, 389, 393, base.BLUE, 18)
    center(draw, 706, 465, "Open and close nearly equal", base.TINY, base.MUTED)
    base.rounded(draw, (113, 506, 819, 575), (17, 31, 26), base.BORDER, 1, 10)
    single_candle(draw, 153, 516, 562, 527, 546, base.RED, 13)
    single_candle(draw, 192, 512, 566, 550, 522, base.LIME, 16)
    base.text(draw, (228, 516), "BULLISH ENGULFING · TWO CANDLES", base.LABEL, base.LIME)
    base.text(draw, (228, 537), "The later up-body covers the earlier down-body.", base.TINY, base.WHITE)
    base.text(draw, (228, 555), "Context matters; this pattern does not predict the next move.", base.TINY, base.MUTED)


def scene_timeframes(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Timeframes", "One market, different amount of detail", "Short bars combine into longer bars; the underlying market is the same.", 4)
    daily = [(100, 105, 98, 103), (103, 108, 101, 106), (106, 110, 103, 104), (104, 112, 102, 110), (110, 114, 107, 108), (108, 116, 106, 114)]
    four_hour = [(100, 103, 98, 102), (102, 105, 100, 103), (103, 105, 101, 104), (104, 108, 102, 106), (106, 110, 104, 104), (104, 107, 102, 105), (105, 112, 103, 110), (110, 112, 107, 108), (108, 114, 106, 112), (112, 116, 109, 114)]
    one_hour = [(100, 102, 98, 101), (101, 103, 100, 102), (102, 104, 100, 101), (101, 105, 100, 104), (104, 106, 102, 103), (103, 107, 102, 106), (106, 108, 104, 105), (105, 110, 104, 108), (108, 111, 106, 110), (110, 112, 107, 108), (108, 114, 107, 112), (112, 116, 109, 114)]
    rows = [("1D", daily), ("4H", four_hour), ("1H", one_hour)]
    for i, (label, values) in enumerate(rows):
        y = 266 + i * 93
        base.rounded(draw, (91, y, 840, y + 79), base.CARD2, base.BORDER, 1, 10)
        base.text(draw, (106, y + 13), label, base.SUBHEAD, (base.GOLD, base.LIME, base.BLUE)[i])
        chart_box(draw, (169, y + 6, 823, y + 72), values, low=96, high=118)
    center(draw, 463, 558, "Higher timeframe = broader context · lower timeframe = more detail and noise", base.TINY, base.MUTED)


def trend_card(draw: ImageDraw.ImageDraw, box, title: str, values: list[float], labels, color) -> None:
    x0, y0, x1, y1 = box
    base.rounded(draw, box, base.CARD2, base.BORDER, 1, 13)
    center(draw, (x0 + x1) // 2, y0 + 23, title, base.LABEL, color)
    # line_chart has its own border; keep it inset below the label.
    line_chart(draw, (x0 + 12, y0 + 40, x1 - 12, y1 - 34), values, labels=labels)


def scene_trend_types(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Trend structure", "Up, down or sideways?", "Classify the sequence of swings, not the colour of one candle.", 5)
    trend_card(draw, (84, 266, 326, 514), "UPTREND", [2, 4, 3, 6, 4.5, 8, 6, 10], ((1, "HH", base.LIME), (2, "HL", base.BLUE), (5, "HH", base.LIME), (6, "HL", base.BLUE)), base.LIME)
    trend_card(draw, (342, 266, 584, 514), "DOWNTREND", [10, 8, 9, 6.5, 8, 5, 6, 2], ((1, "LL", base.RED), (2, "LH", base.BLUE), (5, "LL", base.RED), (6, "LH", base.BLUE)), base.RED)
    trend_card(draw, (600, 266, 842, 514), "RANGE", [5, 7, 4, 6.5, 4.5, 7, 5, 6], (), base.GOLD)
    center(draw, 463, 543, "Higher highs + higher lows · lower lows + lower highs · overlapping turns", base.TINY, base.MUTED)
    static_pill(draw, 333, 559, "ALWAYS NAME THE TIMEFRAME", base.GOLD, width=260, bg=(35, 31, 21))


def scene_swings(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Swing points", "Mark the turns that organise price", "Major swings define context; smaller swings sit inside them.", 6)
    values = [5, 8, 6, 10, 7, 9, 5, 8, 4, 7, 3, 6, 2]
    labels = ((1, "SWING HIGH", base.GOLD), (2, "SWING LOW", base.BLUE), (3, "MAJOR HIGH", base.GOLD), (6, "MAJOR LOW", base.BLUE), (9, "MINOR HIGH", base.MUTED))
    line_chart(draw, (95, 267, 826, 500), values, labels=labels)
    base.rounded(draw, (116, 518, 806, 566), (17, 31, 26), base.BORDER, 1, 10)
    center(draw, 461, 536, "A pivot is clearer after price moves away; the newest one can still change.", base.SMALL, base.WHITE)
    center(draw, 461, 555, "Mark meaningful zones, not every wick.", base.TINY, base.GOLD)


def scene_bos(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Break of Structure · BOS", "Name the swing, then test the break", "This lesson uses a close beyond the level; methods can differ.", 7)
    left_candles = [(102, 105, 100, 104), (104, 106, 102, 105), (105, 108, 103, 104), (104, 107, 102, 105), (105, 109, 103, 106), (106, 111, 105, 107)]
    right_candles = [(102, 105, 100, 104), (104, 106, 102, 105), (105, 108, 103, 104), (104, 107, 102, 105), (105, 109, 103, 106), (106, 112, 105, 111)]
    for box, title, values, message, color in [
        ((87, 270, 458, 514), "WICK-ONLY PROBE", left_candles, "Close returns below level", base.GOLD),
        ((476, 270, 847, 514), "CLOSE ABOVE SWING", right_candles, "Close finishes beyond level", base.LIME),
    ]:
        base.rounded(draw, box, base.CARD2, base.BORDER, 1, 13)
        center(draw, (box[0] + box[2]) // 2, 293, title, base.LABEL, color)
        _, py = chart_box(draw, (box[0] + 12, 306, box[2] - 12, 479), values, low=98, high=114,
                          levels=((108, "PRIOR SWING HIGH", base.GOLD),))
        center(draw, (box[0] + box[2]) // 2, 497, message, base.TINY, color)
    center(draw, 463, 541, "If your rule requires a close, a wick through alone is not a confirmed BOS.", base.SMALL, base.WHITE)
    center(draw, 463, 562, "A break is evidence to assess, not proof of what happens next.", base.TINY, base.MUTED)


def scene_trend_shift(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Reading a possible shift", "One broken swing changes the question", "Look for a sequence; a single break does not guarantee reversal.", 8)
    before = [4, 7, 5, 9, 6, 11, 8, 12]
    after = [4, 7, 5, 9, 6, 11, 8, 12, 6.5, 9, 4]
    base.rounded(draw, (88, 270, 454, 515), base.CARD2, base.BORDER, 1, 13)
    base.rounded(draw, (472, 270, 840, 515), base.CARD2, base.BORDER, 1, 13)
    center(draw, 271, 294, "UPTREND: HH + HL", base.LABEL, base.LIME)
    center(draw, 656, 294, "BREAK BELOW PRIOR HL", base.LABEL, base.RED)
    line_chart(draw, (102, 310, 440, 472), before, labels=((3, "HH", base.LIME), (4, "HL", base.BLUE), (5, "HH", base.LIME), (6, "HL", base.BLUE)))
    points, py = line_chart(draw, (487, 310, 824, 472), after, labels=((5, "HH", base.LIME), (6, "PRIOR HL", base.BLUE), (8, "BREAK", base.RED), (9, "LH?", base.GOLD), (10, "LL?", base.RED)))
    base.text(draw, (116, 488), "Possible change in character", base.TINY, base.MUTED)
    base.text(draw, (504, 488), "Wait for further structure; do not assume.", base.TINY, base.MUTED)
    center(draw, 463, 545, "A lower high and then lower low add information; neither makes the outcome certain.", base.TINY, base.WHITE)


def scene_plan(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "From analysis to a conditional idea", "Trend is context, not an entry button", "A testable plan defines trigger, invalidation and risk before action.", 9)
    candles = [(100, 103, 98, 102), (102, 104, 100, 103), (103, 105, 101, 104), (104, 106, 102, 103),
               (103, 107, 102, 106), (106, 108, 104, 105), (105, 109, 104, 108), (108, 110, 106, 109),
               (109, 111, 107, 110), (110, 111, 105, 106), (106, 108, 103, 105), (105, 109, 104, 108)]
    chart_box(draw, (91, 266, 614, 527), candles, low=96, high=114,
              levels=((112, "ILLUSTRATIVE EXIT AREA", base.BLUE), (104, "OLD HIGH / CLOSE RULE", base.GOLD), (101, "INVALIDATION EXAMPLE", base.RED)))
    base.rounded(draw, (633, 266, 843, 527), base.CARD2, base.BORDER, 1, 13)
    items = [("1", "Trend + timeframe", base.LIME), ("2", "Pullback area", base.GOLD), ("3", "Conditional trigger", base.BLUE), ("4", "Invalidation", base.RED), ("5", "Risk + exit plan", base.WHITE)]
    for i, (num, label, color) in enumerate(items):
        y = 294 + i * 43
        base.rounded(draw, (650, y, 681, y + 28), base.CARD, color, 1, 7)
        center(draw, 666, y + 14, num, base.TINY, color)
        base.text(draw, (691, y + 7), label, base.TINY, base.WHITE)
    center(draw, 463, 551, "If a level, close or risk condition is unclear, the plan can be to wait.", base.TINY, base.MUTED)


def scene_worked_example(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Worked example · hypothetical prices", "100 → 104 → 101 → 106", "A higher low and close above the prior high describe one possible continuation.", 10)
    values = [100, 102, 104, 103, 101, 103, 105, 106, 105, 104, 105, 107]
    labels = ((2, "104 · HIGH", base.GOLD), (4, "101 · HIGHER LOW", base.BLUE), (7, "106 · BREAK", base.LIME), (9, "PULLBACK", base.GOLD))
    line_chart(draw, (88, 266, 566, 516), values, low=98, high=109, labels=labels)
    base.rounded(draw, (583, 266, 844, 516), base.CARD2, base.BORDER, 1, 13)
    center(draw, 713, 291, "CONDITIONS", base.LABEL, base.WHITE)
    conditions = [
        ("Context", "Uptrend on chosen timeframe", base.LIME),
        ("Trigger", "Wait for written close rule", base.BLUE),
        ("Invalidation", "Below the swing that must hold", base.RED),
        ("If unclear", "No demo entry; record and wait", base.GOLD),
    ]
    for i, (label, detail, color) in enumerate(conditions):
        y = 323 + i * 45
        base.text(draw, (606, y), label.upper(), base.TINY, color)
        base.text(draw, (606, y + 17), detail, FONT_12, base.WHITE)
    center(draw, 463, 545, "The numbers are teaching examples—not live prices, entries, stops or targets.", base.TINY, base.MUTED)


def scene_checklist(draw: ImageDraw.ImageDraw) -> None:
    section_header(draw, "Review & practise", "Describe first. Plan only if clear.", "The same written checklist applies in an uptrend, downtrend or range.", 10)
    checks = [
        ("01", "Symbol + data source", "Which market and feed?", base.GOLD),
        ("02", "Timeframe", "What interval is each candle?", base.BLUE),
        ("03", "Trend + swings", "HH/HL, LH/LL or overlap?", base.LIME),
        ("04", "Structure break", "Which level, and did it close?", base.GOLD),
        ("05", "Conditional plan", "Trigger, invalidation, cost, risk?", base.RED),
    ]
    for i, (num, title, desc, color) in enumerate(checks):
        y = 260 + i * 54
        base.rounded(draw, (110, y, 806, y + 43), base.CARD2, base.BORDER, 1, 10)
        base.rounded(draw, (124, y + 8, 159, y + 35), base.CARD, color, 1, 7)
        center(draw, 141, y + 21, num, base.TINY, color)
        base.text(draw, (175, y + 6), title, base.LABEL, base.WHITE)
        base.text(draw, (460, y + 9), desc, base.TINY, base.MUTED)
    static_pill(draw, 318, 540, "DEMO PRACTICE · NOT A SIGNAL", base.LIME, width=290, bg=(17, 31, 23))
    center(draw, 463, 575, "Candles describe; structure organises; uncertainty remains.", base.TINY, base.MUTED)


SCENES = [
    scene_intro,
    scene_candle_anatomy,
    scene_patterns,
    scene_timeframes,
    scene_trend_types,
    scene_swings,
    scene_bos,
    scene_plan,
    scene_worked_example,
    scene_checklist,
]


def make_static_frame(section_index: int, caption: str, presenter: Image.Image) -> Image.Image:
    frame = base.BACKGROUND.copy()
    draw = ImageDraw.Draw(frame)
    draw_static_header(draw)
    base.rounded(draw, (48, 108, 880, 595), base.CARD, base.BORDER, 1, 20)
    SCENES[section_index](draw)
    draw_presenter_static(frame, presenter)
    draw_caption(ImageDraw.Draw(frame), caption)
    return frame.convert("RGB")


def locate_section(t: float, durations: list[float]) -> tuple[int, float]:
    cursor = 0.0
    for index, duration in enumerate(durations):
        if t < cursor + duration or index == len(durations) - 1:
            return index, max(0.0, min(duration, t - cursor))
        cursor += duration
    return len(durations) - 1, 0.0


def main() -> None:
    sections = load_sections()
    for path in AUDIO_PATHS:
        if not path.exists():
            raise SystemExit(f"Missing generated narration: {path}")
    presenter_path = ASSETS / "presenter.png"
    if not presenter_path.exists():
        raise SystemExit(f"Missing presenter portrait: {presenter_path}")
    durations = [base.get_audio_duration(path) for path in AUDIO_PATHS]
    total_duration = sum(durations)
    if not 600 <= total_duration <= 900:
        raise SystemExit(f"Narration is {total_duration:.1f}s; required range is 600–900 seconds.")
    captions = [base.build_caption_schedule(section, duration) for section, duration in zip(sections, durations)]
    presenter = ImageOps.fit(Image.open(presenter_path).convert("RGB"), (300, 378), centering=(0.5, 0.37))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    concat_list = ASSETS / "analysis-audio-list.txt"
    with concat_list.open("w", encoding="utf-8") as handle:
        for path in AUDIO_PATHS:
            handle.write(f"file '{path.as_posix()}'\n")

    frame_count = math.ceil(total_duration * SOURCE_FPS)
    command = [
        base.FFMPEG, "-y", "-hide_banner", "-loglevel", "warning",
        "-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{base.WIDTH}x{base.HEIGHT}",
        "-framerate", str(SOURCE_FPS), "-i", "-",
        "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf", f"fps={OUTPUT_FPS},format=yuv420p",
        "-af", "highpass=f=75,lowpass=f=15000,loudnorm=I=-16:LRA=7:TP=-1.5",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
        "-fps_mode", "cfr", "-r", str(OUTPUT_FPS),
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-metadata", "title=Analysis of the Marketplace | Candles, Trends and Structure | Rover Trading Academy",
        "-metadata", "artist=Rover Trading Academy",
        "-movflags", "+faststart", "-shortest", str(OUTPUT),
    ]
    print(f"Rendering static Lesson 04 slides for {total_duration:.2f}s ({total_duration / 60:.2f} min)...")
    log_path = ROOT / "video-academy" / "analysis-ffmpeg.log"
    try:
        with log_path.open("w", encoding="utf-8") as log:
            process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
            assert process.stdin is not None
            try:
                for frame_no in range(frame_count):
                    timestamp = frame_no / SOURCE_FPS
                    segment, local_time = locate_section(timestamp, durations)
                    caption = captions[segment][-1][2]
                    for start, end, candidate in captions[segment]:
                        if start <= local_time < end or candidate == captions[segment][-1][2] and local_time >= start:
                            caption = candidate
                            break
                    process.stdin.write(make_static_frame(segment, caption, presenter).tobytes())
                process.stdin.close()
            except BrokenPipeError:
                pass
            return_code = process.wait()
        if return_code != 0:
            tail = log_path.read_text(encoding="utf-8", errors="replace")[-5000:]
            raise SystemExit(f"ffmpeg failed with exit code {return_code}:\n{tail}")
    finally:
        concat_list.unlink(missing_ok=True)
    log_path.unlink(missing_ok=True)
    print(f"Created {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size / (1024 * 1024):.1f} MB)")
    print(f"Narration runtime: {total_duration / 60:.2f} minutes")
    print("Visuals are still charts and diagrams; no animation or transitions were rendered.")


if __name__ == "__main__":
    main()
