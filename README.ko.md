<div align="center">
  <img src="assets/logo.svg" width="84" alt="">
  <h1>chart-taste</h1>
  <p><strong>결론을 말하는 차트.</strong></p>
  <p>Claude Code, Codex, Cursor 같은 코딩 에이전트에게 신문사 그래픽 데스크의 차트 감각을
  심어 주는 Agent Skill입니다. 짧은 JSON 스펙을 바로 쓸 수 있는 SVG·PNG·HTML 차트로 바꿔 주는,
  의존성 없는 렌더러도 함께 들어 있습니다.</p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1b1a17" alt="License: MIT"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/dependencies-0-1b1a17" alt="의존성 없음"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/node-18%2B-1b1a17" alt="Node 18+"></a>
    <a href="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml"><img src="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  </p>
  <p><strong>한국어</strong> · <a href="README.md">English</a> · <a href="README.ja.md">日本語</a></p>
</div>

![왼쪽은 에이전트가 기본값으로 그린 차트. 제목은 축 이름을 나열하고, 범례가 있고, 점마다 마커가 찍혀 있고, 네 가지 원색과 가로세로 격자가 깔려 있다. 오른쪽은 같은 데이터를 chart-taste로 그린 차트. 제목은 '2025년, 태양광이 처음으로 풍력을 앞질렀다', 태양광과 풍력만 색이 있고 수력·원자력은 회색, 선 끝에 이름이 붙어 있고, 출처는 맨 아래에 있다.](docs/img/before-after-ko.png)

```bash
npx skills add yulmucoffee/chart-taste
```

설치는 이 한 줄이면 끝입니다. 그다음은 평소처럼 차트를 부탁하면 됩니다. 에이전트가 JSON 스펙을
쓰고, 렌더링하고, 편집자 메모를 읽고, 스펙과 함께 이미지를 건넵니다.

[브라우저에서 직접 해 보기](https://yulmucoffee.github.io/chart-taste/#try) — 스펙을 고치면 차트가
바로 다시 그려집니다. [갤러리](https://yulmucoffee.github.io/chart-taste/#gallery)도 있습니다.

## 왜

에이전트에게 데이터를 차트로 그려 달라고 하면 라이브러리 기본값이 그대로 나옵니다. 축 이름을
나열한 제목, 해독해야 하는 범례, 시리즈마다 다른 원색, 점마다 찍힌 마커. 데이터는 보여 주지만
아무 말도 하지 않는 차트입니다. 그래픽 에디터는 반대로 일합니다. 독자가 무엇을 봐야 하는지 먼저
정하고 그걸 제목으로 쓰고, 제목이 말하는 대상에만 색을 쓰고, 나머지는 회색으로 물리고, 라벨은
데이터 바로 옆에 붙입니다. chart-taste는 이 습관을 에이전트가 따르는 절차로 만들고, 그 규칙이
저절로 지켜지는 렌더러를 함께 줍니다.

## 무엇을 하나

- **결론부터 찾습니다.** 그리기 전에 독자가 가져가야 할 한 문장을 먼저 쓰고, 그 문장이 제목이
  됩니다. "에너지원별 발전량"이 아니라 "2025년, 태양광이 처음으로 풍력을 앞질렀다".
- **신문 그래픽처럼 그립니다.** 강조와 회색 맥락, 범례 대신 데이터 위의 라벨, 하나의 축, 0에서
  시작하는 막대, 가는 격자, 단위는 한 번만, 출처는 아래에. 라이트·다크 테마, 색각 이상 검사를
  통과한 팔레트.
- **추측하지 않고 계산합니다.** 에이전트는 스펙만 쓰고, 좌표는 렌더러가 데이터로 계산합니다.
  막대는 값에서 정확히 끝나고, 라벨은 서로 겹치지 않게 밀려납니다. 렌더링할 때마다 라벨 같은
  제목, 빠진 출처 같은 메모가 붙고, 에이전트는 여러분이 보기 전에 고칩니다.
- **차트가 놓일 곳에 맞춥니다.** 문서엔 SVG, 슬라이드와 SNS엔 2배 PNG, 툴팁과 데이터 표가 든 단일
  HTML 페이지. 코드 안에 있어야 한다면 이미 쓰는 라이브러리로 같은 스타일을 옮겨 주는 레시피가
  있습니다.

## 스펙, 그리고 결과

```json
{
  "type": "column",
  "locale": "ko-KR",
  "title": "한국 태양광 발전량, 10년 새 9배로",
  "subtitle": "한국의 연간 태양광 발전량, 테라와트시(TWh)",
  "x": "year",
  "y": {"field": "twh", "unit": "TWh"},
  "highlight": [2015, 2025],
  "source": "Ember; Energy Institute via Our World in Data",
  "data": [
    {"year": 2012, "twh": 1.1},
    {"year": 2013, "twh": 1.7},
    {"year": 2014, "twh": 2.7},
    {"year": 2015, "twh": 4.2},
    {"year": 2016, "twh": 5.5},
    {"year": 2017, "twh": 7.7},
    {"year": 2018, "twh": 10.2},
    {"year": 2019, "twh": 14.2},
    {"year": 2020, "twh": 19.3},
    {"year": 2021, "twh": 24.7},
    {"year": 2022, "twh": 30.7},
    {"year": 2023, "twh": 33.2},
    {"year": 2024, "twh": 32.7},
    {"year": 2025, "twh": 37.8}
  ]
}
```

<img src="docs/img/column-korea-solar-ko.png" width="680" alt="세로 막대 차트. 제목 '한국 태양광 발전량, 10년 새 9배로'. 2012년 1.1TWh에서 2025년 37.8TWh까지, 2015년(4.2)과 2025년(37.8) 막대만 주황색.">

스펙에 없는 건 모두 편집 기준에 맞는 기본값이 정합니다. 정렬, 숫자 형식, 색, 라벨 위치, 크기.
데이터는 스펙 옆의 CSV·TSV·JSON 파일이어도 됩니다. 전체 레퍼런스는
[`references/spec.md`](skills/chart-taste/references/spec.md)에 있습니다.

## 갤러리

Our World in Data의 실제 데이터로 만든 35개 차트. 모든 제목은 쓰기 전에 숫자와 대조해
검증했습니다.

<table>
<tr>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#parts-korea-ko"><img src="docs/img/parts-korea-ko.png" alt="한 줄 비율 막대: 한국 전기의 89%는 석탄·원자력·가스"></a></td>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#slope-netherlands-solar"><img src="docs/img/slope-netherlands-solar.png" alt="슬로프 차트: 네덜란드의 태양광 비중이 10년 만에 1%에서 5분의 1 이상으로"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#kpi-2025"><img src="docs/img/kpi-2025.png" alt="핵심 수치: 2025년 태양광 30% 성장, 석탄은 감소"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#waterfall-2025"><img src="docs/img/waterfall-2025.png" alt="워터폴 차트: 2025년 세계 전력 증가분의 4분의 3을 태양광이 채웠다"></a></td>
</tr>
</table>

**[35개 전부, 라이트·다크와 스펙까지 →](https://yulmucoffee.github.io/chart-taste/#gallery)**

## 규칙

같은 차트에 규칙을 하나씩 적용하면 이렇게 바뀝니다.

![기본 matplotlib 차트가 다섯 단계를 거쳐 chart-taste 차트가 된다: 마커와 테두리 걷어내기, 결론을 제목으로, 태양광과 풍력만 색칠하고 나머지는 회색, 범례 대신 선 끝 라벨, 마지막으로 단위·0 기준선·출처.](docs/img/makeover.gif)

1. **제목은 결론을 말한다.** 동사가 있는 문장으로. 무엇을 어떤 단위로 쟀는지는 부제에, 출처는
   아래에.
2. **제목이 말하는 것만 색, 나머지는 회색.** 색은 장식이 아니라 의미에 씁니다. 강조한 대상은
   차트가 바뀌어도 같은 색을 유지합니다.
3. **직접 라벨.** 선 끝에 이름, 막대 끝에 값. 범례는 라벨이 들어갈 자리가 없을 때만.
4. **축은 하나.** 이중 축은 절대 쓰지 않습니다. 단위가 다른 두 값이면 차트 두 개, 또는 둘 다
   100 기준 지수로.
5. **막대는 0에서 시작한다.** 선은 그럴 필요가 없습니다.
6. **값 순서로 정렬.** 시간, 연령대, 척도처럼 범주 자체에 순서가 있을 때만 예외.
7. **뼈대는 조용하게.** 값 축에만 가는 격자, 진한 0 기준선, 테두리·3D·그라데이션 없음. 단위는
   맨 위 눈금에 한 번만.
8. **독자를 위해 반올림.** "20.73%"가 아니라 "21%", "2,413,551"이 아니라 "241만".
9. **색은 적게, 순서는 고정.** 시리즈가 8개를 넘으면 몇 개만 강조하고 나머지는 "기타"로 묶거나
   스몰 멀티플로.
10. **접근성은 기본.** 대체 텍스트, HTML 출력의 데이터 표, 명도 대비 검사, 색각 이상을 고려해
    검증한 팔레트.

규칙의 이유와 예외는 [`SKILL.md`](skills/chart-taste/SKILL.md)와
[`references/`](skills/chart-taste/references)에 있습니다.

## 차트 종류

차트가 하는 일에 따라 고른 26가지:

| 하는 일 | 종류 |
|---|---|
| 시간에 따른 변화 | `line`, `area`, `column`, 스몰 멀티플(`facet`) |
| 순위·비교 | `bar`, `dot`, `lollipop`, `table` |
| 두 시점 사이의 변화 | `slope`, `dumbbell`, `bump`(시간에 따른 순위) |
| 분포 | `histogram`, `beeswarm`, `strip`, `range` |
| 관계 | `scatter`, `bubble` |
| 전체 중 부분 | `parts`, `waffle`, `donut`, `pie`, `treemap` |
| 격자 속 패턴 | `heatmap`, `calendar` |
| 합계가 바뀐 과정 | `waterfall` |
| 두 집단 맞대기 | `pyramid` |
| 숫자 자체가 기사 | `kpi`(큰 숫자, 변화량, 스파크라인) |

`chart-taste types`로 각 종류의 설명을, `chart-taste example <type>`으로 바로 쓸 수 있는 스펙을
볼 수 있습니다.

## 내 코드에서 쓰기

차트가 앱, 노트북, 대시보드 안에 있어야 할 때는 에이전트가 여러분의 라이브러리로 씁니다.
레시피에는 디자인 토큰, 설정 블록, 완성된 예제가 들어 있습니다.

[matplotlib](skills/chart-taste/references/recipes/matplotlib.md) ·
[Plotly](skills/chart-taste/references/recipes/plotly.md) ·
[Chart.js](skills/chart-taste/references/recipes/chartjs.md) ·
[ECharts](skills/chart-taste/references/recipes/echarts.md) ·
[Vega-Lite, Altair](skills/chart-taste/references/recipes/vega-lite.md) ·
[D3](skills/chart-taste/references/recipes/d3.md) ·
[Observable Plot](skills/chart-taste/references/recipes/observable-plot.md) ·
[Recharts](skills/chart-taste/references/recipes/recharts.md)

모든 레시피의 코드는 CI에서 실제로 실행하고 렌더링해서 확인합니다.

## 설치

**모든 에이전트** ([skills CLI](https://github.com/vercel-labs/skills): Claude Code, Codex,
Cursor, GitHub Copilot, Gemini CLI, OpenCode 등):

```bash
npx skills add yulmucoffee/chart-taste
```

<details>
<summary>Claude Code · Codex · Copilot CLI · Gemini CLI · Claude 앱 · 직접 복사</summary>

**Claude Code 플러그인**

```
/plugin marketplace add yulmucoffee/chart-taste
/plugin install chart-taste@chart-taste
```

**Codex 플러그인**

```bash
codex plugin marketplace add yulmucoffee/chart-taste
codex plugin add chart-taste@chart-taste
```

**GitHub Copilot CLI**

```bash
copilot plugin marketplace add yulmucoffee/chart-taste
copilot plugin install chart-taste@chart-taste
```

**Gemini CLI**

```bash
gemini skills install https://github.com/yulmucoffee/chart-taste.git --path skills/chart-taste
```

**Claude 앱(claude.ai, 데스크톱):** [Releases](https://github.com/yulmucoffee/chart-taste/releases)에서
`chart-taste.zip`을 받아 스킬로 업로드하세요.

**직접 복사:** [`skills/chart-taste`](skills/chart-taste) 폴더를 에이전트의 스킬 폴더에 넣으면
됩니다. 예: `~/.claude/skills/`(Claude Code), `~/.agents/skills/`(Codex 등 이 폴더를 읽는 에이전트).

</details>

렌더러는 Node 18 이상이 필요합니다. Node가 없어도 스킬은 동작합니다. 그때는 에이전트가 이미 있는
차트 라이브러리의 레시피를 씁니다.

## CLI와 API

저장소를 클론했다면 `node skills/chart-taste/scripts/chart-taste.mjs`를 씁니다(npm에는
`npx chart-taste`로 올라가 있습니다).

```bash
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv     # 열, 범위, 추천 차트
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv -o chart.json  # 고쳐 쓸 시작 스펙
node skills/chart-taste/scripts/chart-taste.mjs render chart.json -o chart.svg  # .png(2배), .html
node skills/chart-taste/scripts/chart-taste.mjs check chart.json     # 편집 메모만
node skills/chart-taste/scripts/chart-taste.mjs example slope        # 모든 종류의 동작하는 스펙
node skills/chart-taste/scripts/chart-taste.mjs palette "#2d6bb4,#e4572e,#13a087"  # 대비, 색각 이상
```

```js
import { render, renderHTML } from 'chart-taste';
import { svgToPng } from 'chart-taste/png';

const { svg, width, height, warnings } = render(spec);   // 순수 함수: 파일 시스템도 DOM도 안 씀
const { html } = renderHTML(spec);                       // 라이트·다크, 툴팁, 데이터 표
await svgToPng(svg, { width, height, out: 'chart.png' }); // Node 전용
```

`render`는 Node, Deno, Bun, 브라우저에서 모두 돌아갑니다. PNG 출력에는 Playwright, 로컬에 설치된
Chrome·Chromium·Edge, `rsvg-convert` 중 있는 것을 씁니다.

## 자주 묻는 질문

<details>
<summary>어떤 에이전트에서 되나요? 네트워크나 API 키가 필요한가요?</summary>

Agent Skills(`SKILL.md`)를 읽는 에이전트라면 모두 됩니다. Claude Code와 Claude 앱, Codex,
Cursor, GitHub Copilot, Gemini CLI, OpenCode 등. 렌더러는 그냥 Node 프로그램이라 에이전트 없이도
씁니다. 네트워크도 API 키도 필요 없습니다. 차트를 그릴 때 아무것도 내려받지 않습니다.
</details>

<details>
<summary>왜 에이전트가 SVG를 직접 쓰지 않고 JSON 스펙을 쓰나요?</summary>

모델은 차트가 무엇을 말해야 하는지 판단하는 데는 강하지만, 숫자를 손으로 좌표로 바꾸는 데는 믿을
만하지 않습니다. 막대 길이가 틀리고 라벨이 겹칩니다. 스펙을 쓰면 판단은 에이전트가, 계산은 코드가
맡습니다.
</details>

<details>
<summary>회사 색과 글꼴, 한국어를 쓸 수 있나요?</summary>

네. `"theme": { "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans" }`처럼 쓰거나
팔레트 전체(`palette`)를 지정하세요. 팔레트는 `chart-taste palette`로 검사할 수 있습니다.
한국어·일본어·중국어 텍스트는 폭을 재서 줄을 바꾸고, `"locale": "ko-KR"`이면 숫자는 1.2억,
3조처럼, 날짜는 2025년 3월처럼 씁니다.
</details>

## 기여하기

더 많은 라이브러리의 레시피(ggplot2, seaborn, Bokeh, Swift Charts…), 검증된 제목을 단 새 예제,
문제가 된 스펙을 첨부한 버그 리포트, 번역 모두 환영합니다. [CONTRIBUTING.md](CONTRIBUTING.md)를
보세요. 테스트는 `npm test`로 돌립니다.

예제 데이터: [Our World in Data](https://ourworldindata.org)(CC BY 4.0). 원자료는 Ember, Energy
Institute Statistical Review of World Energy, Global Carbon Budget, Maddison Project Database.
텍스트 폭은 [Inter](https://rsms.me/inter/) 글꼴의 메트릭으로 잽니다. 글꼴 파일은 포함하지
않습니다.

<div align="center">
  <p><a href="LICENSE">MIT</a> © yulmucoffee</p>
  <p><a href="README.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="https://yulmucoffee.github.io/chart-taste/">사이트</a></p>
</div>
