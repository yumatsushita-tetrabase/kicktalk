-- ============================================================
-- sessions
-- ============================================================

create table if not exists public.sessions (
  id                     uuid primary key default gen_random_uuid(),
  household_id           uuid not null references public.households(id) on delete restrict,
  student_id             uuid not null references public.users(id) on delete restrict,
  teacher_id             uuid not null references public.users(id) on delete restrict,
  status                 text not null default 'in_room'
                           check (status in ('in_room', 'explanation_started', 'paused', 'ended')),
  livekit_room_name      text,
  rate_per_min           integer not null,
  explanation_seconds    integer not null default 0,
  started_at             timestamp with time zone default now(),
  explanation_started_at timestamp with time zone,
  ended_at               timestamp with time zone,
  created_at             timestamp with time zone default now()
);

alter table public.sessions enable row level security;

-- 生徒は自分のセッションを参照できる
create policy "sessions: select as student" on public.sessions
  for select using (student_id = auth.uid());

-- 講師は自分のセッションを参照できる
create policy "sessions: select as teacher" on public.sessions
  for select using (teacher_id = auth.uid());

-- 親は自分の household のセッションを参照できる
create policy "sessions: select as parent" on public.sessions
  for select using (
    exists (
      select 1 from public.household_members
      where household_id = sessions.household_id
        and user_id = auth.uid()
        and role = 'parent'
    )
  );

-- 生徒のみ作成できる（入室アクション）
create policy "sessions: insert as student" on public.sessions
  for insert with check (student_id = auth.uid());

-- 講師または生徒がステータスを更新できる（説明開始・終了など）
create policy "sessions: update as participant" on public.sessions
  for update using (
    student_id = auth.uid() or teacher_id = auth.uid()
  );

-- ============================================================
-- session_events
-- ============================================================

create table if not exists public.session_events (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.sessions(id) on delete cascade,
  event_type   text not null
                 check (event_type in ('entered', 'explanation_started', 'paused', 'resumed', 'ended')),
  occurred_at  timestamp with time zone default now(),
  note         text
);

alter table public.session_events enable row level security;

-- セッション参加者（生徒・講師・親）が参照できる
create policy "session_events: select as participant" on public.session_events
  for select using (
    exists (
      select 1 from public.sessions s
      where s.id = session_events.session_id
        and (
          s.student_id = auth.uid()
          or s.teacher_id = auth.uid()
          or exists (
            select 1 from public.household_members hm
            where hm.household_id = s.household_id
              and hm.user_id = auth.uid()
              and hm.role = 'parent'
          )
        )
    )
  );

-- セッション参加者が記録できる
create policy "session_events: insert as participant" on public.session_events
  for insert with check (
    exists (
      select 1 from public.sessions s
      where s.id = session_events.session_id
        and (s.student_id = auth.uid() or s.teacher_id = auth.uid())
    )
  );
