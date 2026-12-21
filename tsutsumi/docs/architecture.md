# つつみかた — 設計書

## 1. システム構成

```
tsutsumi/
├── index.html        画面の骨格（CSP つき）。src/app.js を module として読む
├── src/
│   ├── engine.js     判定ロジックと相場データ（純粋関数・DOM非依存）
│   ├── app.js        画面描画とイベント処理（engine.js を呼ぶだけ）
│   └── styles.css    見た目（ライト / ダーク両対応）
├── tests/            node:test による単体テスト（engine.js）と静的検査
├── docs/             要件定義・設計
├── feedback/         レビュー結果
└── package.json      "type": "module"、テスト・監査スクリプト
```

- サーバーなしの静的サイト。既存の Vercel プロジェクト（リポジトリ直下）から `/tsutsumi/` として配信できる。
- `docs/ tests/ feedback/ package.json` は `.vercelignore` で配信対象から外す。

## 2. モジュール設計

### engine.js（公開API）

| 関数 | 入力 | 出力 |
|---|---|---|
| `listScenes()` | なし | 場面の一覧 `{id, label, hint}` |
| `getScene(id)` | 場面ID | 場面定義（関係の候補、袋、表書き…）。未知IDは `null` |
| `recommend({scene, relation, age, religion})` | 選択値 | `{ok:true, amount:{min,max,suggested}, envelope, inscription, ink, bills, naming, notes[]}` または `{ok:false, error}` |
| `checkAmount(sceneId, amount, range?)` | 場面ID、金額（数値または文字列） | `{ok, level:'ok'\|'info'\|'warn'\|'error', messages[]}`（info = 目安と違う） |
| `toDaiji(amount)` | 1〜99,999,999 の整数 | `"金参萬圓也"` 形式の文字列 |
| `formatYen(amount)` | 整数 | `"30,000円"` |
| `buildSummary(result, amount?)` | recommend の結果 | コピー用プレーンテキスト |

- 相場データは各場面の `relations[].amount = {min, max, byAge:[20代, 30代, 40代以上]}`。お年玉は `ages[]`（子どもの年齢区分）。
- 年代の推奨額は `byAge` から選ぶ。未知の値は `{ok:false, error}` を返し、例外を投げない。

### 金額チェックの規則

1. 数値でない・整数でない・0以下・1億円以上 → エラー。
2. 先頭の数字が 4 または 9（例: 4,000円・9万円）→ 注意（「死」「苦」を連想）。
3. 結婚祝いで先頭の数字が偶数 → 注意（「割り切れる」）。2万円・8万円には「近年は許容されることも」を添える。
4. 香典・法要で先頭が偶数 → 注意（避ける人が多い）。
5. お年玉以外で1,000円未満の端数 → 注意（硬貨は包まない）。
6. 目安の範囲より少ない / 多い → 情報（level は `info`。多すぎるとお返しの負担になる）。
7. 10桁以上の数字列は、数値に変換する前に上限超過として扱う。小数部に0以外があれば非整数として扱う。
8. 4・9・偶数の判定は先頭の数字だけで行う（12万円は対象外）。この基準は画面の説明文に書く。

### 大字（中袋の金額）

壱・弐・参・肆・伍・陸・漆・捌・玖、拾・佰・阡・萬、圓、末尾に「也」。「阡」「萬」の前の1は「壱」を付ける（例: 壱萬圓）。先頭の拾は「拾」とだけ書く（例: 拾萬圓）。

## 3. 画面フロー

場面（6枚のボタン）→ 相手（チップ）→ 年代 / 子どもの年齢（チップ）→（香典・法要のみ）宗教 → 結果カード → 金額チェック欄 → コピー。
選択はすべて `<button aria-pressed>` で、キーボードで操作できる。選択肢は場面が変わったときだけ作り直し、押したボタンのフォーカスを保つ。読み上げは status 領域（`#live`）1か所で、結果の要約と金額チェックの見出しだけを伝える。場面を切り替えると金額欄を空にする。

## 4. セキュリティ方針

- **CSP**: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'`（meta 指定）。`frame-ancestors` は meta では効かないため指定せず、クリックジャッキング対策はリポジトリ直下の vercel.json の `X-Frame-Options: SAMEORIGIN` に任せる。
- **XSS 対策**: DOM 生成は `createElement` + `textContent` のみ。`innerHTML` / `eval` / `new Function` を使わない（テストで静的検査する）。
- **入力検証**: 金額は `Number` 変換後に整数・範囲を検査。選択値は engine 側で既知IDか検査する。
- **秘密情報**: なし（APIキー・外部サービスを使わない）。`.env` は `.gitignore` 済み。
- **プライバシー**: 通信・保存なし。クリップボードへの書き込みはユーザー操作時のみ。
- **依存**: 外部パッケージなし（`npm audit` の対象ゼロ）。

## 5. 表示上の責任範囲

- 相場は断定せず「目安」と表示し、地域・家・宗派の慣習を優先するよう案内する。
