"""Shrink chart PNGs 3-5x by mapping them to a 128-color palette without dithering. Charts are
flat colors and anti-aliased edges, so the result looks the same. Needs Pillow.

    python3 scripts/optimize-png.py [--colors 128] docs/img [more files or folders]

Use --colors 256 for images with soft shadows or photos (the README composites).
"""
import sys
from pathlib import Path

from PIL import Image


def shrink(path, colors=128):
    before = path.stat().st_size
    im = Image.open(path)
    if im.mode == "P":
        return before, before
    rgb = im.convert("RGB")
    q = rgb.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    q.save(path, optimize=True)
    return before, path.stat().st_size


def main(args):
    colors = 128
    if "--colors" in args:
        i = args.index("--colors")
        colors = int(args[i + 1])
        args = args[:i] + args[i + 2:]
    files = []
    for a in args or ["docs/img"]:
        p = Path(a)
        files += sorted(p.glob("*.png")) if p.is_dir() else [p]
    total_a = total_b = 0
    for f in files:
        a, b = shrink(f, colors)
        total_a, total_b = total_a + a, total_b + b
    print(f"{len(files)} files: {total_a / 1e6:.1f} MB -> {total_b / 1e6:.1f} MB")


if __name__ == "__main__":
    main(sys.argv[1:])
