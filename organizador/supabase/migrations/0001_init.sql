-- Organizador: esquema inicial.
-- updated_at: epoch em ms vindo do cliente; serve só para o "último a escrever vence".
-- synced_at: número de uma sequência global atribuído pelo servidor quando a linha é
-- de fato gravada; é o cursor de pull (não depende de relógios dos aparelhos).

create sequence public.sync_seq;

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
  updated_at bigint not null,
  synced_at bigint not null default 0
);

create table public.habits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  position double precision not null default 0,
  deleted boolean not null default false,
  updated_at bigint not null,
  synced_at bigint not null default 0
);

create table public.habit_checks (
  habit_id uuid not null,
  date text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deleted boolean not null default false,
  updated_at bigint not null,
  synced_at bigint not null default 0,
  primary key (habit_id, date)
);

create index items_user_synced on public.items (user_id, synced_at);
create index habits_user_synced on public.habits (user_id, synced_at);
create index habit_checks_user_synced on public.habit_checks (user_id, synced_at);

alter table public.items enable row level security;
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;

create policy items_own on public.items
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habits_own on public.habits
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habit_checks_own on public.habit_checks
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Último a escrever vence: update com updated_at mais antigo OU igual é descartado (retorna
-- OLD, sem novo synced_at), igual ao applyRemote do cliente, que só aceita updated_at maior
-- (estrito). Assim empates mantêm a linha atual nos dois lados. Caso contrário a linha
-- recebe um novo synced_at.
create or replace function public.stamp_row() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return old;
  end if;
  new.synced_at := nextval('public.sync_seq');
  return new;
end;
$$;

create trigger items_stamp before insert or update on public.items
  for each row execute function public.stamp_row();
create trigger habits_stamp before insert or update on public.habits
  for each row execute function public.stamp_row();
create trigger habit_checks_stamp before insert or update on public.habit_checks
  for each row execute function public.stamp_row();

do $$
declare t text;
begin
  foreach t in array array['items', 'habits', 'habit_checks'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
