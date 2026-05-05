# Setup Notes

## 目的
KickTalk の技術スタック（Next.js / Supabase / Stripe / LiveKit）で、初期セットアップ時に先回りして対処すべき注意点をまとめる。

後から入れると整合性が崩れやすいものを優先して、Phase 1 の開発環境セットアップ時に固定する。

---

## 1. Supabase Auth と public.users の同期

### 方針
Supabase Auth が管理する `auth.users` と、アプリ側で使う `public.users` は最初から自動同期する。

### 理由
- 後から同期を入れると既存ユーザーとの整合が面倒になる
- `users` テーブルを前提にロール管理・household 紐づけ・teacher_profile 作成が始まるため、最初から一貫している必要がある

### 対応
- `auth.users` 作成時に `public.users` を自動作成する trigger / function を最初に入れる
- 初期 migration に含める

### メモ
- `public.users.id` は `auth.users.id` と一致させる
- profile 作成の責務は `public.users` 側に寄せる

---

## 2. RLS は最初から書く

### 方針
RLS は後付けにせず、テーブル作成と同時に書く。

### 理由
- 後から足すと、動いていた実装が急に壊れやすい
- KickTalk は parent / student / teacher / admin で権限境界が明確なので、最初から守るべき

### 対応
- 各テーブル作成時に `enable RLS` を行う
- 最低限の select / insert / update ポリシーを同時に作る
- `household_members` 判定を使うテーブルは共通ヘルパー関数を早めに作る

### 例
- 自分が属する household のデータだけ見える
- teacher は自分の teacher_profile / sessions のみ見える
- student は決済情報を見えない

---

## 3. 環境変数は最初に揃える

### 方針
4サービス分の環境変数を最初に一元整理し、`.env.local` / `.env.example` / Vercel の3箇所を揃える。

### 理由
- 1つでも欠けると認証・決済・通話のどこかで詰まる
- ローカルでは動くが本番で動かない事故を防ぎたい

### 対象

**Supabase**
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

**Stripe**
```
STRIPE_SECRET_KEY
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
STRIPE_WEBHOOK_SECRET
```

**LiveKit**
```
LIVEKIT_API_KEY
LIVEKIT_API_SECRET
LIVEKIT_WS_URL
```

**Google OAuth（Supabase に設定）**
```
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
```

### 対応
- `.env.example` を最初に用意する
- Vercel に同じキーを登録する
- 命名は途中で変えない

---

## 4. Stripe webhook はローカルでも動かす

### 方針
Stripe webhook は本番だけでなく、ローカル開発でも必ず動かす。

### 理由
以下は webhook 前提で成立するため、ローカルで通せないと検証が不十分になる：
- パック購入の完了処理
- 超過課金の決済確認
- 決済成功 / 失敗後の payment 記録

### 対応
- Stripe CLI を使ってローカルへ転送する
- 開発手順に明記する

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

---

## 5. LiveKit トークン発行は API Route のみ

### 方針
LiveKit の token 発行はサーバー側でのみ行う。クライアントに `LIVEKIT_API_SECRET` を絶対に渡さない。

### 理由
- API secret 漏洩は即アウト
- token 発行時に session / role / participant 情報をサーバーで検証したい
- KickTalk では「誰がどの session に入れるか」の制御が重要

### 対応
- `/api/sessions/[id]/token` のような Route Handler を作る
- session 所属チェック・role チェックをサーバー側で行う
- teacher / student で発行条件を分ける

---

## 6. Next.js は App Router で始める

### 方針
Next.js は App Router 前提で開始する。

### 理由
以下と噛み合いやすい：
- LiveKit の React SDK
- Supabase の SSR helper（`@supabase/ssr`）
- Server Components / Route Handlers による認証・token 発行の責務分離

### 対応
- `app/` ディレクトリ構成で始める
- API は Route Handlers を基本にする
- 認証・token 発行・webhook はサーバー側で責務分離する

---

## 初期セットアップの優先順位

1. Next.js App Router プロジェクト作成
2. 環境変数テンプレート（`.env.example`）作成
3. Supabase 接続
4. `auth.users` → `public.users` 同期 trigger 導入
5. 基本テーブル + RLS 導入
6. Stripe CLI / webhook ローカル接続確認
7. LiveKit token 発行 API Route 作成
