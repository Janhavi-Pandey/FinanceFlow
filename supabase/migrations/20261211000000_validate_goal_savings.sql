alter table public.goals
  add constraint goals_name_not_blank_check
  check (char_length(btrim(name)) > 0) not valid;

alter table public.goals
  validate constraint goals_name_not_blank_check;

create or replace function public.validate_goal_savings_allocation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_net_balance numeric;
  v_other_savings numeric;
begin
  if tg_op = 'UPDATE' and new.saved_amount <= old.saved_amount then
    return new;
  end if;

  perform 1
  from public.profiles
  where id = new.user_id
  for update;
  if not found then
    raise exception 'Your profile could not be found.';
  end if;

  select coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0)
  into v_net_balance
  from public.transactions as t
  where t.user_id = new.user_id;

  select coalesce(sum(g.saved_amount), 0)
  into v_other_savings
  from public.goals as g
  where g.user_id = new.user_id
    and g.id is distinct from new.id;

  if new.saved_amount > greatest(v_net_balance - v_other_savings, 0) then
    raise exception 'Goal savings exceed your available balance.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_goal_savings_allocation() from public, anon, authenticated;

create trigger validate_goal_savings_allocation
  before insert or update of user_id, saved_amount on public.goals
  for each row execute function public.validate_goal_savings_allocation();
