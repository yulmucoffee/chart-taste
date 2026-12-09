"""Run the ```python blocks of a recipe in order, in a scratch directory that holds the recipe
datasets, as one script. The charts it saves stay in that directory.

usage: python3 scripts/recipes/run-python.py <recipe.md> <workdir>"""
import os
import pathlib
import re
import shutil
import sys

recipe, work = os.path.abspath(sys.argv[1]), sys.argv[2]
here = pathlib.Path(__file__).parent
os.makedirs(work, exist_ok=True)
for f in ("energy.csv", "solar-share.csv"):
    shutil.copy(here / f, work)
os.chdir(work)
os.environ.setdefault("MPLBACKEND", "Agg")  # no windows: matplotlib only saves files
code = "\n\n".join(re.findall(r"^```python\n(.*?)^```$", open(recipe, encoding="utf-8").read(), re.S | re.M))
exec(compile(code, recipe, "exec"), {"__name__": "__main__"})
print("ok:", sorted(p for p in os.listdir(".") if p.endswith((".png", ".svg", ".html"))))
