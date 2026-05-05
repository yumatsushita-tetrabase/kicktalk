export default function TeacherPendingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm p-8 bg-white rounded-xl shadow-sm text-center">
        <div className="text-3xl mb-4">⏳</div>
        <h1 className="text-xl font-bold mb-2">審査中です</h1>
        <p className="text-gray-500 text-sm">
          登録内容を確認しています。
          <br />
          承認され次第、ご連絡いたします。
        </p>
      </div>
    </div>
  );
}
