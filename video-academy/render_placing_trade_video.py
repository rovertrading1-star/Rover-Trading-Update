#!/usr/bin/env python3
"""Render Chapter 1, Lesson 5 as a MetaTrader demo-interface walkthrough.

The terminal is an illustrative MT5-style mockup, not a live trading account.
Still chart examples are paired with brief cursor highlights; only captions and
that pointer move. The on-screen presenter remains visible throughout.
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path

import render_history_video as base
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = base.ROOT
ASSETS = base.ASSETS
TRANSCRIPT = ROOT / "video-academy" / "placing-a-trade-on-metatrader.md"
OUTPUT = ROOT / "public" / "videos" / "placing-a-trade-on-metatrader.mp4"
AUDIO_PATHS = [ASSETS / f"placing-trade-{i:02d}.mp3" for i in range(1, 11)]
SOURCE_FPS = 3
OUTPUT_FPS = 30

# MT5-style desktop colors and compact UI typography.
UI_BG = (241, 244, 247)
UI_PANEL = (250, 251, 252)
UI_BAR = (37, 50, 66)
UI_MENU = (224, 230, 235)
UI_TOOL = (234, 238, 241)
UI_LINE = (174, 184, 192)
UI_GRID = (221, 227, 231)
UI_INK = (33, 43, 52)
UI_MUTED = (96, 109, 119)
UI_BLUE = (28, 116, 190)
UI_GREEN = (31, 147, 91)
UI_RED = (205, 74, 72)
UI_GOLD = (229, 169, 29)
UI_LIME = (119, 190, 40)
UI_WHITE = (255, 255, 255)

UI_9 = ImageFont.truetype(str(base.REGULAR_FONT), 9)
UI_10 = ImageFont.truetype(str(base.REGULAR_FONT), 10)
UI_10_BOLD = ImageFont.truetype(str(base.BOLD_FONT), 10)
UI_11 = ImageFont.truetype(str(base.REGULAR_FONT), 11)
UI_11_BOLD = ImageFont.truetype(str(base.BOLD_FONT), 11)
UI_12_BOLD = ImageFont.truetype(str(base.BOLD_FONT), 12)

# Fictional, static OHLC examples for the MT5-style chart window.
CANDLES = [
    (1.0822, 1.0840, 1.0814, 1.0836), (1.0836, 1.0848, 1.0827, 1.0830),
    (1.0830, 1.0853, 1.0828, 1.0849), (1.0849, 1.0860, 1.0840, 1.0844),
    (1.0844, 1.0868, 1.0840, 1.0863), (1.0863, 1.0872, 1.0853, 1.0858),
    (1.0858, 1.0879, 1.0852, 1.0875), (1.0875, 1.0885, 1.0866, 1.0870),
    (1.0870, 1.0891, 1.0868, 1.0887), (1.0887, 1.0897, 1.0878, 1.0882),
    (1.0882, 1.0902, 1.0879, 1.0898), (1.0898, 1.0910, 1.0889, 1.0906),
]


def load_sections() -> list[str]:
    lines = TRANSCRIPT.read_text(encoding="utf-8").splitlines()
    sections: list[str] = []
    collecting = False
    current: list[str] = []
    for line in lines:
        if line.strip() == "## Narration":
            collecting = True
            continue
        if collecting and line.startswith("## "):
            break
        if collecting and line.startswith("### "):
            if current:
                sections.append(" ".join(current))
                current = []
        elif collecting and line.strip():
            current.append(line.strip())
    if current:
        sections.append(" ".join(current))
    if len(sections) != 10:
        raise SystemExit(f"Expected 10 narration sections in {TRANSCRIPT}; found {len(sections)}.")
    return sections


def center(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, font=base.FONT, color=base.WHITE) -> None:
    base.text(draw, (x, y), value, font, color, anchor="mm", align="center")


def ui_text(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, font=UI_10, color=UI_INK, anchor=None) -> None:
    draw.text((x, y), value, font=font, fill=color, anchor=anchor)


def panel(draw: ImageDraw.ImageDraw, box, fill=UI_PANEL, outline=UI_LINE, radius=3, width=1) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def header(draw: ImageDraw.ImageDraw) -> None:
    base.rounded(draw, (47, 20, 89, 62), base.LIME, None, 1, 12)
    base.text(draw, (68, 41), "R", base.BIG, (7, 12, 11), anchor="mm")
    base.text(draw, (103, 22), "ROVER TRADING", base.LABEL, base.WHITE)
    base.text(draw, (103, 43), "VIDEO ACADEMY", base.TINY, base.LIME)
    base.text(draw, (1226, 25), "CHAPTER 01 · MARKET FOUNDATIONS", base.LABEL, base.WHITE, anchor="ra")
    base.text(draw, (1226, 46), "LESSON 05  /  05", base.TINY, base.MUTED, anchor="ra")
    draw.line((48, 82, 1232, 82), fill=(29, 42, 35), width=6)


def section_title(draw: ImageDraw.ImageDraw, kicker: str, title: str, subtitle: str, step: int) -> None:
    base.text(draw, (78, 123), kicker.upper(), base.LABEL, base.LIME)
    base.text(draw, (78, 146), title, base.TITLE, base.WHITE)
    base.text(draw, (78, 181), subtitle, base.SMALL, base.MUTED)
    base.text(draw, (908, 129), f"{step:02d} / 10", base.MONO, base.MUTED, anchor="ra")
    draw.line((78, 198, 908, 198), fill=base.BORDER, width=1)


def draw_presenter(frame: Image.Image, presenter: Image.Image) -> None:
    draw = ImageDraw.Draw(frame)
    panel(draw, (944, 108, 1232, 595), base.CARD, (71, 105, 64), 20, 2)
    mask = Image.new("L", presenter.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, presenter.width - 1, presenter.height - 1), radius=14, fill=255)
    frame.paste(presenter, (956, 120), mask)
    draw = ImageDraw.Draw(frame)
    base.text(draw, (973, 463), "ON-SCREEN PRESENTER", base.TINY, base.MUTED)
    base.text(draw, (973, 486), "ROVER TRADING  ·  LESSON 05", base.LABEL, base.WHITE)
    base.rounded(draw, (973, 508, 1195, 538), (14, 25, 20), base.BORDER, 1, 15)
    base.text(draw, (986, 517), "METATRADER 5 · DEMO ONLY", base.TINY, base.LIME)
    base.text(draw, (973, 557), "ILLUSTRATIVE UI · NO LIVE ORDERS", base.TINY, base.MUTED)


def caption(draw: ImageDraw.ImageDraw, value: str) -> None:
    panel(draw, (48, 610, 1232, 697), (12, 19, 16), base.BORDER, 15, 1)
    base.rounded(draw, (62, 626, 68, 681), base.LIME, None, 1, 3)
    lines = base.wrapped(value, base.CAPTION, 1115)
    font = base.CAPTION
    if len(lines) > 2:
        font = ImageFont.truetype(str(base.BOLD_FONT), 18)
        lines = base.wrapped(value, font, 1115)
    if len(lines) > 2:
        lines = lines[:2]
    line_h = font.size + 5
    y = 610 + (87 - len(lines) * line_h) // 2
    base.text(draw, (87, y), "\n".join(lines), font, base.WHITE, spacing=4)


def draw_market_watch(draw: ImageDraw.ImageDraw) -> None:
    box = (66, 266, 225, 360)
    panel(draw, box)
    draw.rectangle((67, 267, 224, 283), fill=UI_MENU)
    ui_text(draw, 73, 270, "Market Watch", UI_10_BOLD)
    ui_text(draw, 71, 287, "Symbol", UI_9, UI_MUTED)
    ui_text(draw, 160, 287, "Bid", UI_9, UI_MUTED, anchor="ra")
    ui_text(draw, 220, 287, "Ask", UI_9, UI_MUTED, anchor="ra")
    rows = [
        ("EURUSD", "1.08542", "1.08556"),
        ("GBPUSD", "1.27112", "1.27130"),
        ("USDJPY", "149.105", "149.122"),
        ("XAUUSD", "2035.20", "2035.45"),
    ]
    for i, (symbol, bid, ask) in enumerate(rows):
        y = 300 + i * 14
        if i == 0:
            draw.rectangle((68, y - 1, 223, y + 12), fill=(221, 238, 251))
        ui_text(draw, 72, y, symbol, UI_9, UI_INK)
        ui_text(draw, 160, y, bid, UI_9, UI_INK, anchor="ra")
        ui_text(draw, 220, y, ask, UI_9, UI_INK, anchor="ra")
    draw.line((68, 359, 222, 359), fill=UI_LINE)


def draw_navigator(draw: ImageDraw.ImageDraw) -> None:
    box = (66, 365, 225, 572)
    panel(draw, box)
    draw.rectangle((67, 366, 224, 384), fill=UI_MENU)
    ui_text(draw, 73, 370, "Navigator", UI_10_BOLD)
    rows = [
        ("▾", "Accounts"), ("   ▸", "Rover-Demo 01"), ("▾", "Indicators"),
        ("   ▸", "Trend"), ("   ▸", "Oscillators"), ("▸", "Expert Advisors"),
        ("▸", "Scripts"), ("▸", "Services"),
    ]
    for i, (icon, label) in enumerate(rows):
        ui_text(draw, 74, 393 + i * 18, icon + "  " + label, UI_10, UI_INK)
    ui_text(draw, 74, 552, "Connected to demo server", UI_9, UI_MUTED)


def draw_price_chart(draw: ImageDraw.ImageDraw, box=(230, 266, 921, 414), candles=None, levels=()) -> None:
    candles = CANDLES if candles is None else candles
    x0, y0, x1, y1 = box
    panel(draw, box, UI_WHITE, UI_LINE, 2, 1)
    draw.rectangle((x0 + 1, y0 + 1, x1 - 1, y0 + 19), fill=UI_MENU)
    ui_text(draw, x0 + 8, y0 + 4, "EURUSD,H1 · Demo", UI_10_BOLD)
    ui_text(draw, x1 - 7, y0 + 4, "Bid 1.08542   Ask 1.08556", UI_9, UI_MUTED, anchor="ra")
    left, right = x0 + 15, x1 - 51
    top, bottom = y0 + 24, y1 - 13
    prices = [price for candle_row in candles for price in candle_row[:3]]
    lo = min(prices + [level[0] for level in levels]) if levels else min(prices)
    hi = max(prices + [level[0] for level in levels]) if levels else max(prices)
    pad = max((hi - lo) * 0.10, 0.0002)
    lo, hi = lo - pad, hi + pad

    def py(price: float) -> int:
        return int(bottom - (price - lo) * (bottom - top) / (hi - lo))

    for i in range(5):
        yy = top + int((bottom - top) * i / 4)
        draw.line((left, yy, right, yy), fill=UI_GRID, width=1)
        price_label = hi - (hi - lo) * i / 4
        ui_text(draw, x1 - 4, yy - 5, f"{price_label:.5f}", UI_9, UI_MUTED, anchor="ra")
    for i in range(6):
        xx = left + int((right - left) * i / 5)
        draw.line((xx, top, xx, bottom), fill=(235, 239, 242), width=1)
    for price, label, color in levels:
        yy = py(price)
        xx = left
        while xx < right:
            draw.line((xx, yy, min(xx + 7, right), yy), fill=color, width=2)
            xx += 13
        ui_text(draw, x1 - 53, yy - 12, label, UI_9, color, anchor="ra")
    step = (right - left) / (len(candles) + 1)
    candle_w = max(5, min(10, int(step * 0.55)))
    for i, (op, high, low, close) in enumerate(candles):
        cx = int(left + step * (i + 1))
        color = UI_GREEN if close >= op else UI_RED
        draw.line((cx, py(high), cx, py(low)), fill=color, width=2)
        ya, yb = sorted((py(op), py(close)))
        if yb - ya < 2:
            yb = ya + 2
        draw.rectangle((cx - candle_w // 2, ya, cx + candle_w // 2, yb), fill=color)


def draw_toolbox(draw: ImageDraw.ImageDraw, tab="Trade", state="empty") -> None:
    box = (230, 419, 921, 572)
    panel(draw, box, UI_PANEL, UI_LINE, 2, 1)
    tabs = ["Trade", "Exposure", "History", "News", "Mailbox", "Calendar", "Alerts", "Journal"]
    x = 235
    for name in tabs:
        width = int(UI_9.getlength(name)) + 17
        fill = UI_WHITE if name == tab else UI_MENU
        draw.rectangle((x, 420, x + width, 439), fill=fill, outline=UI_LINE)
        ui_text(draw, x + 8, 424, name, UI_9, UI_INK if name == tab else UI_MUTED)
        x += width - 1
    if tab == "History" or state == "closed":
        columns = [(237, "Time"), (285, "Symbol"), (341, "Type"), (387, "Volume"), (438, "Price"), (497, "Close"), (558, "S/L"), (614, "T/P"), (675, "Profit")]
        for cx, value in columns:
            ui_text(draw, cx, 444, value, UI_9, UI_MUTED)
        ui_text(draw, 238, 462, "10:42", UI_9)
        ui_text(draw, 285, 462, "EURUSD", UI_9)
        ui_text(draw, 341, 462, "buy", UI_9, UI_BLUE)
        ui_text(draw, 387, 462, "0.01*", UI_9)
        ui_text(draw, 438, 462, "1.08550", UI_9)
        ui_text(draw, 497, 462, "1.08810", UI_9)
        ui_text(draw, 558, 462, "1.08200", UI_9)
        ui_text(draw, 614, 462, "1.09100", UI_9)
        ui_text(draw, 675, 462, "+2.60*", UI_9, UI_GREEN)
        ui_text(draw, 239, 526, "History rows are illustrative; actual costs and results vary.", UI_9, UI_MUTED)
        return
    columns = [(237, "Symbol"), (292, "Ticket"), (347, "Time"), (393, "Type"), (437, "Volume"), (493, "Price"), (550, "S/L"), (606, "T/P"), (661, "Profit"), (872, "Close")]
    for cx, value in columns:
        ui_text(draw, cx, 444, value, UI_9, UI_MUTED)
    if state == "empty":
        ui_text(draw, 239, 466, "No open positions", UI_10, UI_MUTED)
        ui_text(draw, 239, 493, "Pending orders and positions appear here after confirmation.", UI_9, UI_MUTED)
        return
    if state in ("open", "both"):
        ui_text(draw, 237, 462, "EURUSD", UI_9)
        ui_text(draw, 292, 462, "101203", UI_9)
        ui_text(draw, 347, 462, "10:42", UI_9)
        ui_text(draw, 393, 462, "buy", UI_9, UI_BLUE)
        ui_text(draw, 437, 462, "0.01*", UI_9)
        ui_text(draw, 493, 462, "1.08550", UI_9)
        ui_text(draw, 550, 462, "1.08200", UI_9)
        ui_text(draw, 606, 462, "1.09100", UI_9)
        ui_text(draw, 661, 462, "+0.00*", UI_9, UI_MUTED)
        draw.rectangle((865, 458, 889, 475), fill=(255, 231, 230), outline=UI_RED)
        ui_text(draw, 877, 460, "X", UI_10_BOLD, UI_RED, anchor="ma")
    if state in ("pending", "both"):
        y = 486 if state == "both" else 462
        ui_text(draw, 237, y, "EURUSD", UI_9)
        ui_text(draw, 292, y, "101244", UI_9)
        ui_text(draw, 347, y, "10:44", UI_9)
        ui_text(draw, 393, y, "buy stop", UI_9, UI_BLUE)
        ui_text(draw, 437, y, "0.01*", UI_9)
        ui_text(draw, 493, y, "1.08900", UI_9)
        ui_text(draw, 550, y, "1.08500", UI_9)
        ui_text(draw, 606, y, "1.09600", UI_9)
        ui_text(draw, 661, y, "placed", UI_9, UI_MUTED)
        ui_text(draw, 237, 526, "An unfilled pending order is not an open position.", UI_9, UI_MUTED)


def draw_terminal(draw: ImageDraw.ImageDraw, *, toolbox_tab="Trade", state="empty", levels=(), candles=None) -> None:
    panel(draw, (61, 202, 929, 580), (12, 17, 20), (80, 97, 105), 6, 1)
    draw.rectangle((64, 205, 926, 225), fill=UI_BAR)
    ui_text(draw, 73, 210, "MetaTrader 5  |  Rover-Demo 01  |  EURUSD", UI_10_BOLD, UI_WHITE)
    ui_text(draw, 917, 210, "DEMO · ILLUSTRATIVE", UI_9, (191, 224, 123), anchor="ra")
    draw.rectangle((64, 226, 926, 243), fill=UI_MENU)
    labels = ["File", "View", "Insert", "Charts", "Tools", "Window", "Help"]
    x = 73
    for label in labels:
        ui_text(draw, x, 229, label, UI_9, UI_INK)
        x += int(UI_9.getlength(label)) + 20
    draw.rectangle((64, 244, 926, 263), fill=UI_TOOL)
    toolbar = ["New Order  F9", "One-Click: OFF", "M1", "M5", "M15", "H1", "H4", "D1"]
    x = 73
    for i, label in enumerate(toolbar):
        width = int(UI_9.getlength(label)) + 16
        fill = (245, 247, 249) if i != 1 else (229, 240, 222)
        draw.rectangle((x, 246, x + width, 260), fill=fill, outline=UI_LINE)
        ui_text(draw, x + 6, 248, label, UI_9, UI_GREEN if i == 1 else UI_INK)
        x += width + 5
    draw_market_watch(draw)
    draw_navigator(draw)
    draw_price_chart(draw, candles=candles, levels=levels)
    draw_toolbox(draw, toolbox_tab, state)
    draw.rectangle((64, 573, 926, 579), fill=(42, 64, 47))
    ui_text(draw, 72, 572, "Connected · demo server", UI_9, UI_WHITE)
    ui_text(draw, 918, 572, "Quotes fictional", UI_9, UI_WHITE, anchor="ra")


def field(draw: ImageDraw.ImageDraw, y: int, label: str, value: str, highlight=False) -> None:
    ui_text(draw, 347, y + 5, label, UI_10, UI_INK)
    box = (427, y, 691, y + 22)
    draw.rectangle(box, fill=UI_WHITE, outline=UI_GOLD if highlight else UI_LINE, width=2 if highlight else 1)
    ui_text(draw, 435, y + 5, value, UI_10, UI_INK)
    ui_text(draw, 681, y + 5, "▾", UI_9, UI_MUTED, anchor="ra")


def draw_order_ticket(draw: ImageDraw.ImageDraw, *, highlight="", pending=False) -> None:
    box = (326, 266, 711, 527)
    draw.rounded_rectangle((box[0] + 5, box[1] + 6, box[2] + 5, box[3] + 6), radius=4, fill=(115, 123, 130))
    panel(draw, box, (238, 241, 244), (112, 126, 137), 4, 1)
    draw.rectangle((327, 267, 710, 290), fill=UI_BAR)
    ui_text(draw, 338, 273, "New Order  ·  MetaTrader 5", UI_10_BOLD, UI_WHITE)
    ui_text(draw, 698, 273, "—  □  ×", UI_9, UI_WHITE, anchor="ra")
    field(draw, 296, "Symbol", "EURUSD")
    field(draw, 322, "Type", "Pending Order" if pending else "Market Execution", highlight=highlight == "type")
    field(draw, 348, "Volume", "0.01*", highlight=highlight == "volume")
    field(draw, 374, "Stop Loss", "1.08200", highlight=highlight == "sl")
    field(draw, 400, "Take Profit", "1.09100", highlight=highlight == "tp")
    if pending:
        field(draw, 426, "Order type", "Buy Stop", highlight=highlight == "pending-type")
        field(draw, 452, "At price", "1.08900")
        ui_text(draw, 347, 482, "*Illustrative demo values only; calculate your own size.", UI_9, UI_MUTED)
        return
    ui_text(draw, 347, 432, "*Illustrative demo values only; do not copy size or prices.", UI_9, UI_MUTED)
    sell_box, buy_box = (347, 458, 507, 488), (523, 458, 690, 488)
    draw.rectangle(sell_box, fill=UI_RED, outline=UI_RED)
    draw.rectangle(buy_box, fill=UI_BLUE, outline=UI_BLUE)
    if highlight == "sell":
        draw.rectangle(sell_box, outline=UI_GOLD, width=3)
    if highlight == "buy":
        draw.rectangle(buy_box, outline=UI_GOLD, width=3)
    center(draw, 427, 473, "Sell by Market", UI_10_BOLD, UI_WHITE)
    center(draw, 606, 473, "Buy by Market", UI_10_BOLD, UI_WHITE)


def draw_price_levels(draw: ImageDraw.ImageDraw, kind="sl") -> None:
    if kind == "sl":
        levels = [(1.08550, "ENTRY 1.08550", UI_BLUE), (1.08200, "S/L 1.08200", UI_RED)]
    elif kind == "tp":
        levels = [(1.08550, "ENTRY 1.08550", UI_BLUE), (1.09100, "T/P 1.09100", UI_GREEN)]
    else:
        levels = [(1.08550, "ENTRY", UI_BLUE), (1.08200, "STOP", UI_RED), (1.09100, "TARGET", UI_GREEN)]
    draw_price_chart(draw, box=(230, 266, 921, 414), levels=levels)
    panel(draw, (244, 423, 909, 568), (248, 250, 251), UI_LINE, 4, 1)
    if kind == "sl":
        ui_text(draw, 263, 438, "POSITION PROTECTION · EXAMPLE BUY", UI_11_BOLD, UI_INK)
        ui_text(draw, 263, 462, "Entry: 1.08550       Stop-Loss: 1.08200", UI_10, UI_INK)
        ui_text(draw, 263, 485, "For a typical long, the stop is below entry; for a short, above.", UI_10, UI_INK)
        ui_text(draw, 263, 512, "A stop asks for an exit at the trigger; gaps and slippage can change the fill.", UI_9, UI_RED)
        ui_text(draw, 263, 540, "Size the position from stop distance and the contract's tick value.", UI_9, UI_MUTED)
    elif kind == "tp":
        ui_text(draw, 263, 438, "PLANNED EXIT · EXAMPLE BUY", UI_11_BOLD, UI_INK)
        ui_text(draw, 263, 462, "Entry: 1.08550       Take-Profit: 1.09100", UI_10, UI_INK)
        ui_text(draw, 263, 485, "For a typical long, target is above entry; for a short, below.", UI_10, UI_INK)
        ui_text(draw, 263, 512, "A target is an exit condition, not a guaranteed fill or guaranteed profit.", UI_9, UI_RED)
        ui_text(draw, 263, 540, "Choose it from the plan; do not move it impulsively.", UI_9, UI_MUTED)


def info_card(draw: ImageDraw.ImageDraw, box, title: str, rows, accent=UI_BLUE) -> None:
    panel(draw, box, UI_WHITE, UI_LINE, 4, 1)
    x0, y0, x1, y1 = box
    draw.rectangle((x0 + 1, y0 + 1, x1 - 1, y0 + 24), fill=UI_MENU)
    ui_text(draw, x0 + 10, y0 + 7, title, UI_11_BOLD, accent)
    y = y0 + 35
    for label, value, color in rows:
        ui_text(draw, x0 + 11, y, label, UI_10_BOLD, color or UI_INK)
        ui_text(draw, x0 + 12, y + 15, value, UI_9, UI_MUTED)
        y += 39


def scene_intro(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Lesson 05 · MetaTrader order entry", "From demo chart to closed position", "An order ticket is a tool, not a trade plan.", 1)
    draw_terminal(draw, state="empty")
    info_card(draw, (265, 283, 716, 527), "THE WALKTHROUGH", [
        ("01  CHECK", "Demo account · symbol · quote", UI_BLUE),
        ("02  PLAN", "Order type · volume · S/L · T/P", UI_GOLD),
        ("03  VERIFY", "Trade tab · close control · history", UI_GREEN),
    ])


def scene_workspace(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "MetaTrader 5 desktop", "Know the four areas before clicking", "The account and symbol should be verified before an order is entered.", 2)
    draw_terminal(draw, state="empty")
    tags = [((69, 272, 147, 292), "MARKET WATCH", UI_BLUE), ((69, 395, 154, 415), "NAVIGATOR", UI_GOLD),
            ((531, 267, 612, 287), "CHART · H1", UI_GREEN), ((476, 427, 568, 447), "TOOLBOX", UI_RED)]
    for box, label, color in tags:
        draw.rectangle(box, fill=UI_WHITE, outline=color, width=2)
        center(draw, (box[0] + box[2]) // 2, (box[1] + box[3]) // 2, label, UI_9, color)
    ui_text(draw, 242, 550, "Market Watch quote values are fictional demo examples.", UI_9, UI_MUTED)


def scene_order_vs_position(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Order vs. position", "An instruction is not the same as exposure", "A pending order waits; a filled order appears as an open position.", 3)
    draw_terminal(draw, state="both")
    info_card(draw, (250, 278, 548, 401), "PENDING ORDER", [
        ("STATUS", "Waiting for its price condition.", UI_GOLD),
        ("NOT FILLED", "No open exposure yet.", UI_MUTED),
    ], UI_GOLD)
    info_card(draw, (562, 278, 895, 401), "OPEN POSITION", [
        ("STATUS", "Filled; exposure is currently open.", UI_BLUE),
        ("TRADE TAB", "Shows volume, S/L, T/P and floating P/L.", UI_MUTED),
    ], UI_BLUE)


def scene_market_types(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Order types", "Market now or wait for a condition", "In MetaTrader, limits and stops are pending orders—not market orders.", 4)
    draw_terminal(draw, state="empty")
    info_card(draw, (252, 275, 508, 557), "MARKET EXECUTION", [
        ("BUY BY MARKET", "Request a buy at the available Ask.", UI_BLUE),
        ("SELL BY MARKET", "Request a sell at the available Bid.", UI_RED),
        ("PRICE CAN MOVE", "Spread and slippage may affect the fill.", UI_GOLD),
    ])
    info_card(draw, (522, 275, 893, 557), "PENDING ORDER MENU", [
        ("BUY LIMIT / SELL LIMIT", "Buy below / sell above current price.", UI_BLUE),
        ("BUY STOP / SELL STOP", "Buy above / sell below current price.", UI_GREEN),
        ("STOP-LIMIT (MT5)", "Stop triggers a limit; it may not fill.", UI_GOLD),
    ])


def scene_checklist(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Before your first practice order", "Pause and check the whole ticket", "A demo account is for learning the controls, not proving a strategy works.", 5)
    draw_terminal(draw, state="empty")
    panel(draw, (260, 273, 876, 559), UI_WHITE, UI_LINE, 5, 1)
    draw.rectangle((261, 274, 875, 301), fill=UI_MENU)
    ui_text(draw, 278, 282, "PRE-TRADE CHECKLIST · DEMO", UI_11_BOLD, UI_INK)
    rows = [
        ("1", "Account", "Demo account and correct server?", UI_BLUE),
        ("2", "Symbol", "Exact contract, session and quote?", UI_GREEN),
        ("3", "Direction", "Does Buy/Sell match your written plan?", UI_GOLD),
        ("4", "Volume", "Calculated from stop distance and tick value?", UI_RED),
        ("5", "Costs", "Spread, commission and margin understood?", UI_BLUE),
        ("6", "Exit", "Stop and target checked before submission?", UI_GREEN),
    ]
    for i, (num, label, desc, color) in enumerate(rows):
        y = 311 + i * 37
        draw.ellipse((279, y, 297, y + 18), fill=(242, 246, 249), outline=color, width=2)
        center(draw, 288, y + 9, num, UI_9, color)
        ui_text(draw, 309, y + 1, label.upper(), UI_9, color)
        ui_text(draw, 395, y + 1, desc, UI_10, UI_INK)
    ui_text(draw, 280, 539, "If any answer is unclear, cancel the ticket and review first.", UI_9, UI_RED)


def scene_stop_loss(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Stop-Loss · S/L", "An exit trigger, not a guaranteed price", "For the example Buy, the stop sits below entry where the idea is invalidated.", 6)
    draw_terminal(draw, state="open", levels=((1.08550, "ENTRY 1.08550", UI_BLUE), (1.08200, "S/L 1.08200", UI_RED)))
    panel(draw, (257, 282, 875, 555), UI_WHITE, UI_RED, 5, 2)
    draw.rectangle((258, 283, 874, 310), fill=(250, 231, 230))
    ui_text(draw, 277, 291, "POSITION DETAILS · STOP-LOSS EXAMPLE", UI_11_BOLD, UI_RED)
    ui_text(draw, 278, 327, "BUY entry", UI_10_BOLD, UI_INK)
    ui_text(draw, 430, 327, "1.08550", UI_11, UI_INK)
    ui_text(draw, 278, 356, "Stop-Loss", UI_10_BOLD, UI_RED)
    ui_text(draw, 430, 356, "1.08200", UI_11, UI_RED)
    draw.line((278, 389, 848, 389), fill=UI_LINE)
    ui_text(draw, 278, 406, "Size volume from the distance to the stop and the contract's tick value.", UI_10, UI_INK)
    ui_text(draw, 278, 435, "A gap, thin liquidity or slippage may cause a worse fill than the trigger.", UI_10, UI_RED)
    ui_text(draw, 278, 468, "Check price digits, minimum stop distance and estimated margin in the ticket.", UI_10, UI_INK)
    ui_text(draw, 278, 511, "Never widen a stop impulsively just to avoid accepting a planned loss.", UI_10_BOLD, UI_MUTED)


def scene_take_profit(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Take-Profit · T/P", "A planned exit condition", "For the example Buy, the target sits above entry; the short-side placement reverses.", 7)
    draw_terminal(draw, state="open", levels=((1.08550, "ENTRY 1.08550", UI_BLUE), (1.09100, "T/P 1.09100", UI_GREEN)))
    panel(draw, (257, 282, 875, 555), UI_WHITE, UI_GREEN, 5, 2)
    draw.rectangle((258, 283, 874, 310), fill=(229, 245, 234))
    ui_text(draw, 277, 291, "POSITION DETAILS · TAKE-PROFIT EXAMPLE", UI_11_BOLD, UI_GREEN)
    ui_text(draw, 278, 327, "BUY entry", UI_10_BOLD, UI_INK)
    ui_text(draw, 430, 327, "1.08550", UI_11, UI_INK)
    ui_text(draw, 278, 356, "Take-Profit", UI_10_BOLD, UI_GREEN)
    ui_text(draw, 430, 356, "1.09100", UI_11, UI_GREEN)
    draw.line((278, 389, 848, 389), fill=UI_LINE)
    ui_text(draw, 278, 406, "When the trigger is reached, MetaTrader requests an exit.", UI_10, UI_INK)
    ui_text(draw, 278, 435, "Fast movement or a gap can change the final execution price.", UI_10, UI_RED)
    ui_text(draw, 278, 468, "Choose the target from the plan—not from a hoped-for cash amount.", UI_10, UI_INK)
    ui_text(draw, 278, 511, "A target does not make the setup certain or guarantee profit.", UI_10_BOLD, UI_MUTED)


def scene_open_ticket(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Open a market position", "Review every field before one click", "New Order · F9 · Market Execution · calculated volume · planned exits.", 8)
    draw_terminal(draw, state="empty")
    draw_order_ticket(draw, highlight="buy")
    panel(draw, (251, 528, 891, 560), (235, 246, 253), UI_BLUE, 4, 1)
    center(draw, 571, 544, "After a confirmed fill, verify symbol, direction, volume, S/L and T/P in Trade.", UI_9, UI_BLUE)


def scene_close_position(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Close a trade", "Use the position's close control", "Trade tab → select the intended row → Close Position → confirm → check History.", 9)
    draw_terminal(draw, state="open", toolbox_tab="Trade")
    panel(draw, (256, 285, 860, 550), UI_WHITE, UI_RED, 5, 2)
    draw.rectangle((257, 286, 859, 312), fill=(250, 231, 230))
    ui_text(draw, 276, 294, "CLOSE POSITION · EURUSD BUY · DEMO", UI_11_BOLD, UI_RED)
    ui_text(draw, 278, 329, "1  Locate the right position in the Trade tab.", UI_10_BOLD, UI_INK)
    ui_text(draw, 278, 359, "2  Use its X control or right-click → Close Position.", UI_10_BOLD, UI_INK)
    ui_text(draw, 278, 389, "3  Review the symbol and volume in the confirmation.", UI_10_BOLD, UI_INK)
    ui_text(draw, 278, 419, "4  Confirm, then check it is no longer open.", UI_10_BOLD, UI_INK)
    draw.rectangle((280, 451, 481, 482), fill=UI_RED)
    center(draw, 380, 466, "CLOSE POSITION", UI_10_BOLD, UI_WHITE)
    draw.rectangle((503, 451, 690, 482), fill=UI_MENU, outline=UI_LINE)
    center(draw, 596, 466, "CANCEL", UI_10_BOLD, UI_INK)
    ui_text(draw, 278, 511, "An opposite order can open a hedge instead of closing the original.", UI_9, UI_RED)


def scene_recap(draw: ImageDraw.ImageDraw) -> None:
    section_title(draw, "Lesson 05 · Practice routine", "Plan → check → submit → verify → close", "Practise the controls on demo before considering any live account.", 10)
    draw_terminal(draw, toolbox_tab="History", state="closed")
    panel(draw, (250, 278, 879, 550), UI_WHITE, UI_LINE, 5, 1)
    draw.rectangle((251, 279, 878, 306), fill=UI_MENU)
    ui_text(draw, 269, 287, "YOUR META TRADER DEMO CHECKLIST", UI_11_BOLD, UI_INK)
    items = [
        ("ACCOUNT", "Demo server and connection verified", UI_BLUE),
        ("ORDER", "Market Buy/Sell or correct pending type", UI_GREEN),
        ("RISK", "Volume calculated; S/L and T/P checked", UI_RED),
        ("VERIFY", "Filled position confirmed in Trade", UI_GOLD),
        ("EXIT", "Use Close Position; confirm in History", UI_BLUE),
    ]
    for i, (name, desc, color) in enumerate(items):
        y = 320 + i * 39
        draw.ellipse((271, y, 291, y + 20), fill=(246, 249, 251), outline=color, width=2)
        ui_text(draw, 305, y + 1, name, UI_9, color)
        ui_text(draw, 404, y + 1, desc, UI_10, UI_INK)
    ui_text(draw, 272, 526, "Fictional demo screen · not an entry signal or financial advice.", UI_9, UI_MUTED)


SCENES = [
    scene_intro,
    scene_workspace,
    scene_order_vs_position,
    scene_market_types,
    scene_checklist,
    scene_stop_loss,
    scene_take_profit,
    scene_open_ticket,
    scene_close_position,
    scene_recap,
]
POINTER_TARGETS = [
    (142, 300), (327, 251), (276, 451), (676, 305), (452, 422),
    (523, 356), (523, 383), (607, 474), (877, 466), (384, 428),
]


def draw_pointer(draw: ImageDraw.ImageDraw, x: float, y: float, click=False) -> None:
    x, y = int(x), int(y)
    if click:
        draw.ellipse((x - 13, y - 13, x + 13, y + 13), outline=UI_GOLD, width=2)
    points = [(x, y), (x + 1, y + 25), (x + 7, y + 19), (x + 13, y + 30),
              (x + 18, y + 27), (x + 12, y + 16), (x + 21, y + 16)]
    shadow = [(px + 2, py + 2) for px, py in points]
    draw.polygon(shadow, fill=(40, 44, 48))
    draw.polygon(points, fill=UI_WHITE, outline=(16, 23, 30))


def make_frame(section_index: int, local_time: float, caption_text: str, presenter: Image.Image) -> Image.Image:
    frame = base.BACKGROUND.copy()
    draw = ImageDraw.Draw(frame)
    header(draw)
    panel(draw, (48, 108, 929, 595), base.CARD, base.BORDER, 20, 1)
    SCENES[section_index](draw)
    # A brief, deliberate cursor move calls attention to the active control.
    if local_time < 3.25:
        phase = max(0.0, min(1.0, local_time / 2.5))
        eased = phase * phase * (3 - 2 * phase)
        start = (545.0, 247.0)
        end = POINTER_TARGETS[section_index]
        x = start[0] + (end[0] - start[0]) * eased
        y = start[1] + (end[1] - start[1]) * eased
        draw_pointer(draw, x, y, click=phase > 0.82)
    draw_presenter(frame, presenter)
    caption(ImageDraw.Draw(frame), caption_text)
    return frame.convert("RGB")


def locate_section(timestamp: float, durations: list[float]) -> tuple[int, float]:
    cursor = 0.0
    for i, duration in enumerate(durations):
        if timestamp < cursor + duration or i == len(durations) - 1:
            return i, max(0.0, min(duration, timestamp - cursor))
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
    presenter = ImageOps.fit(Image.open(presenter_path).convert("RGB"), (264, 330), centering=(0.5, 0.36))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    concat_list = ASSETS / "placing-trade-audio-list.txt"
    with concat_list.open("w", encoding="utf-8") as handle:
        for path in AUDIO_PATHS:
            handle.write(f"file '{path.as_posix()}'\n")
    frame_count = math.ceil(total_duration * SOURCE_FPS)
    command = [
        base.FFMPEG, "-y", "-hide_banner", "-loglevel", "warning",
        "-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{base.WIDTH}x{base.HEIGHT}",
        "-framerate", str(SOURCE_FPS), "-i", "-",
        "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-map", "0:v:0", "-map", "1:a:0", "-vf", f"fps={OUTPUT_FPS},format=yuv420p",
        "-af", "highpass=f=75,lowpass=f=15000,loudnorm=I=-16:LRA=7:TP=-1.5",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-fps_mode", "cfr", "-r", str(OUTPUT_FPS),
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-metadata", "title=Placing a Trade on MetaTrader | Rover Trading Academy",
        "-metadata", "artist=Rover Trading Academy", "-movflags", "+faststart", "-shortest", str(OUTPUT),
    ]
    print(f"Rendering MetaTrader Lesson 05 for {total_duration:.2f}s ({total_duration / 60:.2f} min)...")
    log_path = ROOT / "video-academy" / "placing-trade-ffmpeg.log"
    try:
        with log_path.open("w", encoding="utf-8") as log:
            process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
            assert process.stdin is not None
            try:
                for frame_no in range(frame_count):
                    timestamp = frame_no / SOURCE_FPS
                    section, local_time = locate_section(timestamp, durations)
                    section_caption = captions[section][-1][2]
                    for start, end, candidate in captions[section]:
                        if start <= local_time < end or (candidate == captions[section][-1][2] and local_time >= start):
                            section_caption = candidate
                            break
                    process.stdin.write(make_frame(section, local_time, section_caption, presenter).tobytes())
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
    print(f"Created {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size / (1024 * 1024):.1f} MiB)")
    print(f"Narration runtime: {total_duration / 60:.2f} minutes")
    print("Rendered as an MT5-style demo walkthrough; cursor highlights are illustrative, no live orders are placed.")


if __name__ == "__main__":
    main()
