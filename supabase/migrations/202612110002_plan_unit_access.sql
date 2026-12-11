-- Plan assignment is per establishment. First unit is the one-time Cardápio plan;
-- all additional units remain pending until the seller confirms payment.
create or replace function public.sync_establishment_plan_visibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.establishments
  set is_active = (new.status = 'active')
  where id = new.establishment_id;
  return new;
end;
$$;

drop trigger if exists establishment_plan_visibility on public.establishment_plans;
create trigger establishment_plan_visibility
after insert or update of status on public.establishment_plans
for each row execute function public.sync_establishment_plan_visibility();
revoke all on function public.sync_establishment_plan_visibility() from public, anon, authenticated;

update public.establishments e
set is_active = (p.status = 'active')
from public.establishment_plans p
where p.establishment_id = e.id;

drop function if exists public.create_establishment(text,text,text,text,text,text);
create function public.create_establishment(
  p_name text,
  p_slug text,
  p_kind text,
  p_phone text,
  p_description text,
  p_plan_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  existing_units integer;
  has_membership boolean;
  has_owner boolean;
  assigned_status text;
  assigned_period text;
  assigned_price numeric(10,2);
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;

  -- Serialize unit creation for this account, so parallel requests cannot both
  -- be treated as the first establishment.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended((select auth.uid())::text, 0));

  if char_length(trim(p_name)) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) not between 3 and 50 then raise exception 'invalid_slug'; end if;
  if p_plan_code is null or p_plan_code not in ('cardapio','operacao','gestao','rede') then raise exception 'invalid_plan'; end if;

  select exists (
    select 1 from public.establishment_members m where m.user_id = (select auth.uid())
  ) into has_membership;
  select exists (
    select 1 from public.establishment_members m where m.user_id = (select auth.uid()) and m.role = 'owner'
  ) into has_owner;
  if has_membership and not has_owner then raise exception 'establishment_owner_required'; end if;

  select count(*)::integer into existing_units
  from public.establishment_members m
  where m.user_id = (select auth.uid()) and m.role = 'owner';

  if existing_units = 0 and p_plan_code <> 'cardapio' then
    raise exception 'initial_plan_must_be_cardapio';
  end if;
  if p_plan_code = 'rede' and existing_units = 0 then
    raise exception 'network_plan_requires_multiple_units';
  end if;

  assigned_period := case when p_plan_code = 'cardapio' then 'once' else 'monthly' end;
  assigned_price := case p_plan_code
    when 'cardapio' then 69.90
    when 'operacao' then 89.90
    when 'gestao' then 149.90
    else 249.90
  end;
  assigned_status := case when existing_units = 0 then 'active' else 'pending' end;

  insert into public.establishments(name,slug,kind,phone,description,created_by,is_active)
  values (
    trim(p_name), p_slug, coalesce(nullif(trim(p_kind),''),'Restaurante'),
    coalesce(trim(p_phone),''), coalesce(trim(p_description),''),
    (select auth.uid()), assigned_status = 'active'
  ) returning id into new_id;

  insert into public.establishment_members(establishment_id,user_id,role)
  values(new_id,(select auth.uid()),'owner');

  insert into public.establishment_plans(establishment_id,plan_code,status,billing_period,price,activated_at)
  values (
    new_id, p_plan_code, assigned_status, assigned_period, assigned_price,
    case when assigned_status = 'active' then now() else null end
  );
  return new_id;
end;
$$;

revoke all on function public.create_establishment(text,text,text,text,text,text) from public;
grant execute on function public.create_establishment(text,text,text,text,text,text) to authenticated;
