# ローカル開発セットアップ手順

## 前提
- Node.js 20 以上
- npm
- Stripe CLI（webhook テスト用）

---

## 1. 依存パッケージのインストール

```bash
npm install
```

---

## 2. 環境変数の設定

`.env.example` をコピーして `.env.local` を作成し、各サービスの実値を入力する。

```bash
cp .env.example .env.local
```

入力が必要な値の取得先:
- **Supabase**: ダッシュボード > Project Settings > API
- **Stripe**: ダッシュボード > Developers > API Keys
- **LiveKit**: LiveKit Cloud ダッシュボード > Settings
- **Google OAuth**: Google Cloud Console > OAuth 2.0 クライアント（Supabase Authentication > Providers > Google に入力）

---

## 3. Supabase の初期 migration を実行

Supabase ダッシュボードの SQL Editor で以下を実行する:

```
supabase/migrations/00001_create_users_sync.sql
```

これにより `auth.users` 作成時に自動で `public.users` が作成されるようになる。  
⚠️ この migration を入れずに進めると、ロール管理・household 紐づけが機能しない。

---

## 4. 開発サーバーの起動

```bash
npm run dev
```

`http://localhost:3000` でアクセスできる。

---

## 5. Stripe webhook のローカル転送

別ターミナルで Stripe CLI を起動する:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

起動時に表示される `whsec_...` を `.env.local` の `STRIPE_WEBHOOK_SECRET` に設定する。  
⚠️ この値は Stripe CLI を起動するたびに変わる場合があるため注意。

---

## 6. 動作確認チェックリスト

- [ ] `http://localhost:3000` が表示される
- [ ] Supabase の migration が実行済み
- [ ] Stripe CLI が起動してローカル転送が動作している
- [ ] `.env.local` の全キーに実値が入っている
