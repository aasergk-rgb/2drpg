# 残響の剣(仮題)

横スクロールアクションRPG。企画の全体像は [docs/game-design.md](docs/game-design.md) にあります。

現在は第1段階「手触り」の試作版です。移動、ジャンプ、剣の3連撃、敵1種、試験用ステージ1つを遊べます。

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
| ジャンプ(長押しで高く) | Space / ↑ / W | 跳 |
| 剣(続けて押すと3連撃) | J / Z | 剣 |

## コードの構成

| ファイル | 内容 |
|---|---|
| `src/config.ts` | 速度、ジャンプ、攻撃、敵の調整値。**手触りの調整はここ** |
| `src/level.ts` | ステージの地形と配置、背景 |
| `src/player.ts` / `src/slime.ts` / `src/bell.ts` | 主人公、敵、鐘の動きと描画 |
| `src/stage-scene.ts` | 攻撃判定、復活、カメラなどの進行 |
| `src/hud-scene.ts` | 体力、設定、タッチボタン、クリア表示 |
| `src/controls.ts` / `src/sound.ts` / `src/settings.ts` | 入力、効果音の合成、設定の保存 |

絵と音はすべてコードで作っており、素材ファイルは使っていません。
