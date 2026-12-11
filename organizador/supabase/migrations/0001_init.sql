-- Organizador: esquema inicial. updated_at é epoch em ms (bigint) para o
-- "último a escrever vence" comparar os mesmos números no cliente e no servidor.

create table public.items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('appointment', 'task')),
  title text not null,
  date text,
  time text,
  position double precision not null default 0,
  done boolean not null default false,
  deleted boolean not null default false,
  updated_at bigint not null
);

create table public.habits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  position double precision not null default 0,
  deleted boolean not null default false,
  updated_at bigint not null
);

create table public.habit_checks (
  habit_id uuid not null,
  date text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (habit_id, date)
);

create index items_user_updated on public.items (user_id, updated_at);
create index habits_user_updated on public.habits (user_id, updated_at);
create index habit_checks_user_updated on public.habit_checks (user_id, updated_at);

alter table public.items enable row level security;
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;

create policy items_own on public.items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy habits_own on public.habits
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy habit_checks_own on public.habit_checks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Último a escrever vence: um upsert com updated_at mais antigo não sobrescreve.
create or replace function public.keep_newer() returns trigger
language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end;
$$;

create trigger items_keep_newer before update on public.items
  for each row execute function public.keep_newer();
create trigger habits_keep_newer before update on public.habits
  for each row execute function public.keep_newer();
create trigger habit_checks_keep_newer before update on public.habit_checks
  for each row execute function public.keep_newer();

alter publication supabase_realtime add table public.items, public.habits, public.habit_checks;
