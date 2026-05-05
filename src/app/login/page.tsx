import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRedirectPathForUser } from "@/lib/auth/helpers";
import { signInWithGoogle, signInWithEmail, signUpWithEmail } from "./actions";

type Props = {
  searchParams: Promise<{ error?: string; message?: string; mode?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { error, message, mode } = await searchParams;

  // ログイン済みの場合はリダイレクト
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    redirect(await getRedirectPathForUser(user.id));
  }

  const isSignUp = mode === "signup";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm p-8 bg-white rounded-xl shadow-sm">
        <h1 className="text-2xl font-bold text-center mb-2">KickTalk</h1>
        <p className="text-center text-gray-500 text-sm mb-8">聞く、解く、話す</p>

        {error === "credentials" && (
          <p className="text-red-500 text-sm text-center mb-4">
            メールアドレスまたはパスワードが違います
          </p>
        )}
        {error === "oauth" && (
          <p className="text-red-500 text-sm text-center mb-4">
            Google ログインに失敗しました
          </p>
        )}
        {message === "check_email" && (
          <p className="text-blue-500 text-sm text-center mb-4">
            確認メールを送信しました
          </p>
        )}

        {/* Google OAuth */}
        <form action={signInWithGoogle}>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Google でログイン
          </button>
        </form>

        <div className="flex items-center my-5">
          <div className="flex-1 border-t border-gray-200" />
          <span className="px-3 text-gray-400 text-xs">または</span>
          <div className="flex-1 border-t border-gray-200" />
        </div>

        {/* メール認証 */}
        <form action={isSignUp ? signUpWithEmail : signInWithEmail} className="space-y-3">
          <input
            name="email"
            type="email"
            placeholder="メールアドレス"
            required
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
          <input
            name="password"
            type="password"
            placeholder="パスワード"
            required
            minLength={6}
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-black text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            {isSignUp ? "新規登録" : "ログイン"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          {isSignUp ? (
            <>
              アカウントをお持ちの方は{" "}
              <a href="/login" className="underline">
                ログイン
              </a>
            </>
          ) : (
            <>
              アカウントをお持ちでない方は{" "}
              <a href="/login?mode=signup" className="underline">
                新規登録
              </a>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
