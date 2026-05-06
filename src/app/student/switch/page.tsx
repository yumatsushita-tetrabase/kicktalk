"use client";

import { useActionState } from "react";
import { verifyPinAndSwitch } from "./actions";

const initial = { error: "" };

export default function SwitchToParentPage() {
  const [state, action, pending] = useActionState(verifyPinAndSwitch, initial);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm p-8">
        <h1 className="text-lg font-bold mb-1 text-center">親モードに切り替え</h1>
        <p className="text-sm text-gray-500 mb-6 text-center">
          PINを入力してください
        </p>

        <form action={action} className="space-y-4">
          <input
            type="password"
            name="pin"
            inputMode="numeric"
            maxLength={8}
            required
            placeholder="PIN"
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-center text-xl tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />

          {state?.error && (
            <p className="text-sm text-red-500 text-center">{state.error}</p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full bg-blue-600 text-white font-semibold py-3 rounded-xl disabled:opacity-50"
          >
            切り替える
          </button>
        </form>
      </div>
    </div>
  );
}
