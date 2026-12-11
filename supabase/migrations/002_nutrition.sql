-- Nutrition: food log entries, plus daily goals that change over time.
-- The goal for a day = the row with the latest effective_from on or before it.

create table public.nutrition_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  eaten_on date not null,
  label text,
  calories int not null check (calories >= 0),
  protein_g numeric(6,1) not null default 0 check (protein_g >= 0),
  created_at timestamptz not null default now()
);
create index on public.nutrition_entries (user_id, eaten_on);

create table public.nutrition_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  effective_from date not null,
  calories int,
  protein_g int,
  source text not null check (source in ('auto','manual')),
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);

alter table public.nutrition_entries enable row level security;
alter table public.nutrition_goals enable row level security;
create policy "own entries" on public.nutrition_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own goals" on public.nutrition_goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
