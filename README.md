# 残響の剣(仮題)

横スクロールアクションRPG。企画の全体像は [docs/game-design.md](docs/game-design.md) にあります。

序章から終章「大鐘楼」まで、全編を通して遊べます。村、森・鉱山・断崖・旧都・大鐘楼の各3エリア、魔法「響弾」「震波」「静寂」、二段ジャンプ、共鳴鎖、泳ぎと水位の仕掛け、トロッコ、店と装備、レベルアップ、自動セーブ、ボス6体、遺声の数で分かれる2つの結末が入っています。音楽と効果音は、素材を使わずその場で合成しています。小鐘を鳴らすほど楽器が増えます。ボスに続けて負けたときの助けや、倒れても立ち上がれるお守りもあります。

## 遊び方

Node.js 22.12 以上が必要です。

```bash
npm install
npm run dev
```

`npm run build` を実行すると、1ファイルにまとまった `dist/index.html` ができます。

| 操作 | キーボード | タッチ |
|---|---|---|
| 移動 | ← → / A D | ◀ ▶ |
| ジャンプ(長押しで高く。第3章からは空中でもう一度。水の中では何度も押して泳ぐ) | Space / ↑ / W | 上向きの矢印 |
| 剣(続けて押すと3連撃) | J / Z | 剣の絵 |
| 魔法 | K / X | 響 / 震 / 静 |
| 魔法の切り替え(第2章で震波を覚えてから) | L / C | 替 |
| 共鳴鎖(第3章で覚えてから) | I / V | 鎖 |
| 調べる・話す | E | 調 |
| 会話を進める・決定 | J / Space / Enter | 画面をタップ |
| 持ち物(レベルと能力、剣・服・魔法の選択) | Tab / B | 右上のかばん |
| 地図 | M | 右上のかばん →「地図」 |
| メニュー(音や揺れの設定、タイトルへ戻る) | Esc | 右上の三本線 |

進行はブラウザに自動で保存されます。

## コードの構成

| ファイル | 内容 |
|---|---|
| `src/config.ts` | 速度、ジャンプ、攻撃、敵、ボスの調整値。**手触りの調整はここ** |
| `src/areas.ts` | エリアの地形、敵や宝の配置、色。**新しいエリアはここに足す** |
| `src/story.ts` | せりふ、登場人物、目的の表示 |
| `src/gear.ts` | 剣と防具の性能、値段 |
| `src/state.ts` | 進行状況、成長の計算、セーブ |
| `src/stage-scene.ts` | 攻撃判定、イベント、エリア移動などの進行 |
| `src/hud-scene.ts` / `src/title-scene.ts` / `src/ui.ts` | 画面表示、会話と選択肢の窓、タイトル |
| `src/player.ts` | 主人公の動きと姿勢 |
| `src/paint.ts` | 陰影つきの塗り、部品を関節でつなぐ仕組みなど、絵の共通の道具 |
| `src/hero.ts` / `src/people.ts` / `src/beasts.ts` / `src/wares.ts` | 主人公、村人と会話の顔、第1章の敵とボス、立て札などの絵 |
| `src/foes.ts` / `src/giants.ts` | 第2章からの敵の絵、ボスと弾の絵 |
| `src/pack.ts` | 持ち物と地図の画面。世界の地図での位置もここ |
| `src/ground.ts` / `src/backdrop.ts` | 地形と飾りの絵、空・遠景・光・漂う粒 |
| `src/enemy.ts` とその派生 | 敵の共通処理、`slime` `bat` `boar` `skeleton` `bug` `golem` `harpy` `sprite` `archer` `soldier` `mirror` `serpent`、ボスの `stag` `forge` `sylphe` `choir` |
| `src/props.ts` / `src/bell.ts` | 扉、宝箱、きのこ、落石、トロッコ、鐘 |
| `src/wind.ts` | 風、崩れる足場、鎖と輪の描画 |
| `src/water.ts` / `src/phantom.ts` | 水位の変わる水、現れては消える足場、噴き出す霧 |
| `src/level.ts` | 地形と背景の組み立て、当たり判定 |
| `src/controls.ts` / `src/sound.ts` / `src/settings.ts` | 入力、効果音の合成、設定 |

絵と音はすべてコードで作っており、画像や音の素材ファイルは使っていません。絵は起動時とエリアを読み込むときに陰影つきで描いて画像にし、遊んでいる間はそれを並べて動かします。

書体だけは [Kaisei Tokumin](https://fonts.google.com/specimen/Kaisei+Tokumin)(SIL Open Font License 1.1、ライセンス文は `src/assets/kaisei-OFL.txt`)を、使う文字だけに絞って入れています。せりふなどに新しい漢字を足したら、元の書体ファイルを用意して `python3 tools/subset-font.py <KaiseiTokumin-Bold.ttf>` で作り直してください(足りない文字は端末の書体で表示されます)。
