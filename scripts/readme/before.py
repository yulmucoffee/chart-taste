"""The "before" halves of docs/img/before-after.png and before-after-ko.png: the chart a coding
agent typically writes when asked to "chart world electricity generation by source since 2000"
(or, with --ko, "한국 태양광 발전량을 차트로"). Stock matplotlib, no style changes beyond a
Korean font for the Korean title. The "after" halves are the line-solar-overtakes-wind and
column-korea-solar-ko examples.

    python3 scripts/readme/before.py path/to/owid-energy-data.csv out.png [--ko]
"""
import logging
import sys

import matplotlib

matplotlib.rcdefaults()  # ignore any local matplotlibrc: this is meant to look like a stock install
logging.getLogger("matplotlib.font_manager").setLevel(logging.ERROR)  # quiet about missing fallbacks
import matplotlib.pyplot as plt
import pandas as pd

df = pd.read_csv(sys.argv[1])

if "--ko" in sys.argv:
    plt.rcParams["font.family"] = ["Pretendard", "Noto Sans CJK KR", "AppleGothic", "Malgun Gothic", "DejaVu Sans"]
    korea = df[(df.country == "South Korea") & (df.year >= 2012) & (df.year <= 2025)]
    plt.figure(figsize=(10, 6))
    plt.bar(korea.year, korea.solar_electricity)
    plt.title("연도별 한국 태양광 발전량")
    plt.xlabel("연도")
    plt.ylabel("발전량 (TWh)")
    plt.grid(True)
else:
    world = df[(df.country == "World") & (df.year >= 2000) & (df.year <= 2025)]
    plt.figure(figsize=(10, 6))
    for col, label in [("solar_electricity", "Solar"), ("wind_electricity", "Wind"),
                       ("nuclear_electricity", "Nuclear"), ("hydro_electricity", "Hydro")]:
        plt.plot(world.year, world[col], marker="o", label=label)
    plt.title("Electricity Generation by Source (2000-2025)")
    plt.xlabel("Year")
    plt.ylabel("Generation (TWh)")
    plt.legend()
    plt.grid(True)
plt.tight_layout()
plt.savefig(sys.argv[2], dpi=136)
