# GLOBAL NIGHT GUIDE — REFERENCE-LOCK UI SYSTEM V2.0

グローバルナイトガイドの記事を、オリジナルのデザインで配信する静的サイトです（Vercel で公開）。
見た目は 2 枚の完成デザイン画像（TOP・海外カテゴリ）に合わせて固定しています。色・寸法は `src/styles/00-tokens.css` にまとめています。

## 8.0（2026-12-24）

- 全ページの見た目を「絢爛」に変更。共通の部品は `src/styles/95-gala.css`（使い方はファイルの先頭）と `components.mjs` の `GalaBand()`・`Medal()`・`Lux()`、見出しは `pages.mjs` の `GalaHead()` です。
- 背景 5 種（ruby・azure・fest・rosy・moon）とダマスク柄は `tools/gen80/backdrops.py` で描いています。金の額縁は `tools/gen80/frame.py` で 9 分割の `border-image` にしています。
- TOP のバナーは背景・切り抜きの人物・本物の文字を HTML で重ねています（`FrameWall` など）。
- CSS から素材を使うときは `media(g7/名前.webp)` と書くと、ビルド時に公開用の URL へ置き換わります。

## お店の人気ランキング（2026-12-24）

- `/ranking/` に、記事で紹介しているお店の一覧と AI の説明を追加。店のデータは `src/data/shops.json`（記事から取り出した料金・営業時間と、AI が記事だけをもとに書いた説明）。ビルドのたびに記事と照合し、記事に無くなった店や値は表示しません。
- 順位は、直近 28 日の「行った」（重み 5）、公式サイトへの移動（3）、説明と体験レポートの閲覧（1）から計算します（`lib/tally.mjs`）。全体 200 回、かつ 5 回以上の店が 10 店になるまでは「集計中」と表示し、記事での紹介が多い順に並べます。
- 記録は `/api/pulse`、順位は `/api/ranking`。保存先は Upstash Redis で、Vercel の Storage から接続すると環境変数（`KV_REST_API_URL`・`KV_REST_API_TOKEN`）が入ります。未接続でもページは動き、集計だけが止まります。
- 残すのは日ごと・店ごとの回数だけ。プレビューの操作は本番の順位に混ざりません。

## 7.3（2026-12-23）

- 生成画像の女性 124 枚を作り直し。17 種類の顔立ちを割り当て、髪型・表情・ポーズ・カメラの角度を 1 枚ごとに変えています。
- 人物はすべて架空で、はっきり成人に見える 20 代前半。服装は露出を控えた華やかなものにし、性的な表現は使いません。

## 7.2（2026-12-23）

- 生成画像の人物を 20 代前半の印象に統一して作り直し（125 枚）。書き出しは `export.py`（cut・head・genre）と `export71.py`（stage・panel・land・cover）を使います。
- はっきり成人に見えない画像は使いません。名鑑と記事の写真は実在の方のため加工しません。

## 7.1（2026-12-23）

- バナー・見出しを立体文字（`Lux()`）と花・金の装飾（`Deco()`）に変更。スタイルは `src/styles/90-lux.css` にあります。
- TOP は「バナー → 条件で探す → 信頼情報 → 話題のパネル → セラピスト名鑑 → ランキング → 国と街 → 国内ジャンルとテーマ → 記事 → PREMIUM → 早見表」の順です。
- 話題のパネルの件数はビルド時に記事データから数えます。画像の書き出しは `tools/gen70/export71.py` です。

## 7.0（2026-12-23）

- 配色はワインブラック・金・牡丹色。スタイルは `src/styles/80-peony.css` と `00-tokens.css` にあります。
- TOP は「ステージ（バナー 5 枚）→ 条件で探す → 信頼情報 → ジャンル → セラピスト名鑑 → ランキング → 国と街 → 記事 → 早見表」の順です。
- `lib/facets.mjs` が記事ごとに話題・種類・表紙を決め、紹介記事からセラピスト名鑑 `/cast/` を作ります（20 歳以上だけを掲載）。
- 検索は `/search/?cat=カテゴリ&g=話題&y=種類&q=キーワード`、一覧は `?g=話題` で絞り込めます。
- 画像は `src/media/g7/`（Higgsfield で生成。人物は架空のモデル）。書き出しと台帳の更新は `tools/gen70/` を使います。

## 仕組み

- ビルド時に本番 WordPress の REST API（`/wp-json/wp/v2/`）から記事・カテゴリ・固定ページを取得し、全ページを静的 HTML として書き出します（SSG）。架空のデータは使いません。
- URL は本番と同じです（例：`/2965/`、`/category/海外風俗/`）。記事内の本番サイトへのリンクは、このサイトのページに書き換えます。
- 本番で記事を更新したら、Vercel の「Redeploy」で反映されます。

## 主な機能

| 機能 | 内容 |
| --- | --- |
| AppShell | PC：左サイドバー 216px（金の地球ロゴ・メイン／カテゴリー／サイト情報、折りたたみ可）＋高さ 60px のヘッダー（カテゴリのピル）／スマホ：高さ 56px のヘッダー（メニュー・ロゴ・検索）＋下部ナビ（ホーム・探す・ランキング・保存・ダッシュボード） |
| TOP | 夜景ヒーロー（白い検索欄＋金の検索ボタン、実データの記事数・国数）、エリアカード、3 カラム（ランキング｜注目の特集記事｜ダッシュボード・保存した記事）、ピックアップのカルーセル、新着 |
| カテゴリ（共通レイアウト） | パンくず、夜景ヒーロー（カテゴリ内検索・件数）、絞り込み・並び替え・表示切替、エリアカード、世界地図の特集バナー（海外）、ランキング、読みごたえのある記事、お役立ちツール、記事グリッド、ページ送り |
| 記事 | 読書進捗バー、目次（PC は右側に固定）、集中閲覧モード、文字サイズ、保存、共有、著者・出典、訂正・報告、画像の拡大表示 |
| エリア情報 `/area/` | 国・エリアのカード、記事数と最新公開日の比較 |
| ランキング `/ranking/` | お店の人気ランキングと AI の説明。その下に元サイトの人気記事ウィジェットの順位（閲覧数は持っていないので表示しない。取得できなければ「編集部のピックアップ」として新着を表示） |
| はじめての方へ `/guide/`・よくある質問 `/faq/` | このサイトの使い方だけを説明（元サイトに同じ URL のページがあればそちらを優先） |
| ダッシュボード `/my-dashboard/` | 保存記事（フォルダ管理）、閲覧履歴（初期オフ）、表示設定、データの一括削除 |
| 検索 `/search/` | キーワード＋カテゴリ（`?cat=` でカテゴリ内検索） |

## 画像

- ヒーローの夜景（東京・バンコク）は Higgsfield で生成したイメージ画像です。Vercel の画像最適化（WebP / AVIF）で配信し、画面に「イメージ画像（AI生成）」と表示します。読み込めないときや Vercel 以外でビルドしたときは、`src/img/` の SVG イラストを使います。
- `src/img/hero-*.svg` は `node scripts/gen-art.mjs` で描いたオリジナルのイラスト、`src/img/asia-map.svg` は Natural Earth（パブリックドメイン）の地形から作ったアジアの地図です。地図は文化・旅行・安全の記事への入口で、店舗の場所は載せていません。
- エリアカードには、その国・カテゴリの記事のアイキャッチ画像を使います。

保存記事・履歴・設定はブラウザの localStorage にだけ保存し、外部には送信しません（お店ランキングの回数の集計を除く）。

## ファイル構成

```
build.mjs            ビルドの流れ（取得 → ページ生成 → サイトマップ・robots.txt）
lib/data.mjs         WordPress からの取得とデータ整形（読了時間は本文の文字数 ÷ 500）
lib/content.mjs      本文の整形（リンク書き換え、危険な要素の除去、目次、ギャラリー）
lib/components.mjs   共通コンポーネント（AppShell, GlobalHeader, DesktopSidebar, MobileBottomNavigation, MobileDrawer, ArticleCard, SwipeCarousel, TabNavigation, Pagination, TableOfContents, EmptyState, ErrorState, SkeletonLoader, Footer など）
lib/pages.mjs        各ページ（TOP, CategoryLayout, 記事, 特集, エリア情報, ランキング, はじめての方へ, よくある質問, 検索, ダッシュボード, 404）
src/img/             夜景イラストとアジア地図（SVG）
scripts/gen-art.mjs  夜景イラストを描くスクリプト
lib/icons.mjs        Lucide のアイコン
src/styles/          デザイントークン（00-tokens.css）と各スタイル
src/client/          ブラウザ側の動き（テーマ、ドロワー、カルーセル、保存、履歴、検索、ダッシュボード）
tests/               回帰テスト（ビルド検査・Playwright の画面テスト）
```

## コマンド

```
npm ci
npm run build        # 本番から取得して dist/ を作る
npm test             # ビルド結果の検査
npm run test:e2e     # 画面の操作テスト（Playwright）
```

ネットワークなしで確認するときは `GNG_FIXTURES=<dir> npm run build`（`categories.json` / `pages.json` / `posts.json` / `home.html` を置いたフォルダ）。

## 公開時の設定（環境変数）

| 変数 | 既定 | 説明 |
| --- | --- | --- |
| `INDEXABLE` | なし | `1` で検索エンジンに登録（プレビュー中は noindex ＋ robots.txt で拒否） |
| `CANONICAL_ORIGIN` | `https://globalnightguide.com` | canonical・サイトマップの URL |
| `IMG_OPT` | Vercel 上で有効 | Vercel の画像最適化（AVIF / WebP）を使うか |

Lighthouse の集計は `npx lighthouse ... --output=json` の結果フォルダに対して `node scripts/lighthouse-summary.mjs <フォルダ>` で表にできます。
