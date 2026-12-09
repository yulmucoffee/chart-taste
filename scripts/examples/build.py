"""Build the example specs in skills/chart-taste/assets/examples from Our World in Data.

Every title in the gallery states a finding, and every finding is checked here against the
data before the spec is written: if the data changes and a claim stops being true, the build
fails instead of shipping a wrong headline.

    python3 scripts/examples/build.py [--data DIR]

Needs pandas. Downloads owid-energy-data.csv and owid-co2-data.csv into DIR (default
scripts/examples/.data) on first run. Illustrative examples (product and survey data) are made
up, generated from a fixed seed, and say so in their source line.
"""
import argparse
import json
import os
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "skills" / "chart-taste" / "assets" / "examples"
URLS = {
    "energy": "https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv",
    "co2": "https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv",
}
ENERGY = "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data"
CO2 = "Global Carbon Budget via Our World in Data"
GDP = "Global Carbon Budget; Maddison Project Database via Our World in Data"
ILLUSTRATIVE = "Illustrative data"


def load(data_dir, name, local_names):
    data_dir.mkdir(parents=True, exist_ok=True)
    for n in local_names:
        if (data_dir / n).exists():
            return pd.read_csv(data_dir / n)
    path = data_dir / local_names[0]
    print(f"downloading {URLS[name]}")
    urllib.request.urlretrieve(URLS[name], path)
    return pd.read_csv(path)


def countries(df):
    """Rows for countries only (OWID aggregates have no ISO code or an OWID_ one)."""
    iso = df.iso_code.astype(str)
    return df[df.iso_code.notna() & ~iso.str.startswith("OWID")]


def r1(v):
    return None if pd.isna(v) else round(float(v), 1)


def r0(v):
    return None if pd.isna(v) else int(round(float(v)))


def check(cond, claim):
    if not cond:
        raise SystemExit(f"claim no longer true: {claim}")


SPECS = {}


def spec(name):
    def wrap(fn):
        SPECS[name] = fn
        return fn
    return wrap


# ---------------------------------------------------------------------------------------------
# Energy
# ---------------------------------------------------------------------------------------------

@spec("line-solar-overtakes-wind")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[2000:2025]
    names = {"solar": "Solar", "wind": "Wind", "nuclear": "Nuclear", "hydro": "Hydro"}
    s, wd = w.solar_electricity, w.wind_electricity
    check(s[2025] > wd[2025] and (s.loc[:2024] < wd.loc[:2024]).all(), "solar passed wind for the first time in 2025")
    rows = [{"year": int(y), "source": n, "twh": r0(w.loc[y, f"{k}_electricity"])} for k, n in names.items() for y in w.index]
    return {
        "type": "line",
        "title": "Solar overtook wind for the first time in 2025",
        "subtitle": "World electricity generation by source, terawatt-hours",
        "x": "year", "y": {"field": "twh", "unit": "TWh"}, "series": "source",
        "highlight": ["Solar", "Wind"],
        "source": ENERGY,
        "data": rows,
    }


@spec("line-uk-coal")
def _(E, C):
    uk = countries(E)
    uk = uk[uk.country == "United Kingdom"].set_index("year").loc[2000:2025]
    coal = uk.coal_share_elec
    check(round(coal[2012]) == 39 and coal[2025] < 0.5, "UK coal 39% in 2012, almost zero in 2025")
    names = {"coal": "Coal", "gas": "Gas", "wind": "Wind", "nuclear": "Nuclear"}
    rows = [{"year": int(y), "source": n, "share": r1(uk.loc[y, f"{k}_share_elec"])} for k, n in names.items() for y in uk.index]
    return {
        "type": "line",
        "title": "Britain's coal power went from 39% to almost zero in 13 years",
        "subtitle": "Share of electricity generation in the United Kingdom by source, %",
        "x": "year", "y": {"field": "share", "unit": "%"}, "series": "source",
        "highlight": ["Coal"],
        "annotations": [{"x": 2024, "series": "Coal", "text": "Last coal plant closes, September 2024", "dy": -46, "dx": -12, "align": "right"}],
        "source": ENERGY,
        "data": rows,
    }


@spec("area-fossil-share")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[1985:2025]
    fossil = w.fossil_share_elec
    check(fossil.idxmin() == 2025, "2025 is the lowest fossil share since 1985")
    parts = {"Fossil fuels": "fossil_share_elec", "Nuclear": "nuclear_share_elec", "Renewables": "renewables_share_elec"}
    rows = [{"year": int(y), "source": n, "share": r1(w.loc[y, c])} for n, c in parts.items() for y in w.index]
    return {
        "type": "area",
        "stack": "normalize",
        "title": "Fossil fuels' share of the world's electricity fell to a record low in 2025",
        "subtitle": "Share of world electricity generation by source, 1985–2025",
        "annotations": [
            {"x": int(fossil.idxmax()), "series": "Fossil fuels", "text": f"Peak: {r0(fossil.max())}% in {fossil.idxmax()}", "dy": -34, "dx": 0},
            {"x": 2025, "series": "Fossil fuels", "text": f"{r1(fossil[2025])}% in 2025", "dy": -40, "dx": -14, "align": "right"},
        ],
        "x": "year", "y": {"field": "share", "unit": "%"}, "series": "source",
        "highlight": ["Fossil fuels"],
        "source": ENERGY,
        "data": rows,
    }


@spec("column-solar-doubled")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[2012:2025]
    s = w.solar_electricity
    check(s[2025] / s[2022] > 2, "world solar more than doubled 2022-2025")
    return {
        "type": "column",
        "title": "World solar power more than doubled in three years",
        "subtitle": "World electricity generation from solar, terawatt-hours",
        "x": "year", "y": {"field": "twh", "unit": "TWh"},
        "highlight": [2022, 2025],
        "source": ENERGY,
        "data": [{"year": int(y), "twh": r0(v)} for y, v in s.items()],
    }


@spec("column-korea-solar-ko")
def _(E, C):
    k = countries(E)
    k = k[k.country == "South Korea"].set_index("year").loc[2012:2025]
    s = k.solar_electricity
    ratio = s[2025] / s[2015]
    check(8.5 <= ratio < 9.5, "Korean solar grew about ninefold 2015-2025")
    return {
        "type": "column",
        "locale": "ko-KR",
        "title": "한국 태양광 발전량, 10년 새 9배로",
        "subtitle": "한국의 연간 태양광 발전량, 테라와트시(TWh)",
        "x": "year", "y": {"field": "twh", "unit": "TWh"},
        "highlight": [2015, 2025],
        "source": "Ember; Energy Institute via Our World in Data",
        "data": [{"year": int(y), "twh": r1(v)} for y, v in s.items()],
    }


@spec("bar-solar-share")
def _(E, C):
    d = countries(E)
    d = d[(d.year == 2025) & (d.electricity_generation > 100)][["country", "solar_share_elec"]].dropna()
    d = d.sort_values("solar_share_elec", ascending=False)
    top = d.head(12)
    check(list(top.country[:2]) == ["Spain", "Netherlands"] and (top.solar_share_elec[:2] >= 20).all(),
          "Spain and the Netherlands lead and are above 20%")
    return {
        "type": "bar",
        "title": "Spain and the Netherlands now get a fifth of their electricity from the sun",
        "subtitle": "Solar share of electricity generation, 2025, countries generating over 100 TWh a year",
        "x": {"field": "solar_share", "format": "points"}, "y": "country",
        "highlight": ["Spain", "Netherlands"],
        "source": ENERGY,
        "notes": f"Top 12 of the {len(d)} countries with 2025 data.",
        "data": [{"country": c, "solar_share": r1(v)} for c, v in zip(top.country, top.solar_share_elec)],
    }


@spec("dot-carbon-intensity")
def _(E, C):
    d = countries(E)
    d = d[d.year == 2024].set_index("country").carbon_intensity_elec
    pick = ["Norway", "Sweden", "France", "Brazil", "Spain", "Canada", "United Kingdom", "Italy", "Germany",
            "United States", "South Korea", "Japan", "China", "Australia", "Poland", "India", "South Africa"]
    ratio = d["Germany"] / d["France"]
    check(7.5 <= ratio < 9, "German grid ~8x the carbon intensity of the French grid")
    return {
        "type": "dot",
        "title": "Germany's electricity emits eight times as much CO₂ as France's",
        "subtitle": "Carbon intensity of electricity generation, 2024, grams of CO₂ per kilowatt-hour",
        "x": {"field": "g_per_kwh", "unit": "g"}, "y": "country",
        "highlight": ["Germany", "France"],
        "sort": "asc",
        "source": ENERGY,
        "notes": "Lifecycle emissions, including those from building the plants.",
        "data": [{"country": c, "g_per_kwh": r0(d[c])} for c in pick],
    }


@spec("lollipop-solar-added")
def _(E, C):
    s = countries(E).pivot(index="country", columns="year", values="solar_electricity")
    add = (s[2025] - s[2024]).dropna().sort_values(ascending=False)
    w = E[E.country == "World"].set_index("year").solar_electricity
    world = w[2025] - w[2024]
    check(add["China"] > world - add["China"], "China added more solar in 2025 than the rest of the world")
    top = add.head(10)
    return {
        "type": "lollipop",
        "title": "China added more solar power in 2025 than the rest of the world combined",
        "subtitle": "Increase in solar generation from 2024 to 2025, terawatt-hours",
        "x": {"field": "added", "unit": "TWh"}, "y": "country",
        "highlight": ["China"],
        "source": ENERGY,
        "notes": f"World: +{r0(world)} TWh, of which China +{r0(add['China'])} TWh.",
        "data": [{"country": c, "added": r0(v)} for c, v in top.items()],
    }


@spec("slope-netherlands-solar")
def _(E, C):
    d = countries(E)
    p = d.pivot(index="country", columns="year", values="solar_share_elec")
    pick = ["Netherlands", "Spain", "Australia", "Germany", "Italy", "Brazil", "China", "India", "United States", "Japan", "France", "South Korea"]
    p = p.loc[pick, [2015, 2025]]
    gain = (p[2025] - p[2015])
    check(gain.idxmax() == "Netherlands" and round(p.loc["Netherlands", 2015]) == 1 and p.loc["Netherlands", 2025] > 20,
          "Netherlands rose most, from 1% to over 20%")
    return {
        "type": "slope",
        "title": "The Netherlands went from 1% solar power to over a fifth in ten years",
        "subtitle": "Solar share of electricity generation, %",
        "category": "country", "from": "2015", "to": "2025", "y": {"unit": "%"},
        "highlight": ["Netherlands"],
        "source": ENERGY,
        "data": [{"country": c, "2015": r1(p.loc[c, 2015]), "2025": r1(p.loc[c, 2025])} for c in pick],
    }


@spec("bump-solar-rank")
def _(E, C):
    pick = ["China", "United States", "India", "Japan", "Germany", "Brazil", "Spain", "Italy"]
    s = countries(E).pivot(index="country", columns="year", values="solar_electricity").loc[pick, 2010:2025]
    ranks = s.rank(ascending=False, method="first")
    check((ranks.loc["Germany", 2010:2014] == 1).all() and (ranks.loc["China", 2015:2025] == 1).all(),
          "Germany first until 2014, China first from 2015")
    rows = [{"year": int(y), "country": c, "twh": r1(s.loc[c, y])} for c in pick for y in s.columns]
    return {
        "type": "bump",
        "title": "China took the lead in solar power from Germany in 2015",
        "subtitle": "Rank by electricity generation from solar among eight large producers",
        "x": "year", "y": "twh", "series": "country",
        "highlight": ["China", "Germany"],
        "source": ENERGY,
        "data": rows,
    }


@spec("beeswarm-solar")
def _(E, C):
    d = countries(E)
    d = d[(d.year == 2025) & (d.electricity_generation > 10)][["country", "solar_share_elec"]].dropna()
    fifth = d[d.solar_share_elec >= 20].sort_values("solar_share_elec", ascending=False)
    check(len(fifth) == 5, "five countries at or above 20%")
    return {
        "type": "beeswarm",
        "title": "Five countries already get over a fifth of their power from the sun",
        "subtitle": f"Solar share of electricity generation, 2025, {len(d)} countries generating over 10 TWh a year",
        "x": {"field": "solar_share", "format": "points"}, "label": "country",
        "highlight": list(fifth.country),
        "annotations": [{"x": 20, "text": "A fifth"}],
        "source": ENERGY,
        "data": [{"country": c, "solar_share": r1(v)} for c, v in zip(d.country, d.solar_share_elec)],
    }


@spec("strip-solar-years")
def _(E, C):
    d = countries(E)
    big = d[(d.year == 2025) & (d.electricity_generation > 100)].country
    p = d[d.country.isin(big)].pivot(index="country", columns="year", values="solar_share_elec")[[2015, 2020, 2025]].dropna()
    check((p[2020] < 10).all() and (p[2025] >= 10).sum() == 10, "none at 10% in 2020, ten in 2025")
    rows = [{"year": str(y), "country": c, "solar_share": r1(p.loc[c, y])} for y in (2015, 2020, 2025) for c in p.index]
    return {
        "type": "strip",
        "title": "Ten big producers now get a tenth of their power from the sun, up from none in 2020",
        "subtitle": f"Solar share of electricity generation, %, the {len(p)} countries generating over 100 TWh a year",
        "x": {"field": "solar_share", "format": "points"}, "y": "year", "label": "country",
        "sort": ["2015", "2020", "2025"],
        "annotations": [{"x": 10, "text": "A tenth"}],
        "source": ENERGY,
        "data": rows,
    }


@spec("heatmap-solar")
def _(E, C):
    d = countries(E)
    big = d[(d.year == 2025) & (d.electricity_generation > 100)].country
    p = d[d.country.isin(big)].pivot(index="country", columns="year", values="solar_share_elec").loc[:, 2015:2025].dropna()
    check(((p[2025] - p[2015]) > 0).all(), "solar share rose in every big producer 2015-2025")
    n_all = len(p)
    p = p.sort_values(2025, ascending=False).head(16)
    rows = [{"country": c, "year": int(y), "share": r1(p.loc[c, y])} for c in p.index for y in p.columns]
    return {
        "type": "heatmap",
        "title": "Solar's share rose in every big producer over the past decade",
        "subtitle": f"Solar share of electricity, %, the top 16 of {n_all} countries generating over 100 TWh a year",
        "x": "year", "y": "country", "value": "share",
        "thresholds": [1, 2.5, 5, 10, 15, 20],
        "legend": {"title": "Solar share, %"},
        "sort": "none",
        "source": ENERGY,
        "data": rows,
    }


@spec("donut-fossil")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[2025]
    check(w.fossil_share_elec > 50, "fossil share above 50% in 2025")
    return {
        "type": "donut",
        "title": "Fossil fuels still make most of the world's electricity",
        "subtitle": "Share of world electricity generation by source, 2025",
        "x": "source", "y": "share",
        "highlight": ["Fossil fuels"],
        "source": ENERGY,
        "data": [
            {"source": "Fossil fuels", "share": r1(w.fossil_share_elec)},
            {"source": "Renewables", "share": r1(w.renewables_share_elec)},
            {"source": "Nuclear", "share": r1(w.nuclear_share_elec)},
        ],
    }


@spec("pie-asia")
def _(E, C):
    asia = E[(E.country == "Asia (Ember)") & (E.year == 2025)].electricity_generation.iloc[0]
    world = E[(E.country == "World") & (E.year == 2025)].electricity_generation.iloc[0]
    share = asia / world * 100
    check(50 < share < 55, "Asia above half of world electricity")
    return {
        "type": "pie",
        "title": "Asia now makes more than half of the world's electricity",
        "subtitle": "Share of world electricity generation, 2025",
        "x": "region", "y": "twh", "show": "percent",
        "highlight": ["Asia"],
        "source": "Ember via Our World in Data",
        "notes": "Asia as defined by Ember: excludes the Middle East.",
        "data": [{"region": "Asia", "twh": r0(asia)}, {"region": "Rest of the world", "twh": r0(world - asia)}],
    }


@spec("waffle-wind-solar")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[2025]
    ws = (w.wind_electricity + w.solar_electricity) / w.electricity_generation * 100
    check(round(ws) == 17, "wind and solar ~17 of every 100 kWh")
    other = w.low_carbon_share_elec - ws
    return {
        "type": "waffle",
        "title": "Out of every 100 kilowatt-hours, 17 now come from wind and sun",
        "subtitle": "World electricity generation, 2025, %",
        "x": "source", "y": "share",
        "highlight": ["Wind and solar"],
        "source": ENERGY,
        "data": [
            {"source": "Wind and solar", "share": r1(ws)},
            {"source": "Hydro, nuclear and other low-carbon", "share": r1(other)},
            {"source": "Fossil fuels", "share": r1(w.fossil_share_elec)},
        ],
    }


@spec("waffle-low-carbon")
def _(E, C):
    d = countries(E)
    d = d[d.year == 2025].set_index("country").low_carbon_share_elec
    pick = ["Sweden", "France", "Brazil", "Canada", "United Kingdom", "Germany", "China", "United States", "Japan", "India"]
    check(d["France"] > 94 and d["Sweden"] > 98, "France and Sweden almost entirely low-carbon")
    return {
        "type": "waffle", "mode": "percent",
        "title": "France and Sweden run almost entirely on low-carbon power",
        "subtitle": "Share of electricity from nuclear and renewables, 2025, %",
        "x": "country", "y": "low_carbon_share", "sort": "desc",
        "highlight": ["France", "Sweden"],
        "source": ENERGY,
        "data": [{"country": c, "low_carbon_share": r0(d[c])} for c in pick],
    }


@spec("parts-world-mix")
def _(E, C):
    w = E[E.country == "World"].set_index("year").loc[2025]
    g = w.electricity_generation
    pct = lambda v: v / g * 100
    coal = pct(w.coal_electricity)
    check(31.5 < coal < 34.5, "coal about a third")
    parts = {
        "Coal": coal, "Gas": pct(w.gas_electricity), "Hydro": pct(w.hydro_electricity),
        "Wind and solar": pct(w.wind_electricity + w.solar_electricity), "Nuclear": pct(w.nuclear_electricity),
    }
    parts["Other"] = 100 - sum(parts.values())
    return {
        "type": "parts",
        "title": "Coal still makes a third of the world's electricity",
        "subtitle": "Share of world electricity generation by source, 2025",
        "x": "source", "y": "share",
        "highlight": ["Coal"],
        "source": ENERGY,
        "notes": "Other: oil, bioenergy, geothermal and other renewables.",
        "data": [{"source": k, "share": r1(v)} for k, v in parts.items()],
    }


@spec("parts-korea-ko")
def _(E, C):
    k = countries(E)
    k = k[(k.country == "South Korea") & (k.year == 2025)].iloc[0]
    big3 = k.coal_share_elec + k.nuclear_share_elec + k.gas_share_elec
    check(round(big3) == 89, "coal+nuclear+gas = 89% of Korean electricity")
    parts = {"석탄": k.coal_share_elec, "원자력": k.nuclear_share_elec, "가스": k.gas_share_elec, "태양광": k.solar_share_elec}
    parts["기타"] = 100 - sum(parts.values())
    return {
        "type": "parts",
        "locale": "ko-KR",
        "title": "한국 전기의 89%는 석탄·원자력·가스",
        "subtitle": "2025년 한국 발전량의 에너지원별 비중",
        "x": "source", "y": "share",
        "highlight": ["석탄", "원자력", "가스"],
        "source": "Ember; Energy Institute via Our World in Data",
        "notes": "기타: 풍력, 수력, 바이오에너지, 석유 등.",
        "data": [{"source": n, "share": r1(v)} for n, v in parts.items()],
    }


@spec("waterfall-2025")
def _(E, C):
    w = E[E.country == "World"].set_index("year")
    d = lambda c: w.loc[2025, c] - w.loc[2024, c]
    steps = {
        "Solar": d("solar_electricity"), "Wind": d("wind_electricity"), "Gas": d("gas_electricity"),
        "Nuclear": d("nuclear_electricity"),
        "Hydro and bioenergy": d("hydro_electricity") + d("biofuel_electricity") + d("other_renewable_exc_biofuel_electricity"),
        "Oil": d("oil_electricity"), "Coal": d("coal_electricity"),
    }
    total = d("electricity_generation")
    check(abs(sum(steps.values()) - total) < 2, "steps add up to the total change")
    check(0.73 < steps["Solar"] / total < 0.78, "solar about three-quarters of the rise")
    rows = [{"step": "2024", "twh": r0(w.loc[2024, "electricity_generation"])}]
    rows += [{"step": k, "twh": r0(v)} for k, v in steps.items()]
    return {
        "type": "waterfall",
        "title": "Solar covered three-quarters of the rise in world electricity in 2025",
        "subtitle": "Change in world electricity generation by source, 2024 to 2025, terawatt-hours",
        "x": "step", "y": {"field": "twh", "unit": "TWh"}, "total": "2025",
        "source": ENERGY,
        "data": rows,
    }


@spec("pyramid-wind-solar")
def _(E, C):
    d = countries(E)
    d = d[d.year == 2025].set_index("country")
    pick = ["Denmark", "Uruguay", "Ireland", "United Kingdom", "Germany", "Portugal", "Netherlands", "Spain", "Greece", "Australia", "Chile", "Hungary"]
    sub = d.loc[pick, ["wind_share_elec", "solar_share_elec"]]
    check(sub.wind_share_elec.idxmax() == "Denmark" and sub.solar_share_elec.idxmax() == "Hungary",
          "Denmark leads on wind, Hungary on solar")
    return {
        "type": "pyramid",
        "title": "Denmark leads on wind, Hungary on solar",
        "subtitle": "Share of electricity generation from wind and from solar, 2025, %",
        "category": "country", "left": "wind", "right": "solar",
        "seriesLabels": {"wind": "Wind", "solar": "Solar"},
        "x": {"unit": "%"},
        "colors": {"left": "teal", "right": "saffron"},
        "source": ENERGY,
        "data": [{"country": c, "wind": r1(sub.loc[c, "wind_share_elec"]), "solar": r1(sub.loc[c, "solar_share_elec"])} for c in pick],
    }


@spec("kpi-2025")
def _(E, C):
    w = E[E.country == "World"].set_index("year")
    sol = w.solar_electricity
    growth = sol[2025] / sol[2024] - 1
    check(round(growth * 100) == 30 and w.loc[2025, "coal_electricity"] < w.loc[2024, "coal_electricity"], "solar +30%, coal down")
    spark = lambda c: [r0(v) for v in w.loc[2015:2025, c]]
    return {
        "type": "kpi",
        "title": "Solar grew 30% in 2025 while coal slipped",
        "subtitle": "World electricity generation, 2025, terawatt-hours",
        "items": [
            {"label": "Solar", "value": r0(sol[2025]), "previous": r0(sol[2024]), "suffix": " TWh", "deltaLabel": "vs 2024", "spark": spark("solar_electricity")},
            {"label": "Wind", "value": r0(w.loc[2025, "wind_electricity"]), "previous": r0(w.loc[2024, "wind_electricity"]), "suffix": " TWh", "deltaLabel": "vs 2024", "spark": spark("wind_electricity")},
            {"label": "Coal", "value": r0(w.loc[2025, "coal_electricity"]), "previous": r0(w.loc[2024, "coal_electricity"]), "suffix": " TWh", "deltaLabel": "vs 2024", "good": "down", "spark": spark("coal_electricity")},
            {"label": "Fossil share", "value": r1(w.loc[2025, "fossil_share_elec"]), "previous": r1(w.loc[2024, "fossil_share_elec"]), "suffix": "%", "deltaFormat": "points", "deltaLabel": "vs 2024", "good": "down", "spark": [r1(v) for v in w.loc[2015:2025, "fossil_share_elec"]]},
        ],
        "highlight": ["Solar"],
        "source": ENERGY,
    }


@spec("table-solar")
def _(E, C):
    d = countries(E)
    big = d[(d.year == 2025) & (d.electricity_generation > 100)]
    top = big.sort_values("solar_share_elec", ascending=False).head(10)
    check(top.country.iloc[0] == "Spain" and big.solar_electricity.idxmax() == top.solar_electricity.idxmax()
          and top.loc[top.solar_electricity.idxmax(), "country"] == "China", "Spain leads on share, China on volume")
    p = d.pivot(index="country", columns="year", values="solar_share_elec")
    rows = []
    for _, r in top.iterrows():
        rows.append({
            "Country": r.country,
            "Solar share": r1(r.solar_share_elec),
            "Solar, TWh": r0(r.solar_electricity),
            "2015–2025": " ".join(f"{v:.1f}" for v in p.loc[r.country, 2015:2025]),
        })
    return {
        "type": "table",
        "title": "Spain leads the big producers on solar share, China on volume",
        "subtitle": "Countries generating over 100 TWh a year, top 10 by solar share of electricity in 2025",
        "columns": [
            {"field": "Country"},
            {"field": "Solar share", "bar": True, "suffix": "%"},
            {"field": "Solar, TWh"},
            {"field": "2015–2025", "spark": True},
        ],
        "rank": True,
        "highlight": ["Spain", "China"],
        "source": ENERGY,
        "data": rows,
    }


@spec("facet-solar")
def _(E, C):
    pick = ["Spain", "Netherlands", "Australia", "Germany", "China", "India", "United States", "Japan", "South Korea"]
    d = countries(E)
    p = d[d.country.isin(pick)].pivot(index="country", columns="year", values="solar_share_elec").loc[:, 2010:2025]
    check(((p[2025] - p[2010]) > 0).all(), "solar share rose in all nine")
    rows = [{"country": c, "year": int(y), "share": r1(p.loc[c, y])} for c in pick for y in p.columns]
    return {
        "type": "line",
        "facet": {"field": "country", "sort": "desc", "columns": 3},
        "title": "Solar's share rose in all nine countries, at very different speeds",
        "subtitle": "Solar share of electricity generation, 2010–2025, %",
        "x": "year", "y": {"field": "share", "unit": "%"},
        "source": ENERGY,
        "data": rows,
    }


# ---------------------------------------------------------------------------------------------
# CO₂
# ---------------------------------------------------------------------------------------------

@spec("line-china-eu-co2")
def _(E, C):
    names = {"China": "China", "European Union (27)": "EU", "United States": "United States", "India": "India", "World": "World"}
    d = C[C.country.isin(names)].pivot(index="year", columns="country", values="co2_per_capita").loc[2000:2024]
    check(d.loc[2024, "China"] > d.loc[2024, "European Union (27)"] and d.loc[2000, "China"] < d.loc[2000, "European Union (27)"],
          "China per capita passed the EU")
    rows = [{"year": int(y), "country": names[c], "tonnes": r1(d.loc[y, c])} for c in names for y in d.index]
    return {
        "type": "line",
        "title": "China now emits more CO₂ per person than the EU",
        "subtitle": "Fossil CO₂ emissions per person, tonnes",
        "x": "year", "y": {"field": "tonnes", "unit": "t"}, "series": "country",
        "highlight": ["China", "EU"],
        "source": CO2,
        "data": rows,
    }


@spec("dumbbell-co2-2005")
def _(E, C):
    d = countries(C)
    top = d[d.year == 2024].sort_values("co2", ascending=False).head(12).country
    p = d[d.country.isin(top)].pivot(index="country", columns="year", values="co2")[[2005, 2024]]
    us = p.loc["United States", 2024] / p.loc["United States", 2005] - 1
    cn = p.loc["China", 2024] / p.loc["China", 2005]
    check(-0.22 < us < -0.18 and cn > 2, "US down a fifth, China more than doubled")
    return {
        "type": "dumbbell",
        "title": "US emissions fell by a fifth since 2005; China's more than doubled",
        "subtitle": "Fossil CO₂ emissions, million tonnes, 2005 and 2024, the 12 largest emitters",
        "y": "country", "from": "2005", "to": "2024", "x": {"unit": "Mt"},
        "highlight": ["China", "United States"],
        "source": CO2,
        "data": [{"country": c, "2005": r0(p.loc[c, 2005]), "2024": r0(p.loc[c, 2024])} for c in top],
    }


@spec("scatter-gdp-co2")
def _(E, C):
    d = countries(C)
    d = d[(d.year == 2022) & (d.population > 1e6)].copy()
    d["gdp_pc"] = d.gdp / d.population
    d = d[["country", "gdp_pc", "co2_per_capita"]].dropna()
    s = d.set_index("country")
    china = s.loc["China", "co2_per_capita"]
    check(s.loc["Sweden", "co2_per_capita"] < china / 2 and s.loc["Switzerland", "co2_per_capita"] < china / 2
          and s.loc["Sweden", "gdp_pc"] > 2 * s.loc["China", "gdp_pc"], "Sweden and Switzerland below half of China")
    return {
        "type": "scatter",
        "title": "Rich Sweden and Switzerland emit less than half as much CO₂ per person as China",
        "subtitle": f"GDP and CO₂ emissions per person, 2022, {len(d)} countries with over 1 million people",
        "x": {"field": "gdp_pc", "log": True, "label": "GDP per person, international $ (log scale)", "format": "compact", "prefix": "$"},
        "y": {"field": "co2_per_capita", "label": "Tonnes of CO₂ per person"},
        "label": "country",
        "highlight": ["Sweden", "Switzerland", "China"],
        "source": GDP,
        "data": [{"country": c, "gdp_pc": r0(g), "co2_per_capita": r1(v)} for c, g, v in zip(d.country, d.gdp_pc, d.co2_per_capita)],
    }


@spec("bubble-india-us")
def _(E, C):
    d = countries(C)
    d = d[(d.year == 2022)].copy()
    d["gdp_pc"] = d.gdp / d.population
    d = d[["country", "gdp_pc", "co2_per_capita", "population"]].dropna().sort_values("population", ascending=False).head(30)
    s = d.set_index("country")
    ratio = s.loc["India", "co2_per_capita"] / s.loc["United States", "co2_per_capita"]
    check(1 / 8 < ratio < 1 / 6.5, "India about a seventh of the US per person")
    return {
        "type": "bubble",
        "title": "The average Indian emits a seventh as much CO₂ as the average American",
        "subtitle": "GDP and CO₂ emissions per person, 2022; circles sized by population, the 30 most populous countries",
        "x": {"field": "gdp_pc", "log": True, "label": "GDP per person, international $ (log scale)", "format": "compact", "prefix": "$"},
        "y": {"field": "co2_per_capita", "label": "Tonnes of CO₂ per person"},
        "r": "population", "label": "country",
        "highlight": ["India", "United States"],
        "source": GDP,
        "data": [{"country": c, "gdp_pc": r0(g), "co2_per_capita": r1(v), "population": r0(p)}
                 for c, g, v, p in zip(d.country, d.gdp_pc, d.co2_per_capita, d.population)],
    }


@spec("histogram-co2")
def _(E, C):
    d = countries(C)
    d = d[(d.year == 2024) & (d.population > 1e6)][["country", "co2_per_capita"]].dropna()
    share = (d.co2_per_capita < 5).mean()
    check(0.68 <= share < 0.75, "about seven in ten countries under 5 t")
    return {
        "type": "histogram",
        "title": "Seven in ten countries emit less than 5 tonnes of CO₂ per person",
        "subtitle": f"Fossil CO₂ emissions per person, 2024, {len(d)} countries with over 1 million people",
        "x": {"field": "co2_per_capita", "label": "Tonnes of CO₂ per person"},
        "binWidth": 1, "median": True,
        "highlight": [0, 5],
        "y": {"unit": "countries"},
        "source": CO2,
        "data": [{"country": c, "co2_per_capita": r1(v)} for c, v in zip(d.country, d.co2_per_capita)],
    }


@spec("treemap-co2")
def _(E, C):
    d = countries(C)
    d = d[d.year == 2024].sort_values("co2", ascending=False)
    check(d.co2.iloc[0] > d.co2.iloc[1:6].sum() and d.country.iloc[0] == "China", "China > next five combined")
    top = d.head(20)
    return {
        "type": "treemap",
        "title": "China emits more CO₂ than the next five countries combined",
        "subtitle": "Fossil CO₂ emissions by country, 2024, million tonnes, the 20 largest emitters",
        "x": "country", "y": "co2", "show": "both",
        "highlight": ["China"],
        "source": CO2,
        "data": [{"country": c, "co2": r0(v)} for c, v in zip(top.country, top.co2)],
    }


# ---------------------------------------------------------------------------------------------
# Illustrative (made up, generated from a fixed seed)
# ---------------------------------------------------------------------------------------------

@spec("column-stacked-revenue")
def _(E, C):
    q = [f"{y}-Q{i}" for y in (2024, 2025) for i in (1, 2, 3, 4)]
    sub = [38.4, 41.2, 45.0, 49.1, 53.6, 58.0, 63.9, 70.8]
    srv = [15.8, 16.4, 16.1, 17.0, 17.4, 17.9, 18.2, 18.8]
    hw = [22.1, 21.4, 22.8, 21.0, 20.6, 21.2, 20.1, 19.7]
    growth = (sub[-1] + srv[-1] + hw[-1]) - (sub[0] + srv[0] + hw[0])
    check((sub[-1] - sub[0]) / growth > 0.5, "subscriptions are most of the growth")
    rows = []
    for i, quarter in enumerate(q):
        rows += [{"quarter": quarter, "product": "Subscriptions", "revenue": sub[i]},
                 {"quarter": quarter, "product": "Services", "revenue": srv[i]},
                 {"quarter": quarter, "product": "Hardware", "revenue": hw[i]}]
    return {
        "type": "column",
        "title": "Subscriptions now drive almost all of the growth",
        "subtitle": "Quarterly revenue by product line, $ millions",
        "x": "quarter", "y": {"field": "revenue", "prefix": "$", "suffix": "M"}, "series": "product",
        "stack": True,
        "highlight": ["Subscriptions"],
        "source": ILLUSTRATIVE,
        "data": rows,
    }


@spec("bar-grouped-ai-agents")
def _(E, C):
    tasks = {"Writing code": (78, 91), "Writing tests": (46, 74), "Reviewing PRs": (41, 67), "Debugging": (52, 70), "Writing docs": (37, 58)}
    check(all(b > a for a, b in tasks.values()), "every task rose")
    return {
        "type": "bar",
        "title": "Developers hand more of every task to AI agents",
        "subtitle": "Share of developers who use an AI agent for each task, %",
        "y": "task", "x": {"field": ["2024", "2025"], "format": "points"},
        "highlight": ["2025"],
        "source": "Illustrative survey data",
        "data": [{"task": t, "2024": a, "2025": b} for t, (a, b) in tasks.items()],
    }


@spec("range-salary")
def _(E, C):
    bands = {"Junior": (68, 80, 92), "Mid-level": (90, 110, 135), "Senior": (115, 150, 215), "Staff": (175, 205, 255), "Principal": (210, 240, 285)}
    widths = {k: hi - lo for k, (lo, _, hi) in bands.items()}
    check(max(widths, key=widths.get) == "Senior", "senior band is the widest")
    return {
        "type": "range",
        "title": "Senior engineers' pay varies the most",
        "subtitle": "Base salary range by level, thousands of dollars, with the median marked",
        "y": "level", "low": "low", "high": "high", "mid": "median",
        "x": {"prefix": "$", "suffix": "K"},
        "highlight": ["Senior"],
        "sort": "none",
        "source": ILLUSTRATIVE,
        "data": [{"level": k, "low": lo, "median": mid, "high": hi} for k, (lo, mid, hi) in bands.items()],
    }


@spec("histogram-latency")
def _(E, C):
    rng = np.random.default_rng(7)
    ms = np.round(np.exp(rng.normal(np.log(118), 0.55, 2000)))
    ms = ms[ms < 1000]
    share = (ms < 200).mean()
    pct = round(share * 100)
    check(pct >= 75, "most requests under 200 ms")
    return {
        "type": "histogram",
        "title": f"{pct}% of requests finish in under 200 ms",
        "subtitle": f"API response times over one day, {len(ms):,} requests, milliseconds",
        "x": {"field": "ms", "unit": "ms"},
        "binWidth": 25, "median": True,
        "highlight": [None, 200],
        "source": ILLUSTRATIVE,
        "data": [{"ms": int(v)} for v in ms],
    }


@spec("calendar-commits")
def _(E, C):
    rng = np.random.default_rng(11)
    days = pd.date_range("2025-01-01", "2025-12-31")
    rows = []
    for d in days:
        quiet = d.weekday() >= 5 or (pd.Timestamp("2025-08-04") <= d <= pd.Timestamp("2025-08-15"))
        base = 6 + 4 * np.sin((d.dayofyear / 365) * 2 * np.pi - 1.2)
        n = 0 if quiet else int(max(0, rng.poisson(max(base, 1))))
        rows.append({"date": d.strftime("%Y-%m-%d"), "commits": n})
    aug = [r for r in rows if "2025-08-04" <= r["date"] <= "2025-08-15"]
    check(all(r["commits"] == 0 for r in aug), "no commits for two weeks in August")
    return {
        "type": "calendar",
        "title": "No commits on weekends, and none for two weeks in August",
        "subtitle": "Commits per day to one repository, 2025",
        "x": "date", "value": "commits",
        "legend": {"title": "Commits"},
        "source": ILLUSTRATIVE,
        "data": rows,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).parent / ".data"))
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args()
    data_dir = Path(args.data)
    E = load(data_dir, "energy", ["owid-energy-data.csv", "owid-energy.csv"])
    C = load(data_dir, "co2", ["owid-co2-data.csv", "owid-co2.csv"])
    OUT.mkdir(parents=True, exist_ok=True)
    written = []
    for name, fn in SPECS.items():
        if args.only and name not in args.only:
            continue
        s = fn(E, C)
        path = OUT / f"{name}.json"
        path.write_text(dump(s) + "\n", encoding="utf-8")
        written.append(name)
    print(f"wrote {len(written)} examples to {OUT.relative_to(ROOT)}")


def dump(spec):
    """One key per line; the rows of data, items, columns and annotations one per line."""
    lines, items = ["{"], list(spec.items())
    for i, (k, v) in enumerate(items):
        comma = "," if i < len(items) - 1 else ""
        if isinstance(v, list) and v and all(isinstance(x, dict) for x in v):
            inner = ",\n".join("    " + json.dumps(x, ensure_ascii=False) for x in v)
            lines.append(f"  {json.dumps(k)}: [\n{inner}\n  ]{comma}")
        else:
            lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}{comma}")
    return "\n".join(lines + ["}"])


if __name__ == "__main__":
    main()
