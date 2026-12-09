# Reviewing a chart

Use this to critique or fix a chart someone else made (a screenshot, a notebook, a
dashboard, a PR). Report the problems worst first, each with the fix. Stop at the five that
matter most; a long list buries the important ones.

## 1. Is it true? (fix before anything else)

- [ ] The title's claim matches the data shown (check the numbers it implies).
- [ ] Bars start at zero. A truncated bar axis exaggerates differences.
- [ ] No dual y axes. Two scales let the author choose where lines cross.
- [ ] Areas and bubbles scale by area, not radius.
- [ ] Percentages of what? The base is stated (share of respondents, of revenue…).
- [ ] Time axes are evenly spaced; missing periods are gaps, not silently joined.
- [ ] Cumulative vs per-period is clear. Per-capita vs total is clear.
- [ ] The source is named. Made-up or sample data says so.

## 2. Does it say something?

- [ ] The title states a finding, not a label ("Users doubled after launch").
- [ ] The thing the title names is visually emphasized; the rest recedes.
- [ ] The subtitle says what is measured and the unit.
- [ ] The chart type fits the job (see `choosing.md`): time → line, ranking → sorted bar…
- [ ] It shows the selection that supports the point, not every row available.

## 3. Can it be read quickly?

- [ ] Direct labels instead of a legend where possible.
- [ ] Categories sorted by value unless they have a natural order.
- [ ] ≤ 5 colors in use; everything unimportant is gray.
- [ ] Text is horizontal; no rotated tick labels (swap to horizontal bars instead).
- [ ] Ticks are round numbers, not too many; unit shown once.
- [ ] Numbers rounded to what matters; consistent decimals.
- [ ] No overlapping labels, nothing clipped.

## 4. Is it clean?

- [ ] No chart junk: borders, background fills, heavy gridlines, 3D, shadows, gradients.
- [ ] Gridlines are hairlines on the value axis only.
- [ ] One font family; the title is the largest text; hierarchy by size and weight.
- [ ] Pies have ≤ 3 slices; donuts ≤ 5 parts; no exploded slices.

## 5. Is it accessible?

- [ ] Color is not the only way to tell series apart (labels, position, or patterns too).
- [ ] The palette survives color blindness (`chart-taste palette "#…,#…"`).
- [ ] Text contrast ≥ 4.5:1; marks ≥ 3:1 against the background, or labeled.
- [ ] Alt text exists and states the finding.
- [ ] Text is at least 11 px at the size it is shown.

## Writing the review

For each problem: what is wrong, why it matters to the reader, the fix. Example:

> **Dual axis (fix first).** Revenue and users share a chart with two y scales, so the
> crossing in March is an artifact of the scales. Split into two aligned charts, or index both
> to 100 at January.

When you can, show the fix: re-draw it with the renderer, or edit their code using
`recipes/<library>.md`.
