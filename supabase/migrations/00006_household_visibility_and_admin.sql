-- ============================================================
-- household メンバー間の相互参照を許可
-- 同じ household に属するユーザーはお互いの display_name を見られる
-- ============================================================

create policy "users: select household members" on public.users
  for select using (
    exists (
      select 1
      from public.household_members hm1
      join public.household_members hm2
        on hm1.household_id = hm2.household_id
      where hm1.user_id = auth.uid()
        and hm2.user_id = users.id
    )
  );

-- ============================================================
-- 管理者（admin）は全ユーザー・全セッションを参照可能
-- ============================================================

create policy "users: admin select all" on public.users
  for select using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "users: admin update all" on public.users
  for update using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "households: admin select all" on public.households
  for select using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "household_members: admin select all" on public.household_members
  for select using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "sessions: admin select all" on public.sessions
  for select using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "teacher_profiles: admin select all" on public.teacher_profiles
  for select using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "teacher_profiles: admin update all" on public.teacher_profiles
  for update using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );

-- ============================================================
-- メールアドレスで生徒を検索する RPC（SECURITY DEFINER）
-- 親がメールアドレスを入力して生徒を追加するために使用
-- ============================================================

create or replace function public.find_student_by_email(p_email text)
returns table(id uuid, display_name text)
language plpgsql
security definer set search_path = public
as $$
begin
  return query
  select u.id, u.display_name
  from public.users u
  where u.email = lower(trim(p_email))
    and u.role = 'student';
end;
$$;

grant execute on function public.find_student_by_email(text) to authenticated;
