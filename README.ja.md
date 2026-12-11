<div align="center">
  <img src="assets/logo.svg" width="84" alt="">
  <h1>chart-taste</h1>
  <p><strong>結論を語るグラフ。</strong></p>
  <p>Claude Code、Codex、Cursor などのコーディングエージェントに、新聞社のグラフィックスデスクの
  グラフ感覚を教える Agent Skill です。短い JSON スペックを、そのまま使える SVG・PNG・HTML の
  グラフに変える依存ゼロのレンダラーも同梱しています。</p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1b1a17" alt="License: MIT"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/dependencies-0-1b1a17" alt="依存ゼロ"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/node-18%2B-1b1a17" alt="Node 18+"></a>
    <a href="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml"><img src="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  </p>
  <p><a href="README.md">English</a> · <a href="README.ko.md">한국어</a> · <strong>日本語</strong></p>
</div>

![左はエージェントが既定値で描いたグラフ。軸の名前を並べたタイトル、凡例、点ごとのマーカー、4色の原色、縦横のグリッド。右は同じデータを chart-taste で描いたもの。タイトルは「2025年、太陽光が初めて風力を抜いた」、太陽光と風力だけに色があり、水力と原子力はグレー、線の端に名前があり、出典は一番下にある。](docs/img/before-after.png)

```bash
npx skills add yulmucoffee/chart-taste
```

インストールはこの1行だけ。あとはいつもどおりグラフを頼むだけです。エージェントが JSON
スペックを書き、レンダリングし、編集者メモを読み、スペックと一緒に画像を返します。

[ブラウザで試す](https://yulmucoffee.github.io/chart-taste/#try) — スペックを書き換えるとグラフが
すぐ描き直されます。[ギャラリー](https://yulmucoffee.github.io/chart-taste/#gallery)もどうぞ。

## なぜ

エージェントにデータのグラフ化を頼むと、ライブラリの既定値がそのまま出てきます。軸の名前を
並べたタイトル、読み解く必要のある凡例、系列ごとに違う原色、点ごとのマーカー。データは見せます
が、何も語っていません。グラフィックスエディターは逆に進めます。読者に何を見せるかを決め、
それを見出しとして書き、見出しが語っている対象にだけ色を使い、残りはグレーに沈め、ラベルは
データのそばに置く。chart-taste はこの習慣をエージェントがたどる手順にし、その規則が構造として
守られるレンダラーを添えます。

## できること

- **先に結論を見つける。** 描く前に、読者が持ち帰るべき一文を書きます。その一文がタイトルに
  なります。「電源別の発電量」ではなく「2025年、太陽光が初めて風力を抜いた」。
- **新聞グラフィックのように描く。** 強調とグレーの文脈、凡例ではなくデータの上のラベル、軸は
  ひとつ、0から始まる棒、細いグリッド、単位は一度だけ、出典は下に。ライトとダークのテーマ、
  色覚異常を検査したパレット。
- **推測せず計算する。** エージェントはスペックだけを書き、座標はレンダラーがデータから計算
  します。棒は値のところで正確に終わり、ラベルは重ならないように押し出されます。レンダリングの
  たびに、ラベルのようなタイトル、抜けた出典といったメモが付き、エージェントはそれを見せる前に
  直します。
- **グラフが置かれる場所に合わせる。** ドキュメントには SVG、スライドや SNS には 2倍の PNG、
  ツールチップとデータ表が入った単体の HTML ページ。コードの中に置くなら、いま使っている
  ライブラリに同じ見た目を移すレシピがあります。

## スペックと、その結果

```json
{
  "type": "bar",
  "title": "Spain and the Netherlands now get a fifth of their electricity from the sun",
  "subtitle": "Solar share of electricity generation, 2025, countries generating over 100 TWh a year",
  "x": {"field": "solar_share", "format": "points"},
  "y": "country",
  "highlight": ["Spain", "Netherlands"],
  "source": "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data",
  "notes": "Top 12 of the 32 countries with 2025 data.",
  "data": [
    {"country": "Spain", "solar_share": 21.8},
    {"country": "Netherlands", "solar_share": 21.1},
    {"country": "Australia", "solar_share": 19.6},
    {"country": "Pakistan", "solar_share": 18.8},
    {"country": "Germany", "solar_share": 17.9},
    {"country": "Italy", "solar_share": 16.9},
    {"country": "Brazil", "solar_share": 11.8},
    {"country": "Poland", "solar_share": 11.3},
    {"country": "China", "solar_share": 11.1},
    {"country": "Turkey", "solar_share": 10.5},
    {"country": "Japan", "solar_share": 9.8},
    {"country": "India", "solar_share": 9.4}
  ]
}
```

<img src="docs/img/bar-solar-share.png" width="680" alt="横棒グラフ。タイトルは「Spain and the Netherlands now get a fifth of their electricity from the sun」。スペイン（21.8%）とオランダ（21.1%）がオレンジ、オーストラリア（19.6%）からインド（9.4%）までの10か国はグレー。">

スペックに書かなかったことは、編集の既定値が決めます。並び順、数値の書式、色、ラベルの位置、
サイズ。データはスペックの隣の CSV・TSV・JSON ファイルでもかまいません。すべての項目は
[`references/spec.md`](skills/chart-taste/references/spec.md)にあります。

## ギャラリー

Our World in Data の実データで作った35点。見出しはすべて、書く前に数字と突き合わせて
確かめています。

<table>
<tr>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#scatter-gdp-co2"><img src="docs/img/scatter-gdp-co2.png" alt="散布図: 豊かなスウェーデンとスイスは、中国の半分以下の CO2 しか一人あたり出していない"></a></td>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#slope-netherlands-solar"><img src="docs/img/slope-netherlands-solar.png" alt="スロープチャート: オランダの太陽光は10年で 1% から 5分の1以上へ"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#kpi-2025"><img src="docs/img/kpi-2025.png" alt="数字で見る: 2025年に太陽光は 30%伸び、石炭は減った"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#waterfall-2025"><img src="docs/img/waterfall-2025.png" alt="ウォーターフォール: 2025年の世界の電力増加分の 4分の3を太陽光が埋めた"></a></td>
</tr>
</table>

**[35点すべて、ライトとダーク、スペック付きで →](https://yulmucoffee.github.io/chart-taste/#gallery)**

## ルール

同じグラフに、ルールをひとつずつ当てるとこう変わります。

![既定の matplotlib グラフが5つの段階を経て chart-taste のグラフになる: マーカーと枠を外す、結論をタイトルにする、太陽光と風力だけに色を付け残りはグレーにする、凡例の代わりに線の端にラベルを置く、最後に単位・0の基準線・出典を加える。](docs/img/makeover.gif)

1. **タイトルは結論を語る。** 動詞のある一文で。何をどの単位で測ったかはサブタイトルに、出典は
   下に。
2. **タイトルが語るものに色を、残りはグレー。** 色は飾りではなく意味に使います。強調した対象は
   グラフが変わっても同じ色を保ちます。
3. **直接ラベルを付ける。** 線の端に名前、棒の端に値。凡例はラベルが入る場所がないときだけ。
4. **軸はひとつ。** 二重軸は使いません。単位の違う2つの値は、グラフを 2つにするか、どちらも
   100基準の指数にします。
5. **棒は0から始める。** 線はそうでなくてかまいません。
6. **値の順に並べる。** 時間、年齢、尺度のように、カテゴリ自体に順序があるときだけ例外。
7. **骨組みは静かに。** 値の軸にだけ細いグリッド、濃い0の基準線、枠・3D・グラデーションは
   なし。単位は一番上の目盛りに一度だけ。
8. **読者のために丸める。** 「20.73%」ではなく「21%」、「2,413,551」ではなく「241万」。
9. **色は少なく、順序は固定。** 系列が8つを超えたら、いくつかを強調し、残りは「その他」に
   まとめるか、スモールマルチプルに。
10. **アクセシビリティは既定。** 代替テキスト、HTML 出力のデータ表、コントラスト検査、色覚
    異常を考慮して検証したパレット。

ルールの理由と例外は [`SKILL.md`](skills/chart-taste/SKILL.md)と
[`references/`](skills/chart-taste/references)にあります。

## グラフの種類

グラフの役割から選ぶ 26種類:

| 役割 | 種類 |
|---|---|
| 時間に沿った変化 | `line`, `area`, `column`, スモールマルチプル(`facet`) |
| 順位・比較 | `bar`, `dot`, `lollipop`, `table` |
| 2時点の変化 | `slope`, `dumbbell`, `bump`(時間に沿った順位) |
| 分布 | `histogram`, `beeswarm`, `strip`, `range` |
| 関係 | `scatter`, `bubble` |
| 全体の中の部分 | `parts`, `waffle`, `donut`, `pie`, `treemap` |
| 格子の中のパターン | `heatmap`, `calendar` |
| 合計が変わった道筋 | `waterfall` |
| 2つの集団を背中合わせに | `pyramid` |
| 数字そのものが記事 | `kpi`(大きな数字、変化、スパークライン) |

`chart-taste types` で各種類の説明を、`chart-taste example <type>` でそのまま使えるスペックを
見られます。

## 自分のコードで

グラフがアプリやノートブック、ダッシュボードの中にあるべきときは、エージェントがあなたの
ライブラリで書きます。レシピにはデザイントークン、設定ブロック、完成した例が入っています。

[matplotlib](skills/chart-taste/references/recipes/matplotlib.md) ·
[Plotly](skills/chart-taste/references/recipes/plotly.md) ·
[Chart.js](skills/chart-taste/references/recipes/chartjs.md) ·
[ECharts](skills/chart-taste/references/recipes/echarts.md) ·
[Vega-Lite, Altair](skills/chart-taste/references/recipes/vega-lite.md) ·
[D3](skills/chart-taste/references/recipes/d3.md) ·
[Observable Plot](skills/chart-taste/references/recipes/observable-plot.md) ·
[Recharts](skills/chart-taste/references/recipes/recharts.md)

どのレシピのコードも CI で実際に実行し、レンダリングして確かめています。

## インストール

**すべてのエージェント** ([skills CLI](https://github.com/vercel-labs/skills): Claude Code, Codex,
Cursor, GitHub Copilot, Gemini CLI, OpenCode など):

```bash
npx skills add yulmucoffee/chart-taste
```

<details>
<summary>Claude Code · Codex · Copilot CLI · Gemini CLI · Claude アプリ · 手動コピー</summary>

**Claude Code プラグイン**

```
/plugin marketplace add yulmucoffee/chart-taste
/plugin install chart-taste@chart-taste
```

**Codex プラグイン**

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

**Claude アプリ(claude.ai、デスクトップ):** [Releases](https://github.com/yulmucoffee/chart-taste/releases)
から `chart-taste.zip` をダウンロードし、スキルとしてアップロードします。

**手動:** [`skills/chart-taste`](skills/chart-taste) をエージェントのスキルフォルダに置きます。
例: `~/.claude/skills/`(Claude Code)、`~/.agents/skills/`(Codex などこのフォルダを読むエージェント)。

</details>

レンダラーには Node 18以上が必要です。Node がなくてもスキルは動きます。その場合は、入って
いるグラフライブラリのレシピをエージェントが使います。

## CLI と API

クローンしたリポジトリでは `node skills/chart-taste/scripts/chart-taste.mjs` を使います(npm では
`npx chart-taste` として公開されています)。

```bash
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv     # 列、範囲、おすすめのグラフ
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv -o chart.json  # 編集する出発点のスペック
node skills/chart-taste/scripts/chart-taste.mjs render chart.json -o chart.svg  # .png(2倍)、.html
node skills/chart-taste/scripts/chart-taste.mjs check chart.json     # 編集者メモだけ
node skills/chart-taste/scripts/chart-taste.mjs example slope        # どの種類でも動くスペック
node skills/chart-taste/scripts/chart-taste.mjs palette "#2d6bb4,#e4572e,#13a087"  # コントラスト、色覚
```

```js
import { render, renderHTML } from 'chart-taste';
import { svgToPng } from 'chart-taste/png';

const { svg, width, height, warnings } = render(spec);   // 純粋関数: ファイルシステムも DOM も使わない
const { html } = renderHTML(spec);                       // ライトとダーク、ツールチップ、データ表
await svgToPng(svg, { width, height, out: 'chart.png' }); // Node 専用
```

`render` は Node、Deno、Bun、ブラウザで動きます。PNG 出力には Playwright、ローカルの
Chrome・Chromium・Edge、`rsvg-convert` のうち入っているものを使います。

## よくある質問

<details>
<summary>どのエージェントで動きますか。ネットワークや API キーは要りますか。</summary>

Agent Skills(`SKILL.md`)を読むエージェントならどれでも。Claude Code と Claude アプリ、Codex、
Cursor、GitHub Copilot、Gemini CLI、OpenCode など。レンダラーはただの Node プログラムなので、
エージェントなしでも使えます。ネットワークも API キーも要りません。グラフを描くときに何も
ダウンロードしません。
</details>

<details>
<summary>なぜエージェントが SVG を直接書かず、JSON スペックを書くのですか。</summary>

モデルはグラフが何を語るべきかの判断には強いのですが、数字を手で座標に変えるのは苦手です。
棒の長さが狂い、ラベルが重なります。スペックなら、判断はエージェントが、計算はコードが担います。
</details>

<details>
<summary>自社の色やフォント、日本語は使えますか。</summary>

はい。`"theme": { "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans" }` のように書くか、
パレット全体(`palette`)を指定します。パレットは `chart-taste palette` で検査できます。
日本語・韓国語・中国語のテキストは幅を測って折り返し、`"locale": "ja-JP"` なら数値は 1.2万、
3兆のように、日付は 2025年3月のように書きます。
</details>

## コントリビュート

より多くのライブラリのレシピ(ggplot2、seaborn、Bokeh、Swift Charts など)、数字を確かめた見出し
付きの例、壊れたスペックを添えたバグ報告、翻訳を歓迎します。[CONTRIBUTING.md](CONTRIBUTING.md)
を見てください。テストは `npm test` です。

例のデータ: [Our World in Data](https://ourworldindata.org)(CC BY 4.0)。原資料は Ember、Energy
Institute Statistical Review of World Energy、Global Carbon Budget、Maddison Project Database。
テキストの幅は [Inter](https://rsms.me/inter/)のメトリクスで測ります。フォントファイルは同梱して
いません。

<div align="center">
  <p><a href="LICENSE">MIT</a> © yulmucoffee</p>
  <p><a href="README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="https://yulmucoffee.github.io/chart-taste/">サイト</a></p>
</div>
