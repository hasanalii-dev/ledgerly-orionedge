-- Lumen AI Chat History & Named Sessions
create table if not exists public.lumen_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  planner_id uuid references public.planners(id) on delete cascade,
  title text not null default 'New Chat',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lumen_chats_user_planner_idx
  on public.lumen_chats (user_id, planner_id, updated_at desc);

alter table public.lumen_chats enable row level security;

drop policy if exists "Users can view own lumen chats" on public.lumen_chats;
create policy "Users can view own lumen chats"
  on public.lumen_chats for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own lumen chats" on public.lumen_chats;
create policy "Users can insert own lumen chats"
  on public.lumen_chats for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own lumen chats" on public.lumen_chats;
create policy "Users can update own lumen chats"
  on public.lumen_chats for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own lumen chats" on public.lumen_chats;
create policy "Users can delete own lumen chats"
  on public.lumen_chats for delete
  using (auth.uid() = user_id);
