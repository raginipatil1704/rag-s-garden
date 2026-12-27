-- THE GARDEN: run once in Supabase > SQL Editor.

create table if not exists public.flowers (
  id         uuid primary key,
  name       text check (char_length(name) <= 24),
  message    text check (char_length(message) <= 140),
  x          double precision not null check (x between 0 and 4800),
  y          double precision not null check (y between 0 and 3200),
  size       real not null default 1 check (size between 0.4 and 2),
  tilt       real not null default 0 check (tilt between -60 and 60),
  flipped    boolean not null default false,
  created_at timestamptz not null default now()
);

-- Visitors have no login: they may look and plant, but never change or remove.
alter table public.flowers enable row level security;
revoke all on public.flowers from anon, authenticated;
grant select on public.flowers to anon, authenticated;
grant insert (id, name, message, x, y, size, tilt, flipped) on public.flowers to anon, authenticated;

drop policy if exists "anyone can see flowers" on public.flowers;
create policy "anyone can see flowers" on public.flowers for select to anon, authenticated using (true);
drop policy if exists "anyone can plant" on public.flowers;
create policy "anyone can plant" on public.flowers for insert to anon, authenticated with check (true);

-- Drawings: public to view, PNG only, 700 KB at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flowers', 'flowers', true, 716800, array['image/png'])
on conflict (id) do update set public = true, file_size_limit = 716800, allowed_mime_types = array['image/png'];

drop policy if exists "anyone can add a drawing" on storage.objects;
create policy "anyone can add a drawing" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'flowers' and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.png$');

-- Live updates.
do $$ begin
  alter publication supabase_realtime add table public.flowers;
exception when duplicate_object then null; end $$;
