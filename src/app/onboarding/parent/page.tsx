import { setupParent } from "./actions";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

export default async function OnboardingParentPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm p-8 bg-white rounded-xl shadow-sm">
        <h1 className="text-xl font-bold mb-1">保護者情報の設定</h1>
        <p className="text-gray-500 text-sm mb-6">
          お名前を入力してください
        </p>

        {error === "name_required" && (
          <p className="text-red-500 text-sm mb-4">お名前を入力してください</p>
        )}
        {error === "household_failed" && (
          <p className="text-red-500 text-sm mb-4">
            設定に失敗しました。もう一度お試しください
          </p>
        )}

        <form action={setupParent} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">お名前</label>
            <input
              name="display_name"
              type="text"
              placeholder="山田 太郎"
              required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-black text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            はじめる
          </button>
        </form>
      </div>
    </div>
  );
}
