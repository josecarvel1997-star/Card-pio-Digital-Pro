-- Produtos por peso vinculados às pesagens de comandas do mesmo estabelecimento.
alter table public.products
  add column if not exists is_weighted boolean not null default false;

-- Garante que uma pesagem só possa referenciar um produto da mesma unidade.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_id_establishment_unique') then
    alter table public.products
      add constraint products_id_establishment_unique unique (id, establishment_id);
  end if;
end $$;

alter table public.service_tab_entries
  add column if not exists product_id uuid,
  add column if not exists product_name text not null default 'Buffet por quilo';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'service_tab_entries_product_establishment_fk') then
    alter table public.service_tab_entries
      add constraint service_tab_entries_product_establishment_fk
      foreign key (product_id, establishment_id)
      references public.products(id, establishment_id)
      on delete set null (product_id);
  end if;
end $$;

drop function if exists public.record_buffet_weighing(uuid,text,integer,numeric,text);
create function public.record_buffet_weighing(
  p_establishment_id uuid, p_barcode text, p_weight_grams integer,
  p_price_per_kg numeric, p_customer_label text default '',
  p_product_id uuid default null, p_product_name text default 'Buffet por quilo'
)
returns table(tab_id uuid, entry_id uuid, entry_amount numeric, tab_total numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_tab_id uuid;
  v_entry_id uuid;
  v_amount numeric(10,2);
  v_total numeric(10,2);
  v_product_name text;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not public.can_manage_establishment(p_establishment_id) then raise exception 'forbidden'; end if;
  if p_barcode is null or char_length(trim(p_barcode)) not between 1 and 80 then raise exception 'invalid_barcode'; end if;
  if p_weight_grams is null or p_weight_grams not between 1 and 100000 then raise exception 'invalid_weight'; end if;
  if p_price_per_kg is null or p_price_per_kg <= 0 or p_price_per_kg > 999999 then raise exception 'invalid_price'; end if;

  if p_product_id is not null then
    select p.name into v_product_name from public.products p
      where p.id = p_product_id and p.establishment_id = p_establishment_id and p.is_weighted and p.is_available;
    if v_product_name is null then raise exception 'invalid_weighted_product'; end if;
  else
    v_product_name := left(coalesce(nullif(trim(p_product_name), ''), 'Buffet por quilo'), 120);
  end if;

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
  insert into public.service_tab_entries(establishment_id, tab_id, product_id, product_name, weight_grams, price_per_kg, amount)
    values (p_establishment_id, v_tab_id, p_product_id, v_product_name, p_weight_grams, p_price_per_kg, v_amount)
    returning id into v_entry_id;
  update public.service_tabs t set total = t.total + v_amount
    where t.id = v_tab_id and t.establishment_id = p_establishment_id returning t.total into v_total;
  return query select v_tab_id, v_entry_id, v_amount, v_total;
end;
$$;
revoke all on function public.record_buffet_weighing(uuid,text,integer,numeric,text,uuid,text) from public, anon;
grant execute on function public.record_buffet_weighing(uuid,text,integer,numeric,text,uuid,text) to authenticated;
