-- ============================================================
-- student_profiles テーブル
-- 生徒は auth.users を持たず、household に紐づくプロフィールとして管理
-- ============================================================

CREATE TABLE public.student_profiles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name         text NOT NULL,
  created_at   timestamptz DEFAULT now()
);

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

-- 親は自分の household の student_profiles を CRUD できる
CREATE POLICY "student_profiles: parent crud" ON public.student_profiles
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.household_members
      WHERE household_id = student_profiles.household_id
        AND user_id = auth.uid()
        AND role = 'parent'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.household_members
      WHERE household_id = student_profiles.household_id
        AND user_id = auth.uid()
        AND role = 'parent'
    )
  );

-- ============================================================
-- households に PIN hash を追加
-- ============================================================

ALTER TABLE public.households
  ADD COLUMN IF NOT EXISTS parent_pin_hash text;

-- ============================================================
-- sessions.student_id の参照先を student_profiles に変更
-- テストデータのみのため既存レコードをクリア
-- ============================================================

TRUNCATE public.session_events, public.sessions;

ALTER TABLE public.sessions
  DROP CONSTRAINT sessions_student_id_fkey;

ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES public.student_profiles(id) ON DELETE RESTRICT;

-- ============================================================
-- sessions RLS 更新
-- ============================================================

-- 生徒アカウントベースの古いポリシーを削除
DROP POLICY IF EXISTS "sessions: select as student"    ON public.sessions;
DROP POLICY IF EXISTS "sessions: insert as student"   ON public.sessions;
DROP POLICY IF EXISTS "sessions: update as participant" ON public.sessions;

-- 親が student_profile 経由でセッションを作成
CREATE POLICY "sessions: insert as parent" ON public.sessions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.student_profiles sp
      JOIN public.household_members hm ON hm.household_id = sp.household_id
      WHERE sp.id = sessions.student_id
        AND hm.user_id = auth.uid()
        AND hm.role = 'parent'
    )
  );

-- 講師または household の親がセッションを更新（終了・一時停止など）
CREATE POLICY "sessions: update as teacher or parent" ON public.sessions
  FOR UPDATE USING (
    teacher_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      JOIN public.household_members hm ON hm.household_id = sp.household_id
      WHERE sp.id = sessions.student_id
        AND hm.user_id = auth.uid()
        AND hm.role = 'parent'
    )
  );

-- ============================================================
-- session_events RLS 更新
-- ============================================================

DROP POLICY IF EXISTS "session_events: select as participant" ON public.session_events;
DROP POLICY IF EXISTS "session_events: insert as participant" ON public.session_events;

CREATE POLICY "session_events: select as participant" ON public.session_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_events.session_id
        AND (
          s.teacher_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.student_profiles sp
            JOIN public.household_members hm ON hm.household_id = sp.household_id
            WHERE sp.id = s.student_id AND hm.user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "session_events: insert as participant" ON public.session_events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = session_events.session_id
        AND (
          s.teacher_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.student_profiles sp
            JOIN public.household_members hm ON hm.household_id = sp.household_id
            WHERE sp.id = s.student_id AND hm.user_id = auth.uid()
          )
        )
    )
  );

-- ============================================================
-- 既存 RPC の student_id チェック更新
-- 講師RPCはそのまま（teacher_id = auth.uid() チェックのみ）
-- ============================================================
