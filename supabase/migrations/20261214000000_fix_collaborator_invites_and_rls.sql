-- Fix collaborator invite visibility (400 RPC type mismatch) and planner data access for accepted collaborators

-- 1. Fix get_pending_invites_with_details: cast auth.users.email::text & case-insensitive match
drop function if exists public.get_pending_invites_with_details(text);
create or replace function public.get_pending_invites_with_details(p_email text)
returns table (
  id uuid,
  planner_id uuid,
  inviter_id uuid,
  invitee_email text,
  role text,
  status text,
  created_at timestamptz,
  planner_name text,
  inviter_email text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    pi.id,
    pi.planner_id,
    pi.inviter_id,
    pi.invitee_email,
    pi.role,
    pi.status,
    pi.created_at,
    p.name::text as planner_name,
    u.email::text as inviter_email
  from public.planner_invites pi
  left join public.planners p on p.id = pi.planner_id
  left join auth.users u on u.id = pi.inviter_id
  where lower(pi.invitee_email) = lower(p_email)
    and pi.status = 'pending'
  order by pi.created_at desc;
end;
$$;

grant execute on function public.get_pending_invites_with_details(text) to authenticated;

-- 2. RPC to accept an invite atomically and guarantee planner_collaborators row creation
create or replace function public.accept_planner_invite(p_invite_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_invite record;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select email::text into v_email from auth.users where id = v_uid;

  select * into v_invite
  from public.planner_invites
  where id = p_invite_id
    and lower(invitee_email) = lower(v_email);

  if not found then
    raise exception 'Invitation not found for this user';
  end if;

  update public.planner_invites
  set status = 'accepted'
  where id = p_invite_id;

  insert into public.planner_collaborators (planner_id, user_id, role)
  values (v_invite.planner_id, v_uid, coalesce(v_invite.role, 'editor'))
  on conflict (planner_id, user_id) do update set role = excluded.role;

  return v_invite.planner_id;
end;
$$;

grant execute on function public.accept_planner_invite(uuid) to authenticated;

-- 3. Harden trigger so status updates via SQL or client also insert collaborator reliably
create or replace function public.handle_invite_accepted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if new.status = 'accepted' and coalesce(old.status, '') <> 'accepted' then
    v_user_id := auth.uid();
    if v_user_id is null then
      select id into v_user_id
      from auth.users
      where lower(email::text) = lower(new.invitee_email)
      limit 1;
    end if;

    if v_user_id is not null then
      insert into public.planner_collaborators (planner_id, user_id, role)
      values (new.planner_id, v_user_id, coalesce(new.role, 'editor'))
      on conflict (planner_id, user_id) do update set role = excluded.role;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_invite_accepted on public.planner_invites;
create trigger on_invite_accepted
  after update on public.planner_invites
  for each row execute function public.handle_invite_accepted();

-- 4. Backfill any already-accepted invites missing from planner_collaborators
insert into public.planner_collaborators (planner_id, user_id, role)
select
  pi.planner_id,
  u.id,
  max(coalesce(pi.role, 'editor'))
from public.planner_invites pi
join auth.users u on lower(u.email::text) = lower(pi.invitee_email)
where pi.status = 'accepted'
group by pi.planner_id, u.id
on conflict (planner_id, user_id) do update set role = excluded.role;

-- 5. Make planner_invites RLS case-insensitive using auth.jwt() (authenticated role cannot SELECT auth.users)
drop policy if exists "view invites" on public.planner_invites;
create policy "view invites" on public.planner_invites
  for select using (
    inviter_id = auth.uid() or
    lower(invitee_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "manage invites" on public.planner_invites;
create policy "manage invites" on public.planner_invites
  for all using (
    inviter_id = auth.uid() or
    lower(invitee_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  ) with check (
    inviter_id = auth.uid() or
    lower(invitee_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- 6. Fix ALL child table RLS policies using security-definer helpers (fixes ambiguous planner_id & includes loans)
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'accounts','clients','projects','invoices','expense_categories',
    'income_entries','expense_entries','transfers','investments','goals',
    'budgets','notes','doc_folders','documents','payment_proofs','receipts',
    'custom_columns','activity_events','loans'
  ]) loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('drop policy if exists "own rows" on public.%I;', t);
      execute format('drop policy if exists "view rows" on public.%I;', t);
      execute format('drop policy if exists "write rows" on public.%I;', t);

      execute format($p$
        create policy "view rows" on public.%I for select using (
          user_id = auth.uid()
          or public.is_planner_owner(planner_id)
          or public.is_planner_collaborator(planner_id)
        );
      $p$, t);

      execute format($p$
        create policy "write rows" on public.%I for all using (
          user_id = auth.uid()
          or public.is_planner_owner(planner_id)
          or public.is_planner_editor(planner_id)
        ) with check (
          user_id = auth.uid()
          or public.is_planner_owner(planner_id)
          or public.is_planner_editor(planner_id)
        );
      $p$, t);
    end if;
  end loop;
end $$;
