import { createClient } from "@supabase/supabase-js";

// サーバーサイド専用の管理クライアント（SERVICE_ROLE_KEY 使用）
// RLS をバイパスするため、Route Handler / Server Action のみで使用すること
// クライアントコンポーネントには絶対に渡さないこと
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
