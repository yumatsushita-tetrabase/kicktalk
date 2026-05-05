-- ============================================================
-- users の update ポリシーを修正
-- role が null → 値へのセットを許可（オンボーディング用）
-- role が設定済みの場合は変更を禁止
-- ============================================================

drop policy if exists "users: update own" on public.users;

create policy "users: update own" on public.users
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and (
      -- role 未設定の場合は設定を許可
      (select role from public.users where id = auth.uid()) is null
      -- role 設定済みの場合は変更を禁止
      or role = (select role from public.users where id = auth.uid())
    )
  );

-- ============================================================
-- households（テーブルのみ先に作成）
-- ============================================================

create table if not exists public.households (
  id                      uuid primary key default gen_random_uuid(),
  name                    text,
  stripe_customer_id      text,
  pack_minutes_remaining  integer not null default 0,
  created_at              timestamp with time zone default now()
);

alter table public.households enable row level security;

-- ============================================================
-- household_members（households の後に作成）
-- ============================================================

create table if not exists public.household_members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null references public.users(id) on delete cascade,
  role          text not null check (role in ('parent', 'student')),
  created_at    timestamp with time zone default now(),
  unique(household_id, user_id)
);

alter table public.household_members enable row level security;

-- ============================================================
-- RLS ポリシー（両テーブル作成後にまとめて定義）
-- ============================================================

-- households: 自分が属する household のみ参照できる
create policy "households: select own" on public.households
  for select using (
    exists (
      select 1 from public.household_members
      where household_id = households.id
        and user_id = auth.uid()
    )
  );

-- households: 親のみ作成できる
create policy "households: insert as parent" on public.households
  for insert with check (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'parent'
    )
  );

-- households: 親のみ更新できる
create policy "households: update as parent" on public.households
  for update using (
    exists (
      select 1 from public.household_members
      where household_id = households.id
        and user_id = auth.uid()
        and role = 'parent'
    )
  );

-- household_members: 自分が属する household のメンバーのみ参照できる
create policy "household_members: select own" on public.household_members
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.household_members hm
      where hm.household_id = household_members.household_id
        and hm.user_id = auth.uid()
    )
  );

-- household_members: 親のみメンバーを追加できる
create policy "household_members: insert as parent" on public.household_members
  for insert with check (
    exists (
      select 1 from public.household_members
      where household_id = household_members.household_id
        and user_id = auth.uid()
        and role = 'parent'
    )
    or (
      -- 自分自身を parent として追加する場合（household 作成直後）
      user_id = auth.uid()
      and role = 'parent'
    )
  );

-- ============================================================
-- teacher_profiles
-- ============================================================

create table if not exists public.teacher_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references public.users(id) on delete cascade,
  bio           text,
  avatar_url    text,
  rate_per_min  integer not null default 10,
  rate_limit    integer not null default 30,
  is_waiting    boolean not null default false,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at    timestamp with time zone default now()
);

alter table public.teacher_profiles enable row level security;

-- 講師は自分のプロフィールのみ参照・更新できる
create policy "teacher_profiles: select own" on public.teacher_profiles
  for select using (user_id = auth.uid());

create policy "teacher_profiles: update own" on public.teacher_profiles
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    -- status の変更は不可（管理者のみ変更できる）
    and status = (select status from public.teacher_profiles where user_id = auth.uid())
  );

-- 承認済み講師のプロフィールは生徒・親も閲覧できる
create policy "teacher_profiles: select approved" on public.teacher_profiles
  for select using (status = 'approved');

-- 講師は自分のプロフィールを作成できる
create policy "teacher_profiles: insert own" on public.teacher_profiles
  for insert with check (user_id = auth.uid());
