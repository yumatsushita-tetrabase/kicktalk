-- ============================================================
-- セッション操作RPC
-- 各関数はアトミックな条件付きUPDATEで状態遷移を保証する。
-- タイムスタンプ・経過秒数はすべてPostgreSQLのnow()を使用。
-- 更新できた場合true、状態不一致・権限なし・二重押下の場合falseを返す。
-- ============================================================

-- ---- start_explanation ----
-- in_room のセッションのみ explanation_started に遷移する。
create or replace function public.start_explanation(p_session_id uuid)
returns boolean
language plpgsql
security invoker
as $$
declare
  v_rows integer;
begin
  update public.sessions
  set
    status                 = 'explanation_started',
    explanation_started_at = now()
  where id          = p_session_id
    and teacher_id  = auth.uid()
    and status      = 'in_room';

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.session_events (session_id, event_type)
    values (p_session_id, 'explanation_started');
  end if;

  return v_rows > 0;
end;
$$;

-- ---- pause_explanation ----
-- explanation_started かつ explanation_started_at IS NOT NULL のみ通す。
-- 経過秒数をPostgreSQL内でアトミックに加算する。
create or replace function public.pause_explanation(p_session_id uuid)
returns boolean
language plpgsql
security invoker
as $$
declare
  v_rows integer;
begin
  update public.sessions
  set
    status                 = 'paused',
    explanation_seconds    = coalesce(explanation_seconds, 0)
                             + extract(epoch from (now() - explanation_started_at))::integer,
    explanation_started_at = null
  where id                      = p_session_id
    and teacher_id              = auth.uid()
    and status                  = 'explanation_started'
    and explanation_started_at is not null;

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.session_events (session_id, event_type)
    values (p_session_id, 'paused');
  end if;

  return v_rows > 0;
end;
$$;

-- ---- resume_explanation ----
-- paused のセッションのみ explanation_started に戻す。
create or replace function public.resume_explanation(p_session_id uuid)
returns boolean
language plpgsql
security invoker
as $$
declare
  v_rows integer;
begin
  update public.sessions
  set
    status                 = 'explanation_started',
    explanation_started_at = now()
  where id         = p_session_id
    and teacher_id = auth.uid()
    and status     = 'paused';

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.session_events (session_id, event_type)
    values (p_session_id, 'resumed');
  end if;

  return v_rows > 0;
end;
$$;

-- ---- end_session ----
-- 終了可能なstatus（in_room / explanation_started / paused）のみ通す。
-- ended 以降は WHERE に引っかからず false を返す（冪等）。
-- explanation_started 中なら経過秒数をアトミックに加算してから終了する。
create or replace function public.end_session(p_session_id uuid)
returns boolean
language plpgsql
security invoker
as $$
declare
  v_rows integer;
begin
  update public.sessions
  set
    status                 = 'ended',
    explanation_seconds    = coalesce(explanation_seconds, 0)
                             + case
                                 when status = 'explanation_started'
                                  and explanation_started_at is not null
                                 then extract(epoch from (now() - explanation_started_at))::integer
                                 else 0
                               end,
    explanation_started_at = null,
    ended_at               = now()
  where id         = p_session_id
    and teacher_id = auth.uid()
    and status     in ('in_room', 'explanation_started', 'paused');

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.session_events (session_id, event_type)
    values (p_session_id, 'ended');
  end if;

  return v_rows > 0;
end;
$$;

-- authenticated ロールにのみ実行を許可する
grant execute on function public.start_explanation(uuid)   to authenticated;
grant execute on function public.pause_explanation(uuid)   to authenticated;
grant execute on function public.resume_explanation(uuid)  to authenticated;
grant execute on function public.end_session(uuid)         to authenticated;
