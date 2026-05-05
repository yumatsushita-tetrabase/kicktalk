-- household_members の select ポリシーが自己参照で無限再帰していたため修正
-- 「自分が属する household の全メンバーを見られる」→「自分のレコードのみ見られる」に変更
-- 他メンバーを参照する必要がある操作は admin client 経由で行う

drop policy if exists "household_members: select own" on public.household_members;

create policy "household_members: select own" on public.household_members
  for select using (user_id = auth.uid());
