# AI試着アプリ 👕

AIを使って、自分の写真に服をバーチャル試着できるWebアプリです。

## 必要なもの

- **Node.js**（v18以上）: [https://nodejs.org/](https://nodejs.org/) からインストール
- **Replicate APIキー**: [https://replicate.com/](https://replicate.com/) でアカウント作成後、[APIトークンページ](https://replicate.com/account/api-tokens)から取得

## セットアップ手順

### 1. パッケージをインストール

```bash
npm install
```

### 2. APIキーを設定

プロジェクトのルートに `.env` ファイルを作成し、Replicate APIキーを設定します。

```bash
# .env.example をコピーして .env を作成
cp .env.example .env
```

`.env` ファイルを開いて、APIキーを貼り付けてください：

```
REPLICATE_API_TOKEN=r8_あなたのAPIキーをここに貼り付け
```

### 3. アプリを起動

```bash
npm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開いてください。

## 使い方

1. **「あなたの写真」** をタップして、全身 or 上半身の写真を選択
2. **「着たい服」** をタップして、服の画像を選択（スクリーンショットでもOK）
3. **「試着する！」** ボタンを押すと、AIが試着画像を生成します（30秒〜2分）

## ファイル構成

```
/app
  ├ page.tsx                    # メインページ（トップ画面）
  ├ layout.tsx                  # 共通レイアウト
  ├ globals.css                 # グローバルスタイル
  ├ components/
  │  ├ ImageUpload.tsx          # 画像アップロード部品
  │  └ ResultView.tsx           # 結果表示部品
  └ api/
     └ tryon/
        └ route.ts              # AI試着APIエンドポイント
```

## 技術スタック

- **Next.js** (App Router) - フロントエンド＆バックエンド
- **TailwindCSS** - スタイリング
- **Replicate API** - AI試着処理（IDM-VTONモデル）

## トラブルシューティング

### 「APIキーが設定されていません」と表示される
→ `.env` ファイルが作成されているか、`REPLICATE_API_TOKEN` が正しく設定されているか確認してください。

### 画像生成に時間がかかる
→ Replicate APIは初回実行時にモデルの起動（コールドスタート）が必要なため、最大数分かかることがあります。2回目以降は早くなります。

### エラーが出る
→ ブラウザの開発者ツール（F12）でコンソールを確認し、エラーメッセージを確認してください。
