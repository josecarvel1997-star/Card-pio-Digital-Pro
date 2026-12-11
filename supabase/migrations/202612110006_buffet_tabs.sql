-- Primeira etapa do fluxo de buffet por peso: comanda identificada por código
-- e lançamento de pesagens. A leitura automática da balança depende do modelo.
alter table public.establishments
  add column if not exists buffet_price_per_kg numeric(10,2)
  check (buffet_price_per_kg is null or buffet_price_per_kg > 0);

create table if not exists public.service_tabs (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  barcode text not null check (char_length(barcode) between 1 and 80),
  customer_label text not null default '' check (char_length(customer_label) <= 100),
  status text not null default 'open' check (status in ('open','closed')),
  total numeric(10,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (id, establishment_id)
);
create unique index if not exists service_tabs_one_open_barcode
  on public.service_tabs(establishment_id, barcode) where status = 'open';
create index if not exists service_tabs_recent_idx
  on public.service_tabs(establishment_id, status, created_at desc);

create table if not exists public.service_tab_entries (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  tab_id uuid not null,
  weight_grams integer not null check (weight_grams between 1 and 100000),
  price_per_kg numeric(10,2) not null check (price_per_kg > 0),
  amount numeric(10,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (tab_id, establishment_id) references public.service_tabs(id, establishment_id) on delete cascade
);
create index if not exists service_tab_entries_tab_idx
  on public.service_tab_entries(establishment_id, tab_id, created_at);

alter table public.service_tabs enable row level security;
alter table public.service_tab_entries enable row level security;
create policy "members read service tabs" on public.service_tabs
  for select to authenticated using (public.is_establishment_member(establishment_id));
create policy "members read service tab entries" on public.service_tab_entries
  for select to authenticated using (public.is_establishment_member(establishment_id));
grant select on public.service_tabs, public.service_tab_entries to authenticated;
grant select, update on public.establishments to authenticated;

create or replace function public.record_buffet_weighing(
  p_establishment_id uuid, p_barcode text, p_weight_grams integer,
  p_price_per_kg numeric, p_customer_label text default ''
)
returns table(tab_id uuid, entry_id uuid, entry_amount numeric, tab_total numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_tab_id uuid;
  v_entry_id uuid;
  v_amount numeric(10,2);
  v_total numeric(10,2);
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not public.can_manage_establishment(p_establishment_id) then raise exception 'forbidden'; end if;
  if p_barcode is null or char_length(trim(p_barcode)) not between 1 and 80 then raise exception 'invalid_barcode'; end if;
  if p_weight_grams is null or p_weight_grams not between 1 and 100000 then raise exception 'invalid_weight'; end if;
  if p_price_per_kg is null or p_price_per_kg <= 0 or p_price_per_kg > 999999 then raise exception 'invalid_price'; end if;
  v_amount := round((p_weight_grams::numeric / 1000) * p_price_per_kg, 2);
  if v_amount <= 0 then raise exception 'amount_too_small'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_establishment_id::text || ':' || trim(p_barcode), 0));
  select t.id into v_tab_id from public.service_tabs t
    where t.establishment_id = p_establishment_id and t.barcode = trim(p_barcode) and t.status = 'open'
    for update;
  if v_tab_id is null then
    insert into public.service_tabs(establishment_id, barcode, customer_label)
      values (p_establishment_id, trim(p_barcode), left(coalesce(trim(p_customer_label), ''), 100))
      returning id into v_tab_id;
  elsif coalesce(trim(p_customer_label), '') <> '' then
    update public.service_tabs t set customer_label = left(trim(p_customer_label), 100)
      where t.id = v_tab_id and t.establishment_id = p_establishment_id;
  end if;
  insert into public.service_tab_entries(establishment_id, tab_id, weight_grams, price_per_kg, amount)
    values (p_establishment_id, v_tab_id, p_weight_grams, p_price_per_kg, v_amount)
    returning id into v_entry_id;
  update public.service_tabs t set total = t.total + v_amount
    where t.id = v_tab_id and t.establishment_id = p_establishment_id returning t.total into v_total;
  return query select v_tab_id, v_entry_id, v_amount, v_total;
end;
$$;
revoke all on function public.record_buffet_weighing(uuid,text,integer,numeric,text) from public, anon;
grant execute on function public.record_buffet_weighing(uuid,text,integer,numeric,text) to authenticated;

create or replace function public.close_service_tab(p_establishment_id uuid, p_tab_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not public.can_manage_establishment(p_establishment_id) then raise exception 'forbidden'; end if;
  update public.service_tabs set status = 'closed', closed_at = now()
    where id = p_tab_id and establishment_id = p_establishment_id and status = 'open';
  if not found then raise exception 'tab_not_found'; end if;
end;
$$;
revoke all on function public.close_service_tab(uuid,uuid) from public, anon;
grant execute on function public.close_service_tab(uuid,uuid) to authenticated;
