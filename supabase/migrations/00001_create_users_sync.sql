-- ============================================================
-- auth.users -> public.users 自動同期
-- ============================================================
-- Supabase Auth が auth.users にユーザーを作成した直後に
-- public.users を自動作成するトリガー。
-- role は後でアプリ側から設定する（初期値は null）。
-- ============================================================

create table if not exists public.users (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text unique not null,
  role         text check (role in ('parent', 'student', 'teacher', 'admin')),
  display_name text,
  created_at   timestamp with time zone default now()
);

-- RLS を有効化
alter table public.users enable row level security;

-- 自分自身のレコードのみ参照・更新できる
create policy "users: select own" on public.users
  for select using (auth.uid() = id);

-- role の自己昇格を防ぐ: 自分のレコードは更新できるが role カラムは変更不可
create policy "users: update own" on public.users
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.users where id = auth.uid())
  );

-- ============================================================
-- auth.users 作成時に public.users を自動作成する function / trigger
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
