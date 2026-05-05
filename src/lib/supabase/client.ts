import { createBrowserClient } from "@supabase/ssr";

// クライアントコンポーネント用 Supabase クライアント
// ANON_KEY のみ使用。SERVICE_ROLE_KEY はここには渡さない
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
