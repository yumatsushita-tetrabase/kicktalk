import { setupTeacher } from "./actions";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

export default async function OnboardingTeacherPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm p-8 bg-white rounded-xl shadow-sm">
        <h1 className="text-xl font-bold mb-1">講師プロフィールの設定</h1>
        <p className="text-gray-500 text-sm mb-6">
          登録後、運営の審査を経て公開されます
        </p>

        {error === "name_required" && (
          <p className="text-red-500 text-sm mb-4">お名前を入力してください</p>
        )}
        {error === "rate_invalid" && (
          <p className="text-red-500 text-sm mb-4">
            単価は 1〜30 円/分 の範囲で入力してください
          </p>
        )}

        <form action={setupTeacher} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">お名前</label>
            <input
              name="display_name"
              type="text"
              placeholder="鈴木 花子"
              required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">自己紹介</label>
            <textarea
              name="bio"
              rows={3}
              placeholder="得意科目や指導スタイルを教えてください"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">
              希望単価（円/分）
            </label>
            <input
              name="rate_per_min"
              type="number"
              min={1}
              max={30}
              defaultValue={10}
              required
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
            />
            <p className="text-xs text-gray-400 mt-1">上限 30 円/分（審査後に変更可）</p>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-black text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            登録申請する
          </button>
        </form>
      </div>
    </div>
  );
}
