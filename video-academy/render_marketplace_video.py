#!/usr/bin/env python3
"""Render Chapter 1, Lesson 3 with simulated TradingView/MetaTrader UI tours."""
from __future__ import annotations

import math
import subprocess
from pathlib import Path

import render_history_video as base
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = base.ROOT
ASSETS = ROOT / "video-academy" / "assets"
TRANSCRIPT = ROOT / "video-academy" / "marketplace-apps.md"
OUTPUT = ROOT / "public" / "videos" / "marketplace-apps-walkthrough.mp4"
AUDIO_PATHS = [ASSETS / f"marketplace-{i:02d}.mp3" for i in range(1, 11)]
FONT26 = ImageFont.truetype(str(base.BOLD_FONT), 26)
FONT17 = ImageFont.truetype(str(base.REGULAR_FONT), 17)
FONT14 = ImageFont.truetype(str(base.BOLD_FONT), 14)
FONT12 = ImageFont.truetype(str(base.REGULAR_FONT), 12)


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
        raise SystemExit(f"Expected ten narration sections, found {len(sections)}.")
    return sections


def header(draw: ImageDraw.ImageDraw, fraction: float, global_time: float) -> None:
    base.rounded(draw, (47, 20, 89, 62), base.LIME, None, 1, 12)
    base.text(draw, (68, 41), "R", FONT26, (7, 12, 11), anchor="mm")
    base.text(draw, (103, 22), "ROVER TRADING", base.LABEL, base.WHITE)
    base.text(draw, (103, 43), "VIDEO ACADEMY", base.TINY, base.LIME)
    base.text(draw, (1226, 25), "CHAPTER 01 · MARKET FOUNDATIONS", base.LABEL, base.WHITE, anchor="ra")
    base.text(draw, (1226, 46), "LESSON 03  /  05", base.TINY, base.MUTED, anchor="ra")
    draw.rounded_rectangle((48, 79, 1232, 85), radius=3, fill=(29, 42, 35))
    fill_x = 48 + int(1184 * max(0, min(1, fraction)))
    draw.rounded_rectangle((48, 79, fill_x, 85), radius=3, fill=base.LIME)
    if 48 < fill_x < 1232:
        draw.ellipse((fill_x - 5, 76, fill_x + 5, 88), fill=(211, 255, 116))


def heading(draw: ImageDraw.ImageDraw, kicker: str, title: str, subtitle: str) -> None:
    base.section_header(draw, kicker, title, subtitle, 3)


def center(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, font=base.FONT, color=base.WHITE) -> None:
    base.text(draw, (x, y), value, font, color, anchor="mm", align="center")


def chip(draw: ImageDraw.ImageDraw, x: int, y: int, value: str, color=base.LIME, bg=base.CARD, width: int | None = None, height: int = 25) -> None:
    if width is None:
        width = int(base.TINY.getlength(value)) + 22
    base.rounded(draw, (x, y, x + width, y + height), bg, base.BORDER, 1, height // 2)
    base.text(draw, (x + 11, y + (height - base.TINY.size) // 2 - 1), value, base.TINY, color)


def key_value(draw: ImageDraw.ImageDraw, x: int, y: int, key: str, val: str, color=base.WHITE) -> None:
    base.text(draw, (x, y), key.upper(), base.TINY, base.MUTED)
    base.text(draw, (x, y + 17), val, FONT14, color)


def tiny_chart(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], phase: float = 0.0, count: int = 13) -> None:
    x0, y0, x1, y1 = box
    draw.line((x0, y1, x1, y1), fill=(80, 99, 87), width=1)
    draw.line((x0, y0, x0, y1), fill=(80, 99, 87), width=1)
    vals = [0.57, 0.46, 0.61, 0.39, 0.49, 0.31, 0.42, 0.24, 0.34, 0.18, 0.29, 0.20, 0.25]
    dx = (x1 - x0) / (count + 1)
    prev = y0 + int((y1 - y0) * vals[0])
    for i in range(count):
        xx = int(x0 + dx * (i + 1))
        close = y0 + int((y1 - y0) * vals[i % len(vals)]) + int(math.sin(phase + i) * 2)
        op = prev
        hi, lo = min(op, close) - 6, max(op, close) + 6
        color = base.LIME if close < op else base.RED
        draw.line((xx, hi, xx, lo), fill=color, width=1)
        draw.rectangle((xx - 3, min(op, close), xx + 3, max(op, close) + 1), fill=color)
        prev = close


def scene_roles(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Start with three different jobs", "Market ≠ broker ≠ platform", "Keep the roles separate before comparing apps or accounts.")
    cards = [
        (82, "MARKET", "The instrument and venue", "What is being traded?", base.GOLD),
        (349, "BROKER", "Account access + execution", "Who holds the account?", base.LIME),
        (616, "PLATFORM", "Charts + order interface", "What shows your prices?", base.BLUE),
    ]
    for i, (x, title, line1, line2, color) in enumerate(cards):
        active = int(t * 0.5) % 3 == i
        base.rounded(draw, (x, 300, x + 224, 487), (20, 34, 28) if active else base.CARD2, color if active else base.BORDER, 2 if active else 1, 16)
        base.rounded(draw, (x + 20, 323, x + 67, 370), color, None, 1, 12)
        if i == 0:
            base.draw_coin(draw, x + 43, 346, 15, base.GOLD)
        elif i == 1:
            base.draw_person(draw, x + 43, 326, 0.38, (83, 139, 101))
        else:
            base.rounded(draw, (x + 30, 333, x + 57, 359), (8, 16, 15), base.WHITE, 1, 4)
            tiny_chart(draw, (x + 35, 339, x + 52, 353), t)
        base.text(draw, (x + 80, 332), title, base.LABEL, color)
        base.text(draw, (x + 20, 402), line1, base.SMALL, base.WHITE)
        base.text(draw, (x + 20, 433), line2, base.TINY, base.MUTED)
        if i < 2:
            base.draw_arrow(draw, (x + 229, 392), (x + 261, 392), color, 2, (t * 0.4) % 1)
    chip(draw, 247, 526, "TRADINGVIEW · CHARTS + PAPER", base.BLUE, width=230, height=27)
    chip(draw, 495, 526, "MT4 / MT5 · BROKER TERMINAL", base.LIME, width=215, height=27)


def market_card(draw: ImageDraw.ImageDraw, x: int, y: int, title: str, example: str, desc: str, kind: str, color: tuple[int, int, int], t: float) -> None:
    base.rounded(draw, (x, y, x + 178, y + 130), base.CARD2, base.BORDER, 1, 13)
    base.text(draw, (x + 14, y + 12), title, base.LABEL, color)
    cx, cy = x + 89, y + 51
    if kind == "forex":
        base.draw_coin(draw, cx - 14, cy, 18, base.GOLD)
        base.draw_coin(draw, cx + 18, cy, 18, (176, 197, 181))
        center(draw, cx, cy + 25, "A / B", base.TINY, base.WHITE)
    elif kind == "shares":
        base.rounded(draw, (cx - 31, cy - 21, cx + 31, cy + 21), (31, 45, 36), color, 1, 5)
        base.text(draw, (cx - 20, cy - 13), "SHARE", base.TINY, base.WHITE)
        base.text(draw, (cx - 18, cy + 1), "OWNERSHIP?", base.TINY, color)
    elif kind == "index":
        draw.line((cx - 31, cy + 20, cx - 10, cy + 2, cx + 4, cy + 9, cx + 28, cy - 19), fill=color, width=3)
        center(draw, cx, cy + 25, "BASKET", base.TINY, base.WHITE)
    else:
        base.draw_coin(draw, cx, cy, 24, base.GOLD if color == base.GOLD else color)
        draw.line((cx - 13, cy, cx + 13, cy), fill=(141, 109, 22), width=2)
    center(draw, x + 89, y + 99, example, base.TINY, base.WHITE)
    center(draw, x + 89, y + 117, desc, base.TINY, base.MUTED)


def scene_market_types(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Market type changes the product", "Four common markets, different contracts", "A familiar label does not tell you exactly what you own.")
    cards = [
        (83, "FOREX", "EUR / USD", "Currency pair", "forex", base.GOLD),
        (274, "SHARES", "Company stock", "Ownership or CFD?", "shares", base.LIME),
        (465, "INDICES", "JSE · S&P · FTSE", "A basket of shares", "index", base.BLUE),
        (656, "COMMODITIES", "Gold · oil", "Check the contract", "commodity", base.GOLD),
    ]
    for i, (x, title, ex, desc, kind, color) in enumerate(cards):
        if int(t * 0.75) % 4 == i:
            draw.rounded_rectangle((x - 2, 278, x + 180, 412), radius=15, outline=color, width=2)
        market_card(draw, x, 280, title, ex, desc, kind, color, t)
    base.rounded(draw, (115, 443, 812, 513), (18, 32, 26), base.BORDER, 1, 13)
    center(draw, 463, 465, "ASK BEFORE YOU TRADE: actual asset, fund, future or CFD?", base.SUBHEAD, base.WHITE)
    center(draw, 463, 492, "CFD = price exposure, not ownership of the underlying asset.", base.TINY, base.GOLD)
    chip(draw, 269, 535, "ILLUSTRATIVE PRODUCTS · NOT AN OFFER", base.MUTED, width=390, height=27)


def scene_other_markets(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "More instruments, more questions", "Crypto, bonds and ETFs are not interchangeable", "Check custody, maturity, product type, hours and risk.")
    panels = [
        (88, "CRYPTO", "Coin / token", "Custody + volatility", base.RED),
        (344, "BONDS", "Government / company debt", "Yield + credit risk", base.BLUE),
        (600, "ETFs", "Basket traded on exchange", "Fund or derivative?", base.LIME),
    ]
    for i, (x, title, sub, desc, color) in enumerate(panels):
        active = int(t * 0.45) % 3 == i
        base.rounded(draw, (x, 295, x + 222, 468), (20, 35, 29) if active else base.CARD2, color if active else base.BORDER, 2 if active else 1, 16)
        base.rounded(draw, (x + 18, 316, x + 60, 358), (39, 31, 35) if color == base.RED else (21, 33, 29), color, 1, 12)
        if i == 0:
            base.draw_coin(draw, x + 39, 337, 15, color)
            center(draw, x + 39, 337, "BTC", base.TINY, (7, 12, 11))
        elif i == 1:
            base.rounded(draw, (x + 27, 324, x + 51, 350), (29, 44, 57), color, 1, 4)
            base.text(draw, (x + 31, 330), "B", base.TINY, color)
        else:
            base.rounded(draw, (x + 27, 324, x + 51, 350), (28, 45, 34), color, 1, 4)
            base.text(draw, (x + 30, 330), "ETF", base.TINY, color)
        base.text(draw, (x + 72, 326), title, base.LABEL, color)
        center(draw, x + 111, 395, sub, base.SMALL, base.WHITE)
        center(draw, x + 111, 428, desc, base.TINY, base.MUTED)
    base.rounded(draw, (112, 488, 818, 532), (44, 35, 22), (111, 89, 39), 1, 12)
    center(draw, 465, 510, "WHAT AM I BUYING?  ·  WHEN DOES IT TRADE?  ·  WHAT CAN I LOSE?", base.TINY, base.GOLD)
    center(draw, 465, 557, "Choose a product you can explain in plain words.", base.SMALL, base.BODY)


def scene_broker_verification(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Broker check 01 · identity and regulation", "Verify the legal entity—not just the logo", "Regulation, permissions and protections depend on your jurisdiction.")
    base.rounded(draw, (87, 278, 528, 530), base.CARD2, base.BORDER, 1, 15)
    base.rounded(draw, (548, 278, 841, 530), (10, 18, 16), (63, 86, 70), 1, 15)
    base.rounded(draw, (105, 294, 510, 333), (24, 39, 31), base.BORDER, 1, 9)
    base.text(draw, (121, 306), "BROKER WEBSITE · ACCOUNT DETAILS", base.TINY, base.MUTED)
    key_value(draw, 117, 352, "Legal entity", "Example Markets (Pty) Ltd", base.WHITE)
    key_value(draw, 117, 395, "Domain", "examplemarkets.co.za", base.BLUE)
    key_value(draw, 117, 438, "Product permission", "Check on official register", base.GOLD)
    base.pill(draw, 116, 486, "DEMO DETAILS · ILLUSTRATIVE ONLY", (20, 39, 30), base.LIME, base.TINY, (59, 92, 61), 12, 26)
    center(draw, 695, 304, "OFFICIAL REGULATOR CHECK", base.LABEL, base.LIME)
    base.rounded(draw, (572, 325, 817, 425), (18, 30, 26), (63, 86, 70), 1, 10)
    key_value(draw, 589, 339, "Search by", "Exact legal name", base.WHITE)
    key_value(draw, 589, 382, "Confirm", "Entity + permission + domain", base.GOLD)
    base.pill(draw, 594, 445, "SOUTH AFRICA · FSCA REGISTER", base.CARD, base.BLUE, base.TINY, base.BORDER, 12, 27)
    center(draw, 695, 495, "Use the regulator for your country.", base.TINY, base.MUTED)
    center(draw, 465, 557, "A badge in an advert is not independent verification.", base.SMALL, base.RED)


def scene_broker_costs(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Broker check 02 · full cost and service", "The spread is only one line on the bill", "Compare the total cost and the terms before funding an account.")
    base.rounded(draw, (86, 282, 463, 530), base.CARD2, base.BORDER, 1, 15)
    base.rounded(draw, (482, 282, 841, 530), base.CARD2, base.BORDER, 1, 15)
    center(draw, 274, 305, "COST STACK", base.LABEL, base.WHITE)
    costs = [("Spread", base.LIME), ("Commission", base.GOLD), ("Overnight / swap", base.BLUE), ("Conversion + withdrawals", base.RED)]
    for i, (label, color) in enumerate(costs):
        y = 333 + i * 39
        width = 112 + int(33 * (0.5 + 0.5 * math.sin(t * 0.6 + i)))
        base.rounded(draw, (119, y, 119 + width, y + 25), color, None, 1, 8)
        base.text(draw, (276, y + 4), label, base.TINY, base.BODY)
    base.pill(draw, 133, 494, "READ FEES + CONTRACT SPECS", base.CARD, base.GOLD, base.TINY, base.BORDER, 12, 26)
    center(draw, 661, 305, "RED FLAGS", base.LABEL, base.RED)
    flags = ["Guaranteed returns", "Pressure to deposit now", "Unclear legal entity", "Withdrawal obstacles"]
    active = int(t * 0.55) % len(flags)
    for i, label in enumerate(flags):
        y = 333 + i * 40
        color = base.RED if i == active else base.MUTED
        base.rounded(draw, (513, y, 810, y + 29), (45, 28, 29) if i == active else (18, 30, 26), (105, 53, 52) if i == active else base.BORDER, 1, 9)
        base.text(draw, (528, y + 6), "!", base.LABEL, color)
        base.text(draw, (551, y + 7), label, base.TINY, color)
    center(draw, 661, 508, "Pause if terms are unclear.", base.TINY, base.GOLD)
    center(draw, 465, 557, "Leverage magnifies losses as well as gains.", base.SMALL, base.RED)


def draw_ui_shell(draw: ImageDraw.ImageDraw, title: str, x: int = 82, y: int = 266, w: int = 770, h: int = 302) -> None:
    base.rounded(draw, (x, y, x + w, y + h), (10, 17, 16), (74, 96, 78), 1, 13)
    draw.rounded_rectangle((x + 1, y + 1, x + w - 1, y + 27), radius=12, fill=(24, 38, 31))
    draw.rectangle((x + 1, y + 16, x + w - 1, y + 27), fill=(24, 38, 31))
    base.text(draw, (x + 15, y + 7), title, base.TINY, base.WHITE)
    for j, color in enumerate((base.RED, base.GOLD, base.LIME)):
        draw.ellipse((x + w - 54 + j * 14, y + 9, x + w - 46 + j * 14, y + 17), fill=color)


def scene_tv_chart(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "TradingView tour 01 · find and inspect", "Search → watchlist → chart", "Illustrative desktop layout; web and mobile controls can differ.")
    x, y, w, h = 82, 263, 770, 308
    draw_ui_shell(draw, "TRADINGVIEW · MOCK WALK-THROUGH · NOT CONNECTED", x, y, w, h)
    # Symbol search and timeframe row.
    base.rounded(draw, (x + 14, y + 37, x + 166, y + 64), (21, 34, 29), (73, 99, 78), 1, 7)
    base.text(draw, (x + 25, y + 44), "⌕  EURUSD", base.TINY, base.LIME)
    base.text(draw, (x + 184, y + 44), "1m  5m  15m  1h  4h  1D", base.TINY, base.BODY)
    base.text(draw, (x + 617, y + 44), "CANDLES  ·  DATA SOURCE", base.TINY, base.MUTED)
    # Chart, watchlist and tool rail.
    base.rounded(draw, (x + 16, y + 75, x + 111, y + 268), (15, 25, 22), base.BORDER, 1, 7)
    tools = ["Crosshair", "Trend line", "Horizontal", "Text", "Measure"]
    focus = int(t / 5.0) % len(tools)
    for i, label in enumerate(tools):
        yy = y + 86 + i * 33
        if i == focus:
            draw.rounded_rectangle((x + 22, yy - 4, x + 103, yy + 22), radius=5, fill=(27, 49, 33))
        base.text(draw, (x + 28, yy), label, base.TINY, base.LIME if i == focus else base.MUTED)
    base.rounded(draw, (x + 120, y + 75, x + 554, y + 268), (13, 22, 19), base.BORDER, 1, 7)
    tiny_chart(draw, (x + 143, y + 106, x + 527, y + 234), t * 0.4)
    # A demo horizontal level.
    for xx in range(x + 146, x + 526, 16):
        draw.line((xx, y + 174, min(xx + 8, x + 526), y + 174), fill=base.GOLD, width=1)
    base.text(draw, (x + 128, y + 81), "EUR / USD · 1H · SAMPLE CHART", base.TINY, base.WHITE)
    base.rounded(draw, (x + 563, y + 75, x + 754, y + 268), (15, 25, 22), base.BORDER, 1, 7)
    base.text(draw, (x + 578, y + 86), "WATCHLIST", base.TINY, base.LIME)
    symbols = [("EURUSD", "FX"), ("XAUUSD", "METAL"), ("JSE40", "INDEX"), ("BTCUSD", "CRYPTO")]
    for i, (symbol, kind) in enumerate(symbols):
        yy = y + 116 + i * 31
        if int(t / 6) % len(symbols) == i:
            draw.rounded_rectangle((x + 570, yy - 4, x + 745, yy + 21), radius=4, fill=(27, 46, 33))
        base.text(draw, (x + 579, yy), symbol, base.TINY, base.WHITE)
        base.text(draw, (x + 691, yy), kind, base.TINY, base.MUTED)
    chip(draw, x + 204, y + 276, "SYMBOL SOURCE + DATA STATUS MATTER", base.GOLD, width=285, height=24)


def scene_tv_paper(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "TradingView tour 02 · practise safely", "Paper trading is a simulator", "Alerts notify you; they do not place trades or guarantee a reversal.")
    x, y, w, h = 82, 263, 770, 308
    draw_ui_shell(draw, "TRADINGVIEW · PAPER TRADING MOCK-UP · SIMULATED", x, y, w, h)
    base.rounded(draw, (x + 16, y + 39, x + 477, y + 220), (13, 22, 19), base.BORDER, 1, 7)
    tiny_chart(draw, (x + 38, y + 70, x + 453, y + 195), t * 0.25)
    for xx in range(x + 42, x + 451, 18):
        draw.line((xx, y + 138, min(xx + 8, x + 451), y + 138), fill=base.GOLD, width=1)
    # Bottom trading panel tabs.
    base.rounded(draw, (x + 16, y + 227, x + 477, y + 286), (17, 29, 25), base.BORDER, 1, 6)
    tabs = ["Trading Panel", "Paper Trading", "Broker"]
    for i, label in enumerate(tabs):
        xx = x + 28 + i * 132
        if i == int(t / 8) % 3:
            base.rounded(draw, (xx - 4, y + 232, xx + 119, y + 258), (26, 48, 33), (65, 103, 64), 1, 7)
        base.text(draw, (xx, y + 239), label, base.TINY, base.LIME if i == 1 else base.MUTED)
    base.text(draw, (x + 30, y + 267), "SIMULATED BALANCE · PRACTICE ONLY", base.TINY, base.GOLD)
    # Mock order panel on the right.
    base.rounded(draw, (x + 492, y + 39, x + 754, y + 286), (15, 25, 22), base.BORDER, 1, 8)
    base.text(draw, (x + 510, y + 54), "ORDER PANEL · PAPER", base.LABEL, base.WHITE)
    items = [("Symbol", "EUR / USD"), ("Order", "Market / Limit"), ("Size", "Set from plan"), ("Stop", "Review first")]
    for i, (key, val) in enumerate(items):
        yy = y + 88 + i * 35
        base.text(draw, (x + 510, yy), key, base.TINY, base.MUTED)
        base.text(draw, (x + 594, yy), val, base.TINY, base.WHITE)
    chip(draw, x + 520, y + 236, "SIMULATED · NOT LIVE", base.RED, width=194, height=26)


def scene_mt_layout(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "MetaTrader tour 01 · desktop panels", "Market Watch, chart, Navigator, Toolbox", "MetaTrader is a terminal; your broker supplies the account and server.")
    x, y, w, h = 82, 263, 770, 308
    draw_ui_shell(draw, "METATRADER · MOCK DEMO ACCOUNT · NOT CONNECTED", x, y, w, h)
    # Market Watch panel.
    base.rounded(draw, (x + 10, y + 36, x + 190, y + 154), (15, 25, 22), base.BORDER, 1, 6)
    base.text(draw, (x + 22, y + 43), "MARKET WATCH", base.TINY, base.LIME)
    base.text(draw, (x + 88, y + 59), "BID", base.TINY, base.MUTED)
    base.text(draw, (x + 138, y + 59), "ASK", base.TINY, base.MUTED)
    for i, (sym, bid, ask) in enumerate((("EURUSD", "1.0840", "1.0842"), ("XAUUSD", "2351.0", "2351.5"), ("JSE40", "—", "—"))):
        yy = y + 79 + i * 22
        if int(t / 5) % 3 == i:
            draw.rectangle((x + 15, yy - 3, x + 183, yy + 18), fill=(26, 43, 31))
        base.text(draw, (x + 20, yy), sym, base.TINY, base.WHITE)
        base.text(draw, (x + 88, yy), bid, base.TINY, base.LIME)
        base.text(draw, (x + 138, yy), ask, base.TINY, base.GOLD)
    # Navigator panel.
    base.rounded(draw, (x + 10, y + 161, x + 190, y + 272), (15, 25, 22), base.BORDER, 1, 6)
    base.text(draw, (x + 22, y + 169), "NAVIGATOR", base.TINY, base.BLUE)
    for i, val in enumerate(("Accounts", "Indicators", "Expert tools")):
        base.text(draw, (x + 25, y + 192 + i * 22), "› " + val, base.TINY, base.MUTED)
    # Chart panel and chart controls.
    base.rounded(draw, (x + 199, y + 36, x + 756, y + 214), (13, 22, 19), base.BORDER, 1, 6)
    base.text(draw, (x + 211, y + 43), "EURUSD · M15 · CANDLE CHART", base.TINY, base.WHITE)
    tiny_chart(draw, (x + 220, y + 74, x + 737, y + 197), t * 0.18)
    # Toolbox/Terminal panel.
    base.rounded(draw, (x + 199, y + 220, x + 756, y + 272), (15, 25, 22), base.BORDER, 1, 6)
    base.text(draw, (x + 214, y + 229), "TOOLBOX / TERMINAL", base.TINY, base.GOLD)
    base.text(draw, (x + 214, y + 248), "Trade  ·  History  ·  Messages  ·  Journal", base.TINY, base.MUTED)
    # Animated focus frame moves through the main panels.
    focus_boxes = [(x + 8, y + 34, x + 192, y + 156), (x + 197, y + 34, x + 758, y + 216), (x + 8, y + 159, x + 192, y + 274), (x + 197, y + 218, x + 758, y + 274)]
    fx0, fy0, fx1, fy1 = focus_boxes[int(t / 6) % len(focus_boxes)]
    draw.rounded_rectangle((fx0, fy0, fx1, fy1), radius=7, outline=base.LIME, width=2)
    chip(draw, x + 216, y + 279, "CHECK THE BROKER SERVER + SYMBOL SUFFIX", base.GOLD, width=315, height=24)


def scene_mt_order(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "MetaTrader tour 02 · demo order ticket", "Pause at every field before submitting", "Mock ticket only; volume and risk must match the contract specification.")
    # Dimmed mock terminal behind a centered ticket.
    base.rounded(draw, (88, 278, 842, 536), (12, 19, 17), base.BORDER, 1, 14)
    base.text(draw, (111, 300), "MARKET WATCH", base.TINY, base.MUTED)
    base.text(draw, (111, 329), "EURUSD", base.TINY, base.WHITE)
    base.text(draw, (111, 354), "XAUUSD", base.TINY, base.MUTED)
    tiny_chart(draw, (126, 382, 365, 505), t * 0.15)
    base.rounded(draw, (390, 296, 811, 518), (20, 31, 27), (76, 105, 82), 2, 12)
    base.text(draw, (412, 311), "NEW ORDER · DEMO", base.LABEL, base.LIME)
    rows = [("Symbol", "Confirm exact instrument"), ("Volume", "Check contract + risk plan"), ("Order type", "Market / Pending"), ("Stop loss", "Set before entry"), ("Take profit", "Set before entry")]
    active = int(t / 4) % len(rows)
    for i, (key, val) in enumerate(rows):
        yy = 344 + i * 28
        if i == active:
            base.rounded(draw, (405, yy - 3, 793, yy + 22), (28, 48, 34), (67, 101, 67), 1, 6)
        base.text(draw, (417, yy + 2), key, base.TINY, base.MUTED)
        base.text(draw, (518, yy + 2), val, base.TINY, base.WHITE)
    base.rounded(draw, (415, 493, 578, 514), (41, 30, 30), (92, 53, 53), 1, 6)
    base.rounded(draw, (601, 493, 786, 514), (30, 46, 33), (64, 92, 63), 1, 6)
    center(draw, 496, 503, "SELL · DEMO", base.TINY, base.RED)
    center(draw, 694, 503, "BUY · DEMO", base.TINY, base.LIME)
    center(draw, 465, 557, "Buttons are illustrative; no broker account is connected.", base.TINY, base.RED)


def scene_final_workflow(draw: ImageDraw.ImageDraw, t: float) -> None:
    heading(draw, "Put the pieces together", "Compare. Practise. Fund only when informed.", "A calm workflow is more useful than another indicator.")
    # Five-step workflow.
    steps = [
        ("VERIFY", "Legal entity", base.GOLD),
        ("COMPARE", "Costs + terms", base.LIME),
        ("CHOOSE", "Product type", base.BLUE),
        ("PRACTISE", "TV + MT demo", base.LIME),
        ("REVIEW", "Log the idea", base.GOLD),
    ]
    xs = [82, 237, 392, 547, 702]
    for i, (label, desc, color) in enumerate(steps):
        active = int(t * 0.55) % len(steps) == i
        base.rounded(draw, (xs[i], 294, xs[i] + 137, 425), (19, 32, 27) if active else base.CARD2, color if active else base.BORDER, 2 if active else 1, 14)
        center(draw, xs[i] + 68, 330, f"{i + 1:02d}", base.SUBHEAD, color)
        center(draw, xs[i] + 68, 370, label, base.LABEL, base.WHITE)
        center(draw, xs[i] + 68, 397, desc, base.TINY, base.MUTED)
        if i < len(steps) - 1:
            base.draw_arrow(draw, (xs[i] + 139, 357), (xs[i + 1] - 4, 357), color, 2, (t * 0.3) % 1)
    base.rounded(draw, (106, 454, 816, 526), (18, 34, 27), (62, 96, 60), 1, 14)
    center(draw, 461, 479, "Brokers, platforms and markets solve different problems.", base.SMALL, base.WHITE)
    center(draw, 461, 504, "Easy access is not an edge. Demo first · manage risk.", base.SMALL, base.LIME)
    center(draw, 461, 557, "No broker endorsement · no live quotes · no trade recommendation", base.TINY, base.MUTED)


def get_scene_index(segment: int, progress: float) -> str:
    return [
        "roles", "markets", "other", "verify", "costs",
        "tv_chart", "tv_paper", "mt_layout", "mt_order", "final",
    ][min(9, max(0, segment))]


def draw_scene(draw: ImageDraw.ImageDraw, scene: str, local_time: float, progress: float) -> None:
    functions = {
        "roles": scene_roles,
        "markets": scene_market_types,
        "other": scene_other_markets,
        "verify": scene_broker_verification,
        "costs": scene_broker_costs,
        "tv_chart": scene_tv_chart,
        "tv_paper": scene_tv_paper,
        "mt_layout": scene_mt_layout,
        "mt_order": scene_mt_order,
        "final": scene_final_workflow,
    }
    functions[scene](draw, local_time)


_original_presenter = base.draw_presenter

def draw_presenter(frame: Image.Image, presenter_image: Image.Image, global_time: float) -> None:
    _original_presenter(frame, presenter_image, global_time)
    draw = ImageDraw.Draw(frame)
    draw.rectangle((930, 527, 1210, 552), fill=base.CARD)
    base.text(draw, (937, 532), "ROVER TRADING  ·  LESSON 03", base.LABEL, base.WHITE)


base.draw_header = header
base.get_scene_index = get_scene_index
base.draw_scene = draw_scene
base.draw_presenter = draw_presenter


def main() -> None:
    sections = load_sections()
    for path in AUDIO_PATHS:
        if not path.exists():
            raise SystemExit(f"Missing narration: {path}")
    durations = [base.get_audio_duration(path) for path in AUDIO_PATHS]
    total_duration = sum(durations)
    if not (600 <= total_duration <= 900):
        raise SystemExit(f"Narration is {total_duration:.1f}s; required runtime is 10–15 minutes.")
    captions = [base.build_caption_schedule(text, duration) for text, duration in zip(sections, durations)]
    presenter = ImageOps.fit(Image.open(ASSETS / "presenter.png").convert("RGB"), (300, 378), centering=(0.5, 0.37))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    list_path = ASSETS / "marketplace-audio-list.txt"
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
        "-metadata", "title=The Marketplace | Broker and Platform Walkthrough | Rover Trading Academy",
        "-metadata", "artist=Rover Trading Academy",
        "-movflags", "+faststart", "-shortest", str(OUTPUT),
    ]
    print(f"Rendering Lesson 03: {total_duration:.2f}s ({total_duration / 60:.2f} min)...")
    log_path = ROOT / "video-academy" / "marketplace-ffmpeg.log"
    try:
        with log_path.open("w", encoding="utf-8") as log:
            process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
            assert process.stdin is not None
            try:
                for frame_no in range(frame_count):
                    timestamp = frame_no / base.SOURCE_FPS
                    frame = base.make_frame(timestamp, total_duration, durations, captions, presenter)
                    process.stdin.write(frame.tobytes())
                    if (frame_no + 1) % (base.SOURCE_FPS * 60) == 0:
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
