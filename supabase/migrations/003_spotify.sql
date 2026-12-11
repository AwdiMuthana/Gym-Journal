-- Spotify connection per user. Only read or written by the server route
-- handlers in app/api/spotify, never from client components.

create table public.spotify_connections (
  user_id uuid primary key references auth.users on delete cascade,
  spotify_user_id text,
  display_name text,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.spotify_connections enable row level security;
create policy "own spotify" on public.spotify_connections
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
