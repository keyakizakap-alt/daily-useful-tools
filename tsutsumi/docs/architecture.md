# 設計書 — つつみ帖

## 1. システム構成

```
tsutsumi/
├── src/
│   ├── index.html   画面（CSP をメタタグで宣言）
│   ├── style.css    見た目（ライト／ダーク）
│   ├── logic.js     判定ロジックとデータ（純粋関数・DOM 非依存）
│   └── app.js       画面の組み立てとイベント処理（DOM のみ）
├── tests/           node:test による単体テスト・画面の結合テスト
├── docs/            要件定義書・本設計書
└── feedback/        レビュー記録
```

- ビルドなしの静的ファイル。サーバー処理・API・データベースなし。
- 既存アプリと同じく、リポジトリ直下の Vercel / GitHub Pages 配信で `/tsutsumi/src/` として公開できる。

## 2. モジュール設計

### logic.js（`window.Tsutsumi` / `module.exports` 両対応）

| 関数 | 入力 | 出力 |
|---|---|---|
| `listEvents()` | なし | 場面の一覧 `{id, label, kind}` |
| `getGuide(eventId, relationId, religionId?)` | 場面・相手・宗教 | 目安額、水引、表書き、お札、墨、袱紗、注意。未知の ID は `null` |
| `parseAmount(text)` | 文字列（全角数字・カンマ・「円」可） | `{ok, value}` または `{ok:false, error}` |
| `checkAmount(value, eventId, relationId?)` | 金額・場面 | 注意の配列 `{level, message}` |
| `toDaiji(value)` | 1〜99,999,999 の整数 | 例 `金参萬圓` |
| `toKansuji(value)` | 同上 | 例 `金三万円` |

- データ（場面・相手・宗教の表）は `logic.js` 内の定数。`Object.freeze` で不変にする。
- 判定はすべて純粋関数で、DOM・時刻・乱数に依存しない。

### app.js

- `logic.js` の関数を呼び、結果を DOM に描画するだけ。
- 文字列の描画は `textContent` と `createElement` のみ。`innerHTML` を使わない。

## 3. 画面フロー

1. 場面を選ぶ（ラジオボタンのカード）
2. 相手を選ぶ（場面に応じて選択肢が変わる）／香典・法要は宗教も選ぶ
3. 結果カード: 目安額 → 袋の図 → 水引・表書き・お札・墨・袱紗 → 注意
4. 金額チェック: 入力すると注意と大字表記を即時表示
5. 名前（任意）: 袋の図に縦書きで反映

## 4. セキュリティ方針

| 脅威 | 対策 |
|---|---|
| XSS（名前・金額入力の反映） | `textContent` のみで描画。`innerHTML`・`eval`・インラインイベント属性を使わない（テストで静的検査） |
| 外部への情報送信 | CSP `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'`。通信 API（fetch / XMLHttpRequest / WebSocket / sendBeacon）を使わない（テストで静的検査） |
| 個人情報の残存 | 名前は保存しない（localStorage / Cookie 不使用） |
| 不正な入力 | 金額は整数・1円以上・1億円未満のみ受け付け、それ以外は日本語のエラーを表示 |
| 依存の脆弱性 | 外部ライブラリなし。`npm audit` で検査 |
| 秘密情報 | API キー等は不要。ハードコーディングなし |
| クリックジャッキング | リポジトリ直下 `vercel.json` の `X-Frame-Options: SAMEORIGIN` を継承 |

## 5. テスト方針

- `tests/logic.test.mjs`: 全場面×全相手で `getGuide` が必須項目を返すこと、金額チェック、大字変換、入力解析。
- `tests/ui.test.mjs`: 画面ファイルの静的検査（CSP、`innerHTML` 不使用、通信 API 不使用、ID の対応）。
- ブラウザでの操作確認は Playwright（`tests/e2e.mjs`、手動実行）。
- リポジトリ直下の `npm test` から `tests/tsutsumi.test.mjs` 経由で上記の単体テストを実行する。
