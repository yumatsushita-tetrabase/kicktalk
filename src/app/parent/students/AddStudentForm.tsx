"use client";

import { useActionState } from "react";
import { addStudent } from "./actions";

const initial = { error: "" };

export function AddStudentForm() {
  const [state, formAction, isPending] = useActionState(addStudent, initial);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <h2 className="text-sm font-bold mb-3 text-gray-700">生徒を追加する</h2>
      <form action={formAction} className="flex gap-2">
        <input
          type="text"
          name="name"
          required
          maxLength={30}
          placeholder="名前（例：太郎）"
          className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={isPending}
          className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl whitespace-nowrap disabled:opacity-50"
        >
          {isPending ? "追加中…" : "追加"}
        </button>
      </form>
      {state.error && (
        <p className="text-xs text-red-500 mt-2">{state.error}</p>
      )}
    </div>
  );
}
