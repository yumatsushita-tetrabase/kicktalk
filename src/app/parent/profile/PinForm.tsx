"use client";

import { useActionState } from "react";
import { setPinAction } from "./actions";

type State = { error?: string; success?: boolean };

const initialState: State = {};

export function PinForm({ hasPin }: { hasPin: boolean }) {
  const [state, formAction, isPending] = useActionState(
    async (_prev: State, fd: FormData): Promise<State> => {
      return await setPinAction(fd);
    },
    initialState
  );

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mt-6">
      <h2 className="text-sm font-bold text-gray-700 mb-1">
        生徒→親 切替 PIN {hasPin ? "（変更）" : "（未設定）"}
      </h2>
      <p className="text-xs text-gray-400 mb-4">
        生徒モードから親モードへ戻るときに使います
      </p>
      <form action={formAction} className="space-y-3">
        <input
          type="password"
          name="pin"
          required
          minLength={4}
          maxLength={20}
          placeholder="新しいPIN（4桁以上）"
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="password"
          name="confirm_pin"
          required
          minLength={4}
          maxLength={20}
          placeholder="PINを再入力"
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {state?.error && (
          <p className="text-xs text-red-500">{state.error}</p>
        )}
        {state?.success && (
          <p className="text-xs text-green-600">PINを設定しました</p>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-blue-600 text-white font-semibold py-3 rounded-xl text-sm disabled:opacity-50"
        >
          {isPending ? "保存中…" : "PINを設定する"}
        </button>
      </form>
    </div>
  );
}
