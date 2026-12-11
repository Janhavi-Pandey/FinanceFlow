create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  contribution_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index goal_contributions_user_date_idx
  on public.goal_contributions (user_id, contribution_date desc);

alter table public.goal_contributions enable row level security;

create policy "Users can read their own goal contributions"
  on public.goal_contributions for select to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.goal_contributions to authenticated;

create or replace function public.contribute_to_goal(p_goal_id uuid, p_amount numeric, p_contribution_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal public.goals%rowtype;
  v_contribution public.goal_contributions%rowtype;
  v_net_balance numeric;
  v_allocated_savings numeric;
  v_available_balance numeric;
begin
  if v_user_id is null then
    raise exception 'You must be signed in to contribute to a savings goal.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter a contribution amount greater than zero.';
  end if;
  if p_contribution_date is null then
    raise exception 'A contribution date is required.';
  end if;

  perform 1 from public.profiles where id = v_user_id for update;
  if not found then
    raise exception 'Your profile could not be found.';
  end if;

  select * into v_goal
  from public.goals
  where id = p_goal_id and user_id = v_user_id
  for update;
  if not found then
    raise exception 'This savings goal could not be found.';
  end if;
  if p_amount > v_goal.target_amount - v_goal.saved_amount then
    raise exception 'The contribution exceeds the remaining amount for this goal.';
  end if;

  select coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0)
  into v_net_balance
  from public.transactions as t
  where t.user_id = v_user_id;

  select coalesce(sum(g.saved_amount), 0)
  into v_allocated_savings
  from public.goals as g
  where g.user_id = v_user_id;

  v_available_balance := v_net_balance - v_allocated_savings;
  if p_amount > v_available_balance then
    raise exception 'The contribution exceeds your available balance.';
  end if;

  update public.goals as g
  set saved_amount = g.saved_amount + p_amount
  where g.id = v_goal.id and g.user_id = v_user_id
  returning g.* into v_goal;

  insert into public.goal_contributions (user_id, goal_id, amount, contribution_date)
  values (v_user_id, v_goal.id, p_amount, p_contribution_date)
  returning * into v_contribution;

  return jsonb_build_object(
    'goal', to_jsonb(v_goal),
    'contribution', to_jsonb(v_contribution)
  );
end;
$$;

revoke all on function public.contribute_to_goal(uuid, numeric, date) from public, anon, authenticated;
grant execute on function public.contribute_to_goal(uuid, numeric, date) to authenticated;
