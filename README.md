# Kenterminal (PK · JP · UK)

## セットアップ（日本語）
Node.js 22以上が必要です。
```
npm install
npm run build
npm start        # http://localhost:3000
```
開発時は `npm run dev`、検証は `npm run typecheck && npm run lint && npm test`。

**アプリとして入れる:** Chrome/Edgeはアドレスバーの「インストール」、iPhoneはSafariの共有から「ホーム画面に追加」。
スマホから使うにはHTTPSでの公開が必要です。サーバー停止中は動きません。

**データ:** 起動すると無料の公開ソースから取得し、1時間キャッシュします。アプリを開けば新しい値になります（定期実行は不要、サーバーの起動は必要）。

| 内容 | 取得元 |
|---|---|
| 日英の株価・チャート | Yahoo Finance（非公式API） |
| パキスタンの株価・チャート | Yahoo Finance（.KA）。取れない銘柄はPSX Data Portal |
| パキスタンの企業情報 | `data/psx.csv`（下記） |
| 為替 | fawazahmed0/currency-api（日次） |
| ニュース | TDnet（直近14日の適時開示）、日銀、イングランド銀行 |

日英の時価総額、翻訳、強弱判定、政策金利、決算予定は無料ソースがないため表示しません。TOPIXは未取得になります。
パキスタン中銀（アクセス拒否）、PSXの開示、英国のRNS/FCA開示は未接続です。PSX Data Portalは開発環境から接続できず、確認できていません。
**PSXの企業情報:** 自分で用意したCSV（列：EXCHANGE TICKER, YEAR, MARKETCAP, TOTAL REVENUE, NET INCOME, TOTAL EQUITY, PRICE/BOOK VALUE）を、`data/psx.csv` に置くと、時価総額、売上、純利益、純資産、PBRが出ます。このデータは提供元の利用条件に従い、アプリと一緒に配らないでください。
非公式APIは予告なく止まることがあり、規約上も個人利用の範囲にとどめてください。公開や再配布はできません。
取得に失敗した場合は「古いデータ」か「取得失敗」と表示し、架空の値では埋めません。
オフラインで試すには `.env.local` に `TERMINAL_MOCK=1` を書きます。
銘柄の追加は `src/config/markets.ts` で行います。そこにない銘柄は全て除外されます。

## Setup (English)
Requires Node.js 22+. Run `npm install && npm run build && npm start`, then open http://localhost:3000.
Install it from the browser's "Install app" (desktop) or Safari's "Add to Home Screen" (iPhone; needs HTTPS hosting). It does not work while the server is down.

**Data:** fetched from free public sources on demand and cached for 1 hour: Yahoo Finance (JP/UK, unofficial), PSX Data Portal (PK fallback); PK company data from your own `data/psx.csv` CSV, fawazahmed0/currency-api (FX, daily), news from official sources only (TDnet, BoJ, BoE). SBP, PSX announcements and UK RNS/FCA filings are not connected; PSX portal fallback is unverified (no reply from the development environment).
No market cap, translation, sentiment, policy rates or calendar (no free source); TOPIX is not retrieved.
Personal use only; unofficial APIs can break at any time. Failures show STALE or UNAVAILABLE, never sample numbers.
Set `TERMINAL_MOCK=1` in `.env.local` to run offline on sample data. Add tickers only in `src/config/markets.ts`.

## 上場会社一覧 / Company list

`src/data/companies.json`（会社名とコードのみ）は `python3 scripts/companies.py` で作り直します。パキスタンはPSX公式サイト、日本とイギリスはYahoo Financeから取得しています。上場の変化は自動では反映されません。
Regenerate with `python3 scripts/companies.py`; new listings do not appear until you do.
