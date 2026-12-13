# よみとき — 貼るだけで読み解く開発者の検査台

- ステータス: 完了（PR 作成前）
- 関連: プロジェクト「アプリケーション開発」スレッド「制作基盤で開発ツールを作る」

## 目的

開発中に手元へ流れてくる文字列（JWT、JSON、Base64、URL、UNIX時刻、cron式、正規表現、UUID、色コード）を、道具を選ばずに貼るだけで判別し、日本語で読み解く。
既存の開発者ツール箱（IT-Tools、DevToys、CyberChef など）は「一覧から道具を選ぶ」型が中心で、何の文字列か分からないときに迷う。よみときは判別を先に行い、ほかの読み方も並べて示す。

## スコープ

- やること:
  - 1つの入力欄に貼ると、9種類の読み方から確からしい順に判別し、最上位の読み解きを表示する。ほかの読み方に切り替えられる。
  - JWT: ヘッダーとペイロードの整形、exp・iat・nbf を日本時間と相対時間で表示、期限切れと `alg: none` の警告。署名は検証しない（画面に明記）。
  - JSON: 整形・圧縮・パス一覧・深さと件数。構文エラーは行と列を示す。
  - Base64 / Base64URL: UTF-8 として読めれば文字列、読めなければ先頭256バイトの16進ダンプと形式（PNG・PDF・gzip・ZIP）の推定。
  - URL: 構成要素とクエリの表、追跡用パラメータ（utm_*、fbclid、gclid など）を除いたURL。%エンコードされた文字列の復号。
  - UNIX時刻（秒・ミリ秒・マイクロ秒・ナノ秒）と ISO 8601: UTC・日本時間・端末の時刻・相対時間。
  - cron式（5項目）: 日本語の説明と、次の5回の実行時刻。
  - 正規表現（/…/flags）: フラグの説明、試し打ち欄での一致とグループの表示、入れ子の量指定子の警告。
  - UUID: バージョンとバリアント、v1・v7 の生成時刻。
  - 色コード（#hex・rgb()）: 白・黒・地の色に対するコントラスト比と WCAG 2.2 AA の合否（app-design-foundation の check_contrast.py と同じ式）。
  - どの読み方でも、見えない文字（ゼロ幅文字、BOM、ノーブレークスペース、全角スペース、制御文字、文字の向きを変える制御文字）、曲がった引用符、行末の空白、全角英数字を「混入物」として数え、取り除いた文字列をコピーできる。
  - 入力は送信も保存もしない。CSP の `connect-src 'none'` で通信を止める。保存するのはテーマの設定だけ。
  - 見せ方: 判別した型を表示窓で文字送り、JWT・URL・UUID・cron の分解図、cron の7日間グリッド、JWT の有効期間バー、日本時間と UNIX 秒の時計（押すと入力に入る）、空の入力欄で見本を打ち替える。
  - デザインは app-design-foundation の「計器」方向のトークンを写し、書体の対比のレバーを変える（判別した型を等幅の大きな文字で示す）。
- やらないこと:
  - JWT の署名検証、暗号化・ハッシュ生成、YAML・XML の解析、差分表示、サーバーへの送信、履歴の保存。

## 完了条件

- [x] `npm test` が終了コード0で終わる
- [x] `tests/yomitoki.test.mjs` が9種類の読み方それぞれの判別と主要な出力を検査している
- [x] `tests/yomitoki.test.mjs` が分解図・週間グリッド・有効期間バーのデータを検査している
- [x] `yomitoki/index.html` に `connect-src 'none'` を含む CSP がある
- [x] `python3 ../general-skills/skills/app-design-foundation/scripts/check_contrast.py yomitoki/tokens` の不合格が0件
- [x] `yomitoki/styles/tokens.css` が `build_tokens.py` で `yomitoki/tokens/*.tokens.json` から生成されている
- [x] `grep -nE "#[0-9a-fA-F]{3,6}\b" yomitoki/styles/app.css` の出力が0行（色はトークン経由）
- [x] `docs/yomitoki/screenshots/` に PC幅（1440px）・スマホ幅（390px）・ダークのスクリーンショットがある
- [x] `python3 ../general-skills/skills/anti-ai-look/scripts/check_ui.py yomitoki` の兆候の重なりが2種類以下
