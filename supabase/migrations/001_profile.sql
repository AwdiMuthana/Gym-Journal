-- Profile: body stats and goal, plus a dated body-weight log.

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text,
  sex text check (sex in ('male','female')),
  birth_year int check (birth_year between 1900 and 2100),
  height_cm numeric(5,1),
  goal text check (goal in ('lose','maintain','gain')),
  goal_weight_lb numeric(6,2),
  pace_pct numeric(4,2),
  activity_level text check (activity_level in ('sedentary','light','moderate','very','extra')),
  experience text check (experience in ('beginner','intermediate','advanced')),
  updated_at timestamptz not null default now()
);

create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  logged_on date not null,
  weight_lb numeric(6,2) not null,
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

alter table public.profiles enable row level security;
alter table public.body_weights enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own weights" on public.body_weights
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
