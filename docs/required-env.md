# 必要な環境変数一覧

## ローカル（.env.local）と Vercel の両方に設定が必要なもの

| 変数名 | 用途 | 取得元 | クライアント公開 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase プロジェクト URL | Supabase > Project Settings > API | ✅ 公開 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase 匿名キー | Supabase > Project Settings > API | ✅ 公開 |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase 管理キー（RLS バイパス） | Supabase > Project Settings > API | ⚠️ サーバーのみ |
| `STRIPE_SECRET_KEY` | Stripe API 秘密キー | Stripe > Developers > API Keys | ⚠️ サーバーのみ |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe 公開キー | Stripe > Developers > API Keys | ✅ 公開 |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook 署名検証 | Stripe > Webhooks（または CLI） | ⚠️ サーバーのみ |
| `LIVEKIT_API_KEY` | LiveKit API キー | LiveKit Cloud > Settings | ⚠️ サーバーのみ |
| `LIVEKIT_API_SECRET` | LiveKit API シークレット | LiveKit Cloud > Settings | ⚠️ サーバーのみ |
| `LIVEKIT_WS_URL` | LiveKit WebSocket URL | LiveKit Cloud > Settings | ✅ 公開（クライアントへ渡す） |

## Supabase ダッシュボードに直接設定するもの（アプリコードでは使わない）

| 設定項目 | 設定場所 | 取得元 |
| --- | --- | --- |
| Google OAuth Client ID | Supabase > Authentication > Providers > Google | Google Cloud Console |
| Google OAuth Client Secret | Supabase > Authentication > Providers > Google | Google Cloud Console |

## 注意事項

- `SUPABASE_SERVICE_ROLE_KEY` は RLS をバイパスするため、サーバーサイドのみで使用する
- `LIVEKIT_API_SECRET` はトークン生成に使用する。クライアントコードに渡さないこと
- `STRIPE_SECRET_KEY` は決済処理に使用する。クライアントコードに渡さないこと
- ローカルの `STRIPE_WEBHOOK_SECRET` は Stripe CLI 起動時に表示される値を使う
- 本番の `STRIPE_WEBHOOK_SECRET` は Stripe ダッシュボード > Webhooks から取得する
