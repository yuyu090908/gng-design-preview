# GLOBAL NIGHT GUIDE — REFERENCE-LOCK UI SYSTEM V2.0

グローバルナイトガイドの記事を、オリジナルのデザインで配信する静的サイトです（Vercel で公開）。
見た目は 2 枚の完成デザイン画像（TOP・海外カテゴリ）に合わせて固定しています。色・寸法は `src/styles/00-tokens.css` にまとめています。

## 7.4（2026-12-28）

- 依頼者提供のバナー 16 種を配置。切り出しは `tools/gen74/banners.py`、部品と行き先の対応は `lib/pages.mjs` の `banners()`・`BannerTrio()`・`BannerPair()`・`BannerRow()`、見た目は `src/styles/95-banners.css` です。
- TOP は先頭のバナーの下に 3 枚、本文の区切りに 2 枚組を 3 か所、下段に横並びで 7 枚。ほかのページにも話題の近いバナーを 2 枚ずつ置いています。
- 提供バナーが AI 生成か、人物が架空かは未確認です。フッターの「AI で生成・架空のモデル」の説明は当サイトが生成した画像だけを対象にし、提供バナーは対象外と明記しています。確認が取れるまで、この文面を広げないでください。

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
- 画像は `src/media/g7/`（`bnr-` 以外は Higgsfield で生成。人物は架空のモデル）。書き出しと台帳の更新は `tools/gen70/` を使います。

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
| ランキング `/ranking/` | 元サイトの人気記事ウィジェットの順位（閲覧数は持っていないので表示しない。取得できなければ「編集部のピックアップ」として新着を表示） |
| はじめての方へ `/guide/`・よくある質問 `/faq/` | このサイトの使い方だけを説明（元サイトに同じ URL のページがあればそちらを優先） |
| ダッシュボード `/my-dashboard/` | 保存記事（フォルダ管理）、閲覧履歴（初期オフ）、表示設定、データの一括削除 |
| 検索 `/search/` | キーワード＋カテゴリ（`?cat=` でカテゴリ内検索） |

## 画像

- ヒーローの夜景（東京・バンコク）は Higgsfield で生成したイメージ画像です。Vercel の画像最適化（WebP / AVIF）で配信し、画面に「イメージ画像（AI生成）」と表示します。読み込めないときや Vercel 以外でビルドしたときは、`src/img/` の SVG イラストを使います。
- `src/img/hero-*.svg` は `node scripts/gen-art.mjs` で描いたオリジナルのイラスト、`src/img/asia-map.svg` は Natural Earth（パブリックドメイン）の地形から作ったアジアの地図です。地図は文化・旅行・安全の記事への入口で、店舗の場所は載せていません。
- エリアカードには、その国・カテゴリの記事のアイキャッチ画像を使います。

保存記事・履歴・設定はブラウザの localStorage にだけ保存し、外部には送信しません。

## 管理ページ `/admin/`（記事の投稿・更新）

WordPress の管理画面を開かなくても、記事・固定ページ・画像をこのサイトの `/admin/` で作成・編集・公開できます。記事の正本は今までどおり本番の WordPress で、管理ページは WordPress の REST API を通して読み書きします。

| できること | 内容 |
| --- | --- |
| 一覧 | 状態（公開中・下書き・予約・レビュー待ち・非公開・ゴミ箱）ごとの件数、タイトル・本文の検索、カテゴリの絞り込み |
| 記事の作成・編集 | 見出し・太字・リスト・引用・リンク・画像のボタン、HTML 直接編集、プレビュー、カテゴリ・タグ・抜粋・URL・公開日時（予約投稿） |
| 画像 | アイキャッチの選択・差し替え、本文の画像をクリックして差し替え・説明文・削除、ドラッグでアップロード（大きな写真はブラウザで自動的に縮小） |
| 公開・下書き | 公開する／下書き保存／公開をやめて下書きへ戻す／ゴミ箱。投稿者の権限の人は「レビュー待ちで送る」になる |
| サイトへの反映 | 公開中の記事を保存すると、Vercel の Deploy Hook で公開サイトの再ビルドが自動で始まる（3〜5 分）。ヘッダーの「サイトに反映」でも手動で始められる |
| 安全のため | 書きかけはブラウザに一時保存、保存せずに離れるときは確認、検索エンジンには載せない |

ログインは WordPress のユーザー名と **アプリケーションパスワード**（WordPress の「ユーザー」→「プロフィール」で発行）です。権限は WordPress のまま使います。認証情報は暗号化した HttpOnly の Cookie にだけ入れ、サーバーには保存しません。

### 使い始めるための設定（最初の 1 回）

1. Vercel の Settings → Git → **Deploy Hooks** で、`main` ブランチのフックを作り、URL をコピーする
2. Vercel の Settings → **Environment Variables** に次を入れて、再デプロイする

| 変数 | 内容 |
| --- | --- |
| `ADMIN_SESSION_SECRET` | ログインの Cookie を暗号化する鍵。32 文字以上のランダムな文字列（例：`openssl rand -base64 32`） |
| `VERCEL_DEPLOY_HOOK_URL` | 1 でコピーした Deploy Hook の URL（無いと自動反映と「サイトに反映」ボタンが出ない） |
| `WP_ORIGIN` | 省略可。既定は `https://globalnightguide.com` |

3. WordPress で使う人ごとにアプリケーションパスワードを発行し、`/admin/` でログインする

アプリケーションパスワードでログインできないときは、セキュリティ系のプラグイン（SiteGuard など）やサーバーの WAF が REST API の認証を止めていないか確かめてください。

### 手元での確認

```
npm run build
npm run admin:dev     # テスト用の WordPress で http://localhost:4321/admin/ を開く（editor / abcd efgh ijkl mnop qrst uvwx）
npm run test:admin    # API と画面のテスト（本番には接続しない）
```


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
tests/               回帰テスト（ビルド検査・Playwright の画面テスト・管理ページ）
src/admin/           管理ページの画面（/admin/）
api/admin.js         管理ページの API（Vercel の関数。中身は lib/admin-api.mjs）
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
