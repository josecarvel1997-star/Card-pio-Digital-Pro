-- Account-level entitlements, preserving the existing per-establishment contracts.
-- Existing owners are grandfathered at their current unit count and keep the
-- individual plan/status/price rows already in establishment_plans.
create table if not exists public.account_plan_entitlements (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('cardapio','operacao','gestao','rede')),
  status text not null default 'pending' check (status in ('active','pending','suspended')),
  billing_period text not null check (billing_period in ('once','monthly')),
  price numeric(10,2),
  unit_limit integer not null check (unit_limit >= 1),
  activated_at timestamptz,
  current_period_end timestamptz,
  grace_until timestamptz,
  cancel_at_period_end boolean not null default false,
  has_cardapio boolean not null default false,
  cardapio_establishment_id uuid references public.establishments(id) on delete set null,
  grandfathered boolean not null default false,
  activation_source text not null default 'mercadopago' check (activation_source in ('mercadopago','legacy')),
  pending_plan_code text check (pending_plan_code in ('cardapio','operacao','gestao','rede')),
  pending_establishment_id uuid references public.establishments(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_plan_period_matches_plan check (
    (plan_code = 'cardapio' and billing_period = 'once') or
    (plan_code <> 'cardapio' and billing_period = 'monthly')
  ),
  constraint account_plan_unit_limit_matches_plan check (
    grandfathered or (plan_code = 'rede' and unit_limit = 3) or
    (plan_code <> 'rede' and unit_limit = 1)
  )
);

create table if not exists public.account_plan_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete restrict,
  establishment_id uuid references public.establishments(id) on delete set null,
  action text not null,
  old_plan_code text,
  new_plan_code text,
  source text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.billing_records add column if not exists current_period_end timestamptz;

-- The database catalog is authoritative for price, unit limits, entitlements,
-- feature rollout, and whether a plan may currently be purchased.
create table if not exists public.plan_catalog (
  plan_code text primary key check (plan_code in ('cardapio','operacao','gestao','rede')),
  display_name text not null,
  price numeric(10,2) not null check (price >= 0),
  billing_period text not null check (billing_period in ('once','monthly')),
  unit_limit integer not null check (unit_limit > 0),
  available_for_sale boolean not null default false,
  sort_order smallint not null,
  updated_at timestamptz not null default now(),
  constraint plan_catalog_period_matches_code check (
    (plan_code='cardapio' and billing_period='once') or (plan_code<>'cardapio' and billing_period='monthly')
  )
);
insert into public.plan_catalog(plan_code,display_name,price,billing_period,unit_limit,available_for_sale,sort_order) values
  ('cardapio','Cardápio',69.90,'once',1,true,1),
  ('operacao','Operação',89.90,'monthly',1,false,2),
  ('gestao','Gestão',149.90,'monthly',1,false,3),
  ('rede','Rede',249.90,'monthly',3,false,4)
on conflict(plan_code) do update set display_name=excluded.display_name,price=excluded.price,billing_period=excluded.billing_period,unit_limit=excluded.unit_limit,updated_at=now();

create table if not exists public.plan_features (
  feature_code text primary key,
  label text not null,
  available boolean not null default false
);
create table if not exists public.plan_feature_entitlements (
  plan_code text not null references public.plan_catalog(plan_code) on delete cascade,
  feature_code text not null references public.plan_features(feature_code) on delete cascade,
  primary key(plan_code,feature_code)
);
insert into public.plan_features(feature_code,label,available) values
 ('catalog','Produtos, categorias, fotos, preços e link do cardápio',true),
 ('buffet','Pesagem e comandas com balança e leitor',true),
 ('orders','Pedidos',false),('pos','PDV',false),('tables','Mesas',false),('kitchen','Cozinha',false),('delivery','Delivery',false),
 ('inventory','Estoque',false),('customers','Clientes',false),('suppliers','Fornecedores',false),('finance','Financeiro',false),('reports','Relatórios',false),('network_view','Visão conjunta das unidades',false)
on conflict(feature_code) do update set label=excluded.label,available=excluded.available;
insert into public.plan_feature_entitlements(plan_code,feature_code)
select p.plan_code,f.feature_code from public.plan_catalog p cross join public.plan_features f
where (p.plan_code='cardapio' and f.feature_code in ('catalog','buffet'))
   or (p.plan_code='operacao' and f.feature_code in ('catalog','buffet','orders','pos','tables','kitchen','delivery'))
   or (p.plan_code='gestao' and f.feature_code in ('catalog','buffet','orders','pos','tables','kitchen','delivery','inventory','customers','suppliers','finance','reports'))
   or (p.plan_code='rede' and f.feature_code in ('catalog','buffet','orders','pos','tables','kitchen','delivery','inventory','customers','suppliers','finance','reports','network_view'))
on conflict do nothing;
alter table public.plan_catalog enable row level security;
alter table public.plan_features enable row level security;
alter table public.plan_feature_entitlements enable row level security;
create policy "public reads plan catalog" on public.plan_catalog for select to anon,authenticated using(true);
create policy "public reads plan features" on public.plan_features for select to anon,authenticated using(true);
create policy "public reads plan entitlements" on public.plan_feature_entitlements for select to anon,authenticated using(true);
grant select on public.plan_catalog,public.plan_features,public.plan_feature_entitlements to anon,authenticated;
revoke all on public.plan_catalog,public.plan_features,public.plan_feature_entitlements from public;
revoke insert,update,delete on public.plan_catalog,public.plan_features,public.plan_feature_entitlements from anon,authenticated,service_role;

alter table public.account_plan_entitlements enable row level security;
alter table public.account_plan_audit enable row level security;
revoke all on public.account_plan_entitlements, public.account_plan_audit from public, anon, authenticated;
grant select, insert, update on public.account_plan_entitlements to service_role;
grant select, insert on public.account_plan_audit to service_role;

-- Preserve every current customer's access and current unit count. This does
-- not infer that any historical row was paid and does not change its price.
insert into public.account_plan_entitlements(owner_id, plan_code, status, billing_period, price, unit_limit, activated_at, grandfathered, activation_source)
select owners.user_id,
       coalesce((select ep.plan_code from public.establishment_members em2
         join public.establishment_plans ep on ep.establishment_id = em2.establishment_id
         where em2.user_id = owners.user_id and em2.role = 'owner' and ep.status = 'active'
         order by case ep.plan_code when 'rede' then 4 when 'gestao' then 3 when 'operacao' then 2 else 1 end desc
         limit 1), 'cardapio'),
       'active',
       coalesce((select ep.billing_period from public.establishment_members em2
         join public.establishment_plans ep on ep.establishment_id = em2.establishment_id
         where em2.user_id = owners.user_id and em2.role = 'owner' and ep.status = 'active'
         order by case ep.plan_code when 'rede' then 4 when 'gestao' then 3 when 'operacao' then 2 else 1 end desc
         limit 1), 'once'),
       null,
       case when bool_or(ep.plan_code='rede' and ep.status='active') then 3 else greatest(count(*)::integer, 1) end,
       min(e.created_at), true, 'legacy'
from public.establishment_members owners
join public.establishments e on e.id = owners.establishment_id
left join public.establishment_plans ep on ep.establishment_id = owners.establishment_id
where owners.role = 'owner'
group by owners.user_id
on conflict (owner_id) do nothing;

create or replace function public.can_use_establishment_feature(p_establishment_id uuid, p_feature text)
returns table(allowed boolean, required_plan text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_account public.account_plan_entitlements%rowtype;
  v_unit public.establishment_plans%rowtype;
  v_required text;
  v_required_rank integer;
  v_plan_rank integer;
  v_feature_available boolean;
begin
  select f.available into v_feature_available from public.plan_features f where f.feature_code=p_feature;
  select pc.plan_code,pc.sort_order into v_required,v_required_rank
    from public.plan_feature_entitlements e join public.plan_catalog pc on pc.plan_code=e.plan_code
    where e.feature_code=p_feature order by pc.sort_order limit 1;
  if v_required is null then return query select false, 'cardapio'::text; return; end if;
  if v_feature_available is distinct from true then return query select false,v_required; return; end if;
  if auth.uid() is not null and not public.is_establishment_member(p_establishment_id) then
    return query select false, v_required; return;
  end if;
  select m.user_id into v_owner from public.establishment_members m
    where m.establishment_id = p_establishment_id and m.role = 'owner' order by m.created_at limit 1;
  if v_owner is null then return query select false, v_required; return; end if;
  select * into v_account from public.account_plan_entitlements a where a.owner_id = v_owner;
  if v_account.owner_id is not null and not v_account.grandfathered then
    select * into v_unit from public.establishment_plans ep where ep.establishment_id = p_establishment_id;
    if v_unit.status is distinct from 'active' then return query select false, v_required; return; end if;
    select pc.sort_order into v_plan_rank from public.plan_catalog pc where pc.plan_code=v_account.plan_code;
    if v_account.status = 'active'
      and (v_account.current_period_end is null or v_account.current_period_end > now())
      and v_plan_rank >= v_required_rank then
      return query select true, v_required; return;
    end if;
    if v_account.grace_until is not null and v_account.grace_until > now()
      and v_plan_rank >= v_required_rank then
      return query select true, v_required; return;
    end if;
    if v_account.has_cardapio and v_account.cardapio_establishment_id = p_establishment_id
      and p_feature in ('catalog','buffet') then
      return query select true, 'cardapio'::text; return;
    end if;
    return query select false, v_required; return;
  end if;
  -- Legacy plans remain scoped to the establishment exactly as before.
  select * into v_unit from public.establishment_plans ep where ep.establishment_id = p_establishment_id;
  if v_unit.plan_code is null then return query select false, v_required; return; end if;
  select pc.sort_order into v_plan_rank from public.plan_catalog pc where pc.plan_code=v_unit.plan_code;
  if v_account.owner_id is not null and v_account.grandfathered then
    if v_unit.status='active' and v_plan_rank >= v_required_rank
      and (v_account.current_period_end is null or v_account.current_period_end > now()) then
      return query select true, v_required; return;
    end if;
    if v_account.grace_until is not null and v_account.grace_until > now() and v_plan_rank >= v_required_rank then
      return query select true, v_required; return;
    end if;
    if v_account.has_cardapio and v_account.cardapio_establishment_id = p_establishment_id
      and p_feature in ('catalog','buffet') then
      return query select true, 'cardapio'::text; return;
    end if;
    if v_unit.plan_code='cardapio' and v_unit.status='active' and p_feature in ('catalog','buffet') then
      return query select true, 'cardapio'::text; return;
    end if;
    return query select false, v_required; return;
  end if;
  return query select (v_plan_rank >= v_required_rank and v_unit.status = 'active'), v_required;
end;
$$;
revoke all on function public.can_use_establishment_feature(uuid,text) from public, anon;
grant execute on function public.can_use_establishment_feature(uuid,text) to authenticated, service_role;

-- Restrict writes through PostgREST/RLS too; action and API checks alone are
-- not sufficient because a signed-in member can call Supabase directly.
drop policy if exists "members manage categories" on public.categories;
create policy "members manage categories" on public.categories for all to authenticated
  using (public.can_manage_establishment(establishment_id) and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c))
  with check (public.can_manage_establishment(establishment_id) and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c));
drop policy if exists "members read own categories" on public.categories;
create policy "members read own categories" on public.categories for select to authenticated
  using (public.is_establishment_member(establishment_id));
drop policy if exists "members manage products" on public.products;
create policy "members manage products" on public.products for all to authenticated
  using (public.can_manage_establishment(establishment_id) and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c))
  with check (public.can_manage_establishment(establishment_id) and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c));
drop policy if exists "members read own products" on public.products;
create policy "members read own products" on public.products for select to authenticated
  using (public.is_establishment_member(establishment_id));
drop policy if exists "members upload images under their establishment" on storage.objects;
create policy "members upload images under their establishment" on storage.objects for insert to authenticated with check (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  and (select c.allowed from public.can_use_establishment_feature(((storage.foldername(name))[1])::uuid,'catalog') c)
);
drop policy if exists "members update images under their establishment" on storage.objects;
create policy "members update images under their establishment" on storage.objects for update to authenticated
using (bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  and (select c.allowed from public.can_use_establishment_feature(((storage.foldername(name))[1])::uuid,'catalog') c))
with check (bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  and (select c.allowed from public.can_use_establishment_feature(((storage.foldername(name))[1])::uuid,'catalog') c));
drop policy if exists "members delete images under their establishment" on storage.objects;
create policy "members delete images under their establishment" on storage.objects for delete to authenticated using (
  bucket_id='product-images' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  and public.can_manage_establishment(((storage.foldername(name))[1])::uuid)
  and (select c.allowed from public.can_use_establishment_feature(((storage.foldername(name))[1])::uuid,'catalog') c)
);
drop policy if exists "members read service tabs" on public.service_tabs;
create policy "members read service tabs" on public.service_tabs for select to authenticated
  using (public.is_establishment_member(establishment_id));
drop policy if exists "members read service tab entries" on public.service_tab_entries;
create policy "members read service tab entries" on public.service_tab_entries for select to authenticated
  using (public.is_establishment_member(establishment_id));

drop policy if exists "public reads active establishment by slug" on public.establishments;
create policy "public reads active establishment by slug" on public.establishments for select to anon, authenticated
  using (is_active and (select c.allowed from public.can_use_establishment_feature(id,'catalog') c));
drop policy if exists "public reads active categories" on public.categories;
create policy "public reads active categories" on public.categories for select to anon, authenticated
  using (is_active and exists(select 1 from public.establishments e where e.id=establishment_id and e.is_active)
    and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c));
drop policy if exists "public reads available products" on public.products;
create policy "public reads available products" on public.products for select to anon, authenticated
  using (is_available and exists(select 1 from public.establishments e where e.id=establishment_id and e.is_active)
    and (select c.allowed from public.can_use_establishment_feature(establishment_id,'catalog') c));

-- Unit creation is serialized and limited in the database. Existing owners
-- keep every unit they already have; creating additional units requires Rede.
drop function if exists public.create_establishment(text,text,text,text,text,text);
create function public.create_establishment(p_name text,p_slug text,p_kind text,p_phone text,p_description text,p_plan_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := (select auth.uid());
  v_existing integer;
  v_account public.account_plan_entitlements%rowtype;
  v_plan_config public.plan_catalog%rowtype;
  v_plan text;
  v_status text := 'pending';
  v_price numeric(10,2);
  v_id uuid;
begin
  if v_owner is null then raise exception 'authentication_required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text, 0));
  if char_length(trim(p_name)) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) not between 3 and 50 then raise exception 'invalid_slug'; end if;
  if p_plan_code not in ('cardapio','operacao','gestao','rede') then raise exception 'invalid_plan'; end if;
  if exists(select 1 from public.establishment_members m where m.user_id=v_owner and m.role <> 'owner')
    and not exists(select 1 from public.establishment_members m where m.user_id=v_owner and m.role='owner') then
    raise exception 'establishment_owner_required';
  end if;
  select count(*)::integer into v_existing from public.establishment_members m where m.user_id=v_owner and m.role='owner';
  select * into v_account from public.account_plan_entitlements a where a.owner_id=v_owner for update;
  if v_account.owner_id is not null and v_account.billing_period='monthly'
    and v_account.current_period_end is not null and v_account.current_period_end <= now() then
    raise exception 'account_plan_period_ended';
  end if;
  if v_account.owner_id is not null and v_account.cancel_at_period_end then raise exception 'account_plan_cancel_scheduled'; end if;
  select * into v_plan_config from public.plan_catalog pc where pc.plan_code=p_plan_code;
  if v_plan_config.plan_code is null then raise exception 'invalid_plan'; end if;
  if not v_plan_config.available_for_sale and not (v_account.plan_code='rede' and v_account.status='active') then
    raise exception 'plan_not_available';
  end if;

  if v_existing = 0 then
    if p_plan_code <> 'cardapio' then raise exception 'initial_plan_must_be_cardapio'; end if;
    v_plan := 'cardapio'; v_price := v_plan_config.price;
  else
    if not found or v_account.owner_id is null then raise exception 'account_plan_not_initialized'; end if;
    if v_account.grandfathered then
      if v_account.plan_code='rede' and v_account.status='active' and v_existing < v_account.unit_limit then
        if p_plan_code <> 'rede' then raise exception 'account_plan_required'; end if;
        v_plan := 'rede'; v_price := 0; v_status := 'active';
      else
      if p_plan_code <> 'rede' then raise exception 'account_unit_limit_reached'; end if;
      if v_existing >= v_plan_config.unit_limit then raise exception 'account_unit_limit_reached'; end if;
      v_plan := 'rede'; v_price := v_plan_config.price;
      update public.account_plan_entitlements set pending_plan_code='rede',updated_at=now() where owner_id=v_owner;
      end if;
    elsif v_account.status='active' and v_account.plan_code='rede' then
      if p_plan_code <> 'rede' then raise exception 'account_plan_required'; end if;
      if v_existing >= v_plan_config.unit_limit then raise exception 'account_unit_limit_reached'; end if;
      v_plan := 'rede'; v_price := 0; v_status := 'active';
    elsif v_account.status='active' and p_plan_code='rede' and v_existing < 3 then
      v_plan := 'rede'; v_price := v_plan_config.price;
      update public.account_plan_entitlements set pending_plan_code='rede',pending_establishment_id=null,updated_at=now() where owner_id=v_owner;
    else
      raise exception 'account_unit_limit_reached';
    end if;
  end if;

  insert into public.establishments(name,slug,kind,phone,description,created_by,is_active)
  values(trim(p_name),p_slug,coalesce(nullif(trim(p_kind),''),'Restaurante'),coalesce(trim(p_phone),''),coalesce(trim(p_description),''),v_owner,false)
  returning id into v_id;
  insert into public.establishment_members(establishment_id,user_id,role) values(v_id,v_owner,'owner');
  insert into public.establishment_plans(establishment_id,plan_code,status,billing_period,price,activated_at)
    values(v_id,v_plan,v_status,case when v_plan='cardapio' then 'once' else 'monthly' end,v_price,case when v_status='active' then now() else null end);
  if v_existing=0 then
    insert into public.account_plan_entitlements(owner_id,plan_code,status,billing_period,price,unit_limit,grandfathered,activation_source,pending_establishment_id)
    values(v_owner,'cardapio','pending','once',v_plan_config.price,v_plan_config.unit_limit,false,'mercadopago',v_id);
  else
    update public.account_plan_entitlements set pending_establishment_id=v_id,updated_at=now() where owner_id=v_owner and pending_plan_code='rede';
  end if;
  return v_id;
end;
$$;
revoke all on function public.create_establishment(text,text,text,text,text,text) from public, anon;
grant execute on function public.create_establishment(text,text,text,text,text,text) to authenticated;

-- Database RPCs remain guarded even if a caller bypasses the web UI/API.
create or replace function public.record_buffet_weighing(
  p_establishment_id uuid,p_barcode text,p_weight_grams integer,p_price_per_kg numeric,
  p_customer_label text default '',p_product_id uuid default null,p_product_name text default 'Buffet por quilo'
)
returns table(tab_id uuid,entry_id uuid,entry_amount numeric,tab_total numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_tab_id uuid; v_entry_id uuid; v_amount numeric(10,2); v_total numeric(10,2); v_product_name text;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not public.can_manage_establishment(p_establishment_id) then raise exception 'forbidden'; end if;
  if not (select c.allowed from public.can_use_establishment_feature(p_establishment_id,'buffet') c) then raise exception 'plan_required:cardapio'; end if;
  if p_barcode is null or char_length(trim(p_barcode)) not between 1 and 80 then raise exception 'invalid_barcode'; end if;
  if p_weight_grams is null or p_weight_grams not between 1 and 100000 then raise exception 'invalid_weight'; end if;
  if p_price_per_kg is null or p_price_per_kg <= 0 or p_price_per_kg > 999999 then raise exception 'invalid_price'; end if;
  if p_product_id is not null then
    select p.name into v_product_name from public.products p where p.id=p_product_id and p.establishment_id=p_establishment_id and p.is_weighted and p.is_available;
    if v_product_name is null then raise exception 'invalid_weighted_product'; end if;
  else v_product_name := left(coalesce(nullif(trim(p_product_name),''),'Buffet por quilo'),120); end if;
  v_amount := round((p_weight_grams::numeric/1000)*p_price_per_kg,2);
  if v_amount<=0 then raise exception 'amount_too_small'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_establishment_id::text||':'||trim(p_barcode),0));
  select t.id into v_tab_id from public.service_tabs t where t.establishment_id=p_establishment_id and t.barcode=trim(p_barcode) and t.status='open' for update;
  if v_tab_id is null then
    insert into public.service_tabs(establishment_id,barcode,customer_label) values(p_establishment_id,trim(p_barcode),left(coalesce(trim(p_customer_label),''),100)) returning id into v_tab_id;
  elsif coalesce(trim(p_customer_label),'')<>'' then
    update public.service_tabs t set customer_label=left(trim(p_customer_label),100) where t.id=v_tab_id and t.establishment_id=p_establishment_id;
  end if;
  insert into public.service_tab_entries(establishment_id,tab_id,product_id,product_name,weight_grams,price_per_kg,amount)
    values(p_establishment_id,v_tab_id,p_product_id,v_product_name,p_weight_grams,p_price_per_kg,v_amount) returning id into v_entry_id;
  update public.service_tabs t set total=t.total+v_amount where t.id=v_tab_id and t.establishment_id=p_establishment_id returning t.total into v_total;
  return query select v_tab_id,v_entry_id,v_amount,v_total;
end;
$$;
revoke all on function public.record_buffet_weighing(uuid,text,integer,numeric,text,uuid,text) from public, anon;
grant execute on function public.record_buffet_weighing(uuid,text,integer,numeric,text,uuid,text) to authenticated;

create or replace function public.close_service_tab(p_establishment_id uuid,p_tab_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if not public.can_manage_establishment(p_establishment_id) then raise exception 'forbidden'; end if;
  if not (select c.allowed from public.can_use_establishment_feature(p_establishment_id,'buffet') c) then raise exception 'plan_required:cardapio'; end if;
  update public.service_tabs set status='closed',closed_at=now() where id=p_tab_id and establishment_id=p_establishment_id and status='open';
  if not found then raise exception 'tab_not_found'; end if;
end;
$$;
revoke all on function public.close_service_tab(uuid,uuid) from public, anon;
grant execute on function public.close_service_tab(uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
