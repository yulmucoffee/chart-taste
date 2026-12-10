"""The step-by-step makeover in docs/img/makeover.gif (and an .mp4 for social posts): a stock
matplotlib chart turned into a chart-taste chart one rule at a time. Same data in every frame:
world electricity generation by source, from Our World in Data.

    python3 scripts/readme/makeover.py path/to/owid-energy-data.csv docs/img [--mp4]
    python3 scripts/readme/makeover.py path/to/owid-energy-data.csv docs/img --frames

Needs matplotlib, pandas and Pillow; --mp4 also needs ffmpeg. Uses Inter when it is installed.
--frames writes only the charts of each step, at 2x, as docs/img/makeover-<step>.webp for the
project site, which puts the step captions next to them.
"""
import logging
import subprocess
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
matplotlib.rcdefaults()
logging.getLogger("matplotlib.font_manager").setLevel(logging.ERROR)
import matplotlib.pyplot as plt
import pandas as pd
from matplotlib.ticker import FuncFormatter
from PIL import Image, ImageDraw, ImageFont

csv, out_dir = sys.argv[1], Path(sys.argv[2])
out_dir.mkdir(parents=True, exist_ok=True)
df = pd.read_csv(csv)
world = df[(df.country == "World") & (df.year >= 2000) & (df.year <= 2025)]
SERIES = [("solar_electricity", "Solar"), ("wind_electricity", "Wind"),
          ("nuclear_electricity", "Nuclear"), ("hydro_electricity", "Hydro")]

INK, INK2, INK3 = "#1b1a17", "#57534b", "#86817a"
BG, GRID, TICK = "#faf8f3", "#e4e0d6", "#a9a398"
CONTEXT, CONTEXT_INK = "#cdc7ba", "#8c867b"
HIGHLIGHT = {"Solar": ("#e4572e", "#ca4116"), "Wind": ("#2d6bb4", "#2d6bb4")}
PX = 72 / 100

STEPS = [
    "The default chart",
    "Strip the scaffolding: no markers, no box, a light grid",
    "Make the title say what happened",
    "Color what the title is about; the rest goes gray",
    "Label the lines and drop the legend",
    "Write the unit once, draw the zero line, credit the source",
]

W, H = 1280, 720          # the frame (16:9, the shape X shows best)
CW, CH = 1120, 576        # the chart inside it


def spread(ys, gap):
    """Label positions (pixels, top first) at least `gap` apart, each crowded group centered
    on its own lines, so a label far from the others stays exactly at its line."""
    groups = [[y] for y in ys]
    merged = True
    while merged:
        merged = False
        for i in range(len(groups) - 1):
            a, b = groups[i], groups[i + 1]
            a_bottom = sum(a) / len(a) - (len(a) - 1) / 2 * gap
            b_top = sum(b) / len(b) + (len(b) - 1) / 2 * gap
            if a_bottom - b_top < gap:
                groups[i:i + 2] = [a + b]
                merged = True
                break
    out = []
    for g in groups:
        center = sum(g) / len(g)
        out += [center + ((len(g) - 1) / 2 - k) * gap for k in range(len(g))]
    return out


def chart(step, path, dpi=100):
    styled = step >= 1
    plt.rcParams.update(matplotlib.rcParamsDefault)
    if styled:
        plt.rcParams.update({"font.family": "sans-serif", "font.sans-serif": ["Inter", "DejaVu Sans"]})
    fig = plt.figure(figsize=(CW / 100, CH / 100), dpi=100)
    fig.patch.set_facecolor(BG if step >= 5 else "white")
    ax = fig.add_axes([0.125, 0.13, 0.76, 0.66] if step >= 2 else [0.08, 0.11, 0.86, 0.80])
    ax.set_facecolor(BG if step >= 5 else "white")

    for i, (col, name) in enumerate(SERIES):
        x, y = world.year, world[col]
        if step == 0:
            ax.plot(x, y, marker="o", label=name)
            continue
        if step >= 3 and name not in HIGHLIGHT:
            ax.plot(x, y, color=CONTEXT, lw=1.5 * PX * 1.4, zorder=1, label=name)
        elif step >= 3:
            ax.plot(x, y, color=HIGHLIGHT[name][0], lw=2.75 * PX * 1.4, zorder=3, label=name)
            if step >= 4:
                ax.plot(x.iloc[-1], y.iloc[-1], "o", ms=7.2 * PX * 1.3, color=HIGHLIGHT[name][0], mec=fig.get_facecolor(), mew=2 * PX, zorder=4)
        else:
            ax.plot(x, y, lw=2, label=name)

    if step == 0:
        ax.set_title("Electricity Generation by Source (2000-2025)")
        ax.set_xlabel("Year")
        ax.set_ylabel("Generation (TWh)")
        ax.legend()
        ax.grid(True)
    else:
        for side in ("top", "right", "left"):
            ax.spines[side].set_visible(False)
        ax.spines["bottom"].set_color(INK if step >= 5 else TICK)
        ax.grid(True, axis="y", color=GRID if styled else "#dddddd", lw=1)
        ax.set_axisbelow(True)
        ax.tick_params(axis="y", length=0, labelsize=13, labelcolor=INK2, pad=8)
        ax.tick_params(axis="x", labelsize=13, labelcolor=INK2, color=TICK)
        ax.set_xlim(2000, 2025)
        ax.set_ylim(0, 5000)
        ax.set_xticks(range(2000, 2026, 5))
        ax.set_yticks(range(0, 5001, 1000))
        ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
        if step >= 2:  # tick labels flush left, under the title, like the renderer does
            ax.tick_params(axis="y", pad=(0.125 - 0.02) * CW * 0.72)
            plt.setp(ax.get_yticklabels(), ha="left")
        if step == 1:
            ax.set_title("Electricity Generation by Source (2000-2025)", fontsize=13)
            ax.set_ylabel("Generation (TWh)", fontsize=12, color=INK2)
            ax.legend(frameon=False, fontsize=12)
        if step in (2, 3):
            ax.legend(frameon=False, fontsize=12, loc="upper left")
        if step >= 2:
            fig.text(0.02, 0.94, "Solar overtook wind for the first time in 2025", fontsize=25, fontweight="bold", color=INK, va="top")
            fig.text(0.02, 0.865, "World electricity generation by source, terawatt-hours", fontsize=16, color=INK2, va="top")
        if step >= 4:
            ends = []
            for col, name in SERIES:
                y = world[col].iloc[-1]
                color, bold = (HIGHLIGHT[name][1], True) if name in HIGHLIGHT else (CONTEXT_INK, False)
                ends.append([y, name, color, bold])
            ends.sort(key=lambda e: -e[0])
            to_px = ax.transData.transform
            ys = [to_px((2025, e[0]))[1] for e in ends]
            inv = ax.transData.inverted()
            for (y, name, color, bold), py, ly in zip(ends, ys, spread(ys, 22)):
                lx, ly_data = inv.transform((to_px((2025, y))[0] + 12, ly))
                ax.annotate(name, (2025, y), xytext=(lx, ly_data), textcoords="data", va="center", fontsize=15,
                            color=color, fontweight="bold" if bold else "normal", annotation_clip=False,
                            arrowprops=dict(arrowstyle="-", color=TICK, lw=0.8, shrinkA=0, shrinkB=4) if abs(ly - py) > 3 else None)
        if step >= 5:
            ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}" + (" TWh" if v == 5000 else "")))
            ax.spines["bottom"].set_linewidth(1.6)
            fig.text(0.02, 0.025, "Source: Ember; Energy Institute Statistical Review of World Energy, via Our World in Data",
                     fontsize=12, color=INK3)
    fig.savefig(path, dpi=dpi, facecolor=fig.get_facecolor())
    plt.close(fig)


def font(weight, size):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{weight}.otf", f"Inter-{weight}.otf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            continue
    return ImageFont.load_default()


if "--frames" in sys.argv:
    for step in range(len(STEPS)):
        tmp = out_dir / f".makeover-{step}.png"
        chart(step, tmp, dpi=200)
        Image.open(tmp).convert("RGB").save(out_dir / f"makeover-{step}.webp", quality=88, method=6)
        tmp.unlink()
    print(f"wrote {len(STEPS)} frames to {out_dir / 'makeover-<step>.webp'}")
    sys.exit(0)

frames = []
for step, caption in enumerate(STEPS):
    tmp = out_dir / f".makeover-{step}.png"
    chart(step, tmp)
    canvas = Image.new("RGB", (W, H), "#ffffff")
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, W, 6], fill="#e4572e" if step == len(STEPS) - 1 else "#d8d3c8")
    label = "Before" if step == 0 else ("After" if step == len(STEPS) - 1 else f"Step {step}")
    draw.text(((W - CW) // 2, 36), label.upper(), font=font("Bold", 20), fill="#ca4116" if step else "#86817a")
    draw.text(((W - CW) // 2 + draw.textlength(label.upper(), font=font("Bold", 20)) + 16, 36), caption, font=font("Medium", 20), fill="#1b1a17")
    dots_x = (W + CW) // 2 - 14 * (len(STEPS) - 1) - 8
    for i in range(len(STEPS)):
        draw.ellipse([dots_x + 14 * i, 44, dots_x + 14 * i + 8, 52], fill="#e4572e" if i <= step else "#d8d3c8")
    chart_img = Image.open(tmp).convert("RGB")
    canvas.paste(chart_img, ((W - CW) // 2, 92))
    draw.rectangle([(W - CW) // 2 - 1, 91, (W + CW) // 2, 92 + CH], outline="#e4e0d6")
    draw.text(((W + CW) // 2, H - 22), "github.com/yulmucoffee/chart-taste", font=font("Medium", 15), fill="#86817a", anchor="rs")
    tmp.unlink()
    frames.append(canvas)

durations = [2600] + [2200] * (len(frames) - 2) + [4500]
pal = [f.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for f in frames]
pal[0].save(out_dir / "makeover.gif", save_all=True, append_images=pal[1:], duration=durations, loop=0, optimize=True)
frames[-1].save(out_dir / ".makeover-last.png")
print(f"wrote {out_dir / 'makeover.gif'}")

if "--mp4" in sys.argv:
    seq = out_dir / ".makeover-frames"
    seq.mkdir(exist_ok=True)
    concat = []
    for i, (f, d) in enumerate(zip(frames, durations)):
        p = seq / f"{i}.png"
        f.save(p)
        concat.append(f"file '{p.resolve()}'\nduration {d / 1000}")
    concat.append(f"file '{(seq / f'{len(frames) - 1}.png').resolve()}'")
    (seq / "list.txt").write_text("\n".join(concat) + "\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(seq / "list.txt"),
                    "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-movflags", "+faststart",
                    str(out_dir / "makeover.mp4")], check=True)
    for p in seq.iterdir():
        p.unlink()
    seq.rmdir()
    print(f"wrote {out_dir / 'makeover.mp4'}")
(out_dir / ".makeover-last.png").unlink()
