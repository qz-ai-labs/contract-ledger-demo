# 契約書から契約管理台帳を作るデモ

届いた契約書・覚書の PDF を AI が読んだ記録を再生するデモです。
原本と見比べて契約の終了日・更新条件・通知期限を確認し、契約管理台帳の Excel に反映します。
読み取り結果は事前に記録したものです。画面の操作中に AI が動くことはありません。
契約書・覚書、台帳、会社名、担当者名はすべて架空です。

本番のサイトでは、共通のヘッダー・フッター・案内のキャラクターと一緒に配信しています。
[本番のデモ](https://qz-ai-labs.com/contract-ledger/)

## 使用技術

- Next.js 16 App Router、React 19、TypeScript
- Next.js の静的書き出し
- Excel（.xlsx）の書き出しは、シートの XML を自前の ZIP 処理でまとめます。
- テストは Node.js 標準の node:test を使います。

## 手元での確認

Node.js 24 以上を使い、このフォルダで実行します。

```sh
npm ci
npm test
npm run build
npm run preview
```

ブラウザーで [http://127.0.0.1:3000/contract-ledger/](http://127.0.0.1:3000/contract-ledger/) を開きます。

## フォルダ構成

- `app/` — 説明ページ、操作画面、共通レイアウト
- `lib/` — 期限計算、台帳反映、Excel と ZIP の書き出し
- `src/` — 画面の部品、事前に記録した読み取り結果、反映前の台帳データ
- `public/` — CSS、原本の PDF、反映前の Excel
- `site-assets/` — 本番サイトの共通 CSS・画像の写し。案内のキャラクター・計測などのスクリプトは含みません。
- `test/` — 期限計算、台帳反映、入力資料と出力のテスト
