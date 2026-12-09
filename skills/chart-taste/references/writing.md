# Writing the words on a chart

The words do half the work. A reader sees the title first, the marks second, and the
footnote only when they doubt you. Write in that order.

## Title: the finding

The title states what the reader should see, as a sentence with a verb.

| Label (avoid) | Finding (write) |
|---|---|
| Electricity generation by source | Solar overtook wind for the first time in 2025 |
| CO₂ emissions by country, 2022 | China emits more than the next five countries combined |
| Monthly active users | Users doubled in the six months after launch |
| Survey results | Most developers now hand tests to an AI agent |
| Unemployment rate, 2019–2023 | Unemployment fell back to its pre-pandemic low |

Patterns that work:

- **Change**: "X rose/fell/doubled/halved [since/in] …"
- **Rank**: "X leads/trails …", "X is now the biggest …"
- **Crossing**: "X overtook Y in …"
- **Exception**: "… everywhere except X"
- **Comparison**: "X is N times Y", "X more than all others combined"
- **Shape**: "Most … are under N", "A handful of … account for most …"

Rules:

- Under ~90 characters; one or two lines at 680 px. No period at the end.
- Sentence case ("Solar overtook wind", not "Solar Overtook Wind").
- **True of what is shown.** If the title says "fastest", check the numbers; if it says "a
  fifth", the chart shows ~20%. A wrong headline on a right chart is still wrong.
- The thing the title names is the thing you `highlight`.
- If the data has no single finding (an explorer, a reference chart), say what it shows plainly
  and let the subtitle carry the unit: "How each state voted, 2000–2024".
- Don't hedge everything ("may suggest a possible increase"); state what the data shows and put
  caveats in a note.

## Subtitle: what is measured

What, where, when, and the unit — in that order. It answers "what am I looking at?".

- "Share of electricity generation from solar, 2024, %"
- "World electricity generation, terawatt-hours"
- "Fossil CO₂ emissions per person, tonnes, 2022 (countries over 1 million people)"
- "Rank by new public repositories; 1 = most"

Selection belongs here too: "Countries generating over 100 TWh", "Top 12 of 54".

## Labels and annotations

- **Label the data directly**: series names at line ends, values at bar ends. A legend makes
  the reader look away and back.
- **One or two annotations**, where the story happens: "Lockdowns", "Price cap ends",
  "Launch". A few words; one fact each.
- **Values**: round for the reader. "21%" not "20.73%"; "$3.4M" not "$3,412,551". Keep one
  precision within a chart (5.0% and 20.7%, not 5% and 20.7%).
- **Units once**: on the top tick ("30%", "3,000 TWh") or in the subtitle. Not on every label.
- **Dates**: "Jan 2024", "2024", "Q1 2024". Don't repeat the year on every tick.
- **Negative numbers** with a real minus sign (−12) and signs on changes (+636, −118).

## Source and notes

- `source`: who collected the data, and who published it if different:
  "Ember; Energy Institute via Our World in Data". Not a URL alone.
- Made-up, sample or simulated data says so: "Illustrative data", "Simulated data".
- `notes`: definitions and caveats that would clutter the subtitle: "Excludes
  territories.", "2025 figures are preliminary."
- `credit`: your name or handle, if the chart will travel ("@yourname").

## Alt text

Every chart image ships with alt text: the title, then one sentence with the key numbers.

> Solar overtook wind for the first time in 2025. Line chart of world electricity generation
> since 2000; solar reached 2,779 TWh in 2025, ahead of wind at 2,713 TWh.

The renderer writes the title and subtitle into the SVG's `<title>` and `<desc>`; set `alt`
for a better description.

## Korean, Japanese and Chinese

Set `"locale": "ko-KR"` (or `ja-JP`, `zh-CN`). Numbers then use 만/억 (万/億) for large
values on ticks, footer words are localized (출처:, 주:), and weeks start on Sunday.

Titles still state the finding. Newspaper style drops particles and verb endings:

| 라벨 (피하기) | 발견 (쓰기) |
|---|---|
| 발전원별 전력 생산량 추이 | 태양광, 처음으로 풍력 추월 |
| 국가별 1인당 CO₂ 배출량 | 중국 배출량, 2~6위 합보다 많아 |
| 월별 가입자 수 | 출시 6개월 만에 가입자 두 배 |

Subtitles describe the measure: "세계 발전량, 테라와트시(TWh)". The linter flags Korean
titles that end in label words such as 현황, 추이, 비교, 분포.

Fonts: the renderer asks for Pretendard, Apple SD Gothic Neo, Noto Sans KR and Malgun Gothic
after Inter, so Hangul renders wherever one of them is installed. For PNG export on a
server, install a Korean font (e.g. `fonts-noto-cjk`).
